import { type APIRequestContext, expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { FUTURE_SHIFT } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #1057 item 3: publishing a shift type is all or nothing, and nothing it was
// given goes missing without an error.
const SUPER = 1;
const NO_SUCH_POSITION = 9_000_699;
const typePath = `/api/shifts/types/${FUTURE_SHIFT.shiftNameId}`;
const day = FUTURE_SHIFT.startTime.slice(0, 10);

const slot = (positionId: number, timePositionId = 0) => ({
  alias: "x",
  positionId,
  sapPoints: 1,
  slots: 2,
  timePositionId,
});
const time = (
  timeId: number,
  instance: string,
  hours: [string, string],
  positionList = [slot(FUTURE_SHIFT.positionTypeId)]
) => ({
  canceled: false,
  endTime: `${day} ${hours[1]}`,
  instance,
  meal: "None",
  notes: "",
  positionList,
  startTime: `${day} ${hours[0]}`,
  timeId,
});
const body = (name: string, timeList: ReturnType<typeof time>[]) =>
  JSON.stringify({
    information: {
      category: { id: FUTURE_SHIFT.categoryId },
      details: "",
      hiddenRole: { id: null },
      isCheckInDefault: false,
      isCore: false,
      isOffPlaya: false,
      name,
    },
    timeList,
  });

const rowsOf = async (sql: string, params: unknown[] = []) => {
  const [rows] = await getPool().query<RowDataPacket[]>(sql, params);
  return rows;
};
const typeNamed = (name: string) =>
  rowsOf("SELECT shift_name_id FROM op_shift_name WHERE shift_name = ?", [
    name,
  ]);
// the API gives new rows ids the shared cleanup doesn't know about
const dropTestTypes = async () => {
  const mine = `SELECT shift_name_id FROM op_shift_name
    WHERE shift_name_id = ${FUTURE_SHIFT.shiftNameId} OR shift_name LIKE 'E2E Atomic%'`;
  const db = getPool();
  await db.query(
    `DELETE FROM op_shift_time_position WHERE shift_times_id IN
      (SELECT shift_times_id FROM op_shift_times WHERE shift_name_id IN (${mine}))`
  );
  await db.query(
    `DELETE FROM op_shift_times WHERE shift_name_id IN (${mine})`
  );
  await db.query(
    "DELETE FROM op_shift_name WHERE shift_name LIKE 'E2E Atomic%'"
  );
};

// what the editor shows: [instance, position ids] per time
const shown = async (request: APIRequestContext) => {
  const res = await (await request.get(typePath)).json();
  return res.timeList.map(
    (t: { instance: string; positionList: { positionId: number }[] }) => [
      t.instance,
      t.positionList.map((p) => p.positionId),
    ]
  );
};

test.describe("publishing a shift type is all or nothing (#1057)", () => {
  test.use({
    extraHTTPHeaders: {
      cookie: buildSessionCookieHeader(SUPER),
      "x-census-publish": "1",
    },
  });
  const KEEP = FUTURE_SHIFT.positionTypeId;
  const A: [string, string] = ["08:00", "10:00"];
  const B: [string, string] = ["12:00", "14:00"];
  // the seeded time, as the editor would send it back
  const seeded = () =>
    time(
      FUTURE_SHIFT.shiftTimesId,
      "A",
      [
        FUTURE_SHIFT.startTime.slice(11, 16),
        FUTURE_SHIFT.endTime.slice(11, 16),
      ],
      [slot(KEEP, FUTURE_SHIFT.timePositionId)]
    );

  test.beforeEach(async () => {
    await dropTestTypes();
    await cleanupAllTestData();
    await insertFullShift(FUTURE_SHIFT);
  });
  test.afterAll(async () => {
    await dropTestTypes();
    await cleanupAllTestData();
    await closePool();
  });

  test("a new type with an Instance used twice is refused, by name", async ({
    request,
  }) => {
    const res = await request.post("/api/shifts/types", {
      data: body("E2E Atomic Twice", [time(-1, "A", A), time(-2, "A", B)]),
    });
    expect(res.status()).toBe(400);
    const { message } = await res.json();
    expect(message).toContain('"A"');
    expect(message).toContain(`${day} 12:00`);
    expect(await typeNamed("E2E Atomic Twice")).toHaveLength(0);
  });

  test("a save that fails part way leaves nothing behind", async ({
    request,
  }) => {
    const times = [time(-1, "B", A, [slot(NO_SUCH_POSITION)])];
    const created = await request.post("/api/shifts/types", {
      data: body("E2E Atomic Half", times),
    });
    expect(created.ok()).toBe(false);
    expect(await typeNamed("E2E Atomic Half")).toHaveLength(0);

    const updated = await request.patch(typePath, {
      data: body("E2E Atomic Renamed", [seeded(), ...times]),
    });
    expect(updated.ok()).toBe(false);
    expect(await typeNamed("E2E Atomic Renamed")).toHaveLength(0);
    expect(
      await rowsOf("SELECT 1 FROM op_shift_times WHERE shift_name_id = ?", [
        FUTURE_SHIFT.shiftNameId,
      ])
    ).toHaveLength(1);
  });

  test("swapping two Instances is refused clearly and changes nothing", async ({
    request,
  }) => {
    const added = await request.patch(typePath, {
      data: body(FUTURE_SHIFT.shiftName, [seeded(), time(-1, "B", B)]),
    });
    expect(added.status()).toBe(200);
    const [second] = await rowsOf(
      "SELECT t.shift_times_id, p.time_position_id FROM op_shift_times t JOIN op_shift_time_position p ON p.shift_times_id = t.shift_times_id WHERE t.shift_instance = 'B' AND t.shift_name_id = ?",
      [FUTURE_SHIFT.shiftNameId]
    );
    const res = await request.patch(typePath, {
      data: body("E2E Atomic Swapped", [
        { ...seeded(), instance: "B" },
        time(second.shift_times_id, "A", B, [
          slot(KEEP, second.time_position_id),
        ]),
      ]),
    });
    expect(res.status()).toBe(409);
    expect((await res.json()).message).toContain("Instance");
    expect(await typeNamed("E2E Atomic Swapped")).toHaveLength(0);
  });

  test("a removed time added again comes back with its positions", async ({
    request,
  }) => {
    for (const timeList of [
      [seeded(), time(-1, "B", B)],
      [seeded()],
      [seeded(), time(-2, "C", B)],
    ]) {
      const res = await request.patch(typePath, {
        data: body(FUTURE_SHIFT.shiftName, timeList),
      });
      expect(res.status()).toBe(200);
    }
    expect(await shown(request)).toContainEqual(["C", [KEEP]]);
  });

  test("and can take the Instance of a time removed in the same edit", async ({
    request,
  }) => {
    const later = time(-2, "C", ["16:00", "18:00"]);
    for (const timeList of [
      [seeded(), time(-1, "B", B)],
      [seeded()],
      [seeded(), later],
      [seeded(), time(-3, "C", B)],
    ]) {
      const res = await request.patch(typePath, {
        data: body(FUTURE_SHIFT.shiftName, timeList),
      });
      expect(res.status()).toBe(200);
    }
    expect(await shown(request)).toContainEqual(["C", [KEEP]]);
  });

  test("a position removed and added again in one edit stays", async ({
    request,
  }) => {
    const res = await request.patch(typePath, {
      data: body(FUTURE_SHIFT.shiftName, [
        { ...seeded(), positionList: [slot(KEEP)] },
      ]),
    });
    expect(res.status()).toBe(200);
    expect(await shown(request)).toEqual([["A", [KEEP]]]);
  });
});
