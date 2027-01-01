import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import {
  buildSessionCookieHeader,
  buildSessionCookieValue,
} from "../helpers/session";

// Mew 2026-12-31: joining a Google list is a checkbox in "Get more involved
// with Census". The app keeps the tick; the job on the server sends the real
// list and gets back who to add and take off.
const ROLE_DO_NOT_CONTACT_ID = 2000043;
const CRON = {
  authorization: `Bearer ${process.env.CRON_SECRET ?? "e2e-cron-secret-not-for-prod"}`,
};
const OWNER = "list-owner@test.local";
const ada = makeTestVolunteer({
  shiftboardId: 9_000_610,
  playaName: "E2E List Ada",
  worldName: "List Ada",
  email: "e2e-list-ada@test.local",
  passcode: "6101",
});
const quiet = makeTestVolunteer({
  shiftboardId: 9_000_611,
  playaName: "E2E List Quiet",
  worldName: "List Quiet",
  email: "e2e-list-quiet@test.local",
  passcode: "6111",
});

test.describe("Mailing list checkboxes", () => {
  const clear = () =>
    getPool().execute(
      "DELETE FROM op_mailing_list WHERE shiftboard_id >= 9000000"
    );
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clear();
    for (const v of [ADMIN_VOLUNTEER, ada, quiet]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(quiet.shiftboardId, ROLE_DO_NOT_CONTACT_ID);
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("only you can tick your box, and the job adds and removes you", async ({
    request,
  }) => {
    const tick = (who: number, body: object, as = who) =>
      request.post(`/api/volunteers/${who}/info/email-preference`, {
        data: JSON.stringify(body),
        headers: { cookie: buildSessionCookieHeader(as) },
      });
    const sync = async (members: string[], more = {}) => {
      const res = await request.post("/api/cron/mailing-lists", {
        data: { list: "datanerds", members: [OWNER, ...members], ...more },
        headers: CRON,
      });
      expect(res.status()).toBe(200);
      return res.json();
    };
    const box = async () => {
      const res = await request.get(
        `/api/volunteers/${ada.shiftboardId}/info`,
        { headers: { cookie: buildSessionCookieHeader(ada.shiftboardId) } }
      );
      return (await res.json()).mailingLists.datanerds;
    };
    const on = { list: "datanerds", wants: true };
    const off = { list: "datanerds", wants: false };

    // who may do what
    expect((await request.post("/api/cron/mailing-lists")).status()).toBe(401);
    for (const data of [
      { list: "datanerds", members: [] }, // a failed read must not untick everyone
      { list: "census", members: [OWNER] },
    ])
      expect(
        (
          await request.post("/api/cron/mailing-lists", { data, headers: CRON })
        ).status()
      ).toBe(400);
    expect(
      (await tick(ada.shiftboardId, on, ADMIN_VOLUNTEER.shiftboardId)).status()
    ).toBe(403);
    expect(
      (
        await tick(ada.shiftboardId, { list: "constructor", wants: true })
      ).status()
    ).toBe(400);
    expect((await tick(ada.shiftboardId, { list: "datanerds" })).status()).toBe(
      400
    );
    expect((await tick(quiet.shiftboardId, on)).status()).toBe(403);

    // tick → added → confirmed
    expect((await tick(ada.shiftboardId, on)).status()).toBe(201);
    expect(await box()).toEqual({ onList: false, wants: true });
    expect(await sync([])).toEqual({ add: [ada.email], remove: [], seen: 0 });
    // a dry run reports the change and saves nothing
    expect(await sync([ada.email], { dryRun: true })).toMatchObject({
      seen: 1,
    });
    expect(await box()).toEqual({ onList: false, wants: true });
    expect(await sync([ada.email])).toEqual({ add: [], remove: [], seen: 1 });
    expect(await box()).toEqual({ onList: true, wants: true });
    expect(await sync([ada.email])).toEqual({ add: [], remove: [], seen: 0 });

    // untick → taken off
    expect((await tick(ada.shiftboardId, off)).status()).toBe(201);
    expect(await sync([ada.email])).toMatchObject({ remove: [ada.email] });
    await sync([]);
    expect(await box()).toEqual({ onList: false, wants: false });

    // joined, then left through Google: unticked and not added again
    await sync([ada.email]);
    expect(await box()).toEqual({ onList: true, wants: true });
    expect(await sync([])).toMatchObject({ add: [], seen: 1 });
    expect(await box()).toEqual({ onList: false, wants: false });
    expect(await sync([])).toEqual({ add: [], remove: [], seen: 0 });

    // the change history names the job
    const [rows] = await getPool().query(
      "SELECT changed_by FROM op_mailing_list WHERE shiftboard_id = ? AND list = 'datanerds'",
      [ada.shiftboardId]
    );
    expect((rows as { changed_by: number }[])[0].changed_by).toBe(-4);
  });

  // the e2e build runs on-playa unless NEXT_PUBLIC_PIN_ENABLED=false
  const isTabletBuild = process.env.NEXT_PUBLIC_PIN_ENABLED !== "false";

  test("tablets keep the links that can be emailed", async ({ page }) => {
    test.skip(!isTabletBuild, "off-playa shows the checkboxes");
    await signInAs(page, ada);
    await page.goto(`/volunteers/${ada.shiftboardId}/info`);
    await expect(
      page.getByRole("button", { name: "Join the Census server" })
    ).toBeVisible();
    await expect(page.getByLabel(/mailing list/)).toHaveCount(0);
    await expect(page.getByText("Connect my Discord account")).toHaveCount(0);
  });

  test("off-playa: tick a box, see it go through, connect Discord here", async ({
    context,
    page,
    request,
  }) => {
    test.skip(isTabletBuild, "needs the off-playa build");
    await clear();
    await context.addCookies([
      {
        domain: "localhost",
        name: "census-session",
        path: "/",
        value: buildSessionCookieValue(ada.shiftboardId),
      },
    ]);
    // the last hop of an Okta sign-in: the page keeps who it is in localStorage
    const account = JSON.stringify({
      playaName: ada.playaName,
      roleList: [],
      shiftboardId: ada.shiftboardId,
      worldName: ada.worldName,
    });
    const info = `/volunteers/${ada.shiftboardId}/info`;
    await page.goto(
      `/auth/complete?${new URLSearchParams({ data: account, returnTo: info })}`
    );
    await page.waitForURL(`**${info}`);
    const box = page.getByLabel("Join the Data Nerds mailing list");
    await expect(box).not.toBeChecked();
    await box.click();
    await expect(box).toBeChecked();
    await expect(page.getByText(`Adding ${ada.email}.`)).toBeVisible();

    await request.post("/api/cron/mailing-lists", {
      data: { list: "datanerds", members: [OWNER, ada.email] },
      headers: CRON,
    });
    await page.reload();
    await expect(page.getByText(`On the list: ${ada.email}`)).toBeVisible();
    await expect(
      page.getByLabel("Join the year-round mailing list")
    ).not.toBeChecked();

    // Discord: both steps are in this box and on the checklist
    await expect(
      page.getByText("Join the Census Discord and connect your account")
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Join the Census server" })
    ).toHaveCount(2);
    const connect = page.getByRole("link", {
      name: "Connect my Discord account",
    });
    await expect(connect).toHaveCount(2);
    await expect(connect.first()).toHaveAttribute("href", "/api/auth/discord");
  });
});
