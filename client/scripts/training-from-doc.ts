// #956: yarn training:from-doc <document.html> <course-slug> <draft-dir>
// Turns a Google Doc (File → Download → Web page, unzipped) into a draft of one
// course, over what the site has now, and lists the changes. It publishes
// nothing: `yarn training:import <draft-dir>` does (#978). Run it from client/.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { RowDataPacket } from "mysql2";

import { pool } from "../lib/database";
import type {
  Course,
  CourseIndexEntry,
} from "../src/components/types/training";
import { isValidCourseSlug } from "../src/lib/training";
import { mergeCourse, parseDoc } from "../src/lib/trainingDoc";
import { readDoc } from "../src/lib/trainingStore";

// by content, not by name: PNG, JPEG, GIF, WebP
const TYPES = [
  ["89504e47", ".png"],
  ["ffd8ff", ".jpg"],
  ["47494638", ".gif"],
  ["52494646", ".webp"],
];

const picture = async (src: string, folder: string) => {
  if (src.startsWith("data:")) {
    return Buffer.from(src.slice(src.indexOf(",") + 1), "base64");
  }
  const file = path.resolve(folder, decodeURIComponent(src));
  if (/^https?:/.test(src) || !file.startsWith(folder + path.sep)) {
    throw new Error(
      `${src.slice(0, 80)}: not a picture in the download. Use File → Download → Web page.`
    );
  }
  return readFile(file);
};

// pages whose text was edited and published on the site keep showing that edit
const editedPages = async (course: Course) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT slug FROM op_content
       WHERE valid_to IS NULL AND NOT is_draft AND slug LIKE ?`,
      [`training.${course.slug}.%`]
    );
    const titles = new Map(
      [course.overview, ...course.sections.flatMap((s) => [s, ...s.lessons])]
        .filter((p) => p !== null)
        .map((p) => [String(p.id), p.title])
    );
    return rows.map((r) => {
      const id = String(r.slug).split(".")[2];
      return titles.get(id) ?? `page ${id} (not in the document)`;
    });
  } catch {
    console.log("(no database: pages edited on the site were not checked)");
    return [];
  }
};

const main = async () => {
  const [file, slug, out, ...rest] = process.argv.slice(2);
  if (!out || rest.length || !isValidCourseSlug(slug)) {
    throw new Error(
      "usage: training:from-doc <document.html> <course-slug> <draft-dir>"
    );
  }
  const draft = path.resolve(out);
  if ((await readdir(draft).catch(() => [])).length) {
    throw new Error(`${draft} is not empty`);
  }
  const doc = parseDoc(await readFile(file, "utf8"));
  if (!doc.sections.length) {
    throw new Error("no headings: give the document's titles a Heading style");
  }

  const pictures = new Map<string, Buffer>();
  const blocks = [
    ...doc.intro,
    ...doc.sections.flatMap((s) => [
      ...s.blocks,
      ...s.lessons.flatMap((l) => l.blocks),
    ]),
  ];
  let undescribed = 0;
  for (const b of blocks) {
    if (b.type !== "image") continue;
    const bytes = await picture(b.src, path.dirname(path.resolve(file)));
    const ext = TYPES.find(([magic]) =>
      bytes.toString("hex", 0, 4).startsWith(magic)
    )?.[1];
    if (!ext) throw new Error(`${b.src.slice(0, 80)}: unsupported picture type`);
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
    pictures.set(`assets/${slug}-${hash}${ext}`, bytes);
    b.src = `/training/assets/${slug}-${hash}${ext}`;
    if (!b.alt) undescribed++;
  }

  const index = JSON.parse((await readDoc("index.json")) ?? '{"courses":[]}');
  const current: Course | null = JSON.parse(
    (await readDoc(`courses/${slug}.json`)) ?? "null"
  );
  const { changes, course } = mergeCourse(current, doc, slug);

  const edited = await editedPages(course);
  if (edited.length) {
    console.log(
      `Edited on the site, so the site keeps showing that text:\n  ${edited.join("\n  ")}`
    );
  }
  if (!changes.length) return console.log("no changes");
  console.log(changes.join("\n"));
  if (undescribed) {
    console.log(`${undescribed} picture(s) have no alt text in the document`);
  }

  const write = async (rel: string, data: Buffer | string) => {
    await mkdir(path.dirname(path.join(draft, rel)), { recursive: true });
    await writeFile(path.join(draft, rel), data);
  };
  for (const [rel, bytes] of pictures) await write(rel, bytes);
  await write(`courses/${slug}.json`, JSON.stringify(course, null, 2) + "\n");

  // the course list shows each course's title and counts
  const listed: CourseIndexEntry[] = index.courses ?? [];
  const old = listed.find((c) => c.slug === slug);
  const entry = {
    image: null,
    summary: course.summary,
    title: course.title,
    ...old,
    counts: course.counts,
    file: `/training/courses/${slug}.json`,
    slug,
  };
  if (JSON.stringify(old) !== JSON.stringify(entry)) {
    index.courses = old
      ? listed.map((c) => (c === old ? entry : c))
      : [...listed, entry];
    await write("index.json", JSON.stringify(index, null, 2) + "\n");
  }
  console.log(
    `\nDraft in ${draft}. Nothing is published. To publish:\n  yarn training:import ${draft} --dry-run\n  yarn training:import ${draft}`
  );
};

main()
  .catch((err) => {
    console.error((err as Error).message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
