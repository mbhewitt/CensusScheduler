import { test, expect } from "@playwright/test";
import dayjs from "dayjs";
import {
  insertVolunteer,
  insertFullShift,
  insertVolunteerShift,
  assignRole,
  closePool,
  cleanupAllTestData,
  getPool,
} from "../helpers/db";
import {
  IDS,
  ADMIN_VOLUNTEER,
  SHIFT_VOLUNTEER,
  CURRENT_SHIFT,
  FUTURE_SHIFT,
  ROLE_SUPER_ADMIN_ID,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";

test.describe("Check-In", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await assignRole(
      SHIFT_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);

    // Create a current (active) shift and a future shift
    await insertFullShift(CURRENT_SHIFT);
    await insertFullShift(FUTURE_SHIFT);

    // Add volunteer to the current shift (not checked in yet)
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      CURRENT_SHIFT.timePositionId
    );

    // Add volunteer to the future shift
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("should check in a volunteer during an active shift", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto(`/shifts/${CURRENT_SHIFT.shiftTimesId}/volunteers`);

    // Wait for volunteer list to load
    await expect(page.getByText("E2E Shifty")).toBeVisible({
      timeout: 15_000,
    });

    // Find the check-in switch (MUI Switch has role="switch")
    const row = page.getByRole("row").filter({ hasText: "E2E Shifty" });
    const checkInSwitch = row.getByRole("switch");

    // The switch should be enabled during an active shift
    await expect(checkInSwitch).toBeEnabled();

    // Toggle check-in
    await checkInSwitch.click();

    // Verify the snackbar confirms check-in
    await expect(page.getByText(/has checked in/i)).toBeVisible({
      timeout: 5_000,
    });
  });

  test("should check out a previously checked-in volunteer", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto(`/shifts/${CURRENT_SHIFT.shiftTimesId}/volunteers`);

    await expect(page.getByText("E2E Shifty")).toBeVisible({
      timeout: 15_000,
    });

    const row = page.getByRole("row").filter({ hasText: "E2E Shifty" });
    const checkInSwitch = row.getByRole("switch");

    // Toggle check-out. Unchecking asks for confirmation first (#853).
    page.once("dialog", (dialog) => dialog.accept());
    await checkInSwitch.click();

    // Verify the snackbar confirms check-out
    await expect(page.getByText(/has checked out/i)).toBeVisible({
      timeout: 5_000,
    });
  });

  // #982: with no connection the roster became an error page, and the tap was
  // lost without saying so
  for (const [where, path] of [
    ["roster", `/shifts/${CURRENT_SHIFT.shiftTimesId}/volunteers`],
    ["account page", `/volunteers/${SHIFT_VOLUNTEER.shiftboardId}/info`],
  ]) {
    test(`a check-in with no connection says it did not save (${where})`, async ({
      context,
      page,
    }) => {
      await getPool().execute(
        `UPDATE op_volunteer_shifts SET checked_in=0 WHERE shiftboard_id=?`,
        [SHIFT_VOLUNTEER.shiftboardId]
      );
      await signInAsBuiltinAdmin(page);
      await page.goto(path);
      // only the running shift's switch is enabled
      const checkInSwitch = page
        .getByRole("row")
        .getByRole("switch", { disabled: false });
      await expect(checkInSwitch).toBeEnabled({ timeout: 15_000 });

      await context.setOffline(true);
      await checkInSwitch.click();
      await expect(page.getByText(/Not saved \(no connection\)/)).toBeVisible();
      if (where === "roster") {
        // the refresh after the tap has failed too; the roster stays
        await expect(page.getByText(/Could not refresh/)).toBeVisible();
      }
      await expect(checkInSwitch).not.toBeChecked();

      await context.setOffline(false);
      await checkInSwitch.click();
      await expect(page.getByText(/has checked in/i)).toBeVisible();
      await expect(checkInSwitch).toBeChecked();
    });
  }

  // #840 (Mew 3.7): a "check in by default" shift type starts new signups
  // checked in, even on a future shift.
  test("check-in-by-default shift type pre-checks new signups", async ({
    page,
  }) => {
    const db = getPool();
    await db.execute(
      `UPDATE op_shift_name SET default_checked_in=1 WHERE shift_name_id=?`,
      [FUTURE_SHIFT.shiftNameId]
    );
    try {
      await signInAsBuiltinAdmin(page);
      const res = await page.request.post(
        `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`,
        {
          data: JSON.stringify({
            shiftboardId: ADMIN_VOLUNTEER.shiftboardId,
            timePositionId: FUTURE_SHIFT.timePositionId,
          }),
        }
      );
      expect(res.status()).toBe(201);
      const [rows] = await db.query(
        `SELECT checked_in FROM op_volunteer_shifts
         WHERE shiftboard_id=? AND time_position_id=?`,
        [ADMIN_VOLUNTEER.shiftboardId, FUTURE_SHIFT.timePositionId]
      );
      expect((rows as { checked_in: number }[])[0]?.checked_in).toBe(1);
    } finally {
      await db.execute(
        `UPDATE op_shift_name SET default_checked_in=0 WHERE shift_name_id=?`,
        [FUTURE_SHIFT.shiftNameId]
      );
    }
  });

  test("check-in should be unavailable for future shifts", async ({ page }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);

    await expect(page.getByText("E2E Shifty")).toBeVisible({
      timeout: 15_000,
    });

    // The check-in control is no longer rendered as a disabled switch for
    // future shifts — it's omitted entirely until the check-in window opens
    // (getCheckInType === SHIFT_FUTURE => the cell renders empty). So there is
    // no switch in the volunteer's row.
    const row = page.getByRole("row").filter({ hasText: "E2E Shifty" });
    await expect(row.getByRole("switch")).toHaveCount(0);
  });

  // Regression for Chipper's report ("check-in isn't valid even if I spoof to a
  // time when it should be"): check-in availability is computed client-side from
  // the developer-mode clock (getCheckInType(dayjs(dateTimeValue), ...)). Moving
  // the dev-mode clock into a future shift's window must flip the switch on.
  test("check-in becomes available when the dev-mode clock is spoofed into the shift window", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);

    // FUTURE_SHIFT runs 10:00–14:00 in +7 days; the window is [−1h, +2h], so
    // 11:00 that day lands inside it (SHIFT_DURING). Developer mode hydrates from
    // sessionStorage on mount, so seed it before navigating to the shift.
    const spoof = dayjs(FUTURE_SHIFT.startTime)
      .add(1, "hour")
      .format("YYYY-MM-DD HH:mm");
    await page.addInitScript((value) => {
      sessionStorage.setItem(
        "developerModeState",
        JSON.stringify({
          accountType: { isEnabled: false, value: "" },
          dateTime: { isEnabled: true, value },
          disableIdle: { isEnabled: false },
        })
      );
    }, spoof);

    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);

    await expect(page.getByText("E2E Shifty")).toBeVisible({
      timeout: 15_000,
    });

    const row = page.getByRole("row").filter({ hasText: "E2E Shifty" });
    const checkInSwitch = row.getByRole("switch");

    // Same shift that was disabled above — now enabled purely because the
    // spoofed clock is inside the check-in window.
    await expect(checkInSwitch).toBeEnabled({ timeout: 10_000 });
  });

  test("volunteer can see their shifts on account page", async ({ page }) => {
    // Sign in as the volunteer
    await signInAs(page, SHIFT_VOLUNTEER);

    // The info page always renders the VolunteerShifts section (its "Shifts"
    // heading); a nav link named "Shifts" also exists, so scope to the heading
    // and take the first match.
    await expect(
      page.getByRole("heading", { name: "Shifts" }).first()
    ).toBeVisible({ timeout: 10_000 });

    // Look for the current shift position in the volunteer's shift list
    await expect(page.getByText("E2E Tester Position").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  // Regression guard for the canceled-shift check-in block. A shift can be
  // canceled after volunteers have already travelled to it, and the lead still
  // needs to record who turned up — a canceled shift awards CSP only to those
  // marked as having shown up (Mew 2026-10-02), so a blocked toggle makes that
  // credit unreachable. The server has always allowed this: only the POST add
  // path consults st.canceled, never the PATCH check-in path. Adds must STAY
  // blocked, which is why both halves are asserted together.
  test("check-in stays available on a canceled shift, but adds do not", async ({
    page,
  }) => {
    const pool = getPool();
    await pool.query(
      "UPDATE op_shift_times SET canceled = true WHERE shift_times_id = ?",
      [CURRENT_SHIFT.shiftTimesId]
    );

    try {
      await signInAsBuiltinAdmin(page);
      await page.goto(`/shifts/${CURRENT_SHIFT.shiftTimesId}/volunteers`);

      // The canceled banner confirms the page sees the flag at all, so a
      // passing check-in assertion can't be a false negative from a stale read.
      await expect(page.getByText(/CANCELED/)).toBeVisible({ timeout: 15_000 });

      const row = page.getByRole("row").filter({ hasText: "E2E Shifty" });
      await expect(row.getByRole("switch")).toBeEnabled({ timeout: 10_000 });

      // ...while adding anyone new remains blocked.
      await expect(
        page.getByRole("button", { name: /add volunteer/i })
      ).toHaveCount(0);
    } finally {
      await pool.query(
        "UPDATE op_shift_times SET canceled = false WHERE shift_times_id = ?",
        [CURRENT_SHIFT.shiftTimesId]
      );
    }
  });
});
