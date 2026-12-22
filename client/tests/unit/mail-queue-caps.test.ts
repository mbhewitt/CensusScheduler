import { strict as assert } from "node:assert";
import { test } from "node:test";

import mysql from "mysql2/promise";

import { claimNextDue, recentSentCount } from "../../lib/mail/queue";

// #601, against the real table: which rows count as test sends
const CATEGORY = "caps-unit";

test(
  "test categories are counted and claimed apart from real mail",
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
      pool.query("DELETE FROM op_email_queue WHERE category LIKE ?", [
        `${CATEGORY}%`,
      ]);
    const add = (category: string, state: string) =>
      pool.query(
        `INSERT INTO op_email_queue
           (\`to\`, reply_to, \`from\`, subject, body_text, category, state,
            sent_at)
         VALUES ('a@test.local', 'b@test.local', 'c@test.local', 's', 'b',
           ?, ?, IF(? = 'sent', NOW(), NULL))`,
        [category, state, state]
      );
    const counts = async () => ({
      any: await recentSentCount(pool, 3600),
      real: await recentSentCount(pool, 3600, "real"),
      test: await recentSentCount(pool, 3600, "test"),
    });
    try {
      await clear();
      const before = await counts();
      await add(CATEGORY, "sent");
      await add(`${CATEGORY}-test`, "sent");
      const after = await counts();
      assert.equal(after.any - before.any, 2);
      assert.equal(after.real - before.real, 1);
      assert.equal(after.test - before.test, 1);

      // the real row is queued first, yet a "test" claim passes over it
      // (only "test" claims here: other test files share the queue)
      await add(CATEGORY, "queued");
      await add(`${CATEGORY}-test`, "queued");
      assert.equal(
        (await claimNextDue(pool, "test"))?.category,
        `${CATEGORY}-test`
      );
      assert.equal((await claimNextDue(pool, "test")) ?? null, null);
    } finally {
      await clear();
      await pool.end();
    }
  }
);
