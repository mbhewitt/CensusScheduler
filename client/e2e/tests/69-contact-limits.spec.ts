import { expect, test, type APIRequestContext } from "@playwright/test";

import { closePool, getPool } from "../helpers/db";

// #852: the contact form refuses an empty or oversized message and limits
// repeats per sender address and per network address

const clean = () =>
  getPool().query("DELETE FROM op_messages WHERE email LIKE 'e2e-limit%'");

const send = async (
  request: APIRequestContext,
  ip: string,
  fields: Record<string, unknown>
) =>
  (
    await request.post("/api/contact", {
      data: JSON.stringify({
        email: "e2e-limit@test.local",
        isReplyWanted: false,
        message: "Hello",
        name: "E2E Limit",
        // a label with no mail target: nothing is queued
        to: "Send me a reminder",
        ...fields,
      }),
      headers: { "x-real-ip": ip },
    })
  ).status();

test.describe("contact form limits", () => {
  test.beforeAll(clean);
  test.afterAll(async () => {
    await clean();
    await closePool();
  });

  test("empty, oversized and unreadable bodies are refused", async ({
    request,
  }) => {
    for (const fields of [
      { message: "  " },
      { message: "x".repeat(5001) },
      { email: "" },
      { name: ["a"] },
    ]) {
      expect(await send(request, "192.0.2.1", fields)).toBe(400);
    }
    const res = await request.post("/api/contact", { data: "not json" });
    expect(res.status()).toBe(400);
  });

  test("five an hour per sender, twenty per network address", async ({
    request,
  }) => {
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      statuses.push(await send(request, "192.0.2.2", {}));
    }
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
    // the same sender from elsewhere is still over
    expect(await send(request, "192.0.2.3", {})).toBe(429);

    // 15 more senders bring the first network address to twenty
    for (let i = 0; i < 15; i++) {
      const email = `e2e-limit-${i}@test.local`;
      expect(await send(request, "192.0.2.2", { email })).toBe(201);
    }
    const email = "e2e-limit-last@test.local";
    expect(await send(request, "192.0.2.2", { email })).toBe(429);
    expect(await send(request, "192.0.2.4", { email })).toBe(201);
  });
});
