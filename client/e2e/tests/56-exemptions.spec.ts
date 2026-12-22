import { expect, request, test } from "@playwright/test";
import dayjs from "dayjs";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertRole,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  IDS,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #613: the Exempt role plus op_exemptions waive single requirements — a
// training course, a shift-point threshold, the training shift before a
// position (migration 086).
const S = FUTURE_SHIFT;
const WORKER = SHIFT_VOLUNTEER;
const ROLE_EXEMPT_ID = 2000080;
const POINTS_ROLE = IDS.volunteer1 + 600;
const COURSE_ROLE = IDS.volunteer1 + 601;
const TRAINING_CATEGORY = IDS.volunteer1 + 610;
// the training shift that positions of S require, three days before it
const TRAINING = {
  categoryId: TRAINING_CATEGORY,
  categoryName: "E2E Lead Training",
  department: "Training",
  shiftNameId: IDS.volunteer1 + 611,
  shiftName: "E2E Lead Training Shift",
  shiftTimesId: IDS.volunteer1 + 612,
  startTime: dayjs().add(4, "day").format("YYYY-MM-DD 10:00"),
  endTime: dayjs().add(4, "day").format("YYYY-MM-DD 12:00"),
  positionTypeId: IDS.volunteer1 + 613,
  positionName: "E2E Lead Trainee",
  timePositionId: IDS.volunteer1 + 614,
  slots: 5,
};

const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });

let courseKey = "";

test.describe("Per-requirement exemptions (#613)", () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(90_000);

  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [WORKER, ADMIN_VOLUNTEER]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await insertFullShift(S);
    await insertFullShift(TRAINING);

    // a role that asks for 10 shift points
    await insertRole(POINTS_ROLE, "E2E Points Camp");
    await db.query(
      "UPDATE op_roles SET census_shift_points = 10 WHERE role_id = ?",
      [POINTS_ROLE]
    );
    await assignRole(WORKER.shiftboardId, POINTS_ROLE);

    // S's position needs an online course and a training shift first
    await insertRole(COURSE_ROLE, "E2E Course Done");
    const [training] = await db.query(
      `INSERT INTO op_trainings (training_name, role_id, code, url, create_training)
       VALUES ('E2E Exempt Course', ?, 'E2EXM', '', 1)`,
      [COURSE_ROLE]
    );
    const trainingId = (training as { insertId: number }).insertId;
    courseKey = `course:${trainingId}`;
    await db.query(
      `INSERT INTO op_position_trainings (position_type_id, training_id, create_position_training)
       VALUES (?, ?, 1)`,
      [S.positionTypeId, trainingId]
    );
    await db.query(
      "UPDATE op_position_type SET prerequisite_id = ? WHERE position_type_id = ?",
      [TRAINING_CATEGORY, S.positionTypeId]
    );
  });

  test.afterAll(async () => {
    const db = getPool();
    await db.query(
      "DELETE FROM op_position_trainings WHERE position_type_id = ?",
      [S.positionTypeId]
    );
    await db.query("DELETE FROM op_trainings WHERE code = 'E2EXM'");
    await cleanupAllTestData();
    await closePool();
  });

  const info = async () => {
    const api = await as(WORKER.shiftboardId);
    const res = await api.get(`/api/volunteers/${WORKER.shiftboardId}/info`);
    expect(res.status()).toBe(200);
    return res.json();
  };
  const preflight = async () => {
    const api = await as(ADMIN_VOLUNTEER.shiftboardId);
    const res = await api.post(
      `/api/shifts/${S.shiftTimesId}/volunteers/preflight`,
      {
        data: JSON.stringify({
          shiftboardId: WORKER.shiftboardId,
          timePositionId: S.timePositionId,
        }),
      }
    );
    expect(res.status()).toBe(200);
    return res.json();
  };
  const holdsExempt = async () => {
    const [rows] = await getPool().query(
      `SELECT 1 FROM op_volunteer_roles
       WHERE shiftboard_id = ? AND role_id = ? AND NOT remove_role`,
      [WORKER.shiftboardId, ROLE_EXEMPT_ID]
    );
    return (rows as unknown[]).length > 0;
  };
  const exempt = async (requirement: string) => {
    const api = await as(ADMIN_VOLUNTEER.shiftboardId);
    return api.post("/api/exemptions", {
      data: {
        reason: "wrote the manual",
        requirement,
        shiftboardId: WORKER.shiftboardId,
      },
    });
  };

  test("only exemptions:manage holders reach the API", async () => {
    const api = await as(WORKER.shiftboardId);
    expect((await api.get("/api/exemptions")).status()).toBe(403);
    expect(
      (
        await api.post("/api/exemptions", {
          data: {
            requirement: "lab-steward",
            shiftboardId: WORKER.shiftboardId,
          },
        })
      ).status()
    ).toBe(403);
    expect(await holdsExempt()).toBe(false);
  });

  test("unknown requirement or volunteer is refused", async () => {
    expect((await exempt("course:999999")).status()).toBe(400);
    const api = await as(ADMIN_VOLUNTEER.shiftboardId);
    const res = await api.post("/api/exemptions", {
      data: { requirement: "lab-steward", shiftboardId: 9_999_999 },
    });
    expect(res.status()).toBe(400);
  });

  test("an exemption clears the checklist item and the training ask", async () => {
    await insertVolunteerShift(WORKER.shiftboardId, S.timePositionId);
    const before = await info();
    expect(before.trainings[0]).toMatchObject({
      completed: false,
      exempt: false,
    });
    const points = (body: {
      roleThresholds: {
        exempt: boolean;
        fulfilled: boolean;
        role: string;
      }[];
    }) => body.roleThresholds.find((r) => r.role === "E2E Points Camp");
    expect(points(before)).toMatchObject({ exempt: false, fulfilled: false });
    const warned = await preflight();
    expect(warned.trainingExempt).toBe(false);
    expect(warned.warnings.join(" ")).toContain("requires training");

    for (const key of [
      courseKey,
      `points:${POINTS_ROLE}`,
      `prereq:${TRAINING_CATEGORY}`,
    ]) {
      expect((await exempt(key)).status()).toBe(201);
    }
    expect(await holdsExempt()).toBe(true);

    const after = await info();
    expect(after.trainings[0]).toMatchObject({
      completed: true,
      exempt: true,
    });
    expect(points(after)).toMatchObject({ exempt: true, fulfilled: true });
    const quiet = await preflight();
    expect(quiet.trainingExempt).toBe(true);
    expect(quiet.warnings.join(" ")).not.toContain("requires training");
  });

  test("the add dialog stops requiring a training sign-up", async ({
    page,
  }) => {
    await getPool().query(
      "DELETE FROM op_volunteer_shifts WHERE shiftboard_id = ?",
      [WORKER.shiftboardId]
    );
    await signInAsBuiltinAdmin(page);
    await page.goto(`/shifts/${S.shiftTimesId}/volunteers`);
    await page.getByRole("button", { name: "Add volunteer" }).click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByRole("combobox", { name: "Volunteer" })
      .fill("E2E Shifty");
    await page
      .getByRole("option", { name: /E2E Shifty/i })
      .first()
      .click();
    await dialog.getByRole("combobox", { name: "Position" }).click();
    await page.getByRole("option", { name: /E2E Future Position/i }).click();
    await expect(dialog.getByText(/is exempt from the training/)).toBeVisible();
    await expect(dialog.getByLabel(/Training time/)).toHaveCount(0);
    await dialog.getByRole("button", { name: "Add volunteer" }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });
  });

  test("the page lists them; the checklist says not required", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/exemptions");
    await expect(
      page.getByText("Training course: E2E Exempt Course")
    ).toBeVisible();

    await page.goto(`/volunteers/${WORKER.shiftboardId}/info`);
    await page.getByText(/view \d+ completed item/i).click();
    await page.getByText("Complete required training courses").click();
    await expect(page.getByText("Not required for you")).toBeVisible();
  });

  test("removing the role pauses; removing the last one takes the role", async () => {
    await getPool().query(
      `UPDATE op_volunteer_roles SET remove_role = 1
       WHERE shiftboard_id = ? AND role_id = ?`,
      [WORKER.shiftboardId, ROLE_EXEMPT_ID]
    );
    expect((await info()).roleThresholds[0]).toMatchObject({ exempt: false });
    const api = await as(ADMIN_VOLUNTEER.shiftboardId);
    const list = await (await api.get("/api/exemptions")).json();
    expect(list.exemptions.map((e: { active: boolean }) => e.active)).toEqual([
      false,
      false,
      false,
    ]);

    // adding one brings the role (and the others) back
    expect((await exempt("lab-steward")).status()).toBe(201);
    expect((await info()).labStewardExempt).toBe(true);

    for (const key of [
      courseKey,
      `points:${POINTS_ROLE}`,
      `prereq:${TRAINING_CATEGORY}`,
      "lab-steward",
    ]) {
      expect(await holdsExempt()).toBe(true);
      const res = await api.delete(
        `/api/exemptions?shiftboardId=${WORKER.shiftboardId}&requirement=${encodeURIComponent(key)}`
      );
      expect(res.status()).toBe(200);
    }
    expect(await holdsExempt()).toBe(false);
    expect((await info()).trainings[0] ?? { exempt: false }).toMatchObject({
      exempt: false,
    });
  });

  test("Admin role is what grants it by default", async () => {
    const [rows] = await getPool().query(
      `SELECT grantee_type, grantee_id FROM op_permission_grant
       WHERE permission = 'exemptions:manage'`
    );
    expect(rows).toEqual([{ grantee_type: "role", grantee_id: ROLE_ADMIN_ID }]);
  });
});
