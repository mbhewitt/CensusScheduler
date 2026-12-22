import { expect, type Page, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  FUTURE_SHIFT,
  IDS,
  signInAs,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";

// #1057 items 6, 7, 8, 10, 11: shift setup screens.
const ROLE_FORM_EDITOR_ID = 2000044;
// on playa every page first asks for a signed agreement
const ROLE_BEHAVIORAL_STANDARDS_ID = 1000012;
const KEEP = { id: 9_000_601, name: "E2E Zed Keep" };
const DROP = { id: 9_000_602, name: "E2E Drop" };
const GONE = { id: 9_000_603, name: "E2E Gone" };
const FORM_EDITOR = {
  email: "e2e-formeditor@test.local",
  passcode: "5678",
  playaName: "E2E Formy",
  shiftboardId: IDS.adminVolunteer,
  worldName: "Form Editor",
};

const typeBody = (positionIds: number[], name = FUTURE_SHIFT.shiftName) => ({
  information: {
    category: { id: FUTURE_SHIFT.categoryId },
    details: "",
    hiddenRole: { id: null },
    isCheckInDefault: false,
    isCore: false,
    isOffPlaya: false,
    name,
  },
  timeList: [
    {
      canceled: false,
      endTime: FUTURE_SHIFT.endTime.slice(0, 16),
      instance: "A",
      meal: "None",
      notes: "",
      positionList: positionIds.map((positionId) => ({
        alias: "x",
        positionId,
        sapPoints: 1,
        slots: 2,
        timePositionId:
          positionId === FUTURE_SHIFT.positionTypeId
            ? FUTURE_SHIFT.timePositionId
            : 0,
      })),
      startTime: FUTURE_SHIFT.startTime.slice(0, 16),
      timeId: FUTURE_SHIFT.shiftTimesId,
    },
  ],
});

test.describe("shift setup screens (#1057)", () => {
  test.setTimeout(90_000);

  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertFullShift(FUTURE_SHIFT);
    for (const p of [KEEP, DROP, GONE]) {
      await getPool().query(
        `INSERT INTO op_position_type (position_type_id, position, create_position, delete_position)
         VALUES (?, ?, 1, ?)`,
        [p.id, p.name, p === GONE]
      );
    }
    await insertVolunteer(FORM_EDITOR);
    await assignRole(FORM_EDITOR.shiftboardId, ROLE_FORM_EDITOR_ID);
    await assignRole(FORM_EDITOR.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a deleted position is not offered, and publishing won't add it (6)", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    const { positionList } = await (
      await page.request.get("/api/shifts/types/defaults")
    ).json();
    const ids = positionList.map((p: { positionId: number }) => p.positionId);
    expect(ids).toContain(KEEP.id);
    expect(ids).not.toContain(GONE.id);

    const created = await page.request.post("/api/shifts/types", {
      data: JSON.stringify(typeBody([GONE.id], "E2E Never Made")),
    });
    expect(created.status()).toBe(409);
    expect((await created.json()).message).toContain(GONE.name);
    const [rows] = await getPool().query<RowDataPacket[]>(
      "SELECT 1 FROM op_shift_name WHERE shift_name = 'E2E Never Made'"
    );
    expect(rows).toHaveLength(0);

    const updated = await page.request.patch(
      `/api/shifts/types/${FUTURE_SHIFT.shiftNameId}`,
      {
        data: JSON.stringify(
          typeBody([FUTURE_SHIFT.positionTypeId, GONE.id])
        ),
      }
    );
    expect(updated.status()).toBe(409);
  });

  test("create form: removing a position takes it off the times; none twice (7)", async ({
    page,
  }) => {
    let saved: {
      timeList: { positionList: { name: string }[] }[];
    } | null = null;
    await page.route("**/api/drafts", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      saved = route.request().postDataJSON().after;
      return route.fulfill({
        contentType: "application/json",
        body: "{}",
        status: 201,
      });
    });
    await signInAsBuiltinAdmin(page);
    await page.goto("/shifts/types/create");
    await page.getByRole("textbox", { name: "Name" }).first().fill("E2E New");
    await page.getByRole("combobox", { name: /Category/ }).click();
    await page
      .getByRole("option", { name: FUTURE_SHIFT.categoryName })
      .click();

    const dialog = page.getByRole("dialog");
    const addPosition = async (name: string) => {
      await page.getByRole("button", { name: "Add position" }).first().click();
      await dialog.getByRole("combobox", { name: /Position/ }).click();
      await page.getByRole("option", { name }).click();
      await dialog.getByRole("button", { name: "Add position" }).click();
      await expect(dialog).toBeHidden();
    };
    await addPosition(KEEP.name);
    await addPosition(DROP.name);
    await addTime(page, "A");

    // the Positions cards come before the time cards in the page
    await page
      .locator(".MuiCard-root")
      .filter({ has: page.locator(`input[value="${DROP.name}"]`) })
      .first()
      .getByRole("button")
      .click();
    await expect(page.locator(`input[value="${DROP.name}"]`)).toHaveCount(0);

    // a time added afterwards doesn't get it back either
    await addTime(page, "B");

    // and the one still on the type isn't offered again
    await page.getByRole("button", { name: "Add position" }).first().click();
    await dialog.getByRole("combobox", { name: /Position/ }).click();
    await expect(page.getByRole("option", { name: DROP.name })).toBeVisible();
    await expect(page.getByRole("option", { name: KEEP.name })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Create shift type" }).click();
    await expect.poll(() => saved).not.toBeNull();
    expect(
      saved!.timeList.map((t) => t.positionList.map((p) => p.name))
    ).toEqual([[KEEP.name], [KEEP.name]]);
  });

  test("a form editor who is not an admin can use Drafts (8, 11)", async ({
    page,
  }) => {
    await getPool().query("DELETE FROM op_drafts");
    await signInAs(page, FORM_EDITOR);
    const before = typeBody([FUTURE_SHIFT.positionTypeId]);
    const after = structuredClone(before);
    after.timeList[0].positionList[0].slots = 7;
    after.timeList[0].positionList[0].sapPoints = 3;
    const res = await page.request.post("/api/drafts", {
      data: JSON.stringify({
        after,
        before,
        label: "E2E draft card",
        method: "PATCH",
        path: `/api/shifts/types/${FUTURE_SHIFT.shiftNameId}`,
      }),
    });
    expect(res.status()).toBe(201);

    await page.goto("/drafts");
    const card = page
      .locator(".MuiCard-root")
      .filter({ hasText: "E2E draft card" });
    await expect(card.getByText("Slots")).toBeVisible();
    await expect(card.getByText("CSP")).toBeVisible();
    await expect(card).not.toContainText(/timeList|positionList|sapPoints/);
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(
      page.getByRole("navigation").getByRole("link", { name: "Drafts" })
    ).toBeVisible();
  });

  test("one row's drafts don't include a longer number's (#1062)", async ({
    page,
  }) => {
    await getPool().query("DELETE FROM op_drafts");
    await signInAsBuiltinAdmin(page);
    const paths = [
      "/api/forms/1",
      "/api/forms/10",
      "/api/shifts/positions/1",
      "/api/shifts/positions/12",
      "/api/shift-release?id=1",
    ];
    for (const path of paths) {
      const res = await page.request.post("/api/drafts", {
        data: JSON.stringify({
          after: { title: "x" },
          before: null,
          label: path,
          method: "PATCH",
          path,
        }),
      });
      expect(res.status(), path).toBe(201);
    }
    const under = async (prefix: string) => {
      const res = await page.request.get(
        `/api/drafts?prefix=${encodeURIComponent(prefix)}`
      );
      return ((await res.json()) as { path: string }[]).map((d) => d.path).sort();
    };
    expect(await under("/api/forms/1")).toEqual(["/api/forms/1"]);
    expect(await under("/api/shifts/positions/1")).toEqual([
      "/api/shifts/positions/1",
    ]);
    expect(await under("/api/shifts/positions")).toEqual([
      "/api/shifts/positions/1",
      "/api/shifts/positions/12",
    ]);
    expect(await under("/api/shift-release")).toEqual([
      "/api/shift-release?id=1",
    ]);
    expect(await under("")).toHaveLength(paths.length);
  });

  test("the Roles page's Discord switch saves a draft that publishes (#1068)", async ({
    page,
  }) => {
    await getPool().query("DELETE FROM op_drafts");
    await signInAsBuiltinAdmin(page);
    await page.goto("/roles");
    const discord = page
      .getByRole("row")
      .filter({ hasText: "Core Crew" })
      .locator('input[type="checkbox"]')
      .nth(1);
    await discord.click();
    await expect(page.getByText("saved as a draft")).toBeVisible();

    const [draft] = await (await page.request.get("/api/drafts")).json();
    expect(draft.path).toMatch(/^\/api\/roles\/\d+\/discord$/);
    const published = await page.request.patch(draft.path, {
      data: JSON.stringify(draft.after),
      headers: { "x-census-publish": "1" },
    });
    expect(published.status()).toBe(200);
    const flag = () =>
      getPool().query<RowDataPacket[]>(
        "SELECT discord FROM op_roles WHERE role = 'Core Crew'"
      );
    expect(Boolean((await flag())[0][0].discord)).toBe(true);
    await getPool().query(
      "UPDATE op_roles SET discord = 0 WHERE role = 'Core Crew'"
    );
  });

  test("the remove time dialog says so while it loads (10)", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    // never answered: the dialog stays in its loading state
    await page.route("**/times/*/positions", () => {});
    await page.goto(`/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`);
    await page.getByRole("button", { name: "Remove time" }).first().click();
    await expect(
      page.getByRole("dialog").getByRole("heading", { name: "Remove time" })
    ).toBeVisible();
  });
});

async function addTime(page: Page, instance: string) {
  await page.getByRole("button", { name: "Add time" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: /Day/ }).click();
  await page.getByRole("option").first().click();
  for (const [label, hours] of [
    ["Start time", "08"],
    ["End time", "10"],
  ]) {
    await dialog
      .getByRole("group", { name: label })
      .getByRole("spinbutton", { name: "Hours" })
      .click();
    await page.keyboard.type(`${hours}00`);
  }
  await dialog.getByLabel("Instance").fill(instance);
  await dialog.getByRole("button", { name: "Add time" }).click();
  await expect(dialog).toBeHidden();
}
