import { type ChildProcess, spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { expect, test, type APIRequestContext } from "@playwright/test";

import { makeTestVolunteer } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import {
  buildDeviceCookieValue,
  provisionTabletDevice,
} from "../helpers/device";
import {
  buildSessionCookieHeader,
  buildSessionCookieValue,
} from "../helpers/session";
import { agreeToStandards } from "../helpers/training";

// #992: off-playa, everything under /training needs sign-in. The e2e build is
// on-playa, so this starts a second server from the same build with
// TRAINING_SIGN_IN=required. MAIN is the unchanged on-playa behaviour.
const MAIN = "http://localhost:3000";
const PORT = Number(new URL(MAIN).port) + 400;
const GATED = `http://localhost:${PORT}`;
const ADMIN = 1; // builtin Admin

const root = path.join(__dirname, "../..");
const courses = path.join(root, "public/training/courses");
const files = readdirSync(courses).flatMap(
  (f) =>
    readFileSync(path.join(courses, f), "utf8").match(
      /\/training\/(?:assets|guides)\/[^"\\]+/g
    ) ?? []
);
const picture = files.find((f) => /\.jpe?g$/.test(f))!;
const audio = files.find((f) => f.endsWith(".mp3"))!;
const guide = files.find((f) => f.endsWith(".pdf"))!;
const FILES = [
  "/training/index.json",
  "/training/courses/welcome.json",
  "/training/courses/basics.json",
  picture,
  audio,
  guide,
];
const PAGES = [
  "/training",
  "/training/welcome",
  "/training/basics",
  "/training/sampling-game",
];

const readCourse = (slug: string) =>
  JSON.parse(readFileSync(path.join(courses, `${slug}.json`), "utf8"));
const databeast = readCourse("databeast");
const quizBody = JSON.stringify({
  answers: {},
  course: "databeast",
  quizId: databeast.ungroupedQuizzes[0].id,
});

const learner = makeTestVolunteer({
  shiftboardId: 9_000_992,
  playaName: "E2E Course Reader",
  worldName: "Course Reader",
  email: "e2e-992@test.local",
  passcode: "9920",
});

const signedIn = () => ({
  cookie: buildSessionCookieHeader(learner.shiftboardId),
});
const get = (
  request: APIRequestContext,
  url: string,
  headers?: Record<string, string>
) => request.get(`${GATED}${url}`, { headers, maxRedirects: 0 });
const expectSignIn = async (
  request: APIRequestContext,
  url: string,
  headers?: Record<string, string>
) => {
  const res = await get(request, url, headers);
  expect(res.status(), url).toBe(307);
  const to = new URL(res.headers().location, GATED);
  expect(to.pathname, url).toBe("/sign-in");
  expect(to.searchParams.get("returnTo")).toBe(url);
};

let server: ChildProcess;
const imageIds: number[] = [];

test.describe("Training needs sign-in off-playa (#992)", () => {
  test.beforeAll(async () => {
    test.setTimeout(120_000);
    await cleanupAllTestData();
    await insertVolunteer(learner);
    await agreeToStandards(learner.shiftboardId); // asked first on-playa only
    server = spawn(
      process.execPath,
      [require.resolve("next/dist/bin/next"), "start", "-p", String(PORT)],
      {
        cwd: root,
        env: {
          ...process.env,
          SESSION_SECRET:
            process.env.SESSION_SECRET ??
            "e2e-test-session-secret-not-for-prod",
          TRAINING_SIGN_IN: "required",
        },
        stdio: "ignore",
      }
    );
    await expect
      .poll(
        () =>
          fetch(`${GATED}/api/read-only`).then(
            (r) => r.status,
            () => 0
          ),
        { timeout: 90_000 }
      )
      .toBe(200);
  });

  test.afterAll(async () => {
    server?.kill();
    const db = getPool();
    await db.execute("DELETE FROM op_content WHERE slug LIKE '%.e2e992'");
    for (const id of imageIds) {
      await db.execute("DELETE FROM op_content_images WHERE id = ?", [id]);
    }
    await cleanupAllTestData();
    await closePool();
  });

  test("signed out, nothing under /training opens", async ({ request }) => {
    for (const url of [
      ...PAGES,
      "/training/basics/1",
      "/training/confirmation/XQDDG",
      "/training/README.md",
      ...FILES,
    ]) {
      await expectSignIn(request, url);
    }
    for (const call of [
      request.get(`${GATED}/api/training/progress?course=basics`),
      request.post(`${GATED}/api/training/quiz`, { data: quizBody }),
    ]) {
      expect((await call).status()).toBe(401);
    }

    // other spellings of a file that do reach it
    const [dir, file] = [
      path.posix.dirname(picture),
      path.posix.basename(picture),
    ];
    const encoded = `%${file.charCodeAt(0).toString(16)}${file.slice(1)}`;
    for (const url of [
      `${dir}/${encoded}`,
      picture.replace("/training", "/%74raining"),
      picture.replaceAll("/", "%2F").replace("%2F", "/"),
    ]) {
      expect((await get(request, url)).status(), url).toBe(307);
      expect((await get(request, url, signedIn())).status(), url).toBe(200);
    }
    // Spellings the check does not recognise must not serve the file either. A
    // made-up session cookie gets them past every other gate.
    const slashes = picture.replaceAll("/", "%2F");
    const course = "/training/courses/basics.json";
    for (const [url, target] of [
      [`/banners/..${slashes}`, picture],
      [`/%2F${picture.slice(1)}`, picture],
      [picture.replace("/training", "/Training"), picture],
      ["/training/confirmation/..%2Fcourses%2Fbasics.json", course],
    ]) {
      const real = await (await get(request, target, signedIn())).body();
      const res = await get(request, url, { cookie: "census-session=made.up" });
      expect((await res.body()).equals(real), url).toBe(false);
    }
    const optimized = await get(
      request,
      `/_next/image?url=${encodeURIComponent(picture)}&w=640&q=75`
    );
    expect(optimized.status()).not.toBe(200);
  });

  test("a made-up or expired cookie does not count", async ({ request }) => {
    const expired = buildSessionCookieValue(
      learner.shiftboardId,
      Date.now() - 1000
    );
    for (const cookie of [
      "census-session=made.up",
      "census-device=made.up",
      `census-session=${expired}`,
    ]) {
      for (const url of [...PAGES, ...FILES]) {
        await expectSignIn(request, url, { cookie });
      }
      const graded = await request.post(`${GATED}/api/training/quiz`, {
        data: quizBody,
        headers: { cookie },
      });
      expect(graded.status()).toBe(401);
    }
  });

  test("signed in, or on a provisioned tablet, all of it reads", async ({
    request,
  }) => {
    const tablet = { cookie: `census-device=${buildDeviceCookieValue()}` };
    for (const headers of [signedIn(), tablet]) {
      for (const url of [...PAGES, ...FILES]) {
        const res = await get(request, url, headers);
        expect(res.status(), url).toBe(200);
        // never kept by a shared cache
        expect(res.headers()["cache-control"], url).toContain("private");
      }
      const graded = await request.post(`${GATED}/api/training/quiz`, {
        data: quizBody,
        headers,
      });
      expect(graded.status()).toBe(200);
    }
  });

  test("published edits and pictures of a course need sign-in too", async ({
    request,
  }) => {
    const admin = { cookie: buildSessionCookieHeader(ADMIN) };
    const upload = async () => {
      const { src } = await (
        await request.post(`${GATED}/api/content/images`, {
          data: Buffer.from("e2e992"),
          headers: { ...admin, "Content-Type": "image/png" },
        })
      ).json();
      imageIds.push(Number(src.split("/").pop()));
      return src as string;
    };
    const publish = async (slug: string, html: string) => {
      const url = `${GATED}/api/content/${slug}`;
      const draft = await (
        await request.put(url, {
          data: JSON.stringify({ baseId: null, html }),
          headers: admin,
        })
      ).json();
      const res = await request.post(url, {
        data: JSON.stringify({ publish: draft.id }),
        headers: admin,
      });
      expect(res.status()).toBe(200);
    };
    const coursePicture = await upload();
    const homePicture = await upload();
    await publish(
      "training.basics.e2e992",
      `<p><img src="${coursePicture}"></p>`
    );
    await publish("home.e2e992", `<p><img src="${homePicture}"></p>`);

    const out = await (await get(request, "/api/content")).json();
    expect(out).toHaveProperty(["home.e2e992"]);
    expect(out).not.toHaveProperty(["training.basics.e2e992"]);
    expect((await get(request, homePicture)).status()).toBe(200);
    expect((await get(request, coursePicture)).status()).toBe(401);

    const mine = await (await get(request, "/api/content", signedIn())).json();
    expect(mine).toHaveProperty(["training.basics.e2e992"]);
    const res = await get(request, coursePicture, signedIn());
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toContain("private");
  });

  test("sign-in brings the visitor back to what they opened", async ({
    browser,
  }) => {
    for (const url of ["/training/basics", "/training/courses/basics.json"]) {
      const context = await browser.newContext({ baseURL: GATED });
      const page = await context.newPage();
      await page.goto(url);
      await expect(page).toHaveURL(
        `${GATED}/sign-in?returnTo=${encodeURIComponent(url)}`
      );

      // the passcode form only shows on a provisioned tablet
      await provisionTabletDevice(context);
      await page.reload();
      const volunteer = page.getByRole("combobox", { name: "Volunteer" });
      await volunteer.click();
      await volunteer.fill("E2E Course");
      await page.getByRole("option", { name: /E2E Course Reader/i }).click();
      await page.locator('input[name="passcode"]').fill(learner.passcode);
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL(`${GATED}${url}`);

      // and it is the session that opens it, not the tablet
      await context.clearCookies({ name: "census-device" });
      await page.reload();
      await expect(page).toHaveURL(`${GATED}${url}`);
      await expect(
        page.getByText(readCourse("basics").title).first()
      ).toBeVisible();
      await context.close();
    }
  });

  test("a Training link on an open page leads to sign-in", async ({ page }) => {
    await page.goto(`${GATED}/help`);
    await page.getByRole("button", { name: "Census Training" }).click();
    await page
      .getByRole("main")
      .getByRole("link", { name: "Training", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(`${GATED}/sign-in?returnTo=%2Ftraining`);
  });

  test("the pocket card is still kept for reading offline", async ({
    context,
    page,
  }) => {
    await context.addCookies([
      {
        name: "census-session",
        url: GATED,
        value: buildSessionCookieValue(learner.shiftboardId),
      },
    ]);
    await page.goto(`${GATED}/training/random-sampling`);
    const kept = () =>
      page.evaluate(async () => {
        const copy = await caches.match("/training/random-sampling", {
          ignoreVary: true,
        });
        return (await copy?.text()) ?? "";
      });
    await expect.poll(kept).toContain("Who to call");
    const html = await kept();
    // Lab tablets are shared: the copy must not say who made it
    expect(html).not.toContain(learner.playaName);
    expect(html).not.toContain(String(learner.shiftboardId));
  });

  test("on-playa nothing changes", async ({ request }) => {
    for (const url of [...PAGES, ...FILES]) {
      const res = await request.get(`${MAIN}${url}`, { maxRedirects: 0 });
      expect(res.status(), url).toBe(200);
    }
    // files are served with the same headers as before
    const file = await request.get(`${MAIN}${picture}`);
    expect(file.headers()["cache-control"]).toContain("public");
    const graded = await request.post(`${MAIN}/api/training/quiz`, {
      data: quizBody,
    });
    expect(graded.status()).toBe(200);
  });
});
