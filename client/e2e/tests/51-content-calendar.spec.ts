import { expect, request, test } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { SHIFT_VOLUNTEER } from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #850 content calendar; #469 checklist items hidden until release
const ADMIN = 1; // builtin Admin
const YEAR = 2090;
const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });
const clean = () =>
  getPool().query("DELETE FROM op_content_calendar WHERE year IN (?, ?)", [
    YEAR,
    YEAR + 1,
  ]);

test.describe("Content calendar (#850)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await clean();
  });
  test.afterAll(async () => {
    await clean();
    await cleanupAllTestData();
    await closePool();
  });

  test("editors manage entries, copy a year; a release hides its checklist item", async () => {
    const volunteer = await as(SHIFT_VOLUNTEER.shiftboardId);
    const admin = await as(ADMIN);
    const list = async (year = YEAR) =>
      (await (await admin.get(`/api/content-calendar?year=${year}`)).json())
        .entries;
    const hidden = async () =>
      (await volunteer.get("/api/content-calendar?hidden=1")).json();

    expect(
      (await volunteer.get(`/api/content-calendar?year=${YEAR}`)).status()
    ).toBe(403);
    expect(
      (
        await admin.post("/api/content-calendar", {
          data: JSON.stringify({ link: "no slash", title: "x", year: YEAR }),
        })
      ).status()
    ).toBe(400);

    const add = await admin.post("/api/content-calendar", {
      data: JSON.stringify({
        checklistItem: "e2e-item",
        link: "/training",
        releaseAt: `${YEAR}-07-01 09:00`,
        title: "E2E training pages",
        updateBy: `${YEAR}-06-24`,
        year: YEAR,
      }),
    });
    expect(add.status()).toBe(201);
    const { entryId } = await add.json();
    expect(await hidden()).toContain("e2e-item");

    await admin.patch(`/api/content-calendar?id=${entryId}`, {
      data: JSON.stringify({ releaseAt: null, status: "review" }),
    });
    expect(await hidden()).not.toContain("e2e-item");
    expect((await list())[0]).toMatchObject({ entryId, status: "review" });

    // copy forward: same weekday a year on, status back to "to do"; twice adds none
    const copy = () =>
      admin.post("/api/content-calendar", {
        data: JSON.stringify({ rollover: YEAR }),
      });
    expect(await (await copy()).json()).toEqual({ copied: 1 });
    expect(await (await copy()).json()).toEqual({ copied: 0 });
    const [next] = await list(YEAR + 1);
    expect(next).toMatchObject({
      status: "todo",
      title: "E2E training pages",
      updateBy: `${YEAR + 1}-06-23`,
    });

    expect(
      (await admin.delete(`/api/content-calendar?id=${entryId}`)).status()
    ).toBe(200);
    expect(await list()).toEqual([]);
  });
});
