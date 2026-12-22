import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { closePool, getPool } from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #978: course content can live in the database and a media directory instead
// of the repository. A page shows the published in-app edit, else the store,
// else the bundled file.
const client = path.join(__dirname, "../..");
const sample = path.join(client, "training-sample");
const bundled = path.join(client, "public/training");
const admin = { cookie: buildSessionCookieHeader(1) };
const TABLES = ["op_training_docs", "op_training_keys", "op_training_media"];
const read = (...p: string[]) => fs.readFileSync(path.join(...p), "utf8");

// the training:* scripts, against the test database. Not spawnSync: a blocked
// worker misses the server closing idle connections.
const script = async (file: string, args: string[]) => {
  const env = { ...process.env };
  for (const k of ["HOST", "PORT", "DATABASE", "USER", "PASSWORD"]) {
    const v = process.env[`TEST_MYSQL_${k}`];
    if (v) env[`MYSQL_${k}`] = v;
  }
  try {
    const { stderr, stdout } = await promisify(execFile)(
      "npx",
      ["tsx", file, ...args],
      { cwd: client, env }
    );
    return { ok: true, out: `${stdout}${stderr}` };
  } catch (err) {
    const { stderr, stdout } = err as { stderr: string; stdout: string };
    return { ok: false, out: `${stdout}${stderr}` };
  }
};
const run = (...args: string[]) =>
  script("scripts/training-content.ts", args);
const ok = async (...args: string[]) => {
  const r = await run(...args);
  expect(r.ok, r.out).toBe(true);
  return r.out;
};

const tmps: string[] = [];
const tmp = () => {
  tmps.push(fs.mkdtempSync(path.join(os.tmpdir(), "training-")));
  return tmps[tmps.length - 1];
};
const isPointer = (file: string) =>
  fs.statSync(file).size < 200 && read(file).startsWith("version https://");
// this repository's content as one directory, the layout export writes.
// Pictures are left out where Git LFS didn't fetch them (CI).
const repoCopy = () => {
  const dir = tmp();
  fs.copyFileSync(
    path.join(bundled, "index.json"),
    path.join(dir, "index.json")
  );
  for (const sub of ["courses", "assets", "guides"]) {
    fs.cpSync(path.join(bundled, sub), path.join(dir, sub), {
      filter: (f) => fs.statSync(f).isDirectory() || !isPointer(f),
      recursive: true,
    });
  }
  fs.copyFileSync(
    path.join(client, "src/lib/trainingAnswers.json"),
    path.join(dir, "trainingAnswers.json")
  );
  return dir;
};
const files = (dir: string) =>
  (fs.readdirSync(dir, { recursive: true }) as string[])
    .filter((f) => fs.statSync(path.join(dir, f)).isFile())
    .sort();

const count = async (versions = false) => {
  let n = 0;
  for (const t of TABLES) {
    const [[row]] = await getPool().query<RowDataPacket[]>(
      `SELECT COUNT(*) AS n FROM ${t}${versions ? " FOR SYSTEM_TIME ALL" : ""}`
    );
    n += Number(row.n);
  }
  return n;
};
const clear = async () => {
  for (const t of TABLES) await getPool().execute(`DELETE FROM ${t}`);
  await getPool().execute(
    "DELETE FROM op_content WHERE slug LIKE 'training.%'"
  );
};
const answers = (quiz: { questions: { id: number }[] }, key: object) =>
  Object.fromEntries(
    quiz.questions.map((q) => [
      q.id,
      (key as Record<string, number>)[String(q.id)],
    ])
  );

test.describe.serial("training content store (#978)", () => {
  test.setTimeout(120_000);
  test.beforeAll(clear);
  test.afterAll(async () => {
    await clear();
    await closePool();
    for (const dir of tmps) fs.rmSync(dir, { force: true, recursive: true });
  });

  test("every course imports and exports byte for byte; again changes nothing", async ({
    request,
  }) => {
    const source = repoCopy();
    expect(await ok("import", source, "--dry-run")).toContain("dry run");
    expect(await count()).toBe(0);

    await ok("import", source);
    const versions = await count(true);
    expect(await ok("import", source)).toMatch(
      /0 to write, 0 to delete, \d+ unch/
    );
    expect(await count(true)).toBe(versions);

    // every file a loaded course names is still served, byte for byte
    const text = files(source)
      .filter((f) => f === "index.json" || f.startsWith("courses"))
      .map((f) => read(source, f))
      .join("");
    for (const ref of new Set(
      text.match(/\/training\/(assets|guides)\/[^"\\]+/g)
    )) {
      const res = await request.get(ref);
      expect(res.status(), ref).toBe(200);
      const file = fs.readFileSync(path.join(client, "public", ref));
      expect((await res.body()).equals(file), ref).toBe(true);
    }

    const out = tmp();
    await ok("export", out);
    expect(files(out)).toEqual(files(source));
    for (const f of files(source)) {
      const same = fs
        .readFileSync(path.join(out, f))
        .equals(fs.readFileSync(path.join(source, f)));
      expect(same, f).toBe(true);
    }
  });

  test("published edit over store over bundled file", async ({
    page,
    request,
  }) => {
    await clear();
    const url = "/training/courses/basics.json";
    expect(await (await request.get(url)).text()).toBe(
      read(bundled, "courses/basics.json")
    );

    const dir = repoCopy();
    const course = JSON.parse(read(dir, "courses/basics.json"));
    course.overview.blocks = [
      { type: "paragraph", text: "E2E text from the store" },
    ];
    fs.writeFileSync(
      path.join(dir, "courses/basics.json"),
      JSON.stringify(course)
    );
    await ok("import", dir);
    await page.goto("/training/basics");
    await expect(page.getByText("E2E text from the store")).toBeVisible();
    expect(await (await request.get(url)).text()).toContain(
      "E2E text from the store"
    );

    const slug = "/api/content/training.basics.overview";
    const draft = await (
      await request.put(slug, {
        data: JSON.stringify({ baseId: null, html: "<p>E2E published</p>" }),
        headers: admin,
      })
    ).json();
    const published = await request.post(slug, {
      data: JSON.stringify({ publish: draft.id }),
      headers: admin,
    });
    expect(published.status()).toBe(200);
    await page.reload();
    await expect(page.getByText("E2E published")).toBeVisible();
    await expect(page.getByText("E2E text from the store")).toHaveCount(0);
  });

  test("the sample course from the store has all it needs on this server", async ({
    page,
    request,
  }) => {
    await clear();
    await ok("import", sample);

    await page.goto("/training/sample");
    await expect(
      page.getByText("Everything in this sample course is made up.")
    ).toBeVisible();
    await expect(page.getByText("Waterproof pencil")).toBeVisible();
    await expect(page.getByText("Count twice, splash once.")).toBeVisible();
    const picture = page.getByRole("img", { name: /plain yellow square/ });
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth))
      .toBe(320);

    // kept exactly as written, fields this version of the player ignores too
    const course = await (
      await request.get("/training/courses/sample.json")
    ).text();
    expect(course).toBe(read(sample, "courses/sample.json"));
    const index = await (await request.get("/training/index.json")).text();
    expect(index).toBe(read(sample, "index.json"));

    // the offline copy: every file the course refers to is served from here
    const refs = new Set(
      (course + index).match(/\/training\/(assets|guides)\/[^"\\]+/g)
    );
    expect(refs.size).toBe(3);
    for (const ref of refs) {
      const res = await request.get(ref);
      expect(res.status(), ref).toBe(200);
      const file = path.join(sample, ref.replace("/training/", ""));
      expect((await res.body()).equals(fs.readFileSync(file)), ref).toBe(true);
    }

    // audio seeking
    const mp3 = "/training/assets/sample-quack.mp3";
    const size = fs.statSync(path.join(sample, "assets/sample-quack.mp3")).size;
    const range = (value: string) =>
      request.get(mp3, { headers: { range: value } });
    const head = await range("bytes=0-99");
    expect(head.status()).toBe(206);
    expect(head.headers()["content-range"]).toBe(`bytes 0-99/${size}`);
    expect(head.headers()["content-type"]).toBe("audio/mpeg");
    expect((await head.body()).length).toBe(100);
    expect((await (await range("bytes=-10")).body()).length).toBe(10);
    expect((await range(`bytes=${size}-`)).status()).toBe(416);
    const again = await request.get(mp3, {
      headers: { "if-none-match": head.headers().etag },
    });
    expect(again.status()).toBe(304);

    // quizzes are graded with the stored key
    const grade = async (slug: string, quiz: object, given: object) =>
      (
        await (
          await request.post("/api/training/quiz", {
            data: JSON.stringify({
              answers: given,
              course: slug,
              quizId: (quiz as { id: number }).id,
            }),
          })
        ).json()
      ).passed;
    const [duck] = JSON.parse(course).ungroupedQuizzes;
    const key = JSON.parse(read(sample, "trainingAnswers.json")).sample;
    expect(await grade("sample", duck, answers(duck, key))).toBe(true);
    expect(await grade("sample", duck, { 9100011: 9100112 })).toBe(false);
    // and a course only the bundled files have can still be passed
    const [beast] = JSON.parse(
      read(bundled, "courses/databeast.json")
    ).ungroupedQuizzes;
    const bundledKey = JSON.parse(
      read(client, "src/lib/trainingAnswers.json")
    ).databeast;
    expect(await grade("databeast", beast, answers(beast, bundledKey))).toBe(
      true
    );
  });

  test("access is unchanged: content public, answer keys never served", async ({
    request,
  }) => {
    const status = async (url: string, headers = {}) =>
      (await request.get(url, { headers, maxRedirects: 0 })).status();
    for (const url of [
      "/training",
      "/training/sample",
      "/training/index.json",
      "/training/courses/sample.json",
      "/training/assets/sample-duck.png",
      "/training/assets/sample-quack.mp3",
      "/training/guides/sample-guide.pdf",
    ]) {
      expect(await status(url), url).toBe(200);
    }
    expect(await status("/training/confirmation/XQDDG")).toBe(307);

    for (const url of [
      "/training/trainingAnswers.json",
      "/training/courses/trainingAnswers.json",
      "/training/courses/..%2F..%2F..%2Fsrc%2Flib%2FtrainingAnswers.json",
      "/training/assets/..%2F..%2F..%2Fsrc%2Flib%2FtrainingAnswers.json",
      "/api/training/content/trainingAnswers.json",
    ]) {
      expect(await status(url), url).not.toBe(200);
      expect(await status(url, admin), url).not.toBe(200);
    }
    // the route's own address serves nothing, as before there was a route
    for (const url of [
      "/api/training/content/index.json",
      "/api/training/content/courses/sample.json",
      "/api/training/content/assets/sample-duck.png",
      "/api/training/content/assets/sample-quack.mp3",
      "/api/training/content/guides/sample-guide.pdf",
    ]) {
      expect(await status(url), url).not.toBe(200);
      expect(await status(url, admin), url).toBe(404);
    }
    const post = await request.post("/training/assets/sample-duck.png", {
      headers: admin,
    });
    expect(post.status()).toBe(405);

    // row history shows every versioned table except the keys
    const tables = await (
      await request.get("/api/history", { headers: admin })
    ).json();
    expect(tables).toContain("op_training_docs");
    expect(tables).not.toContain("op_training_keys");
    expect(await status("/api/history?table=op_training_keys", admin)).toBe(
      400
    );
  });

  test("import guards: no silent deletes, no LFS pointers, no public export", async ({
    request,
  }) => {
    // the store holds the sample: this repository's index would drop it
    const before = await count();
    const refused = await run("import", repoCopy());
    expect(refused.ok).toBe(false);
    expect(refused.out).toContain("would drop sample");
    expect(await count()).toBe(before);

    const pointer = tmp();
    fs.mkdirSync(path.join(pointer, "assets"));
    fs.writeFileSync(
      path.join(pointer, "assets/x.jpg"),
      "version https://git-lfs.github.com/spec/v1\nsize 1\n"
    );
    expect((await run("import", pointer)).out).toContain("LFS pointer");

    const exported = await run("export", "public/training-export");
    expect(exported.out).toContain("outside public/");
    expect(fs.existsSync(path.join(client, "public/training-export"))).toBe(
      false
    );

    // records without their bytes (a new box) are repaired by importing again
    const out = tmp();
    await ok("export", out);
    fs.rmSync(process.env.TRAINING_MEDIA_DIR!, {
      force: true,
      recursive: true,
    });
    const png = "/training/assets/sample-duck.png";
    expect((await request.get(png)).status()).toBe(404);
    expect(await ok("import", out)).toContain("change  assets/sample-duck.png");
    expect((await request.get(png)).status()).toBe(200);

    await ok("import", repoCopy(), "--delete");
    const [rows] = await getPool().query<RowDataPacket[]>(
      "SELECT path FROM op_training_docs WHERE path = 'courses/sample.json'"
    );
    expect(rows).toHaveLength(0);
  });

  test("a Google Doc pulls into a draft; importing it publishes (#956)", async ({
    page,
    request,
  }) => {
    await clear();
    await ok("import", sample);
    // someone has published an edit of the first page's text on the site
    await getPool().execute(
      `INSERT INTO op_content (slug, html, is_draft, valid_from)
       VALUES ('training.sample.9100001', '<p>E2E edited</p>', FALSE, NOW())`
    );
    const doc = path.join(client, "e2e/fixtures/training-doc/Sample.html");
    const pull = async (draft: string) => {
      const r = await script("scripts/training-from-doc.ts", [
        doc,
        "sample",
        draft,
      ]);
      expect(r.ok, r.out).toBe(true);
      return r.out;
    };
    const draft = tmp();
    const out = await pull(draft);
    expect(out).toContain('+ new page "After the pond"');
    expect(out).toContain("+ Bring a clicker, a towel and a hat.");
    expect(out).toContain("the site keeps showing that text:\n  Overview");

    // a draft publishes nothing
    const url = "/training/courses/sample.json";
    const live = async () => (await request.get(url)).text();
    expect(await live()).toBe(read(sample, "courses/sample.json"));
    const again = await script("scripts/training-from-doc.ts", [
      doc,
      "sample",
      draft,
    ]);
    expect(again.out).toContain("is not empty");

    await ok("import", draft);
    const course = JSON.parse(await live());
    const [gear] = course.sections[0].lessons;
    expect(gear.id).toBe(9100003);
    expect(course.ungroupedQuizzes[0].id).toBe(9100004);
    const image = gear.blocks.find((b: { type: string }) => b.type === "image");
    expect((await request.get(image.src)).status()).toBe(200);
    const index = await (await request.get("/training/index.json")).json();
    expect(index.courses[0].counts.lessons).toBe(2);

    await page.goto("/training/sample");
    await expect(
      page.getByText("Bring a clicker, a towel and a hat.")
    ).toBeVisible();
    await expect(page.getByText("Write the tally down.")).toBeVisible();
    await expect(page.getByText("Editor note")).toHaveCount(0);

    expect(await pull(tmp())).toContain("no changes");
  });
});
