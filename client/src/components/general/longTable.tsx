import { TablePagination } from "@mui/material";
import { useState } from "react";

// UX-44: helpers for tables that grow to hundreds of rows
export const PAGE_SIZE = 50;

// on a phone each row becomes a card; cells name themselves from data-label
export const stackOnPhone = {
  "@media (max-width: 599.95px)": {
    "& thead": { display: "none" },
    "& tbody, & tr, & td": { display: "block", width: "100%" },
    "& tr": { borderBottom: "2px solid", borderColor: "divider", py: 1 },
    "& td": { border: 0, py: 0.25, textAlign: "left" },
    "& td[data-label]::before": {
      content: 'attr(data-label) ": "',
      fontWeight: 600,
    },
    "& td:empty": { display: "none" },
  },
};

// paging for a list the page already holds
export const usePaged = <T,>(rows: T[]) => {
  const [page, setPage] = useState(0);
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1)
  );
  return {
    pager:
      rows.length > PAGE_SIZE ? (
        <TablePagination
          component="div"
          count={rows.length}
          onPageChange={(_, next) => setPage(next)}
          page={current}
          rowsPerPage={PAGE_SIZE}
          rowsPerPageOptions={[]}
        />
      ) : null,
    shown: rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE),
    toFirst: () => setPage(0),
  };
};
