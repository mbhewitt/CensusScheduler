import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import mysql from "mysql2/promise";

// #625: the #app-activity message names who made a change. Runs the real script
// (dry run) against the test database; nothing is posted anywhere.
const BASE = 9_625_000;
const VOLUNTEER = BASE + 1;
const ADMIN = BASE + 2;

test(
  "activity digest names the actor only when it is somebody else",
  { skip: !process.env.TEST_MYSQL_HOST },
  async () => {
    const db = await mysql.createConnection({
      database: process.env.TEST_MYSQL_DATABASE,
      host: process.env.TEST_MYSQL_HOST,
      password: process.env.TEST_MYSQL_PASSWORD,
      port: Number(process.env.TEST_MYSQL_PORT ?? 3306),
      user: process.env.TEST_MYSQL_USER,
    });
    const clear = async () => {
      for (const [table, column] of [
        ["op_volunteer_shifts", "shiftboard_id"],
        ["op_volunteers", "shiftboard_id"],
        ["op_shift_time_position", "time_position_id"],
        ["op_shift_times", "shift_times_id"],
        ["op_shift_name", "shift_name_id"],
        ["op_position_type", "position_type_id"],
        ["op_shift_category", "shift_category_id"],
      ]) {
        await db.query(`DELETE FROM ${table} WHERE ${column} BETWEEN ? AND ?`, [
          BASE,
          BASE + 99,
        ]);
      }
    };

    try {
      await clear();
      // only this test's events: other test files write to the same database
      const [[{ since }]] = await db.query<mysql.RowDataPacket[]>(
        "SELECT DATE_FORMAT(NOW() - INTERVAL 2 SECOND, '%Y-%m-%d %H:%i:%s') AS since"
      );
      await db.query(
        `INSERT INTO op_volunteers
           (shiftboard_id, playa_name, world_name, create_volunteer, changed_by)
         VALUES (?, 'Digest Volunteer', 'V', 1, ?),
                (?, 'Digest Admin', 'A', 1, ?)`,
        [VOLUNTEER, VOLUNTEER, ADMIN, ADMIN]
      );
      await db.query(
        `INSERT INTO op_shift_category
           (shift_category_id, shift_category, department, create_category)
         VALUES (?, 'Digest', 'Digest', 1)`,
        [BASE]
      );
      await db.query(
        `INSERT INTO op_position_type (position_type_id, position, create_position)
         VALUES (?, 'Digest Position', 1)`,
        [BASE]
      );
      await db.query(
        `INSERT INTO op_shift_name
           (shift_name_id, shift_name, shift_category_id, create_shift)
         VALUES (?, 'Digest Shift', ?, 1)`,
        [BASE, BASE]
      );
      for (const n of [0, 1]) {
        await db.query(
          `INSERT INTO op_shift_times
             (shift_times_id, shift_name_id, start_time, end_time, add_shift_time)
           VALUES (?, ?, ?, ?, 1)`,
          [BASE + n, BASE, `2030-08-0${n + 1} 10:00`, `2030-08-0${n + 1} 12:00`]
        );
        await db.query(
          `INSERT INTO op_shift_time_position
             (time_position_id, shift_times_id, position_type_id, slots, add_time_position)
           VALUES (?, ?, ?, 5, 1)`,
          [BASE + n, BASE + n, BASE]
        );
      }
      // signed up by an admin; then the volunteer's own change must not
      // take the credit (the actor is read from the version that signed up)
      await db.query(
        `INSERT INTO op_volunteer_shifts
           (shiftboard_id, time_position_id, add_shift, signed_up_at, changed_by)
         VALUES (?, ?, 1, NOW(), ?), (?, ?, 1, NOW(), ?)`,
        [VOLUNTEER, BASE, ADMIN, VOLUNTEER, BASE + 1, VOLUNTEER]
      );
      await db.query(
        `UPDATE op_volunteer_shifts SET checked_in = 1, changed_by = ?
          WHERE shiftboard_id = ? AND time_position_id = ?`,
        [VOLUNTEER, VOLUNTEER, BASE]
      );

      const dir = mkdtempSync(path.join(tmpdir(), "digest-"));
      writeFileSync(path.join(dir, ".census_activity_state"), `0\n${since}\n`);
      const run = () =>
        execFileSync("bash", ["../etl/census_activity_digest.sh"], {
          encoding: "utf8",
          env: {
            ...process.env,
            CENSUS_ACTIVITY_DIR: dir,
            CENSUS_SQL_CMD: "node tests/db/mysql-batch.mjs",
            DRY_RUN: "1",
          },
        });

      const message = run();
      assert.match(
        message,
        /• Digest Volunteer → Digest Shift on 2030-08-01 \(added by Digest Admin\)/
      );
      assert.match(
        message,
        /• Digest Volunteer → Digest Shift on 2030-08-02\n/
      );

      await db.query(
        `UPDATE op_volunteer_shifts
            SET remove_shift = true, removed_at = NOW(), changed_by = ?
          WHERE shiftboard_id = ? AND time_position_id = ?`,
        [ADMIN, VOLUNTEER, BASE + 1]
      );
      assert.match(
        run(),
        /• Digest Admin removed Digest Volunteer from Digest Shift on 2030-08-02/
      );
    } finally {
      await clear();
      await db.end();
    }
  }
);
