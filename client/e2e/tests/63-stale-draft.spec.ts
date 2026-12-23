import { type APIRequestContext, expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { FUTURE_SHIFT, signInAsBuiltinAdmin } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #1057 item 1: an old draft of a shift type does not undo later changes, and
// is never silently replaced.
const SUPER = 1;
const typePath = `/api/shifts/types/${FUTURE_SHIFT.shiftNameId}`;
const timePath = `${typePath}/times/${FUTURE_SHIFT.shiftTimesId}`;
const cancelPath = `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/cancel`;

// the whole type, as the edit form sends it
const typeBody = (notes: string, basedOn?: string) => ({
  basedOn,
  information: {
    category: { id: FUTURE_SHIFT.categoryId },
    details: "",
    hiddenRole: { id: null },
    isCheckInDefault: false,
    isCore: false,
    isOffPlaya: false,
    name: FUTURE_SHIFT.shiftName,
  },
  timeList: [
    {
      canceled: false,
      endTime: FUTURE_SHIFT.endTime,
      instance: "A",
      meal: "None",
      notes,
      positionList: [
        {
          alias: "x",
          positionId: FUTURE_SHIFT.positionTypeId,
          sapPoints: 1,
          slots: 3,
          timePositionId: FUTURE_SHIFT.timePositionId,
        },
      ],
      startTime: FUTURE_SHIFT.startTime,
      timeId: FUTURE_SHIFT.shiftTimesId,
    },
  ],
});

const version = async (request: APIRequestContext): Promise<string> =>
  (await (await request.get(typePath)).json()).version;
const saveDraft = (request: APIRequestContext, path: string, after: unknown) =>
  request.post("/api/drafts", {
    data: JSON.stringify({
      after,
      before: null,
      label: "E2E draft",
      method: "PATCH",
      path,
    }),
  });
// as publishDraft replays it
const publish = (request: APIRequestContext, path: string, after: unknown) =>
  request.patch(path, { data: JSON.stringify(after) });
const cancel = async (request: APIRequestContext, canceled: boolean) => {
  const res = await request.patch(cancelPath, {
    data: JSON.stringify({ canceled }),
  });
  expect(res.status()).toBe(200);
};
const shiftRow = async () => {
  const [[row]] = await getPool().query<RowDataPacket[]>(
    "SELECT canceled, notes FROM op_shift_times WHERE shift_times_id = ?",
    [FUTURE_SHIFT.shiftTimesId]
  );
  return { canceled: Boolean(row.canceled), notes: row.notes ?? "" };
};

test.beforeEach(async () => {
  await cleanupAllTestData();
  await insertFullShift(FUTURE_SHIFT);
});
test.afterAll(async () => {
  await cleanupAllTestData();
  await closePool();
});

test.describe("old shift type drafts (#1057)", () => {
  test.use({
    extraHTTPHeaders: {
      cookie: buildSessionCookieHeader(SUPER),
      "x-census-publish": "1",
    },
  });

  test("publishing does not restore a shift canceled after the form loaded", async ({
    request,
  }) => {
    const after = typeBody("bring water", await version(request));
    expect((await saveDraft(request, typePath, after)).status()).toBe(201);
    await cancel(request, true);

    const res = await publish(request, typePath, after);
    expect(res.status()).toBe(409);
    const { message } = await res.json();
    expect(message).toContain("canceled (by ");
    expect(message).toContain("Discard it");
    expect(await shiftRow()).toEqual({ canceled: true, notes: "" });
  });

  test("a draft saved before this check is judged from when it was saved", async ({
    request,
  }) => {
    const after = typeBody("bring water");
    expect((await saveDraft(request, typePath, after)).status()).toBe(201);
    // saved_at is whole seconds
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await cancel(request, true);

    expect((await publish(request, typePath, after)).status()).toBe(409);
    expect((await shiftRow()).canceled).toBe(true);
  });

  test("a change that was changed back does not block publishing", async ({
    request,
  }) => {
    const after = typeBody("bring water", await version(request));
    await cancel(request, true);
    await cancel(request, false);

    expect((await publish(request, typePath, after)).status()).toBe(200);
    expect(await shiftRow()).toEqual({
      canceled: false,
      notes: "bring water",
    });
  });

  test("a removed time is reported without row ids", async ({ request }) => {
    const after = typeBody("bring water", await version(request));
    const none = { ...typeBody("", await version(request)), timeList: [] };
    expect((await publish(request, typePath, none)).status()).toBe(200);

    const res = await publish(request, typePath, after);
    expect(res.status()).toBe(409);
    const { message } = await res.json();
    expect(message).toContain("removed (by ");
    expect(message).not.toContain(String(FUTURE_SHIFT.shiftTimesId));
  });

  test("a draft of one time is refused after that time changed", async ({
    request,
  }) => {
    const after = { basedOn: await version(request), notes: "bring water" };
    expect((await saveDraft(request, timePath, after)).status()).toBe(201);
    await cancel(request, true);

    const res = await publish(request, timePath, after);
    expect(res.status()).toBe(409);
    expect((await res.json()).message).toContain("canceled (by ");
    expect((await shiftRow()).notes).toBe("");
  });
});

test.describe("a waiting shift type draft (#1057)", () => {
  test("a waiting draft is not replaced; the form offers to discard it", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    // signed in as the page is
    const request = page.request;
    const first = typeBody("first", await version(request));
    expect((await saveDraft(request, typePath, first)).status()).toBe(201);
    const second = await saveDraft(request, typePath, typeBody("second"));
    expect(second.status()).toBe(409);
    expect((await second.json()).message).toContain("already waiting");

    await page.goto(`/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`);
    const notice = page.getByRole("alert").filter({
      hasText: "This page shows the published version, not the draft.",
    });
    await expect(notice).toBeVisible();
    await expect(notice.getByRole("link", { name: "Review" })).toBeVisible();
    page.on("dialog", (dialog) => dialog.accept());
    await notice.getByRole("button", { name: "Discard" }).click();
    await expect(notice).toBeHidden();

    expect(
      (await saveDraft(request, typePath, typeBody("second"))).status()
    ).toBe(201);
  });
});

test.describe("form drafts (#1062)", () => {
  test.use({
    extraHTTPHeaders: {
      cookie: buildSessionCookieHeader(SUPER),
      "x-census-publish": "1",
    },
  });
  let formId = 0;
  let path = "";
  const body = (title: string) => ({ status: "published", title });

  test.beforeEach(async ({ request }) => {
    await getPool().query("DELETE FROM op_drafts");
    await getPool().query("DELETE FROM op_forms WHERE slug = 'e2e-stale'");
    const made = await request.post("/api/forms", {
      data: JSON.stringify({
        slug: "e2e-stale",
        title: "E2E Stale form",
        year: 2099,
      }),
    });
    ({ formId } = await made.json());
    path = `/api/forms/${formId}`;
    const live = await publish(request, path, { status: "published" });
    expect(live.status()).toBe(200);
  });
  test.afterAll(async () => {
    await getPool().query("DELETE FROM op_drafts");
    await getPool().query("DELETE FROM op_forms WHERE slug = 'e2e-stale'");
  });

  test("a bad or a second draft is refused when it is saved", async ({
    request,
  }) => {
    const bad = await saveDraft(request, path, body(" "));
    expect(bad.status()).toBe(400);
    expect((await bad.json()).message).toBe("Title can't be blank.");
    expect((await saveDraft(request, path, body("first"))).status()).toBe(201);
    const second = await saveDraft(request, path, body("second"));
    expect(second.status()).toBe(409);
    expect((await second.json()).message).toContain("already waiting");

    const type = await saveDraft(request, typePath, { timeList: [] });
    expect(type.status()).toBe(400);
  });

  test("an old draft does not publish again a form taken back to draft", async ({
    request,
  }) => {
    const after = body("newer title");
    expect((await saveDraft(request, path, after)).status()).toBe(201);
    // saved_at is whole seconds
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const back = await publish(request, path, { status: "draft" });
    expect(back.status()).toBe(200);

    const res = await publish(request, path, after);
    expect(res.status()).toBe(409);
    expect((await res.json()).message).toContain(
      "Status published to draft (by "
    );
    const { form } = await (await request.get(path)).json();
    expect(form).toMatchObject({ status: "draft", title: "E2E Stale form" });
  });

  test("the form editor says a draft is waiting, and can discard it", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto(`/forms/${formId}/edit`);
    await page.getByRole("textbox", { name: "Title" }).fill("first edit");
    await page.getByRole("button", { name: /^Save/ }).first().click();
    const notice = page.getByRole("alert").filter({
      hasText: "This page shows the published version, not the draft.",
    });
    await expect(notice).toBeVisible();
    page.on("dialog", (dialog) => dialog.accept());
    await notice.getByRole("button", { name: "Discard" }).click();
    await expect(notice).toBeHidden();
  });
});
