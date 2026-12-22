"use client";

import { Download as DownloadIcon } from "@mui/icons-material";
import { Box, Button, Stack } from "@mui/material";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

interface IQrImageProps {
  alt: string;
  // offer a PNG download under this name
  fileName?: string;
  // a ready-made picture of the code, shown in place of drawing `value`
  image?: string;
  size?: number | string;
  value: string;
}

// A QR code drawn in the browser: no request is made, so it works offline and
// what it holds never leaves the page.
export const QrImage = ({
  alt,
  fileName,
  image,
  size = 200,
  value,
}: IQrImageProps) => {
  const [drawn, setDrawn] = useState<{ png: string; svg: string }>();

  useEffect(() => {
    let live = true;
    Promise.all([
      QRCode.toDataURL(value, { margin: 4, width: 1024 }),
      QRCode.toString(value, { margin: 4, type: "svg" }),
    ]).then(([png, svg]) => {
      if (live)
        setDrawn({
          png,
          svg: `data:image/svg+xml,${encodeURIComponent(svg)}`,
        });
    });
    return () => {
      live = false;
    };
  }, [value]);

  const src = image ? { png: image, svg: image } : drawn;
  if (!src) return null;
  return (
    <Stack alignItems="center" spacing={1}>
      <Box
        alt={alt}
        component="img"
        src={src.svg}
        sx={{ height: size, maxWidth: "100%", width: size }}
      />
      {fileName && (
        <Button
          component="a"
          download={fileName}
          href={src.png}
          startIcon={<DownloadIcon />}
          sx={{ displayPrint: "none" }}
          variant="outlined"
        >
          Save this code
        </Button>
      )}
    </Stack>
  );
};
