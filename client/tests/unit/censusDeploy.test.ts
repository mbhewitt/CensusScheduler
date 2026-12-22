import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const SCRIPT = new URL("../../../census-deploy.sh", import.meta.url).pathname;

// An origin, a box's clone of it holding the script, and a fake sudo that only
// records what docker would have been asked to do.
const setUp = () => {
  const root = mkdtempSync(join(tmpdir(), "census-deploy-"));
  const git = (dir: string, ...args: string[]) =>
    execFileSync(
      "git",
      ["-c", "user.email=t@test.local", "-c", "user.name=t", ...args],
      { cwd: join(root, dir), stdio: "pipe" }
    ).toString();
  const commit = (text: string, ...extra: string[]) => {
    writeFileSync(join(root, "origin", "app.txt"), text);
    git("origin", "add", "app.txt");
    git("origin", "commit", "-q", "-m", text, ...extra);
  };

  mkdirSync(join(root, "origin", "migrations"), { recursive: true });
  git("origin", "init", "-q", "-b", "main");
  writeFileSync(join(root, "origin", "migrations", "001.sql"), "SELECT 1;\n");
  git("origin", "add", "migrations");
  commit("one");
  git(".", "clone", "-q", "origin", "box");
  copyFileSync(SCRIPT, join(root, "box", "census-deploy.sh"));

  mkdirSync(join(root, "bin"));
  writeFileSync(
    join(root, "bin", "sudo"),
    `#!/bin/sh\necho "$@" >> "${root}/sudo.log"\n# read stdin like docker exec -i, or the writer dies of a broken pipe\ncat > /dev/null\n`
  );
  chmodSync(join(root, "bin", "sudo"), 0o755);

  const deploy = () =>
    spawnSync("bash", [join(root, "box", "census-deploy.sh")], {
      encoding: "utf8",
      env: {
        ...process.env,
        CENSUS_DEPLOY_LOCK: join(root, "lock"),
        KEEP_DB: "1",
        PATH: `${join(root, "bin")}:${process.env.PATH}`,
      },
    });
  return { commit, deploy, root };
};

test("census-deploy.sh rebuilds after a normal pull", () => {
  const { commit, deploy, root } = setUp();
  commit("two");
  const run = deploy();
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(readFileSync(join(root, "sudo.log"), "utf8"), /compose.*build/);
  rmSync(root, { force: true, recursive: true });
});

test("census-deploy.sh stops when the pull cannot fast-forward", () => {
  const { commit, deploy, root } = setUp();
  // origin/main no longer descends from what the box has
  commit("other", "--amend");
  const run = deploy();
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /ERROR: box: cannot fast-forward main/);
  assert.ok(!existsSync(join(root, "sudo.log")), "nothing was rebuilt");
  assert.equal(readFileSync(join(root, "box", "app.txt"), "utf8"), "one");
  rmSync(root, { force: true, recursive: true });
});
