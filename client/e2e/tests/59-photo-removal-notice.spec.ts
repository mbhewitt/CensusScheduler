import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";
import sharp from "sharp";

import { makeTestVolunteer } from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #1063 item 2: a removal request reaches the people who decide on it.
const ROLE_CONTENT_EDITOR_ID = 2000047;
const person = (n: number, name: string) =>
  makeTestVolunteer({
    shiftboardId: 9_001_070 + n,
    playaName: `E2E ${name}`,
    worldName: `${name} Tester`,
    email: `e2e-removal-${name.toLowerCase()}@test.local`,
    passcode: `107${n}`,
  });
const curator = person(1, "Curator");
const owner = person(2, "Owner");
const viewer = person(3, "Viewer");
const as = (v: { shiftboardId: number }) => ({
  cookie: buildSessionCookieHeader(v.shiftboardId),
});
const notices = async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    "SELECT `to`, subject, body_text FROM op_email_queue WHERE category = 'photo-removal'"
  );
  return rows;
};

test.describe("Photo removal requests (#1063)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await getPool().execute(
      "DELETE FROM op_email_queue WHERE category = 'photo-removal'"
    );
    for (const v of [curator, owner, viewer]) await insertVolunteer(v);
    await assignRole(curator.shiftboardId, ROLE_CONTENT_EDITOR_ID);
  });
  test.afterAll(async () => {
    await getPool().execute(
      "DELETE FROM op_email_queue WHERE category = 'photo-removal'"
    );
    await cleanupAllTestData();
    await closePool();
  });

  test("the curators are told once, without the requester's words", async ({
    request,
  }) => {
    const res = await request.post("/api/photos", {
      headers: as(owner),
      multipart: {
        consent: "yes",
        credit: "playa",
        file: {
          buffer: await sharp({
            create: {
              background: "#963",
              channels: 3,
              height: 40,
              width: 60,
            },
          })
            .jpeg()
            .toBuffer(),
          mimeType: "image/jpeg",
          name: "made-up.jpg",
        },
        year: "2026",
      },
    });
    expect(res.status()).toBe(201);
    const { id } = await res.json();
    const patch = (who: typeof owner, data: object) =>
      request.patch(`/api/photos/${id}`, { data, headers: as(who) });
    expect((await patch(curator, { visible: true })).status()).toBe(200);

    const ask = () => patch(viewer, { removal: { note: "secret reason" } });
    expect((await ask()).status()).toBe(200);
    const sent = await notices();
    expect(sent.map((r) => r.to)).toContain(curator.email);
    expect(sent.map((r) => r.to)).not.toContain(viewer.email);
    expect(sent[0].subject).toContain(String(id));
    expect(sent[0].body_text).toContain("/photos");
    expect(sent[0].body_text).not.toContain("secret reason");

    // asking again while it waits does not mail them again
    await ask();
    expect((await notices()).length).toBe(sent.length);
  });
});
