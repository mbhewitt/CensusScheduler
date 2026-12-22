"use client";

import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";

// Super-admin page (AuthGate) to onboard a tablet. Mints a single-use,
// short-TTL provisioning token via /api/provision/token, renders it as a QR of
// `${origin}/provision#${token}`, and the tablet scans it to become a trusted
// device. Show one QR per tablet; regenerate for the next.
interface MintResponse {
  token: string;
  expiresAt: string;
  ttlMs: number;
}

export const ProvisionTablet = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  // tablet number (C-07), shown in logs and check-in history
  const [label, setLabel] = useState("");
  // #734: a lab laptop for survey data entry instead of a tablet
  const [dataEntry, setDataEntry] = useState(false);
  const kind = dataEntry ? "data-entry" : "tablet";
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  // Trusted state of the device the admin is currently on (for the self control).
  const [thisProvisioned, setThisProvisioned] = useState<boolean | null>(null);
  const [selfLoading, setSelfLoading] = useState(false);

  const generate = useCallback(async () => {
    setLoading(true);
    setError("");
    setQrDataUrl("");
    try {
      const res = await fetch("/api/provision/token", {
        body: JSON.stringify({ kind, label }),
        method: "POST",
        credentials: "same-origin",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message ?? `Failed (${res.status})`);
      }
      const data: MintResponse = await res.json();
      const url = `${window.location.origin}/provision#${data.token}`;
      const dataUrl = await QRCode.toDataURL(url, { width: 320, margin: 2 });
      setQrDataUrl(dataUrl);
      setExpiresAt(new Date(data.expiresAt).getTime());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate a code."
      );
    } finally {
      setLoading(false);
    }
  }, [kind, label]);

  // Tick the countdown; when it hits zero the QR is dead (token expired).
  useEffect(() => {
    if (!expiresAt) return;
    const tick = () =>
      setSecondsLeft(Math.max(0, Math.round((expiresAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  // Current device's trusted state (for provision/unprovision-this-device).
  useEffect(() => {
    fetch("/api/auth/device", { credentials: "same-origin" })
      .then((res) => res.json())
      .then((data) => setThisProvisioned(Boolean(data?.provisioned)))
      .catch(() => setThisProvisioned(false));
  }, []);

  const toggleSelf = async () => {
    setSelfLoading(true);
    setError("");
    try {
      const res = await fetch("/api/provision/self", {
        body: thisProvisioned ? undefined : JSON.stringify({ kind, label }),
        method: thisProvisioned ? "DELETE" : "POST",
        credentials: "same-origin",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message ?? `Failed (${res.status})`);
      }
      const data = await res.json();
      setThisProvisioned(Boolean(data?.provisioned));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update this device."
      );
    } finally {
      setSelfLoading(false);
    }
  };

  const expired = expiresAt !== null && secondsLeft === 0;
  const mmss = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;

  return (
    <Container sx={{ py: 4 }}>
      <Card sx={{ maxWidth: 520, mx: "auto" }}>
        <CardContent>
          <Stack spacing={2}>
            <Typography component="h1" variant="h5">
              Provision a tablet
            </Typography>
            <Typography color="text.secondary" variant="body2">
              Generate a code and scan it with the tablet&apos;s camera. Opening
              the link on the tablet marks it as a trusted device that may use
              passcode sign-in. Codes are single-use and expire quickly — one
              per tablet.
            </Typography>

            {error && <Alert severity="error">{error}</Alert>}

            <TextField
              helperText="The number on the tablet's sticker. Logs and check-in history show it."
              label="Tablet number (e.g. C-07)"
              onChange={(e) => setLabel(e.target.value)}
              size="small"
              value={label}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={dataEntry}
                  onChange={(e) => setDataEntry(e.target.checked)}
                />
              }
              label="Data entry laptop (survey keying works only on these)"
            />

            {qrDataUrl && !expired && (
              <Stack alignItems="center" spacing={1}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Provisioning QR code"
                  src={qrDataUrl}
                  width={320}
                  height={320}
                />
                <Typography color="text.secondary" variant="body2">
                  Expires in {mmss}
                </Typography>
              </Stack>
            )}

            {expired && (
              <Alert severity="warning">
                This code expired. Generate a new one for the next tablet.
              </Alert>
            )}

            <Button
              disabled={loading}
              onClick={generate}
              startIcon={loading ? <CircularProgress size={18} /> : undefined}
              variant="contained"
            >
              {qrDataUrl ? "Generate new code" : "Generate code"}
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Card sx={{ maxWidth: 520, mx: "auto", mt: 2 }}>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h6">This device</Typography>
            <Typography color="text.secondary" variant="body2">
              {thisProvisioned
                ? "This device is a trusted tablet — it can use passcode sign-in."
                : "Make the device you're on right now a trusted tablet — no QR scan needed."}
            </Typography>
            <Button
              color={thisProvisioned ? "error" : "primary"}
              disabled={selfLoading || thisProvisioned === null}
              onClick={toggleSelf}
              startIcon={
                selfLoading ? <CircularProgress size={18} /> : undefined
              }
              variant={thisProvisioned ? "outlined" : "contained"}
            >
              {thisProvisioned === null
                ? "Checking…"
                : thisProvisioned
                  ? "Unprovision this device"
                  : "Provision this device"}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Container>
  );
};
