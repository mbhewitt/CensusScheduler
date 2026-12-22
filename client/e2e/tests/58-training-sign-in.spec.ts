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
import { buildDeviceCookieValue, provisionTabletDevice } from "../helpers/device";
import {
  buildSessionCookieHeader,
  buildSessionCookieValue,
} from "../helpers/session";

// #992: off-playa, training needs sign-in except the Welcome course. The e2e
// build is on-playa, so this starts a second server from the same build with
// TRAINING_SIGN_IN=required. MAIN is the unchanged on-playa behaviour.
const MAIN = "http://localhost:3000";
const PORT = Number(new URL(MAIN).port) + 400;
const GATED = `http://localhost:${PORT}`;
const ADMIN = 1; // builtin SuperAdmin

const root = path.join(__dirname, "../..");
const courseText = (slug: string) =>
  readFileSync(
    path.join(root, `public/training/courses/${slug}.json`),
    "utf8"
  );
const named = (text: string) =>
  text.match(/\/training\/(?:assets|guides)\/[^"\\]+/g) ?? [];
const welcomeFiles = named(courseText("welcome"));
const otherFiles = readdirSync(path.join(root, "public/training/courses"))
  .flatMap((f) => named(courseText(f.replace(".json", ""))))
  .filter((f) => !welcomeFiles.includes(f));
const welcomePicture = welcomeFiles.find((f) => /\.jpe?g$/.test(f))!;
const welcomeGuide = welcomeFiles.find((f) => f.endsWith(".pdf"))!;
const picture = otherFiles.find((f) => /\.jpe?g$/.test(f))!;
const audio = otherFiles.find((f) => f.endsWith(".mp3"))!;

const databeast = JSON.parse(courseText("databeast"));
const quiz = databeast.ungroupedQuizzes[0];
const quizBody = JSON.stringify({
  answers: {},
  course: "databeast",
  quizId: quiz.id,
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
  page: string,
  headers?: Record<string, string>
) => {
  const res = await get(request, page, headers);
  expect(res.status(), page).toBe(307);
  const to = new URL(res.headers().location, GATED);
  expect(to.pathname).toBe("/sign-in");
  expect(to.searchParams.get("returnTo")).toBe(page);
};

let server: ChildProcess;
const imageIds: number[] = [];

test.describe("Training needs sign-in off-playa (#992)", () => {
  test.beforeAll(async () => {
    test.setTimeout(120_000);
    await cleanupAllTestData();
    await insertVolunteer(learner);
    server = spawn(
      process.execPath,
      [require.resolve("next/dist/bin/next"), "start", "-p", String(PORT)],
      {
        cwd: root,
        env: {
          ...process.env,
          SESSION_SECRET:
            process.env.SESSION_SECRET ?? "e2e-test-session-secret-not-for-prod",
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
    await db.execute("DELETE FROM op_content WHERE slug LIKE 'training.%e2e992'");
    for (const id of imageIds) {
      await db.execute("DELETE FROM op_content_images WHERE id = ?", [id]);
    }
    await cleanupAllTestData();
    await closePool();
  });

  test("signed out, the Welcome course is open", async ({ request }) => {
    for (const url of [
      "/training",
      "/training/welcome",
      "/training/courses/welcome.json",
      welcomePicture,
      welcomeGuide,
    ]) {
      expect((await get(request, url)).status(), url).toBe(200);
    }
    // the image optimizer fetches without cookies: open pictures still work.
    // CI checks out Git LFS pointers, not pictures, so only where they're real.
    const file = await (await get(request, welcomePicture)).text();
    if (file.startsWith("version https://git-lfs")) return;
    const optimized = await get(
      request,
      `/_next/image?url=${encodeURIComponent(welcomePicture)}&w=640&q=75`
    );
    expect(optimized.status()).toBe(200);
  });

  test("signed out, everything else is refused", async ({ request }) => {
    for (const page of [
      "/training/basics",
      "/training/databeast",
      "/training/sampling-game",
      "/training/confirmation/XQDDG",
    ]) {
      await expectSignIn(request, page);
    }
    const [dir, file] = [path.posix.dirname(picture), path.posix.basename(picture)];
    const encoded = `%${file.charCodeAt(0).toString(16)}${file.slice(1)}`;
    const variants = [
      `${dir}/${encoded}`,
      picture.replace("/training", "/%74raining"),
      picture.replaceAll("/", "%2F").replace("%2F", "/"),
    ];
    for (const url of [
      "/training/courses/basics.json",
      "/training/courses/databeast.json",
      "/training/guides/not-named-by-welcome.pdf",
      "/training/README.md",
      picture,
      audio,
      ...variants,
    ]) {
      expect((await get(request, url)).status(), url).toBe(401);
    }
    // Spellings the training check does not recognise must find nothing at all.
    // A made-up session cookie gets them past every other gate.
    const slashes = picture.replaceAll("/", "%2F");
    for (const url of [
      `/banners/..${slashes}`,
      `/%2F${picture.slice(1)}`,
      picture.replace("/training", "/Training"),
      "/Training/basics",
    ]) {
      const res = await get(request, url, { cookie: "census-session=made.up" });
      expect(res.status(), url).not.toBe(200);
    }
    // the same files under #978's route are refused before it is reached
    for (const url of [
      "/api/training/content/courses/basics.json",
      `/api/training/content${picture.slice("/training".length)}`,
    ]) {
      const res = await get(request, url, { cookie: "census-session=made.up" });
      expect(res.status(), url).toBe(401);
    }
    // those spellings do reach the file, so the refusal above is the check
    for (const url of variants) {
      expect((await get(request, url, signedIn())).status(), url).toBe(200);
    }
    const optimized = await get(
      request,
      `/_next/image?url=${encodeURIComponent(picture)}&w=640&q=75`
    );
    expect(optimized.status()).not.toBe(200);

    const graded = await request.post(`${GATED}/api/training/quiz`, {
      data: quizBody,
    });
    expect(graded.status()).toBe(401);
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
      for (const url of ["/training/courses/basics.json", picture, audio]) {
        expect((await get(request, url, { cookie })).status(), url).toBe(401);
      }
      await expectSignIn(request, "/training/basics", { cookie });
    }
  });

  test("signed in, or on a provisioned tablet, all of it reads", async ({
    request,
  }) => {
    const tablet = { cookie: `census-device=${buildDeviceCookieValue()}` };
    for (const headers of [signedIn(), tablet]) {
      for (const url of [
        "/training/basics",
        "/training/courses/basics.json",
        "/training/index.json",
        welcomeGuide,
        picture,
        audio,
      ]) {
        const res = await get(request, url, headers);
        expect(res.status(), url).toBe(200);
        // never kept by a shared cache
        expect(res.headers()["cache-control"], url).toContain("private");
      }
    }
    const graded = await request.post(`${GATED}/api/training/quiz`, {
      data: quizBody,
      headers: signedIn(),
    });
    expect(graded.status()).toBe(200);
  });

  test("the course list describes only Welcome when signed out", async ({
    page,
    request,
  }) => {
    const { courses } = await (
      await get(request, "/training/index.json")
    ).json();
    const all = await (
      await get(request, "/training/index.json", signedIn())
    ).json();
    expect(courses.map((c: { slug: string }) => c.slug)).toEqual(
      all.courses.map((c: { slug: string }) => c.slug)
    );
    for (const c of courses) {
      if (c.slug === "welcome") expect(c.summary).toBeTruthy();
      else expect(Object.keys(c).sort()).toEqual(["slug", "title"]);
    }

    const html = await (await get(request, "/training")).text();
    expect(html).not.toContain(databeast.summary);
    await page.goto(`${GATED}/training`);
    await expect(page.getByText("open after you sign in")).toBeVisible();
    await expect(page.getByText(databeast.title)).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: "Sign in" })
    ).toHaveAttribute("href", "/sign-in?returnTo=%2Ftraining");
    await expect(page.locator('a[href="/training/databeast"]')).toHaveCount(0);
  });

  test("in-app edits and pictures of a gated course need sign-in too", async ({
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
    const gatedSrc = await upload();
    const openSrc = await upload();
    await publish("training.basics.e2e992", `<p><img src="${gatedSrc}"></p>`);
    await publish("training.welcome.e2e992", `<p><img src="${openSrc}"></p>`);

    const out = await (await get(request, "/api/content")).json();
    expect(out).toHaveProperty(["training.welcome.e2e992"]);
    expect(out).not.toHaveProperty(["training.basics.e2e992"]);
    expect((await get(request, openSrc)).status()).toBe(200);
    expect((await get(request, gatedSrc)).status()).toBe(401);

    const mine = await (await get(request, "/api/content", signedIn())).json();
    expect(mine).toHaveProperty(["training.basics.e2e992"]);
    const res = await get(request, gatedSrc, signedIn());
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toContain("private");
  });

  test("sign-in brings the visitor back to the course", async ({
    browser,
  }) => {
    const context = await browser.newContext({ baseURL: GATED });
    const page = await context.newPage();
    await page.goto("/training/basics");
    await expect(page).toHaveURL(
      `${GATED}/sign-in?returnTo=%2Ftraining%2Fbasics`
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
    await page.waitForURL(`${GATED}/training/basics`);

    // and it is the session that opens it, not the tablet
    await context.clearCookies({ name: "census-device" });
    await page.reload();
    await expect(page).toHaveURL(`${GATED}/training/basics`);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await context.close();
  });

  test("on-playa nothing changes", async ({ request }) => {
    for (const url of [
      "/training/basics",
      "/training/sampling-game",
      "/training/courses/basics.json",
      "/training/index.json",
      picture,
      audio,
    ]) {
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
