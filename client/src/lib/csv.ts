// Text cells are written as text; numbers stay numbers. Every CSV download
// writes its cells through this.
export const csvText = (v: unknown): string => {
  const s = String(v ?? "");
  return typeof v === "string" && /^[=+\-@\t\r\n]/.test(s) ? `'${s}` : s;
};
