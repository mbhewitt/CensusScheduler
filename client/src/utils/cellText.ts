import { isValidElement, type ReactNode } from "react";

// The text a table cell shows, for the CSV export: a chip's label, or a
// wrapper's children (#481)
export const cellText = (cell: unknown): string => {
  if (Array.isArray(cell)) {
    return cell.map(cellText).join(" ").replace(/\s+/g, " ").trim();
  }
  if (isValidElement<{ children?: ReactNode; label?: ReactNode }>(cell)) {
    return cellText(cell.props.label ?? cell.props.children);
  }
  return cell === null || cell === undefined || typeof cell === "boolean"
    ? ""
    : String(cell);
};
