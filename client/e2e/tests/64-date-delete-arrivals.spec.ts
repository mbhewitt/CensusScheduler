import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { signInAsBuiltinAdmin } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
  setArrivalDate,
} from "../helpers/db";

// #1057 item 2: a date that is someone's arrival day can't be deleted.
const DATE = { day: "2031-03-15", id: 9_000_770, name: "E2EArrive" };
const VOLUNTEER = {
  email: "e2e-arriver@test.local",
  passcode: "5678",
  playaName: "E2E Arriver",
  shiftboardId: 9_000_771,
  worldName: "Arriving Person",
};

const isDeleted = async () => {
  const [[row]] = await getPool().query<RowDataPacket[]>(
    "SELECT delete_date FROM op_dates WHERE date_id = ?",
    [DATE.id]
  );
  return Boolean(row.delete_date);
};
const dropDate = () =>
  getPool().query("DELETE FROM op_dates WHERE date_id = ?", [DATE.id]);

test.describe("deleting an arrival day (#1057)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await dropDate();
    await getPool().query(
      "INSERT INTO op_dates (date_id, date, datename, delete_date) VALUES (?, ?, ?, false)",
      [DATE.id, DATE.day, DATE.name]
    );
    await insertVolunteer(VOLUNTEER);
    await setArrivalDate(VOLUNTEER.shiftboardId, DATE.id);
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await dropDate();
    await closePool();
  });

  test("is refused by the API and the dialog until nobody arrives then", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    const refused = await page.request.delete(`/api/dates/${DATE.id}`);
    expect(refused.status()).toBe(409);
    expect((await refused.json()).message).toContain(
      "arrival day of 1 volunteer"
    );
    expect(await isDeleted()).toBe(false);

    await page.goto("/dates");
    await page
      .getByRole("row")
      .filter({ hasText: DATE.name })
      .getByRole("button")
      .click();
    await page.getByRole("menuitem", { name: "Delete date" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("is the arrival day of 1 volunteer");
    await expect(
      dialog.getByRole("button", { name: "Delete date" })
    ).toBeDisabled();

    await setArrivalDate(VOLUNTEER.shiftboardId, null);
    expect((await page.request.delete(`/api/dates/${DATE.id}`)).status()).toBe(
      200
    );
    expect(await isDeleted()).toBe(true);
  });
});
