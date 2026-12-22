import assert from "node:assert/strict";
import { test } from "node:test";

import { draftRows } from "../../src/lib/drafts";

const names = {
  category: { 7: "Gate Sampling", 8: "Greeters" },
  role: { 3: "Ranger" },
  type: { 12: "Exodus" },
};
const time = (timeId: number, startTime: string, slots: number) => ({
  canceled: false,
  instance: `I${timeId}`,
  positionList: [
    {
      alias: "A",
      name: "Sampler",
      positionId: 41,
      sapPoints: 4,
      slots,
      timePositionId: timeId * 10,
    },
  ],
  startTime,
  timeId,
});
const type = (categoryId: number, timeList: unknown[]) => ({
  information: {
    category: { id: categoryId },
    hiddenRole: { id: null },
    isCore: false,
  },
  timeList,
});

test("a draft card uses the screens' labels and names (#1057)", () => {
  const first = time(1, "2027-08-30 08:00", 2);
  const second = time(2, "2027-08-31 09:00", 2);
  // the first time goes, the second gets a slot, the category changes
  assert.deepEqual(
    draftRows(
      type(7, [first, second]),
      type(8, [time(2, "2027-08-31 09:00", 3)]),
      names
    ).filter((r) => r.key.includes("Slots") || r.key.includes("Category")),
    [
      {
        after: "Greeters",
        before: "Gate Sampling",
        key: "Information \u203a Category",
      },
      {
        after: null,
        before: "2",
        key: "Times \u203a Aug 30, 08:00 (I1) \u203a Positions \u203a Sampler \u203a Slots",
      },
      {
        after: "3",
        before: "2",
        key: "Times \u203a Aug 31, 09:00 (I2) \u203a Positions \u203a Sampler \u203a Slots",
      },
    ]
  );
  const text = JSON.stringify(
    draftRows(null, type(7, [first]), names).map((r) => r.key)
  );
  assert.doesNotMatch(text, /timeList|positionList|sapPoints|Id\b|isCore/);
  assert.match(text, /CSP/);
});

test("ids in publishing windows, positions and forms become names", () => {
  assert.deepEqual(draftRows(null, { shiftNameId: 12 }, names), [
    { after: "Exodus", before: null, key: "Shifts" },
  ]);
  assert.deepEqual(
    draftRows(
      { prerequisite: { id: 7 }, role: { id: 3 } },
      { prerequisite: { id: 0 }, role: { id: 99 } },
      names
    ),
    [
      { after: "", before: "Gate Sampling", key: "Prerequisite" },
      { after: "(removed)", before: "Ranger", key: "Role" },
    ]
  );
  assert.deepEqual(
    draftRows({ inviteRoleIds: [] }, { inviteRoleIds: [3] }, names),
    [{ after: "Ranger", before: "", key: "Only for roles" }]
  );
});
