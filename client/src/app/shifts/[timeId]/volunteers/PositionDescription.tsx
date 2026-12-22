import { Box } from "@mui/material";

import { FormattedText } from "@/components/general/FormattedText";

// #884 (Mew): each position's description under its name on Shift Detail.
// Positions without one show just the name.
export const PositionDescription = ({ text }: { text: string | null }) =>
  text?.trim() ? (
    <Box sx={{ color: "text.secondary", fontWeight: 400, mt: 0.5 }}>
      <FormattedText text={text} />
    </Box>
  ) : null;
