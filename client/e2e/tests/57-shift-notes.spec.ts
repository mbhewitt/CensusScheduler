import { expect, request, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  CURRENT_SHIFT,
  FUTURE_SHIFT,
  IDS,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #744: shift-level notes: append-only, attributed, leads and coordinators
// only, carried to the next shift of the same type. Synthetic text only.
const S = FUTURE_SHIFT;
const EARLIER = IDS.testShiftTime + 50; // same shift type as S
const EARLIER_LEAD_SLOT = IDS.testTimePosition + 51;
const LEAD = makeTestVolunteer({
  playaName: "E2E Lead Ann",
  shiftboardId: IDS.volunteer1,
});
const EARLY_LEAD = makeTestVolunteer({
  playaName: "E2E Lead Bo",
  shiftboardId: IDS.volunteer2,
});
const COORD = makeTestVolunteer({
  playaName: "E2E Coord",
  shiftboardId: IDS.volunteer3,
});
const WORKER = SHIFT_VOLUNTEER;
const ROLE_VC_ID = 2000052;

const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });
const url = (timeId: number) => `/api/shifts/${timeId}/notes`;
const add = async (
  who: number,
  timeId: number,
  note: string,
  clientKey: string,
  kind = "general"
) =>
  (await as(who)).post(url(timeId), {
    data: JSON.stringify({ clientKey, kind, note }),
  });
const texts = (notes: { note: string }[]) => notes.map((n) => n.note);

test.describe("Shift notes (#744)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [LEAD, EARLY_LEAD, COORD, WORKER]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(COORD.shiftboardId, ROLE_VC_ID);
    await insertFullShift(S); // LEAD's position on this shift type
    await insertFullShift(CURRENT_SHIFT); // another type, a non-lead position
    await db.query(
      "UPDATE op_position_type SET `lead` = 1 WHERE position_type_id = ?",
      [S.positionTypeId]
    );
    await db.query(
      `INSERT INTO op_shift_times (shift_times_id, shift_name_id, start_time, end_time, remove_shift_time, add_shift_time)
       VALUES (?, ?, '2025-08-28 10:00', '2025-08-28 14:00', 0, 1)`,
      [EARLIER, S.shiftNameId]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 5, 0, 1)`,
      [EARLIER_LEAD_SLOT, EARLIER, S.positionTypeId]
    );
    await insertVolunteerShift(LEAD.shiftboardId, S.timePositionId);
    await insertVolunteerShift(EARLY_LEAD.shiftboardId, EARLIER_LEAD_SLOT);
    await insertVolunteerShift(
      WORKER.shiftboardId,
      CURRENT_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a note says who and when, and a retried save lands once", async () => {
    for (let i = 0; i < 2; i++) {
      const res = await add(
        EARLY_LEAD.shiftboardId,
        EARLIER,
        "synthetic: north gate radio is weak",
        "e2e-key-0001",
        "next_shift"
      );
      expect(res.status()).toBe(200);
    }
    const body = await (
      await (await as(EARLY_LEAD.shiftboardId)).get(url(EARLIER))
    ).json();
    expect(texts(body.notes)).toEqual(["synthetic: north gate radio is weak"]);
    expect(body.notes[0].written.by).toBe("E2E Lead Bo");
    expect(body.notes[0].written.at).toMatch(/\d{4}/);
    expect(body.canReviewAll).toBe(false);
  });

  test("nobody can change or delete a note", async () => {
    const api = await as(COORD.shiftboardId);
    for (const method of ["delete", "patch", "put"] as const) {
      expect((await api[method](url(EARLIER))).status()).toBe(405);
    }
  });

  test("the next lead of the same shift type reads it", async () => {
    const api = await as(LEAD.shiftboardId);
    const body = await (await api.get(url(S.shiftTimesId))).json();
    expect(texts(body.notes)).toContain("synthetic: north gate radio is weak");
    // not through a shift they don't lead, even of the same type
    expect((await api.get(url(EARLIER))).status()).toBe(403);
  });

  test("only leads of the shift and coordinators read or write", async () => {
    // a volunteer on a shift but not leading it
    const worker = await as(WORKER.shiftboardId);
    const theirs = url(CURRENT_SHIFT.shiftTimesId);
    expect((await worker.get(theirs)).status()).toBe(403);
    const write = await add(
      WORKER.shiftboardId,
      CURRENT_SHIFT.shiftTimesId,
      "synthetic: should be refused",
      "e2e-key-0002"
    );
    expect(write.status()).toBe(403);
    expect((await worker.get("/api/notes")).status()).toBe(403);
    // a lead reads their shift's notes, not everything
    const lead = await as(LEAD.shiftboardId);
    expect((await lead.get("/api/notes")).status()).toBe(403);
    // signed out
    const anon = await request.newContext({ baseURL: "http://localhost:3000" });
    expect((await anon.get(url(S.shiftTimesId))).status()).toBe(401);
    expect((await anon.get("/api/notes")).status()).toBe(401);
    // the roster tells the page whether to show the box
    for (const [who, may] of [
      [LEAD, true],
      [WORKER, false],
    ] as const) {
      const roster = await (
        await (await as(who.shiftboardId)).get(
          `/api/shifts/${S.shiftTimesId}/volunteers`
        )
      ).json();
      expect(roster.can.viewNotes).toBe(may);
    }
    // a coordinator reads them all, after the fact
    const coord = await as(COORD.shiftboardId);
    const all = await (await coord.get("/api/notes")).json();
    expect(texts(all)).toContain("synthetic: north gate radio is weak");
    expect(texts(all)).not.toContain("synthetic: should be refused");
  });

  test("bad notes are refused", async () => {
    for (const [note, kind, key] of [
      ["", "general", "e2e-key-0003"],
      ["x".repeat(2001), "general", "e2e-key-0004"],
      ["synthetic", "shout", "e2e-key-0005"],
      ["synthetic", "general", ""],
    ]) {
      const res = await add(LEAD.shiftboardId, S.shiftTimesId, note, key, kind);
      expect(res.status()).toBe(400);
    }
    const res = await add(
      COORD.shiftboardId,
      IDS.testShiftTime + 999,
      "synthetic: no such shift",
      "e2e-key-0006"
    );
    expect(res.status()).toBe(404);
  });

  test("a dropped connection never loses the typed note", async ({ page }) => {
    await page.setViewportSize({ height: 768, width: 1024 }); // the tablet
    await signInAs(page, LEAD);
    await page.goto(`/shifts/${S.shiftTimesId}/volunteers`);
    await page.getByRole("button", { name: /Shift notes/ }).click();
    await expect(
      page.getByText("synthetic: north gate radio is weak")
    ).toBeVisible();
    const box = page.getByLabel("Note about this shift");
    await box.fill("synthetic: typed in a dust storm");

    const notes = `**${url(S.shiftTimesId)}`;
    await page.route(notes, (route) =>
      route.request().method() === "POST" ? route.abort() : route.continue()
    );
    await page.getByRole("button", { name: "Add note" }).click();
    // #746: kept to send later, and the box is free for the next one
    const waiting = page.getByText("1 saved on this tablet, not sent yet.");
    await expect(waiting).toBeVisible();
    await expect(box).toHaveValue("");

    // UX-08: never readable in the shared tablet's storage
    expect(
      await page.evaluate(
        () => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)
      )
    ).not.toContain("dust storm");
    // leave the page and come back
    await page.getByRole("link", { name: "Shifts" }).first().click();
    await expect(page).toHaveURL(/\/shifts$/);
    await page.goBack();
    await page.getByRole("button", { name: /Shift notes/ }).click();
    await expect(page.getByText("Not sent yet", { exact: true })).toBeVisible();
    await expect(
      page.getByText("synthetic: typed in a dust storm")
    ).toBeVisible();

    await page.unroute(notes);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(waiting).toHaveCount(0);
    await expect(page.getByText("Not sent yet", { exact: true })).toHaveCount(0);
    await expect(
      page.getByText("synthetic: typed in a dust storm")
    ).toBeVisible();
    await expect(page.getByText(/Written by E2E Lead Ann, /)).toBeVisible();
  });

  test("a coordinator reviews every shift's notes", async ({ page }) => {
    await page.setViewportSize({ height: 768, width: 1024 });
    await signInAs(page, COORD);
    await page.goto("/shift-notes");
    await expect(
      page.getByRole("row").filter({ hasText: "north gate radio" })
    ).toContainText("E2E Lead Bo");
  });

  // #767: the two ways to route a note
  test("flagged notes show up where they are meant to", async ({
    browser,
    page,
  }) => {
    const res = await add(
      LEAD.shiftboardId,
      S.shiftTimesId,
      "synthetic: the lab is out of pencils",
      "e2e-key-0007",
      "coordinators"
    );
    expect(res.status()).toBe(200);

    await page.setViewportSize({ height: 768, width: 1024 });
    await signInAs(page, COORD);
    await page.goto("/shift-notes");
    const flagged = page
      .locator("section")
      .filter({ hasText: "For coordinators (1)" });
    await expect(flagged).toContainText("the lab is out of pencils");
    await expect(flagged).toContainText("Written by E2E Lead Ann");
    await expect(flagged).not.toContainText("north gate radio");

    const context = await browser.newContext();
    const lead = await context.newPage();
    await signInAs(lead, LEAD);
    await lead.goto(`/shifts/${S.shiftTimesId}/volunteers`);
    await expect(
      lead.getByRole("button", { name: /1 left for the next lead/ })
    ).toBeVisible();
    await context.close();
  });
});
