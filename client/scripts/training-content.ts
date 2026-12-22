// #978: move course content between files and the store.
//   yarn training:import [dir] [--dry-run] [--delete]
//   yarn training:export <dir>
// A content directory holds index.json, courses/, assets/, guides/,
// trainingAnswers.json and optionally trainingWhy.json. Without [dir], import
// reads this repository's copy.
// Uses the app's MYSQL_* and TRAINING_MEDIA_DIR; run it from client/.
import { createHash } from "node:crypto";
import {
  access,
  copyFile,
  mkdir,
  readdir,
  readFile,
  rename,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

import type { RowDataPacket } from "mysql2";

import { pool } from "../lib/database";
import {
  isDocPath,
  isMediaPath,
  KEY_FILES,
  KEYS_DIR,
  mediaFile,
  MIME,
  TRAINING_DIR,
} from "../src/lib/trainingStore";

const TABLES = [
  { column: "body", name: "op_training_docs" },
  { column: "body", name: "op_training_keys" },
  { column: "sha256", name: "op_training_media" },
] as const;

const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false
  );

const list = async (dir: string, sub: string) =>
  (await readdir(path.join(dir, sub)).catch(() => [] as string[]))
    .filter((n) => !n.startsWith("."))
    .sort()
    .map((n) => `${sub}/${n}`);

const readText = async (file: string) => {
  const raw = await readFile(file);
  const text = raw.toString("utf8");
  if (!Buffer.from(text).equals(raw)) throw new Error(`${file}: not UTF-8`);
  JSON.parse(text); // throws on a broken file before anything is written
  return text;
};

// what a directory holds: per table, path → the column's value
const readSource = async (dir: string, keysDir: string) => {
  const docs = new Map<string, string>();
  const keys = new Map<string, string>();
  const media = new Map<string, string>();
  const index = (await exists(path.join(dir, "index.json")))
    ? ["index.json"]
    : [];
  for (const rel of [...index, ...(await list(dir, "courses"))]) {
    if (!isDocPath(rel)) throw new Error(`${rel}: not a course file name`);
    docs.set(rel, await readText(path.join(dir, rel)));
  }
  for (const rel of KEY_FILES) {
    const file = path.join(keysDir, rel);
    if (await exists(file)) keys.set(rel, await readText(file));
  }
  for (const rel of [
    ...(await list(dir, "assets")),
    ...(await list(dir, "guides")),
  ]) {
    if (!isMediaPath(rel) || !MIME[path.extname(rel).toLowerCase()]) {
      throw new Error(`${rel}: unsupported file type`);
    }
    const bytes = await readFile(path.join(dir, rel));
    if (
      bytes.subarray(0, 40).toString().startsWith("version https://git-lfs")
    ) {
      throw new Error(
        `${rel} is a Git LFS pointer: run \`git lfs pull\` first`
      );
    }
    media.set(rel, sha256(bytes));
  }
  if (!docs.size && !media.size) throw new Error(`no course content in ${dir}`);
  return [docs, keys, media];
};

const readStore = () =>
  Promise.all(
    TABLES.map(async ({ column, name }) => {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT path, ${column} AS v FROM ${name} ORDER BY path`
      );
      return new Map(rows.map((r) => [r.path as string, r.v as string]));
    })
  );

// course entries a new index.json or answer key would drop
const dropped = (rel: string, before: string, after: string) => {
  const courses = (text: string): string[] => {
    const json = JSON.parse(text);
    return rel === "index.json"
      ? (json.courses ?? []).map((c: { slug: string }) => c.slug)
      : Object.keys(json);
  };
  if (rel.startsWith("courses/")) return [];
  const kept = new Set(courses(after));
  return courses(before)
    .filter((slug) => !kept.has(slug))
    .map((slug) => `${slug} from ${rel}`);
};

const importContent = async (
  dir: string,
  keysDir: string,
  dryRun: boolean,
  remove: boolean
) => {
  const source = await readSource(dir, keysDir);
  const store = await readStore();
  const writes: [number, string, string][] = [];
  const deletes: [number, string][] = [];
  const lost: string[] = [];
  let same = 0;
  for (const [t] of TABLES.entries()) {
    for (const [rel, value] of source[t]) {
      const old = store[t].get(rel);
      // a loaded record whose bytes are gone (new box, lost volume)
      const restore = t === 2 && !(await exists(mediaFile(value, rel)));
      if (old === value && !restore) {
        same++;
        continue;
      }
      if (old !== undefined && t < 2) lost.push(...dropped(rel, old, value));
      console.log(`${old === undefined ? "add    " : "change "} ${rel}`);
      writes.push([t, rel, value]);
    }
    for (const rel of store[t].keys()) {
      if (source[t].has(rel)) continue;
      console.log(`${remove ? "delete " : "keep   "} ${rel} (not in ${dir})`);
      if (remove) deletes.push([t, rel]);
    }
  }
  if (lost.length && !remove) {
    throw new Error(
      `this would drop ${lost.join(", ")}. Nothing written; pass --delete if that is meant.`
    );
  }
  console.log(
    `${writes.length} to write, ${deletes.length} to delete, ${same} unchanged`
  );
  if (dryRun) return console.log("dry run: nothing written");

  // bytes first: a record never points at a file that isn't there
  for (const [t, rel, value] of writes) {
    if (t !== 2) continue;
    const target = mediaFile(value, rel);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(path.join(dir, rel), `${target}.tmp`);
    await rename(`${target}.tmp`, target);
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const [t, rel, value] of writes) {
      const { column, name } = TABLES[t];
      await conn.query(
        `INSERT INTO ${name} (path, ${column}, changed_by) VALUES (?, ?, NULL)
         ON DUPLICATE KEY UPDATE ${column} = VALUES(${column}), changed_by = NULL`,
        [rel, value]
      );
    }
    for (const [t, rel] of deletes) {
      await conn.query(`DELETE FROM ${TABLES[t].name} WHERE path = ?`, [rel]);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

const exportContent = async (dir: string) => {
  const out = path.resolve(dir);
  if (`${out}/`.startsWith(`${path.resolve("public")}/`)) {
    // the export holds the answer keys, and public/ is served to anyone
    throw new Error("export somewhere outside public/");
  }
  const [docs, keys, media] = await readStore();
  if (!docs.size && !media.size) throw new Error("the store is empty");
  const write = async (rel: string, put: (file: string) => Promise<void>) => {
    const file = path.join(out, rel);
    await mkdir(path.dirname(file), { recursive: true });
    await put(file);
  };
  for (const [rel, body] of [...docs, ...keys]) {
    await write(rel, (file) => writeFile(file, body));
  }
  for (const [rel, hash] of media) {
    await write(rel, (file) => copyFile(mediaFile(hash, rel), file));
  }
  console.log(`exported ${docs.size + keys.size + media.size} files to ${out}`);
};

const main = async () => {
  const [command, ...rest] = process.argv.slice(2);
  const flags = rest.filter((a) => a.startsWith("--"));
  const dir = rest.find((a) => !a.startsWith("--"));
  const unknown = flags.filter((f) => f !== "--dry-run" && f !== "--delete");
  if (unknown.length) throw new Error(`unknown option ${unknown.join(" ")}`);
  if (command === "import") {
    await importContent(
      dir ?? TRAINING_DIR,
      dir ?? KEYS_DIR,
      flags.includes("--dry-run"),
      flags.includes("--delete")
    );
  } else if (command === "export" && dir && !flags.length) {
    await exportContent(dir);
  } else {
    throw new Error(
      "usage: training:import [dir] [--dry-run] [--delete] | training:export <dir>"
    );
  }
};

main()
  .catch((err) => {
    console.error((err as Error).message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
