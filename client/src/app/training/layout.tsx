import GlobalStyles from "@mui/material/GlobalStyles";
import type { ReactNode } from "react";

// Training pages honour the "reduce motion" setting (accordions, progress
// bars and button ripples all animate by default).
const reducedMotion = {
  "@media (prefers-reduced-motion: reduce)": {
    "*, *::before, *::after": {
      animationDuration: "0.01ms !important",
      scrollBehavior: "auto !important",
      transitionDuration: "0.01ms !important",
    },
  },
};

const TrainingLayout = ({ children }: { children: ReactNode }) => (
  <>
    <GlobalStyles styles={reducedMotion} />
    {children}
  </>
);

export default TrainingLayout;
