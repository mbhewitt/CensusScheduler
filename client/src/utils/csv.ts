// A spreadsheet runs a cell that starts with = + - or @ as a formula, and names
// and notes are typed by volunteers: those get a leading apostrophe.
const cell = (value: string | number | null) => {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const toCsv = (rows: (string | number | null)[][]) =>
  rows.map((row) => row.map(cell).join(",")).join("\n");

export const downloadCsv = (
  filename: string,
  rows: (string | number | null)[][]
) => {
  const url = URL.createObjectURL(
    new Blob([toCsv(rows)], { type: "text/csv" })
  );
  Object.assign(document.createElement("a"), {
    download: filename,
    href: url,
  }).click();
  URL.revokeObjectURL(url);
};
