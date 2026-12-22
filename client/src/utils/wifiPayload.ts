// The WIFI: text a phone reads from a QR code, for drawing one in the browser.
// lib/qr.ts builds the same for saved codes but only runs on the server;
// tests/unit/wifiPayload.test.ts keeps the two alike.
const escape = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");

export const wifiPayload = (ssid: string, password: string) =>
  password
    ? `WIFI:S:${escape(ssid)};T:WPA;P:${escape(password)};;`
    : `WIFI:S:${escape(ssid)};T:nopass;;`;
