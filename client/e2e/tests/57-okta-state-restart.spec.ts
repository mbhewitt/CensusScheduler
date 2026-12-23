import { expect, request, test } from "@playwright/test";

// #499: an interrupted Okta sign-in (lost or stale state cookie) starts over
// once by itself; the second failure shows the error. Dummy issuer as in 19:
// none of these cases gets as far as talking to Okta.
const callback = async (state: string, cookieState?: string) => {
  const ctx = await request.newContext({ baseURL: "http://localhost:3000" });
  const cookie = cookieState
    ? `oauth_state=${encodeURIComponent(
        JSON.stringify({ state: cookieState, codeVerifier: "v", pwa: true })
      )}`
    : "";
  const res = await ctx.fetch(
    `/api/auth/okta/callback?code=abc&state=${encodeURIComponent(state)}`,
    { headers: { cookie }, maxRedirects: 0 }
  );
  await ctx.dispose();
  // no failure here may ever sign anyone in
  expect(res.headers()["set-cookie"] ?? "").not.toContain("census-session");
  return new URL(res.headers()["location"], "http://localhost:3000");
};

test.describe("interrupted Okta sign-in (#499)", () => {
  test("a lost state cookie restarts the flow, keeping the destination", async ({
    request,
  }) => {
    const next = await callback("aaaa|/shifts");
    expect(next.pathname).toBe("/api/auth/okta");
    expect(next.searchParams.get("retry")).toBe("1");
    expect(next.searchParams.get("returnTo")).toBe("/shifts");

    // the restart is a normal authorize redirect with a marked state
    const res = await request.get(next.pathname + next.search, {
      maxRedirects: 0,
    });
    const authorize = new URL(res.headers()["location"]);
    expect(authorize.searchParams.get("state")).toMatch(
      /^retry-[0-9a-f]{64}\|\/shifts$/
    );
  });

  test("a stale state restarts too, and remembers the installed app", async () => {
    const next = await callback("aaaa", "bbbb");
    expect(next.pathname).toBe("/api/auth/okta");
    expect(next.searchParams.get("pwa")).toBe("1");
  });

  test("it restarts only once: then the error shows, with no loop", async ({
    page,
  }) => {
    for (const [cookieState, error] of [
      [undefined, "missing_state"],
      ["bbbb", "state_mismatch"],
    ] as const) {
      const next = await callback("retry-aaaa|/shifts", cookieState);
      expect(next.pathname).toBe("/sign-in");
      expect(next.searchParams.get("error")).toBe(error);
      expect(next.searchParams.get("returnTo")).toBe("/shifts");
    }
    // ...and the button on that page still goes where they were going
    await page.goto("/sign-in?error=state_mismatch&returnTo=%2Fshifts");
    await expect(
      page.getByRole("link", { name: /Sign in to Census/i })
    ).toHaveAttribute("href", "/api/auth/okta?returnTo=%2Fshifts");
  });
});
