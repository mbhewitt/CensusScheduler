import { strict as assert } from "node:assert";
import { test } from "node:test";

import { isName, shiftTypeProblem } from "../../src/lib/setupRules";

const ok = {
  information: { category: { id: 7 }, name: "Gate" },
  timeList: [
    {
      endTime: "2027-08-30 12:00",
      positionList: [{ sapPoints: 4, slots: 3 }],
      startTime: "2027-08-30 08:00",
    },
  ],
};

test("setup forms' required fields, server-side (#852)", () => {
  assert.equal(shiftTypeProblem(ok), null);
  assert.ok(
    shiftTypeProblem({ ...ok, information: { ...ok.information, name: " " } })
  );
  assert.ok(
    shiftTypeProblem({ ...ok, information: { name: "x", category: { id: 0 } } })
  );
  const time = ok.timeList[0];
  assert.ok(
    shiftTypeProblem({
      ...ok,
      timeList: [{ ...time, endTime: time.startTime }],
    })
  );
  assert.ok(
    shiftTypeProblem({
      ...ok,
      timeList: [{ ...time, positionList: [{ sapPoints: 4, slots: 0 }] }],
    })
  );
  assert.equal(isName("Data entry"), true);
  assert.equal(isName(""), false);
  assert.equal(isName(undefined), false);
});

test("a time takes each position once (#1057)", () => {
  const position = { positionId: 5, sapPoints: 4, slots: 3 };
  const time = ok.timeList[0];
  assert.equal(
    shiftTypeProblem({
      ...ok,
      timeList: [
        { ...time, positionList: [position, { ...position, positionId: 6 }] },
      ],
    }),
    null
  );
  assert.ok(
    shiftTypeProblem({
      ...ok,
      timeList: [{ ...time, positionList: [position, position] }],
    })
  );
});
