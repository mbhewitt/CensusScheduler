// Client-safe QR defaults + types. Deliberately NO import from lib/qr — that
// module pulls in sharp/qrcode (server-only). The QrSettings shape here must
// stay in sync with lib/qr's QrSettings.
export type QrType = "calendar" | "link" | "wifi" | "text";

export interface QrSettings {
  fgColor: string;
  bgColor: string;
  border: boolean;
  logo: boolean;
  link?: string;
  calendar?: {
    title: string;
    date: string;
    time: string;
    durationMinutes: number;
    reminderMinutes: number;
    location: string; // plain text or a URL (#662)
    description?: string; // free text, may hold a URL (#662)
  };
  text?: string; // plain-text payload (#661)
  wifi?: {
    ssid: string;
    password: string;
    encryption: "WPA" | "WEP" | "nopass";
    hidden: boolean;
  };
}

export const SIZE_OPTIONS = [
  { key: "web", label: "Web (512 px)" },
  { key: "in2", label: "2 in (600 dpi)" },
  { key: "in6", label: "6 in (600 dpi)" },
];

export const CENSUS_URL = "https://census.burningman.org";
export const CENSUS_CAL_TITLE = "Fill out your Burning Man Census";

// First Thursday after the burn = Thursday of Labor-Day week (Labor Day = first
// Monday of September; Thursday is +3 days). Mirrors lib/qr.firstThursdayAfterBurn.
export function firstThursdayAfterBurn(year: number): string {
  const sep1 = new Date(Date.UTC(year, 8, 1));
  const offsetToMonday = (8 - sep1.getUTCDay()) % 7;
  const thursday = new Date(Date.UTC(year, 8, 1 + offsetToMonday + 3));
  const m = String(thursday.getUTCMonth() + 1).padStart(2, "0");
  const d = String(thursday.getUTCDate()).padStart(2, "0");
  return `${thursday.getUTCFullYear()}-${m}-${d}`;
}

// surveyLink: the published "Survey link on new QR codes" fact (#795 4c)
export function defaultSettings(
  type: QrType,
  year: number,
  surveyLink: string = CENSUS_URL
): QrSettings {
  const base = { fgColor: "#000000", bgColor: "#FFFFFF", border: true, logo: true };
  if (type === "calendar") {
    return {
      ...base,
      calendar: {
        title: CENSUS_CAL_TITLE,
        date: firstThursdayAfterBurn(year),
        time: "11:00",
        durationMinutes: 30,
        reminderMinutes: 5,
        location: surveyLink,
        description: "",
      },
    };
  }
  if (type === "wifi") {
    return { ...base, wifi: { ssid: "", password: "", encryption: "WPA", hidden: false } };
  }
  if (type === "text") {
    return { ...base, text: "" };
  }
  return { ...base, link: surveyLink };
}

// Default download filename: year + a defining characteristic.
export function defaultFilename(type: QrType, year: number, s: QrSettings): string {
  if (type === "calendar") return `${year}-census-calendar`;
  if (type === "wifi") return `${year}-wifi-${(s.wifi?.ssid || "network").replace(/\s+/g, "-")}`;
  if (type === "text") return `${year}-census-text`;
  return `${year}-census-link`;
}
