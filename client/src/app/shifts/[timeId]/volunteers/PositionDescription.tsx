import { Box, Button } from "@mui/material";
import { useLayoutEffect, useRef, useState } from "react";

import { FormattedText } from "@/components/general/FormattedText";

// #884 (Mew): each position's description under its name on Shift Detail.
// Variant b: a two-line preview with "More", so a long description doesn't
// push the other positions off the screen. Positions without one show just
// the name.
export const PositionDescription = ({ text }: { text: string | null }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLong, setIsLong] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || isOpen) return;
    const measure = () =>
      setIsLong(element.scrollHeight > element.clientHeight + 1);
    measure();
    // the table lays out (and images load) after first paint
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isOpen, text]);

  if (!text?.trim()) return null;
  return (
    <Box sx={{ color: "text.secondary", fontWeight: 400, mt: 0.5 }}>
      <Box
        ref={ref}
        sx={{
          typography: "body2",
          // clipped to two whole lines, so no gaps between paragraphs
          ...(!isOpen && {
            "&& li, && ol, && p, && ul": { my: 0 },
            maxHeight: "2.86em",
            overflow: "hidden",
          }),
        }}
      >
        <FormattedText text={text} />
      </Box>
      {isLong && (
        <Button
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          size="small"
          sx={{ minWidth: 0, p: 0 }}
        >
          {isOpen ? "Less" : "More"}
        </Button>
      )}
    </Box>
  );
};
