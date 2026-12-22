import { Typography } from "@mui/material";

import type { IAuthored } from "@/components/types";

// #766: "Written by Dusty, Sep 3, 2026, 2:15 PM" under a review or note
export const WrittenBy = ({ written }: { written: IAuthored | null }) => (
  <Typography
    color="text.secondary"
    component="span"
    sx={{ display: "block" }}
    variant="caption"
  >
    {written
      ? `Written by ${written.by}, ${written.at}`
      : "Author not recorded"}
  </Typography>
);
