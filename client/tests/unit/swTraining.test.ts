import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";

// public/sw.js: a course page's signed-out copy is kept, and served only when
// the network fails. Checked here because Playwright's offline mode doesn't
// reach a service worker's own requests.
type Req = { credentials: string; method: string; url: string };
type FetchEvent = {
  request: Req;
  respondWith: (answer: Promise<Response>) => void;
  waitUntil: () => void;
};

const ORIGIN = "https://census.test";
const PAGE = "/training/random-sampling";

const worker = () => {
  const kept = new Map<string, Response>();
  const net = { down: false };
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
        return new Response(`live, ${req.credentials}`);
      },
      self: {
        addEventListener: (name: string, fn: (e: FetchEvent) => void) => {
          if (name === "fetch") onFetch = fn;
        },
        location: { origin: ORIGIN },
      },
    }
  );
  const get = (url: string, credentials = "include") => {
    let answer: Promise<Response> | undefined;
    onFetch({
      request: { credentials, method: "GET", url: ORIGIN + url },
      respondWith: (a) => (answer = a),
      waitUntil: () => {},
    });
    return answer;
  };
  return { get, kept, net };
};

test("only the signed-out copy is kept, and it is served when offline", async () => {
  const { get, kept, net } = worker();
  await get(PAGE); // a signed-in visit is not stored
  assert.equal(kept.size, 0);
  await get(PAGE, "omit");
  assert.equal(await (await get(PAGE))!.text(), "live, include");

  net.down = true;
  assert.equal(await (await get(PAGE))!.text(), "live, omit");
  await assert.rejects(get("/training/basics")!); // never opened: no copy
});

test("other pages are left to the network", () => {
  const { get } = worker();
  for (const url of [`${PAGE}/100845508`, `${PAGE}?_rsc=1`, "/sign-in"])
    assert.equal(get(url), undefined, url);
});
