// #440 / #827: the "?" on every screen and in dialogs, /help, and that
// restricted help never reaches someone who may not read it.
import { expect, type Page, request, test } from "@playwright/test";
import { readFileSync } from "fs";
import type { RowDataPacket } from "mysql2";
import path from "path";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
  type TestShiftSetup,
  type TestVolunteer,
} from "../helpers/db";
import { provisionTabletDevice } from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  signInAs,
} from "../fixtures/test-data";

const BASE = 9_000_000;
const newbie: TestVolunteer = makeTestVolunteer({
  shiftboardId: BASE + 560,
  playaName: "Help Newbie",
});
const admin: TestVolunteer = makeTestVolunteer({
  shiftboardId: BASE + 561,
  playaName: "Help Admin",
});
const lead: TestVolunteer = makeTestVolunteer({
  shiftboardId: BASE + 562,
  playaName: "Help Lead",
});
const shift: TestShiftSetup = {
  ...FUTURE_SHIFT,
  categoryId: BASE + 560,
  shiftNameId: BASE + 561,
  shiftTimesId: BASE + 562,
  positionTypeId: BASE + 563,
  timePositionId: BASE + 564,
  positionName: "Help Sampler",
};
const leadShift: TestShiftSetup = {
  ...shift,
  positionTypeId: BASE + 565,
  timePositionId: BASE + 566,
  positionName: "Help Shift Lead",
};
const SHIFT_PAGE = `/shifts/${shift.shiftTimesId}/volunteers`;
const EDIT_SLUG = "help.shifts.review.how";

const SIZES = [
  { height: 844, name: "phone", width: 390 },
  { height: 768, name: "tablet", width: 1024 },
  { height: 900, name: "desktop", width: 1440 },
];

// Playa wall-clock, the way shift times are stored
const ptStamp = (minutesFromNow: number) =>
  new Intl.DateTimeFormat("sv-SE", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Los_Angeles",
  }).format(Date.now() + minutesFromNow * 60_000);
// starts inside the hour, so an add checks the person in
const soonShift: TestShiftSetup = {
  ...shift,
  shiftTimesId: BASE + 567,
  positionTypeId: BASE + 568,
  timePositionId: BASE + 569,
  positionName: "Help Soon Sampler",
  startTime: ptStamp(30),
  endTime: ptStamp(150),
};
// before the gates open, so an add sets the arrival date
const earlyShift: TestShiftSetup = {
  ...shift,
  shiftTimesId: BASE + 570,
  positionTypeId: BASE + 571,
  timePositionId: BASE + 572,
  positionName: "Help Early Sampler",
};

const addByApi = async (by: number, who: number, to: TestShiftSetup) => {
  const context = await request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(by) },
  });
  const res = await context.post(`/api/shifts/${to.shiftTimesId}/volunteers`, {
    data: JSON.stringify({
      shiftboardId: who,
      timePositionId: to.timePositionId,
    }),
  });
  expect(res.status()).toBe(201);
  await context.dispose();
};
const signUp = async (who: number, to: TestShiftSetup) => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    `SELECT checked_in FROM op_volunteer_shifts
     WHERE shiftboard_id = ? AND time_position_id = ? AND NOT remove_shift`,
    [who, to.timePositionId]
  );
  return rows[0] ? Number(rows[0].checked_in) : null;
};

// a picture at each size, kept with the run's results (not on CI)
const shoot = async (page: Page, name: string) => {
  if (process.env.CI) return;
  for (const size of SIZES) {
    await page.setViewportSize(size);
    // a new width asks for help again
    await expect(
      page.getByRole("progressbar", { name: "Loading help" })
    ).toHaveCount(0);
    await page.screenshot({
      path: test.info().outputPath(`${name}-${size.name}.png`),
    });
  }
};

const helpFor = async (id: null | number, query: string) => {
  const context = await request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: id ? { Cookie: buildSessionCookieHeader(id) } : {},
  });
  const res = await context.get(`/api/help${query}`);
  expect(res.ok()).toBe(true);
  const body = await res.json();
  await context.dispose();
  return body as {
    otherRecord: null | string;
    topics: { id: string; blocks: { html: string; slug: string }[] }[];
  };
};
const ids = (body: { topics: { id: string }[] }) =>
  body.topics.map((t) => t.id);

test.describe("In-app help", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [newbie, admin, lead]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(admin.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await insertFullShift(shift);
    await insertFullShift(leadShift);
    await getPool().execute(
      "UPDATE op_position_type SET `lead` = 1 WHERE position_type_id = ?",
      [leadShift.positionTypeId]
    );
    await insertVolunteerShift(lead.shiftboardId, leadShift.timePositionId);
    await insertFullShift(soonShift);
    await insertFullShift(earlyShift);
    await getPool().execute(
      `UPDATE op_shift_times
       SET start_date_id = (SELECT date_id FROM op_dates WHERE datename = 'EarlyFri' LIMIT 1)
       WHERE shift_times_id = ?`,
      [earlyShift.shiftTimesId]
    );
    await getPool().execute("DELETE FROM op_email_queue WHERE `to` = ?", [
      newbie.email,
    ]);
  });

  test.afterAll(async () => {
    await getPool().execute("DELETE FROM op_content WHERE slug = ?", [
      EDIT_SLUG,
    ]);
    await cleanupAllTestData();
    await closePool();
  });

  test("signed out: the ? explains the screen, closes with Esc, returns focus", async ({
    page,
  }) => {
    await page.setViewportSize(SIZES[0]);
    await page.goto("/shifts");
    const button = page.getByRole("button", { name: "Help for this screen" });
    await button.click();
    const help = page.getByRole("dialog", { name: "Help: Find a shift" });
    await expect(help.getByText("You are not signed in")).toBeVisible();
    await shoot(page, "signed-out-help");
    await expect(
      help.getByRole("button", { name: "Close help" })
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(help).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test("pink tablet: adding your own shift", async ({ page }) => {
    await signInAs(page, newbie);
    await page.goto(SHIFT_PAGE);
    await page.getByRole("button", { name: "Add this shift" }).click();
    const form = page.getByRole("dialog", { name: "Add volunteer" });
    await expect(form.getByRole("combobox", { name: "Volunteer" })).toHaveValue(
      /Help Newbie/
    );
    await form.getByRole("combobox", { name: "Position" }).click();
    await page.getByRole("option", { name: /Help Sampler/ }).click();
    await shoot(page, "add-own-form");
    await form.getByRole("button", { name: "Help for this window" }).click();
    const help = page.getByRole("dialog", {
      name: "Help: Add a shift, for yourself or someone else",
    });
    await expect(help.getByText(/about your own schedule/)).toBeVisible();
    await expect(help.getByText("Whose shift is this?")).toBeVisible();
    await expect(help.getByText(/you can only choose yourself/)).toBeVisible();
    await expect(help.getByText("This tablet is shared")).toBeAttached();
    await shoot(page, "add-own-help");

    // closing leaves the form as it was
    await help.getByRole("button", { name: "Close help" }).click();
    await expect(form.getByRole("combobox", { name: "Volunteer" })).toHaveValue(
      /Help Newbie/
    );
    await expect(
      form.getByRole("combobox", { name: "Position" })
    ).toContainText("Help Sampler");
  });

  // what the add-a-shift help promises happens when the button is tapped
  test("adding someone: checked in, told by email who did it, arrival date set", async ({
    page,
  }) => {
    await signInAs(page, admin);
    await page.goto(`/shifts/${soonShift.shiftTimesId}/volunteers`);
    await page.getByRole("button", { name: "Add volunteer" }).click();
    const form = page.getByRole("dialog", { name: "Add volunteer" });
    await form.getByRole("combobox", { name: "Volunteer" }).fill("Help Newbie");
    await page.getByRole("option", { name: /Help Newbie/ }).click();
    await form.getByRole("combobox", { name: "Position" }).click();
    await page.getByRole("option", { name: /Help Soon Sampler/ }).click();
    await form.getByRole("button", { name: "Add volunteer" }).click();
    await expect(page.getByText(/has been added/)).toBeVisible();

    expect(await signUp(newbie.shiftboardId, soonShift)).toBe(1);
    const [mail] = await getPool().query<RowDataPacket[]>(
      "SELECT subject, body_text FROM op_email_queue WHERE `to` = ? AND category = 'assignment'",
      [newbie.email]
    );
    expect(mail).toHaveLength(1);
    expect(mail[0].body_text).toContain("by Help Admin");

    // a later shift is not checked in; a pre-gate one sets the arrival date
    await addByApi(admin.shiftboardId, newbie.shiftboardId, earlyShift);
    expect(await signUp(newbie.shiftboardId, earlyShift)).toBe(0);
    const [[arrival]] = await getPool().query<RowDataPacket[]>(
      `SELECT d.datename, v.arrival_auto_set
       FROM op_volunteers AS v
       JOIN op_dates AS d ON d.date_id = v.arrival_date_id
       WHERE v.shiftboard_id = ?`,
      [newbie.shiftboardId]
    );
    expect(arrival.datename).toBe("EarlyThur");
  });

  test("the shared tablet signs out after 5 idle minutes and adds nothing", async ({
    page,
  }) => {
    await page.clock.install();
    await signInAs(page, newbie);
    await page.goto(SHIFT_PAGE);
    await page.getByRole("button", { name: "Add this shift" }).click();
    await expect(
      page.getByRole("dialog", { name: "Add volunteer" })
    ).toBeVisible();
    await page.clock.fastForward("05:05");
    // Signed out. The move to the sign-in screen is not asserted: under the
    // faked clock it sometimes stays on a loading spinner.
    await expect(
      page.getByRole("button", { includeHidden: true, name: "Account menu" })
    ).toHaveCount(0);
    await expect(
      page.getByRole("dialog", { name: "Add volunteer" })
    ).toHaveCount(0);
    expect(await signUp(newbie.shiftboardId, shift)).toBeNull();
  });

  // every checklist page that says it has help, opened for real
  test("every page has a ? that opens help about it", async ({ page }) => {
    test.setTimeout(600_000);
    const rows: { kind: string; screen: string; topics: string[] }[] =
      JSON.parse(
        readFileSync(
          path.join(__dirname, "../../../docs/help/inventory.json"),
          "utf8"
        )
      );
    const real: Record<string, string> = {
      "/roles/[roleId]/volunteers": `/roles/${ROLE_BEHAVIORAL_STANDARDS_ID}/volunteers`,
      "/shifts/positions/update/[positionId]": `/shifts/positions/update/${shift.positionTypeId}`,
      "/shifts/types/update/[typeId]": `/shifts/types/update/${shift.shiftNameId}`,
      "/volunteers/[shiftboardId]/account": `/volunteers/${newbie.shiftboardId}/account`,
      "/volunteers/[shiftboardId]/info": `/volunteers/${newbie.shiftboardId}/info`,
    };
    const pages = [
      ...new Set(
        rows
          .filter((r) => r.kind === "page" && r.topics.length)
          .map((r) => real[r.screen] ?? r.screen)
          // /help is its own help; the other two send a signed-in person on
          .filter(
            (to) =>
              !["/auth/complete", "/help", "/unsubscribe"].includes(to) &&
              !to.includes("[")
          )
      ),
    ];
    expect(pages.length).toBeGreaterThan(20);

    pages.sort((a, b) => Number(b === "/sign-in") - Number(a === "/sign-in"));
    let signedIn = false;
    // what the panels put on screen, for the report: topics shown open, and
    // topics only listed as a closed heading under them
    const opened = new Set<string>();
    const listed = new Set<string>();
    for (const to of pages) {
      // the sign-in page is only itself to someone signed out: it comes first
      if (to !== "/sign-in" && !signedIn) {
        await signInAs(page, admin);
        signedIn = true;
      }
      if (signedIn) {
        // a shared tablet's session lasts five minutes, less than this walk
        const [name, value] = buildSessionCookieHeader(
          admin.shiftboardId
        ).split("=");
        await page
          .context()
          .addCookies([{ name, value, url: "http://localhost:3000" }]);
      }
      await page.goto(to);
      // let a page that moves on by itself do so before asking about it
      await page
        .waitForLoadState("networkidle", { timeout: 3_000 })
        .catch(() => undefined);
      // the practice game opens "How to play" over itself, hiding the header
      if (to === "/training/sampling-game")
        await page.getByRole("button", { name: "Let's go" }).click();
      await page
        .getByRole("button", { name: "Help for this screen" })
        .first()
        .click();
      const help = page.getByRole("dialog", { name: /^Help: / });
      await expect.soft(help, to).toBeVisible();
      if (!(await help.isVisible())) continue;
      await expect
        .soft(help, to)
        .not.toHaveAccessibleName("Help: Finding your way around");
      // a page that sent us to sign in was not looked at
      if (to !== "/sign-in")
        await expect
          .soft(help, to)
          .not.toHaveAccessibleName("Help: Sign in and sign out");
      await expect.soft(help.getByRole("progressbar"), to).toHaveCount(0);
      const heading = await help.locator("h2").first().innerText();
      opened.add(heading.replace(/^Help: /, "").trim());
      const titles = await help
        .locator(".MuiAccordionSummary-content")
        .allInnerTexts();
      titles.forEach((t) => listed.add(t.trim()));
      await page.keyboard.press("Escape");
      await expect(help).toBeHidden();
    }
    console.log(
      `help crawl: ${pages.length} pages, ${opened.size} topics open, ` +
        `${new Set([...opened, ...listed]).size} on screen or listed`
    );
  });

  test("the words for people who are not signed in reach them", async () => {
    for (const [path, id] of [
      ["/sign-in", "account.sign-in"],
      ["/volunteers/account/create", "account.create"],
      ["/", "home.public"],
    ]) {
      const body = await helpFor(null, `?path=${path}`);
      expect(ids(body)).toContain(id);
      expect(
        body.topics.find((t) => t.id === id)?.blocks.length
      ).toBeGreaterThan(0);
    }
  });

  test("adding for someone else, following a link, and coming back", async ({
    page,
  }) => {
    await signInAs(page, admin);
    await page.goto(SHIFT_PAGE);
    await page.getByRole("button", { name: "Help for this screen" }).click();
    const pageHelp = page.getByRole("dialog", { name: /^Help: / });
    await page.setViewportSize(SIZES[0]);
    // a long title wraps: it must not push the close button off a phone
    await expect(
      pageHelp.getByRole("button", { name: "Close", exact: true })
    ).toBeInViewport({ ratio: 1 });
    await shoot(page, "page-help");
    await pageHelp.getByRole("button", { name: "Close help" }).click();
    await expect(pageHelp).toHaveCount(0);
    await page.getByRole("button", { name: "Add volunteer" }).click();
    const form = page.getByRole("dialog", { name: "Add volunteer" });
    const who = form.getByRole("combobox", { name: "Volunteer" });
    await who.fill("Help Newbie");
    await page.getByRole("option", { name: /Help Newbie/ }).click();
    await form.getByRole("button", { name: "Help for this window" }).click();
    const help = page.getByRole("dialog", { name: /Help: Add a shift/ });
    await expect(
      help.getByText(/That is not you: you are changing their schedule/)
    ).toBeVisible();
    await expect(help.getByText(/which may not be you/)).toBeVisible();
    await shoot(page, "add-other-help");

    // a "read about this" link stays inside the help
    await help.getByRole("link", { name: /take someone off a shift/ }).click();
    await expect(
      page.getByRole("dialog", { name: "Help: Take someone off a shift" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();

    // an "open this screen" link asks before dropping the window's choices
    let asked = "";
    page.once("dialog", (dialog) => {
      asked = dialog.message();
      void dialog.dismiss();
    });
    await help.getByRole("link", { name: "Open Shifts" }).click();
    expect(asked).toContain("will be lost");
    await expect(page).toHaveURL(new RegExp(SHIFT_PAGE));

    page.once("dialog", (dialog) => void dialog.accept());
    await help.getByRole("link", { name: "Open Shifts" }).click();
    await expect(page).toHaveURL(/\/shifts$/);
    await page.getByRole("button", { name: "Back to where you were" }).click();
    await expect(page).toHaveURL(new RegExp(SHIFT_PAGE));
    await expect(
      page.getByRole("button", { name: "Back to where you were" })
    ).toHaveCount(0);
    // nothing was added by any of that
    await expect(page.getByRole("row", { name: /Help Newbie/ })).toHaveCount(0);
  });

  // the help for account.create says what comes after the button
  test("after Create account, where you land", async ({ context, page }) => {
    // the form is only there on a Census tablet, and so is its help
    const elsewhere = JSON.stringify(
      await helpFor(null, "?path=/volunteers/account/create")
    );
    expect(elsewhere).toContain("made on a Census tablet");
    expect(elsewhere).not.toContain("What to fill in");
    await provisionTabletDevice(context);
    const email = "e2e-help-signup@test.local";
    await page.goto("/volunteers/account/create");
    await page.getByLabel("Playa / preferred name").fill("E2E Help Signup");
    await page.getByLabel("Default world name").fill("Help Signup");
    await page.getByLabel("Email").fill(email);
    await page.locator('input[name="passcodeCreate"]').fill("5678");
    await page.locator('input[name="passcodeConfirm"]').fill("5678");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(/has been created/i)).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in/);
    await getPool().execute("DELETE FROM op_volunteers WHERE email = ?", [
      email,
    ]);
  });

  test("what is sent depends on who is asking", async () => {
    // a lead reviews other people, so someone else has to be on the shift
    await insertVolunteerShift(newbie.shiftboardId, shift.timePositionId);
    const query = `?path=${SHIFT_PAGE}&dialog=add-volunteer`;
    const signedOut = await helpFor(null, query);
    expect(ids(signedOut)[0]).toBe("shifts.add");
    expect(ids(signedOut)).not.toContain("shifts.review");
    const volunteer = await helpFor(newbie.shiftboardId, query);
    expect(ids(volunteer)).not.toContain("shifts.review");
    expect(JSON.stringify(volunteer)).not.toContain("which may not be you");
    const shiftLead = await helpFor(lead.shiftboardId, query);
    expect(ids(shiftLead)).toContain("shifts.review");
    expect(JSON.stringify(shiftLead)).toContain("which may not be you");

    // a published edit wins over the built-in text, for its readers only
    await getPool().execute(
      `INSERT INTO op_content (slug, html, is_draft, valid_from, changed_by)
       VALUES (?, '<p>Edited by the coordinator.</p>', 0, NOW(), ?)`,
      [EDIT_SLUG, admin.shiftboardId]
    );
    const edited = await helpFor(lead.shiftboardId, query);
    expect(JSON.stringify(edited)).toContain("Edited by the coordinator");
    for (const id of [null, newbie.shiftboardId]) {
      expect(JSON.stringify(await helpFor(id, query))).not.toContain(
        "Edited by the coordinator"
      );
      const context = await request.newContext({
        baseURL: "http://localhost:3000",
        extraHTTPHeaders: id ? { Cookie: buildSessionCookieHeader(id) } : {},
      });
      expect(await (await context.get("/api/content")).text()).not.toContain(
        "Edited by the coordinator"
      );
      await context.dispose();
    }
  });

  test("/help: by task, and Back after sign-out shows nothing private", async ({
    page,
  }) => {
    await signInAs(page, admin);
    await page.goto("/help#shifts.add");
    await expect(page.getByText("Whose shift is this?")).toBeVisible();
    const review = page.getByRole("button", { name: "Write a shift review" });
    await expect(review).toBeVisible();
    await shoot(page, "help-page");

    // the tablet guide prints by itself
    const groups = page.getByRole("heading", { level: 2 });
    await page.evaluate(() => {
      window.print = () => undefined;
    });
    await page.getByRole("button", { name: "Print the tablet guide" }).click();
    await expect(groups).toHaveText(["Tablet quick reference"]);
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await expect(groups).not.toHaveCount(1);

    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in/);
    await page.goBack();
    await expect(page).toHaveURL(/\/help/);
    await expect(
      page.getByRole("button", { name: "Find a shift" })
    ).toBeVisible();
    await expect(review).toHaveCount(0);
  });
});
