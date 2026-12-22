import { strict as assert } from "node:assert";
import { test } from "node:test";

import mysql, { type RowDataPacket } from "mysql2/promise";

import { claimNextDue, reclaimStuck } from "../../lib/mail/queue";

// #602, against the real table: claim, crash, reclaim
const CATEGORY = "stuck-unit";

test(
  "a row orphaned in sending is queued again after the timeout, not before",
  { skip: !process.env.TEST_MYSQL_HOST },
  async () => {
    const pool = mysql.createPool({
      database: process.env.TEST_MYSQL_DATABASE,
      host: process.env.TEST_MYSQL_HOST,
      password: process.env.TEST_MYSQL_PASSWORD,
      port: Number(process.env.TEST_MYSQL_PORT ?? 3306),
      user: process.env.TEST_MYSQL_USER,
    });
    const clear = () =>
      pool.query("DELETE FROM op_email_queue WHERE category = ?", [CATEGORY]);
    const state = async () => {
      const [[row]] = await pool.query<RowDataPacket[]>(
        "SELECT state, attempts FROM op_email_queue WHERE category = ?",
        [CATEGORY]
      );
      return `${row.state} ${row.attempts}`;
    };
    try {
      await clear();
      // queued long ago (so this claim takes it first): the age that counts
      // is the time since the claim
      await pool.query(
        `INSERT INTO op_email_queue
           (\`to\`, reply_to, \`from\`, subject, body_text, category,
            next_attempt_at)
         VALUES ('a@test.local', 'b@test.local', 'c@test.local', 's', 'b', ?,
           '2000-01-01')`,
        [CATEGORY]
      );
      await claimNextDue(pool);
      await reclaimStuck(pool, 10);
      assert.equal(await state(), "sending 0");

      await pool.query(
        `UPDATE op_email_queue
            SET next_attempt_at = DATE_SUB(NOW(), INTERVAL 11 MINUTE)
          WHERE category = ?`,
        [CATEGORY]
      );
      await reclaimStuck(pool, 10);
      assert.equal(await state(), "queued 1");
    } finally {
      await clear();
      await pool.end();
    }
  }
);
