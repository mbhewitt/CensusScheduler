import { expect, test, type Browser, type Page } from "@playwright/test";
import { io, type Socket } from "socket.io-client";

import {
  CURRENT_SHIFT,
  SHIFT_VOLUNTEER,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  buildDeviceCookieValue,
  DEVICE_COOKIE_NAME,
  provisionTabletDevice,
} from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";

// #852: live updates need a session or a provisioned device to join, and a
// tablet with nobody signed in may only send check-ins
const signedIn = buildSessionCookieHeader(1);
const tabletCookie = `${DEVICE_COOKIE_NAME}=${buildDeviceCookieValue("e2e-live")}`;
const ROSTER = `/shifts/${CURRENT_SHIFT.shiftTimesId}/volunteers`;

// the socket once joined, or why the server refused it
const join = (cookie: string) =>
  new Promise<Socket | string>((resolve) => {
    const socket = io("http://localhost:3000", {
      extraHeaders: { cookie },
      reconnection: false,
      transports: ["websocket"],
    });
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", (error) => resolve(error.message));
  });

// an Admin watching the roster, and a provisioned tablet with nobody signed in
const twoScreens = async (browser: Browser) => {
  const admin = await (await browser.newContext()).newPage();
  await signInAsBuiltinAdmin(admin);
  await admin.goto(ROSTER);
  const context = await browser.newContext();
  await provisionTabletDevice(context);
  const tablet = await context.newPage();
  await tablet.goto(ROSTER);
  return { admin, tablet };
};
const rowOn = (page: Page) =>
  page.getByRole("row").filter({ hasText: SHIFT_VOLUNTEER.playaName });
// a client-side navigation: the page's sockets live through it
const push = (page: Page, url: string) =>
  page.evaluate(
    (to) =>
      (
        window as unknown as { next: { router: { push(u: string): void } } }
      ).next.router.push(to),
    url
  );

test.describe("live updates", () => {
  test.beforeEach(async () => {
    await cleanupAllTestData();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await insertFullShift(CURRENT_SHIFT);
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      CURRENT_SHIFT.timePositionId
    );
    // inside the tablet's walk-up window
    await getPool().query(
      `UPDATE op_shift_times
       SET start_time=CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')
       WHERE shift_times_id=?`,
      [CURRENT_SHIFT.shiftTimesId]
    );
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("who can join, and what each may send", async ({ request }) => {
    await request.get("/api/socket", { headers: { cookie: signedIn } });
    expect(await join("")).toBe("unauthorized");
    expect(await join(`${DEVICE_COOKIE_NAME}=forged`)).toBe("unauthorized");

    const listener = (await join(signedIn)) as Socket;
    const sender = (await join(signedIn)) as Socket;
    const tablet = (await join(tabletCookie)) as Socket;
    const heard: string[] = [];
    listener.onAny((event) => heard.push(event));

    for (const event of [
      "removeShiftVolunteerReq",
      "updateReviewReq",
      "clearCanvasReq",
      "drawMoveReq",
      "toggleCheckInReq",
    ]) {
      tablet.emit(event, { shiftboardId: 1 });
    }
    // one connection's events arrive in order: with the check-in here,
    // anything relayed before it would be here too
    await expect.poll(() => heard).toContain("toggleCheckInRes");
    expect(heard).toEqual(["toggleCheckInRes"]);

    sender.emit("removeShiftVolunteerReq", { shiftboardId: 1 });
    await expect.poll(() => heard).toContain("removeShiftVolunteerRes");

    [listener, sender, tablet].forEach((socket) => socket.disconnect());
  });

  test("a check-in on a tablet reaches a second screen", async ({
    browser,
  }) => {
    const { admin, tablet } = await twoScreens(browser);
    await expect(rowOn(admin).getByRole("switch")).not.toBeChecked();
    await rowOn(tablet).getByRole("switch").click();
    await expect(rowOn(admin).getByRole("switch")).toBeChecked();
  });

  test("signing in without a page load is picked up", async ({ browser }) => {
    test.setTimeout(90_000); // two screens and two sign-ins
    const { admin, tablet } = await twoScreens(browser);
    await expect(rowOn(tablet)).toBeVisible();

    await push(tablet, "/sign-in");
    const picker = tablet.getByRole("combobox", { name: "Volunteer" });
    await picker.click();
    await picker.fill("Admin");
    await tablet.getByRole("option", { name: /Admin/ }).first().click();
    await tablet.locator('input[name="passcode"]').fill("123456");
    await tablet.getByRole("button", { name: "Sign in" }).click();
    await tablet.waitForURL(/\/volunteers\/\d+\/(info|account)/);
    // the roster reuses a fetch under 2 s old: the signed-out one, on a fast run
    await tablet.waitForTimeout(2_000);
    await push(tablet, ROSTER);

    await rowOn(tablet).getByRole("button").last().click();
    await tablet.getByRole("menuitem", { name: /remove volunteer/i }).click();
    await tablet
      .getByRole("dialog")
      .getByRole("button", { name: /remove volunteer/i })
      .click();
    await expect(rowOn(admin)).toHaveCount(0);
  });
});
