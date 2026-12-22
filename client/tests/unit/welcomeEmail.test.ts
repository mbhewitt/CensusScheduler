import assert from "node:assert/strict";
import { test } from "node:test";

import { sendWelcomeEmail } from "../../src/lib/welcomeEmail";

type Queued = Parameters<Parameters<typeof sendWelcomeEmail>[1]>[0];

// answers the three reads the helper makes
const run = async ({ already = false, off = 0 }) => {
  const sent: Queued[] = [];
  const pool = {
    query: async (sql: string) => {
      if (sql.includes("op_email_queue")) return [already ? [{}] : []];
      if (sql.includes("op_dates")) return [[{ off_season: off, next_year: 2027 }]];
      return [[]];
    },
  };
  await sendWelcomeEmail(
    pool as unknown as Parameters<typeof sendWelcomeEmail>[0],
    async (args: Queued) => {
      sent.push(args);
      return { id: 1 };
    },
    { email: "new@test.local", name: "Sparky", shiftboardId: 9_000_001 }
  );
  return sent;
};

test("in season: one welcome, with the unsubscribe footer added", async () => {
  const [mail] = await run({ off: 0 });
  assert.equal(mail.category, "welcome");
  assert.equal(mail.recipientShiftboardId, 9_000_001);
  assert.match(mail.bodyText, /Hi Sparky, and welcome/);
});

test("off-season: the off-season text, with its own unsubscribe link", async () => {
  const [mail] = await run({ off: 1 });
  assert.equal(mail.category, "offseason-welcome");
  assert.equal(mail.recipientShiftboardId, undefined);
  assert.match(mail.bodyText, /2027 shifts open up in June/);
  assert.match(mail.bodyText, /\/unsubscribe/);
});

test("already welcomed this year: nothing", async () => {
  assert.deepEqual(await run({ already: true }), []);
});
