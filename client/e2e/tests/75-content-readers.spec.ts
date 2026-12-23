import { expect, test } from "@playwright/test";

import { makeTestVolunteer } from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// GET /api/content sends each reader the copy meant for them.
const ROLE_CONTENT_EDITOR_ID = 2000047;
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_760,
  playaName: "E2E CopyReader",
  worldName: "Copy Reader",
  email: "e2e-copy-reader@test.local",
  passcode: "7600",
});
const editor = makeTestVolunteer({
  shiftboardId: 9_000_761,
  playaName: "E2E CopyEditor",
  worldName: "Copy Editor",
  email: "e2e-copy-editor@test.local",
  passcode: "7610",
});
const SLUGS = [
  "home.headline",
  "help.my-profile.security",
  "fact.contact.census-manager",
  "e2enew.block", // a prefix nobody has listed
];
const clear = () =>
  getPool().query("DELETE FROM op_content WHERE slug IN (?)", [SLUGS]);

test.describe("published copy by reader", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clear();
    await insertVolunteer(volunteer);
    await insertVolunteer(editor);
    await assignRole(editor.shiftboardId, ROLE_CONTENT_EDITOR_ID);
    for (const slug of SLUGS) {
      await getPool().execute(
        `INSERT INTO op_content (slug, html, is_draft, valid_from)
         VALUES (?, '<p>ok<script>x()</script></p>', FALSE, NOW())`,
        [slug]
      );
    }
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("signed out, signed in and editor each get their own set, cleaned", async ({
    request,
  }) => {
    const read = async (id?: number) => {
      const all = (await (
        await request.get("/api/content", {
          headers: id ? { cookie: buildSessionCookieHeader(id) } : {},
        })
      ).json()) as Record<string, { html: string }>;
      for (const slug of SLUGS) {
        if (all[slug]) expect(all[slug].html).toBe("<p>ok</p>");
      }
      return SLUGS.filter((slug) => all[slug]);
    };
    expect(await read()).toEqual([SLUGS[0]]);
    // help is not sent here: /api/help serves it, filtered by audience
    expect(await read(volunteer.shiftboardId)).toEqual([SLUGS[0], SLUGS[3]]);
    expect(await read(editor.shiftboardId)).toEqual(SLUGS);
  });
});
