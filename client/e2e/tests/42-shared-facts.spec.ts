import { expect, test, type APIRequestContext } from "@playwright/test";

import { closePool, getPool } from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #795 4c: shared facts. The reminder .ics files carry the published
// calendar survey link; one published empty falls back to the general link.
const ADMIN = 1; // builtin SuperAdmin
const FILE = "/census-reminders/2027-census-reminder-tuesday-noon.ics";
const BUILT_IN = "https://census.burningman.org";
const clearFacts = () =>
  getPool().execute("DELETE FROM op_content WHERE slug LIKE 'fact.%'");
const publish = async (
  request: APIRequestContext,
  slug: string,
  html: string
) => {
  const headers = { cookie: buildSessionCookieHeader(ADMIN) };
  const versions = await (
    await request.get(`/api/content/${slug}`, { headers })
  ).json();
  const head = versions.find((v: { isCurrent: boolean }) => v.isCurrent);
  const draft = await (
    await request.put(`/api/content/${slug}`, {
      data: JSON.stringify({ baseId: head?.id ?? null, html }),
      headers,
    })
  ).json();
  const res = await request.post(`/api/content/${slug}`, {
    data: JSON.stringify({ publish: draft.id }),
    headers,
  });
  expect(res.status()).toBe(200);
};
const unfold = (ics: string) => ics.replace(/\r\n[ \t]/g, "");

test.describe("shared facts (#795 4c)", () => {
  test.beforeAll(clearFacts);
  test.afterAll(async () => {
    await clearFacts();
    await closePool();
  });

  test("reminder calendar files carry the published survey link", async ({
    request,
  }) => {
    const plain = await request.get(FILE);
    expect(plain.status()).toBe(200);
    expect(plain.headers()["content-type"]).toContain("text/calendar");
    expect(unfold(await plain.text())).toContain(BUILT_IN);

    const general = "https://example.test/a-rather-long-general-survey-link";
    await publish(request, "fact.survey.link", `<p>${general}</p>`);
    await publish(request, "fact.survey.link.calendar", "<p></p>");
    const text = await (await request.get(FILE)).text();
    expect(unfold(text)).toContain(general);
    expect(unfold(text)).not.toContain(BUILT_IN);
    for (const line of text.split("\r\n")) {
      expect(line.length).toBeLessThanOrEqual(75);
    }
    expect(
      (await request.get("/census-reminders/no-such-file.ics")).status()
    ).toBe(404);
    // a link from last year's newsletter lands on this year's page
    const old = await request.get(FILE.replace("2027", "2026"));
    expect(old.url()).toContain("/census-survey-reminders");
  });
});
