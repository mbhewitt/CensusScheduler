import { GlobalStyles } from "@mui/material";

// For a page that is meant for paper: the app's header, footer and backgrounds
// stay on screen. `size` is a CSS page size.
export const PrintStyles = ({
  margin = "0.5in",
  size = "letter",
}: {
  margin?: string;
  size?: string;
}) => (
  <GlobalStyles
    styles={`
      @page { size: ${size}; margin: ${margin}; }
      @media print {
        header, footer { display: none !important; }
        html, body {
          background: none !important;
          min-height: 0 !important;
          padding: 0 !important;
        }
      }
    `}
  />
);
