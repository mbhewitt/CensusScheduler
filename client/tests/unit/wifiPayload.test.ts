import { strict as assert } from "node:assert";
import { test } from "node:test";

import { buildPayload, type QrSettings } from "../../lib/qr";
import { wifiPayload } from "../../src/utils/wifiPayload";

test("the browser's WiFi code text matches the QR creator's (#942)", () => {
  for (const [ssid, password] of [
    ["censusTablet", "plain-synthetic"],
    ['odd "net";,', 'p\\a;s,s:"w'],
    ["open", ""],
  ]) {
    const encryption = password ? "WPA" : "nopass";
    assert.equal(
      wifiPayload(ssid, password),
      buildPayload("wifi", {
        wifi: { encryption, hidden: false, password, ssid },
      } as QrSettings)
    );
  }
});
