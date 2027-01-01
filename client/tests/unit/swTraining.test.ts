import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";

// public/sw.js: the copy of a course page that PocketCard asks for is kept, and
// served only when the network fails. Checked here because Playwright's offline
// mode doesn't reach a service worker's own requests.
type Req = { method: string; mode: string; url: string };
type FetchEvent = {
  request: Req;
  respondWith: (answer: Promise<Response>) => void;
  waitUntil: () => void;
};

const ORIGIN = "https://census.test";
const PAGE = "/training/random-sampling";

const worker = () => {
  const kept = new Map<string, Response>();
  const net = { down: false, signedOut: false };
  let onFetch: (e: FetchEvent) => void = () => {};
  vm.runInNewContext(
    readFileSync(path.join(__dirname, "../../public/sw.js"), "utf8"),
    {
      URL,
      caches: {
        open: async () => ({
          match: async (key: string) => kept.get(key)?.clone(),
          put: async (key: string, res: Response) => void kept.set(key, res),
        }),
      },
      fetch: async (req: Req) => {
        if (net.down) throw new TypeError("offline");
        // off-playa a signed-out request ends up on the sign-in page (#992)
        return Object.defineProperty(
          new Response(net.signedOut ? "sign-in" : `live, ${req.mode}`),
          "redirected",
          { value: net.signedOut }
        );
      },
      self: {
        addEventListener: (name: string, fn: (e: FetchEvent) => void) => {
          if (name === "fetch") onFetch = fn;
        },
        location: { origin: ORIGIN },
      },
    }
  );
  const get = (url: string, mode = "navigate") => {
    let answer: Promise<Response> | undefined;
    onFetch({
      request: { method: "GET", mode, url: ORIGIN + url },
      respondWith: (a) => (answer = a),
      waitUntil: () => {},
    });
    return answer;
  };
  return { get, kept, net };
};

test("the card's copy is kept, and it is served when offline", async () => {
  const { get, kept, net } = worker();
  await get(PAGE); // a visit is not stored
  assert.equal(kept.size, 0);
  await get(PAGE, "cors");
  assert.equal(await (await get(PAGE))!.text(), "live, navigate");

  net.down = true;
  assert.equal(await (await get(PAGE))!.text(), "live, cors");
  await assert.rejects(get("/training/basics")!); // never opened: no copy
});

test("the sign-in page is never kept in place of a course", async () => {
  const { get, kept, net } = worker();
  net.signedOut = true;
  await get(PAGE, "cors");
  assert.equal(kept.size, 0);
});

test("other pages are left to the network", () => {
  const { get } = worker();
  for (const url of [`${PAGE}/100845508`, `${PAGE}?_rsc=1`, "/sign-in"])
    assert.equal(get(url), undefined, url);
});
