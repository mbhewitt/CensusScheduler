"use client";

import { Print as PrintIcon } from "@mui/icons-material";
import {
  Box,
  Button,
  Container,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import useSWR from "swr";

import { PrintStyles } from "@/components/general/PrintStyles";
import { QrImage } from "@/components/general/QrImage";
import { Hero } from "@/components/layout/Hero";
import { fetcherGet } from "@/utils/fetcher";
import { wifiPayload } from "@/utils/wifiPayload";

// #942: a printed banner with three QR codes. The WiFi password is typed here
// and drawn here: it is never stored or sent anywhere, so it has to be typed
// again for the next print run.

// width and height in inches
const SIZES = [
  { height: 24, label: "Banner, 6 ft x 2 ft", width: 72 },
  { height: 36, label: "Banner, 8 ft x 3 ft", width: 96 },
  { height: 8.5, label: "Proof on letter paper", width: 11 },
];

export const Banner = () => {
  const { data } = useSWR<{ appUrl: string }>("/api/share-qr", fetcherGet);
  const [ssid, setSsid] = useState("censusTablet");
  const [password, setPassword] = useState("");
  const [site, setSite] = useState<string>();
  const [feedback, setFeedback] = useState<string>();
  const [sizeIndex, setSizeIndex] = useState(0);

  const siteUrl = site ?? data?.appUrl ?? "";
  const feedbackUrl = feedback ?? (data ? `${data.appUrl}/contact` : "");
  const { height, width } = SIZES[sizeIndex];
  const codes = [
    {
      detail: `Network: ${ssid}`,
      title: "Join the tablet WiFi",
      value: ssid && password ? wifiPayload(ssid, password) : "",
    },
    {
      detail: "Shifts, training and your schedule",
      title: "Volunteer site",
      value: siteUrl,
    },
    {
      detail: "Tell us what you think",
      title: "Feedback",
      value: feedbackUrl,
    },
  ];
  const ready = codes.every((c) => c.value);

  const field = (
    label: string,
    value: string,
    onChange: (v: string) => void
  ) => (
    <TextField
      // nothing remembers, suggests or spell-checks what is typed here
      autoComplete="off"
      fullWidth
      label={label}
      onChange={(e) => onChange(e.target.value)}
      slotProps={{ htmlInput: { autoCapitalize: "off", spellCheck: false } }}
      value={value}
    />
  );

  return (
    <>
      <PrintStyles margin="0" size={`${width}in ${height}in`} />
      <Box sx={{ displayPrint: "none" }}>
        <Hero
          imageStyles={{
            backgroundImage: "url(/banners/desk-group.jpg)",
            backgroundSize: "cover",
          }}
          text="Banner"
        />
      </Box>
      <Container
        component="main"
        sx={{ mb: 6, "@media print": { m: 0, p: 0 } }}
      >
        <Stack spacing={2} sx={{ displayPrint: "none", mb: 3 }}>
          <Typography>
            Type the tablet WiFi password, check the three codes by scanning
            them with a phone, then print or save as PDF for the print shop. The
            password stays in this browser tab: it is not saved or sent
            anywhere.
          </Typography>
          {field("WiFi network name", ssid, setSsid)}
          {field("WiFi password", password, setPassword)}
          {field("Volunteer site address", siteUrl, setSite)}
          {field("Feedback address", feedbackUrl, setFeedback)}
          <TextField
            label="Print size"
            onChange={(e) => setSizeIndex(Number(e.target.value))}
            select
            value={sizeIndex}
          >
            {SIZES.map((s, i) => (
              <MenuItem key={s.label} value={i}>
                {s.label}
              </MenuItem>
            ))}
          </TextField>
          <Box>
            <Button
              disabled={!ready}
              onClick={() => window.print()}
              startIcon={<PrintIcon />}
              variant="contained"
            >
              Print banner
            </Button>
          </Box>
        </Stack>
        {/* everything inside is sized from the banner's own width (cqw), so the
            screen preview and the print are the same picture */}
        <Box
          data-testid="banner"
          sx={{
            aspectRatio: `${width} / ${height}`,
            bgcolor: "#fff",
            containerType: "inline-size",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            overflow: "hidden",
            textAlign: "center",
            width: 1,
            "@media print": {
              height: `${height}in`,
              left: 0,
              position: "absolute",
              top: 0,
              width: `${width}in`,
            },
          }}
        >
          <Typography sx={{ fontSize: "4.5cqw", mb: "2cqw" }} variant="h1">
            Black Rock City Census
          </Typography>
          <Stack direction="row" justifyContent="space-evenly">
            {codes.map((c) => (
              <Box key={c.title} sx={{ width: "28cqw" }}>
                <Typography sx={{ fontSize: "2.4cqw" }} variant="h2">
                  {c.title}
                </Typography>
                <Box sx={{ height: "20cqw" }}>
                  {c.value ? (
                    <QrImage
                      alt={`QR code: ${c.title}`}
                      size="20cqw"
                      value={c.value}
                    />
                  ) : (
                    <Typography sx={{ fontSize: "1.6cqw", pt: "8cqw" }}>
                      Type the password above
                    </Typography>
                  )}
                </Box>
                <Typography sx={{ fontSize: "1.6cqw" }}>{c.detail}</Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      </Container>
    </>
  );
};
