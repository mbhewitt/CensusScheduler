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

// #765: earlier notes about the people on a roster, for those who may read
// their reviews. Synthetic text only.
const S = FUTURE_SHIFT;
const OTHER_TYPE = CURRENT_SHIFT;
const EARLIER = IDS.testShiftTime + 50; // same shift type as S
const LED = IDS.testShiftTime + 51; // same type; the worker was its lead
const WORK_SLOT = IDS.testTimePosition + 50; // non-lead position on S
const EARLIER_WORK = IDS.testTimePosition + 51;
const LED_LEAD = IDS.testTimePosition + 52;
const LEAD = makeTestVolunteer({
  playaName: "E2E Lead Ann",
  shiftboardId: IDS.volunteer1,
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
const add = async (
  who: number,
  timeId: number,
  about: number,
  note: string,
  kind = "general"
) =>
  (await as(who)).post(`/api/shifts/${timeId}/notes`, {
    data: JSON.stringify({
      clientKey: `e2e-${note.replace(/\W/g, "")}`.slice(0, 60),
      kind,
      note,
      shiftboardId: about,
    }),
  });
// what `viewer` sees about `about` on shift S
const seen = async (viewer: number, about = WORKER.shiftboardId) => {
  const res = await (await as(viewer)).get(
    `/api/shifts/${S.shiftTimesId}/volunteers`
  );
  expect(res.status()).toBe(200);
  const row = (await res.json()).volunteerList.find(
    (v: { shiftboardId: number }) => v.shiftboardId === about
  );
  return row.personNotes.map((n: { note: string }) => n.note).sort();
};

test.describe("Notes on the roster (#765)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [LEAD, COORD, WORKER]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(COORD.shiftboardId, ROLE_VC_ID);
    await insertFullShift(S);
    await insertFullShift(OTHER_TYPE); // supplies the non-lead position type
    await db.query(
      "UPDATE op_position_type SET `lead` = 1 WHERE position_type_id = ?",
      [S.positionTypeId]
    );
    await db.query(
      `INSERT INTO op_shift_times (shift_times_id, shift_name_id, start_time, end_time, remove_shift_time, add_shift_time)
       VALUES (?, ?, '2025-08-28 10:00', '2025-08-28 14:00', 0, 1),
              (?, ?, '2025-08-27 10:00', '2025-08-27 14:00', 0, 1)`,
      [EARLIER, S.shiftNameId, LED, S.shiftNameId]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 5, 0, 1), (?, ?, ?, 5, 0, 1), (?, ?, ?, 5, 0, 1)`,
      [
        WORK_SLOT,
        S.shiftTimesId,
        OTHER_TYPE.positionTypeId,
        EARLIER_WORK,
        EARLIER,
        OTHER_TYPE.positionTypeId,
        LED_LEAD,
        LED,
        S.positionTypeId,
      ]
    );
    await insertVolunteerShift(LEAD.shiftboardId, S.timePositionId);
    await insertVolunteerShift(WORKER.shiftboardId, WORK_SLOT);
    await insertVolunteerShift(WORKER.shiftboardId, EARLIER_WORK);
    await insertVolunteerShift(WORKER.shiftboardId, LED_LEAD);
    await insertVolunteerShift(
      WORKER.shiftboardId,
      OTHER_TYPE.timePositionId
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("who may write a note about someone", async () => {
    // the lead, about a non-lead on their shift
    expect(
      (
        await add(
          LEAD.shiftboardId,
          S.shiftTimesId,
          WORKER.shiftboardId,
          "synthetic: no heavy lifting",
          "accommodation"
        )
      ).status()
    ).toBe(200);
    for (const [who, about] of [
      [LEAD.shiftboardId, LEAD.shiftboardId], // oneself
      [COORD.shiftboardId, COORD.shiftboardId], // oneself, coordinator too
      [WORKER.shiftboardId, LEAD.shiftboardId], // not a lead
    ]) {
      const res = await add(who, S.shiftTimesId, about, "synthetic: refused");
      expect(res.status()).toBe(403);
    }
    // someone who is not on the shift
    const gone = await add(
      COORD.shiftboardId,
      S.shiftTimesId,
      IDS.volunteer2,
      "synthetic: not here"
    );
    expect(gone.status()).toBe(404);
    // a shift-note kind is not a person-note kind
    const kind = await add(
      LEAD.shiftboardId,
      S.shiftTimesId,
      WORKER.shiftboardId,
      "synthetic: wrong kind",
      "next_shift"
    );
    expect(kind.status()).toBe(400);
  });

  test("a lead reads this shift type's notes; a coordinator all", async () => {
    for (const [timeId, note] of [
      [EARLIER, "synthetic: great on the tarp line"],
      [OTHER_TYPE.shiftTimesId, "synthetic: from another shift type"],
      [LED, "synthetic: written when they were lead"],
    ] as const) {
      const res = await add(
        COORD.shiftboardId,
        timeId,
        WORKER.shiftboardId,
        note,
        "skill"
      );
      expect(res.status()).toBe(200);
    }
    expect(await seen(LEAD.shiftboardId)).toEqual([
      "synthetic: great on the tarp line",
      "synthetic: no heavy lifting",
    ]);
    expect(await seen(COORD.shiftboardId)).toEqual([
      "synthetic: from another shift type",
      "synthetic: great on the tarp line",
      "synthetic: no heavy lifting",
      "synthetic: written when they were lead",
    ]);
    // never your own, and not through the shift-note lists
    expect(await seen(WORKER.shiftboardId)).toEqual([]);
    const coord = await as(COORD.shiftboardId);
    for (const url of [
      "/api/notes",
      `/api/shifts/${S.shiftTimesId}/notes`,
    ]) {
      const body = JSON.stringify(await (await coord.get(url)).json());
      expect(body).not.toContain("heavy lifting");
    }
  });

  test("safety notes follow the person to other shift types", async () => {
    for (const [kind, note] of [
      ["safety", "synthetic: allergic to bee stings"],
      ["skill", "synthetic: knows the radios"],
    ]) {
      const res = await add(
        COORD.shiftboardId,
        OTHER_TYPE.shiftTimesId,
        WORKER.shiftboardId,
        note,
        kind
      );
      expect(res.status()).toBe(200);
    }
    const lead = await seen(LEAD.shiftboardId);
    expect(lead).toContain("synthetic: allergic to bee stings");
    expect(lead).not.toContain("synthetic: knows the radios");
  });

  test("the lead sees who has notes, and reads them after a tap", async ({
    page,
  }) => {
    await page.setViewportSize({ height: 768, width: 1024 }); // the tablet
    await signInAs(page, LEAD);
    await page.goto(`/shifts/${S.shiftTimesId}/volunteers`);
    const digest = page.getByRole("button", {
      name: "Notes to read for 1 volunteer",
    });
    await expect(digest).toBeVisible();
    // nothing sensitive on the roster itself
    await expect(page.getByText("no heavy lifting")).toHaveCount(0);

    await digest.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("synthetic: no heavy lifting")).toBeVisible();
    await expect(dialog.getByText("Accommodation")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    const row = page.getByRole("row").filter({ hasText: WORKER.playaName });
    await row.getByRole("button", { name: "Notes (3)" }).click();
    await dialog.getByRole("button", { name: "Preference" }).click();
    await dialog
      .getByLabel("New note about this volunteer")
      .fill("synthetic: prefers mornings");
    await dialog.getByRole("button", { name: "Add note" }).click();
    await expect(dialog.getByText("synthetic: prefers mornings")).toBeVisible();
    await expect(
      dialog.getByText(/Written by E2E Lead Ann, /).first()
    ).toBeVisible();
  });
});
