import assert from "node:assert/strict";
import { test } from "node:test";

import {
  checkAnswers,
  type IFormQuestion,
  questionsFor,
} from "../../src/lib/forms";

const NO_CAMPING = 2000041;
const questions: IFormQuestion[] = [
  { id: "camping", label: "Camp?", type: "yesno", hiddenRoleIds: [NO_CAMPING] },
  {
    id: "camp_size",
    label: "Size?",
    type: "text",
    showIf: { equals: "Yes", id: "camping" },
  },
  { id: "notes", label: "Notes", type: "text" },
];

test("a hidden role drops the question and anything branching off it", () => {
  const mine = questionsFor(questions, new Set([NO_CAMPING]));
  const raw = { camp_size: "big", camping: "Yes", notes: "hi" };
  assert.deepEqual(checkAnswers(mine, raw), { answers: { notes: "hi" } });
});

test("everyone else still gets it", () => {
  const mine = questionsFor(questions, new Set([1]));
  const raw = { camp_size: "big", camping: "Yes", notes: "hi" };
  assert.deepEqual(checkAnswers(mine, raw), { answers: raw });
});
