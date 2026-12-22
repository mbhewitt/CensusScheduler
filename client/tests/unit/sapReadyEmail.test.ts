import assert from "node:assert/strict";
import { test } from "node:test";

import { sendSapReadyEmail } from "../../src/lib/sapReadyEmail";

type Queued = Parameters<Parameters<typeof sendSapReadyEmail>[1]>[0];

const run = async (setting: string | undefined) => {
  if (setting === undefined) delete process.env.SAP_READY_EMAIL;
  else process.env.SAP_READY_EMAIL = setting;
  const sent: Queued[] = [];
  const pool = {
    query: async (sql: string) =>
      sql.includes("op_volunteers")
        ? [[{ email: "sap@test.local", playa_name: "Sparky" }]]
        : [[]],
  };
  await sendSapReadyEmail(
    pool as unknown as Parameters<typeof sendSapReadyEmail>[0],
    async (args: Queued) => {
      sent.push(args);
      return { id: 1 };
    },
    9_000_001,
    "2027-08-24"
  );
  return sent;
};

test("off by default", async () => {
  assert.deepEqual(await run(undefined), []);
  assert.deepEqual(await run("0"), []);
});

test("switched on: date and download page", async () => {
  const [mail] = await run("1");
  assert.equal(mail.category, "sap-ready");
  assert.equal(mail.recipientShiftboardId, 9_000_001);
  assert.match(mail.bodyText, /valid on or after Tue, Aug 24/);
  assert.match(mail.bodyText, /\/volunteers\/9000001\/info/);
  delete process.env.SAP_READY_EMAIL;
});
