import {
  expect,
  request,
  test,
  type APIRequestContext,
} from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #745: shift checklists, ticked by the lead on the shift and kept per shift
// time for the next lead to see. All people and shifts are made up.
const ADMIN = 1; // builtin SuperAdmin
const LEAD = makeTestVolunteer({
  shiftboardId: 9_007_451,
  playaName: "E2E Lantern",
});
const DRIVER = makeTestVolunteer({
  shiftboardId: 9_007_452,
  playaName: "E2E Wheels",
});
const SAMPLER = makeTestVolunteer({
  shiftboardId: 9_007_453,
  playaName: "E2E Pebble",
});

const EARLIER = 9_007_402;
const LATER = 9_007_403;
const POSITIONS = [
  { name: "E2E Shift Lead", type: 9_007_411, who: LEAD },
  { name: "E2E Driver", type: 9_007_412, who: DRIVER },
  { name: "E2E Sampler", type: 9_007_413, who: SAMPLER },
];
const GATE_STEP = "Decide the interval number";
const DRIVER_STEP = "Unplug the DataBeast from shore power";

const clearContent = () =>
  getPool().execute(
    "DELETE FROM op_content WHERE slug LIKE 'shift.checklist.%'"
  );
const clearTicks = () =>
  getPool().execute(
    "DELETE FROM op_checklist_tick WHERE shift_times_id IN (?, ?)",
    [EARLIER, LATER]
  );

const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });
const read = async (api: APIRequestContext, shift: number) => {
  const res = await api.get(`/api/shifts/${shift}/checklist`);
  expect(res.status()).toBe(200);
  return res.json();
};
const tick = (
  api: APIRequestContext,
  shift: number,
  list: string,
  item: string,
  ticked = true
) =>
  api.put(`/api/shifts/${shift}/checklist`, {
    data: JSON.stringify({ item, list, ticked }),
  });
const step = (body: { lists: unknown[] }, text: string) =>
  JSON.parse(JSON.stringify(body))
    .lists.flatMap(
      (l: { sections: { items: { text: string }[] }[] }) => l.sections
    )
    .flatMap((s: { items: { text: string }[] }) => s.items)
    .find((i: { text: string }) => i.text === text);

test.describe("shift checklists (#745)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clearContent();
    await clearTicks();
    for (const { who } of POSITIONS) {
      await insertVolunteer(who);
      await assignRole(who.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    for (const [time, day] of [
      [EARLIER, "2026-08-30"],
      [LATER, "2026-08-31"],
    ] as const) {
      for (const [n, position] of POSITIONS.entries()) {
        const timePositionId = time * 10 + n;
        await insertFullShift({
          categoryId: 3, // the seeded Gate Sampling category
          categoryName: "Gate Sampling",
          department: "Census",
          shiftNameId: 9_007_401,
          shiftName: "E2E Gate Checklist",
          shiftTimesId: time,
          startTime: `${day} 10:00`,
          endTime: `${day} 14:00`,
          positionTypeId: position.type,
          positionName: position.name,
          timePositionId,
          slots: 2,
        });
        await insertVolunteerShift(position.who.shiftboardId, timePositionId);
      }
    }
    await getPool().execute(
      "UPDATE op_position_type SET `lead` = 1 WHERE position_type_id = ?",
      [POSITIONS[0].type]
    );
  });

  test.afterAll(async () => {
    await clearContent();
    await clearTicks();
    await cleanupAllTestData();
    await closePool();
  });

  test("the lead ticks, the driver gets the driver list, others nothing", async () => {
    const lead = await as(LEAD.shiftboardId);
    const before = await read(lead, EARLIER);
    expect(before.lists.map((l: { key: string }) => l.key)).toEqual([
      "gate-sampling",
      "position-driver",
    ]);
    expect(before.previous).toBeNull();

    const sampler = await as(SAMPLER.shiftboardId);
    expect((await read(sampler, EARLIER)).lists).toEqual([]);
    expect(
      (await tick(sampler, EARLIER, "gate-sampling", GATE_STEP)).status()
    ).toBe(403);

    const driver = await as(DRIVER.shiftboardId);
    expect(
      (await read(driver, EARLIER)).lists.map((l: { key: string }) => l.key)
    ).toEqual(["position-driver"]);
    expect(
      (await tick(driver, EARLIER, "gate-sampling", GATE_STEP)).status()
    ).toBe(403);
    expect(
      (await tick(driver, EARLIER, "position-driver", DRIVER_STEP)).status()
    ).toBe(200);

    expect(
      (await tick(lead, EARLIER, "gate-sampling", GATE_STEP)).status()
    ).toBe(200);
    // ticking it again keeps the name of whoever ticked it first
    const admin = await as(ADMIN);
    await tick(admin, EARLIER, "gate-sampling", GATE_STEP);
    const after = await read(lead, EARLIER);
    expect(step(after, GATE_STEP)).toMatchObject({
      by: "E2E Lantern",
      ticked: true,
    });
    expect(step(after, DRIVER_STEP)).toMatchObject({
      by: "E2E Wheels",
      ticked: true,
    });

    await tick(lead, EARLIER, "position-driver", DRIVER_STEP, false);
    expect(step(await read(lead, EARLIER), DRIVER_STEP).ticked).toBe(false);

    expect(
      (await tick(lead, EARLIER, "gate-sampling", "Not a step")).status()
    ).toBe(409);
    expect(
      (
        await lead.put(`/api/shifts/${EARLIER}/checklist`, { data: "nope" })
      ).status()
    ).toBe(400);
    const anon = await request.newContext({
      baseURL: "http://localhost:3000",
    });
    expect(
      (await anon.get(`/api/shifts/${EARLIER}/checklist`)).status()
    ).toBe(401);

    // the next shift of this type starts blank and shows how the last one went
    const next = await read(lead, LATER);
    expect(step(next, GATE_STEP).ticked).toBe(false);
    expect(next.previous.startTime).toBe("2026-08-30 10:00:00");
    expect(next.previous.lists[0].done).toBe(1);
    expect(next.previous.lists[0].missed).not.toContain(GATE_STEP);

    await Promise.all(
      [lead, sampler, driver, admin, anon].map((api) => api.dispose())
    );
  });

  test("the lead ticks a step on the shift page", async ({ page }) => {
    await signInAs(page, LEAD);
    await page.goto(`/shifts/${LATER}/volunteers`);
    const header = page.getByRole("button", {
      name: /Gate Sampling checklist \(0 of \d+\)/,
    });
    await header.click();
    // what the last lead left out stays folded away until asked for
    const missed = page.getByText(/^\d+ steps not ticked$/);
    await expect(missed).toBeVisible();
    await expect(
      page.locator("details", { has: missed }).getByRole("listitem").first()
    ).toBeHidden();
    const box = page.getByRole("checkbox", { name: GATE_STEP });
    await box.check();
    await expect(page.getByText(/E2E Lantern, /)).toBeVisible();
    await page.reload();
    await page
      .getByRole("button", { name: /Gate Sampling checklist \(1 of \d+\)/ })
      .click();
    await expect(box).toBeChecked();
  });

  test("a published list replaces the built-in one", async () => {
    const admin = await as(ADMIN);
    const slug = "shift.checklist.gate-sampling";
    const draft = await (
      await admin.put(`/api/content/${slug}`, {
        data: JSON.stringify({
          baseId: null,
          html: "<h3>Set up</h3><ul><li><p>Count the pencils</p></li></ul>",
        }),
      })
    ).json();
    // a draft changes nothing
    expect(step(await read(admin, LATER), "Count the pencils")).toBeUndefined();
    const published = await admin.post(`/api/content/${slug}`, {
      data: JSON.stringify({ publish: draft.id }),
    });
    expect(published.status()).toBe(200);
    const body = await read(admin, LATER);
    expect(body.lists[0].sections).toMatchObject([
      { items: [{ text: "Count the pencils" }], title: "Set up" },
    ]);
    expect(step(body, GATE_STEP)).toBeUndefined();
    await admin.dispose();
  });
});
