import { expect, type Page, test } from "@playwright/test";

import { pointsFor } from "../../src/lib/samplingSpeech";
import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";

// #969: say the sampling speech, record, play back, tick the checklist. The
// recording must never leave the browser.
const TAKE = "CENSUS-SPEECH-TAKE-9000969";
const speaker = makeTestVolunteer({
  shiftboardId: 9_000_969,
  playaName: "E2E Speaker",
  worldName: "Speech Tester",
  email: "e2e-speech@test.local",
  passcode: "9690",
});

// a microphone and recorder that make a take we can look for on the wire
const fakeRecorder = (page: Page, refuse = false) =>
  page.addInitScript(
    ([take, no]) => {
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: async () => {
            if (no) throw new DOMException("no", "NotAllowedError");
            return new MediaStream();
          },
        },
      });
      class FakeRecorder {
        mimeType = "video/webm";
        ondataavailable: ((e: { data: Blob }) => void) | null = null;
        onstop: (() => void) | null = null;
        state = "inactive";
        constructor(public stream: MediaStream) {}
        start() {
          this.state = "recording";
        }
        stop() {
          this.state = "inactive";
          this.ondataavailable?.({
            data: new Blob([take as string], { type: this.mimeType }),
          });
          this.onstop?.();
        }
      }
      Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder });
    },
    [TAKE, refuse] as const
  );

const tickAll = async (page: Page, skip?: string) => {
  for (const p of pointsFor("gate")) {
    if (p.id === skip) continue;
    await page.getByRole("checkbox", { name: p.label }).check();
  }
};

test.describe.serial("sampling speech practice (#969)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(speaker);
    await assignRole(speaker.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await getPool().query(
      "DELETE FROM op_game_progress WHERE shiftboard_id = ?",
      [speaker.shiftboardId]
    );
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("record, play back, tick the list; no request carries the take", async ({
    page,
  }) => {
    await fakeRecorder(page);
    await signInAs(page, speaker);
    await page.goto("/training");
    await page.getByRole("link", { name: /Say the sampling speech/ }).click();
    const script = page.getByRole("region", { name: "Script" });
    await expect(script).toContainText("put your vehicle in PARK");

    // from here on, watch everything that leaves the page
    const sent: { body: string | null; method: string; type: string }[] = [];
    const frames: string[] = [];
    page.on("request", (r) => {
      if (r.url().startsWith("blob:") || r.url().startsWith("data:")) return;
      sent.push({
        // Chromium gives no body for a Blob or file upload: null, caught below
        body: r.method() === "GET" ? r.url() : r.postData(),
        method: r.method(),
        type: r.headers()["content-type"] ?? "",
      });
    });
    page.on("websocket", (ws) =>
      ws.on("framesent", (f) => frames.push(String(f.payload)))
    );

    await page.getByRole("button", { name: "Record", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Recording");
    await page.getByRole("button", { name: "Stop" }).click();
    const player = page.getByLabel("Your take");
    await expect(player).toBeVisible();
    // the take is in the page, and only there
    expect(
      await player.evaluate(async (el: HTMLMediaElement) =>
        (await fetch(el.src)).text()
      )
    ).toBe(TAKE);

    // one missed: said so, with the guide's line, and marked in the script
    await tickAll(page, "voluntary");
    await page.getByRole("button", { name: "Check my list" }).click();
    const feedback = page.getByRole("alert").filter({ hasText: "Still to" });
    await expect(feedback).toContainText("Basic Sampler's Script");
    await expect(feedback).toContainText("Said the word VOLUNTARY");
    await expect(script).toContainText("Practise: Participation is voluntary");

    await page.getByRole("button", { name: "Record again" }).click();
    await page.getByRole("button", { name: "Stop" }).click();
    await tickAll(page);
    await page.getByRole("button", { name: "Check my list" }).click();
    await expect(page.getByText("Every point is there.")).toBeVisible();
    await expect(page.getByText(/You finished this practice on/)).toBeVisible();

    const posts = sent.filter((r) => r.method !== "GET");
    expect(posts.length).toBeGreaterThan(0);
    for (const r of sent) {
      expect(r.body, `${r.method} with an unreadable body`).not.toBeNull();
      expect(r.body).not.toContain(TAKE);
      expect(r.body).not.toContain(Buffer.from(TAKE).toString("base64"));
      expect(r.type).not.toMatch(/audio|video|multipart|octet-stream/);
    }
    expect(frames.join("")).not.toContain(TAKE);
  });

  test("airport script; refused microphone still lets you finish", async ({
    page,
  }) => {
    await fakeRecorder(page, true);
    await signInAs(page, speaker);
    await page.goto("/training/sampling-speech");
    await page.getByRole("button", { name: "Airport" }).click();
    const script = page.getByRole("region", { name: "Script" });
    await expect(script).not.toContainText("PARK");
    await page.getByRole("button", { name: "Key words" }).click();
    await expect(script).toContainText("CONFIDENTIAL");
    await page.getByRole("button", { name: "From memory" }).click();
    await expect(script).not.toContainText("CONFIDENTIAL");

    await page.getByRole("button", { name: "Record", exact: true }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Practise aloud" })
    ).toBeVisible();
    for (const p of pointsFor("airport"))
      await page.getByRole("checkbox", { name: p.label }).check();
    await page.getByRole("button", { name: "Check my list" }).click();
    await expect(page.getByText("Every point is there.")).toBeVisible();

    // the server won't take a short list
    const short = await page.request.post("/api/training/speech", {
      data: JSON.stringify({ points: ["welcome"], site: "gate" }),
    });
    expect(short.status()).toBe(400);
  });
});
