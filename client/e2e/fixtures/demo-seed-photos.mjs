// Photos for demo-seed.sql (they need real image files, so SQL can't add them).
// With the app running on a throwaway database that has the demo seed loaded:
//   SESSION_SECRET=<same as the app> node e2e/fixtures/demo-seed-photos.mjs http://localhost:3000
// Uploads plain coloured rectangles through the normal upload API.
import crypto from "crypto";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const secret = process.env.SESSION_SECRET;
if (!secret) throw new Error("SESSION_SECRET is required");

const cookie = (shiftboardId) => {
  const b64 = Buffer.from(
    JSON.stringify({ shiftboardId, expires: Date.now() + 3600_000 })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(b64).digest("base64url");
  return `census-session=${b64}.${sig}`;
};

const year = new Date().getFullYear() - 1;
const photos = [
  [9000001, "#c2703d", "Sunrise on Gate Road (demo)", "gate, sunrise"],
  [9000001, "#3d7bc2", "The Census Lab at night (demo)", "lab"],
  [9000002, "#5a9e4b", "Briefing the team (demo)", "lead"],
  [9000002, "#8a4bbd", "DataBeast parked at the Man (demo)", "databeast"],
  [9000004, "#bd4b6c", "Dust storm from the driver seat (demo)", "dust"],
];

for (const [who, color, description, tags] of photos) {
  const jpeg = await sharp({
    create: { width: 1200, height: 800, channels: 3, background: color },
  })
    .jpeg()
    .toBuffer();
  const form = new FormData();
  form.set("file", new Blob([jpeg], { type: "image/jpeg" }), "demo.jpg");
  form.set("consent", "yes");
  form.set("year", String(year));
  form.set("description", description);
  form.set("tags", tags);
  const res = await fetch(`${base}/api/photos`, {
    body: form,
    headers: { cookie: cookie(who) },
    method: "POST",
  });
  console.log(res.status, description);
  if (!res.ok) process.exitCode = 1;
}
