export const csvCell = (v: string | number) =>
  `"${String(v).replace(/"/g, '""')}"`;
