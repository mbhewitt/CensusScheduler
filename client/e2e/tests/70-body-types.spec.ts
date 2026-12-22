import { expect, test, type APIRequestContext } from "@playwright/test";

import { buildDeviceCookieValue, DEVICE_COOKIE_NAME } from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";

// #852: a body field of the wrong type is answered 400, before any query.
// The pages' own requests are covered by their specs.

// a data-entry laptop as well, which keying a form needs
const laptop = buildDeviceCookieValue("e2e-types", undefined, "data-entry");
const headers = {
  cookie: `${buildSessionCookieHeader(1)}; ${DEVICE_COOKIE_NAME}=${laptop}`,
};
type Method = "DELETE" | "PATCH" | "POST";

const refused = async (
  request: APIRequestContext,
  cases: [Method, string, object][]
) => {
  for (const [method, url, body] of cases) {
    const res = await request.fetch(url, {
      data: JSON.stringify(body),
      headers,
      method,
    });
    expect(res.status(), `${method} ${url} ${JSON.stringify(body)}`).toBe(400);
  }
};

const list = [1];
const object = { a: 1 };

test.describe("request body field types", () => {
  test("own info", async ({ request }) => {
    const url = "/api/volunteers/1/info";
    await refused(request, [
      ["PATCH", url, { arrivalDateId: list }],
      ["PATCH", url, { location: object }],
      ["PATCH", url, { location: "x".repeat(256) }],
    ]);
  });

  test("roster", async ({ request }) => {
    const url = "/api/shifts/1/volunteers";
    const row = { shiftboardId: 1, timePositionId: 1 };
    const checkIn = { ...row, updateType: "updateTypeCheckIn" };
    await refused(request, [
      ["PATCH", url, { ...checkIn, isCheckedIn: "yes" }],
      ["PATCH", url, { ...checkIn, isCheckedIn: true, shiftboardId: list }],
      ["DELETE", url, { ...row, timePositionId: object }],
    ]);
  });

  test("roles", async ({ request }) => {
    await refused(request, [
      [
        "POST",
        "/api/roles/behavioral-standards",
        { isBehavioralStandardsSigned: true, shiftboardId: list },
      ],
      ["POST", "/api/roles/1000012/volunteers", { shiftboardId: object }],
      ["DELETE", "/api/roles/1000012/volunteers", { shiftboardId: list }],
      ["PATCH", "/api/roles/9000999/display", { checked: object }],
      ["PATCH", "/api/roles/9000999/discord", { checked: "1" }],
    ]);
  });

  test("SAPs", async ({ request }) => {
    await refused(request, [
      ["POST", "/api/saps/notes", { shiftboardId: list }],
      ["POST", "/api/saps/notes", { email: object }],
      [
        "POST",
        "/api/saps/date-choice",
        { date: ["2027-08-30"], shiftboardId: 1 },
      ],
      ["POST", "/api/saps/assign", { shiftboardId: object }],
    ]);
  });

  test("dates, positions and shift types", async ({ request }) => {
    const position = { name: "E2E types", prerequisite: {}, role: {} };
    const information = { category: { id: 1 }, name: "E2E types" };
    await refused(request, [
      ["POST", "/api/dates", { date: object, name: "E2E types" }],
      ["PATCH", "/api/dates/1", { date: "soon", name: "E2E types" }],
      ["POST", "/api/shifts/positions", { ...position, role: { id: list } }],
      ["PATCH", "/api/shifts/positions/1", { ...position, lead: "no" }],
      [
        "POST",
        "/api/shifts/types",
        { information: { ...information, category: { id: list } } },
      ],
      [
        "PATCH",
        "/api/shifts/types/1",
        { information: { ...information, isCore: object }, timeList: [] },
      ],
    ]);
  });

  test("history and data entry", async ({ request }) => {
    await refused(request, [
      [
        "POST",
        "/api/history",
        {
          at: "2027-01-01",
          key: { shiftboard_id: list },
          table: "op_volunteers",
        },
      ],
      ["POST", "/api/data-entry/forms", { envelopeId: list, seq: 1 }],
    ]);
  });
});
