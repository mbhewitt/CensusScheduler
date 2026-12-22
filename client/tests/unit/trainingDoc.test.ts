import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { mergeCourse, parseDoc } from "../../src/lib/trainingDoc";

// #956: a Google Doc web-page export becomes a course
const read = (p: string) => readFileSync(path.join(__dirname, "../..", p), "utf8");
const html = read("e2e/fixtures/training-doc/Sample.html");
const sample = () => JSON.parse(read("training-sample/courses/sample.json"));

test("headings make sections and pages; editors' notes stay out", () => {
  const doc = parseDoc(html);
  assert.equal(doc.title, "Counting Rubber Ducks");
  assert.deepEqual(doc.intro, []); // the title and contents lines aren't text
  assert.deepEqual(
    doc.sections.map((s) => [s.title, s.lessons.map((l) => l.title)]),
    [["At the pond", ["Gear up", "After the pond"]]]
  );
  const [gear, after] = doc.sections[0].lessons;
  assert.deepEqual(gear.blocks, [
    { level: 3, text: "What to bring", type: "heading" },
    { text: "Bring a clicker, a towel and a hat.", type: "paragraph" },
    {
      links: [
        { href: "https://example.org/ducks", kind: "external", text: "Duck facts" },
      ],
      text: "Duck facts",
      type: "paragraph",
    },
    {
      items: ["Clicker", "Towel", "Waterproof pencil"],
      ordered: false,
      type: "list",
    },
    {
      alt: "A plain yellow square standing in for a duck",
      src: "images/image1.png",
      type: "image",
    },
    { text: "Count twice, splash once.", type: "quote" },
  ]);
  assert.deepEqual(after.blocks[1], { text: "Not a link", type: "paragraph" });
  assert.doesNotMatch(JSON.stringify(doc), /Editor note|\[a\]|javascript:/);
});

test("a level used alone makes pages with no lessons", () => {
  const doc = parseDoc("<body><h5>One</h5><p>a</p><h5>Two</h5></body>");
  assert.deepEqual(
    doc.sections.map((s) => [s.title, s.lessons.length]),
    [
      ["One", 0],
      ["Two", 0],
    ]
  );
});

test("a pull keeps ids, quizzes and what a document can't hold", () => {
  const { changes, course } = mergeCourse(sample(), parseDoc(html), "sample");
  const [section] = course.sections;
  const [gear, after] = section.lessons;
  assert.equal(section.id, 9100002);
  assert.equal(gear.id, 9100003);
  assert.equal(gear.audio.length, 1);
  assert.deepEqual(
    gear.blocks.slice(-2).map((b) => b.type),
    ["document", "scenario"]
  );
  assert.deepEqual(course.ungroupedQuizzes, sample().ungroupedQuizzes);
  assert.equal(course.overview?.id, 9100001);
  assert.ok(after.id > 2e9);
  assert.equal(course.counts.lessons, 2);
  const diff = changes.join("\n");
  assert.match(diff, /\+ new page "After the pond"/);
  assert.match(diff, /- Bring a clicker and a towel\./);
  assert.match(diff, /\+ Bring a clicker, a towel and a hat\./);

  // the same document again changes nothing
  assert.deepEqual(mergeCourse(course, parseDoc(html), "sample").changes, []);

  // a renamed heading is still the same page
  const renamed = mergeCourse(
    course,
    parseDoc(html.replace(">Gear up<", ">Kit<")),
    "sample"
  );
  assert.equal(renamed.course.sections[0].lessons[0].id, 9100003);
  assert.match(renamed.changes.join("\n"), /"Gear up" renamed "Kit"/);
});

test("a section's quiz outlives its section", () => {
  const before = sample();
  before.sections[0].quizzes = before.ungroupedQuizzes;
  delete before.ungroupedQuizzes;
  const { changes, course } = mergeCourse(
    before,
    parseDoc("<body><h1>Somewhere else</h1><p>x</p></body>"),
    "sample"
  );
  assert.equal(course.ungroupedQuizzes?.[0].id, 9100004);
  assert.match(changes.join("\n"), /quiz "Duck check" kept/);
  assert.match(changes.join("\n"), /- page "Gear up" removed/);
});
