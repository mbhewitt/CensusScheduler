"use client";

import {
  AddAPhoto as AddAPhotoIcon,
  PhotoLibrary as PhotoLibraryIcon,
  RotateLeft as RotateLeftIcon,
  RotateRight as RotateRightIcon,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  FormControlLabel,
  IconButton,
  ImageList,
  ImageListItem,
  ImageListItemBar,
  LinearProgress,
  MenuItem,
  Slider,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useContext, useEffect, useRef, useState } from "react";
import useSWR from "swr";

import { EditableContent } from "@/components/content/EditableContent";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type { IPhotoEdits } from "@/lib/photos";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsContentEditor } from "@/utils/checkIsRoleExist";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// #762 (Mew 2026-11-30): upload Census photos to Drive, credited, private
// until a curator approves; then only a removal request (a curator decides).

interface IPhoto {
  createdAt: string;
  credit: "none" | "playa" | "world";
  creditName: null | string;
  description: null | string;
  edits: IPhotoEdits | null;
  height: number;
  id: number;
  mine: boolean;
  removal_note?: null | string;
  removalRequested: boolean;
  tags: string;
  visible: boolean;
  width: number;
  year: number;
}

const MAX_BATCH = 200;
const CREDITS = [
  { label: "My playa name", value: "playa" },
  { label: "My world name", value: "world" },
  { label: "No credit", value: "none" },
];
const CONSENT_FALLBACK =
  "<p>I took these photos or have the right to share them. Census may use them for promotional and internal purposes, with credit as I choose below.</p>";

// photos are "of" the last Burn (same rule as the server)
const thisYear = () => {
  const d = new Date();
  return d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
};
const YEARS = Array.from({ length: 25 }, (_, i) => thisYear() - i);

const src = (p: IPhoto, size: "full" | "original" | "thumb") =>
  `/api/photos/${p.id}/file?size=${size}&v=${encodeURIComponent(
    JSON.stringify(p.edits ?? 0)
  )}`;

// the original turned and with everything outside the crop dimmed
const EditPreview = ({ edits, url }: { edits: IPhotoEdits; url: string }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = url;
  }, [url]);
  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext("2d");
    if (!c || !g || !img) return;
    const scale = Math.min(1, 640 / Math.max(img.width, img.height));
    const [w, h] = [img.width * scale, img.height * scale];
    const turned = edits.rotate % 180 !== 0;
    [c.width, c.height] = turned ? [h, w] : [w, h];
    g.save();
    g.translate(c.width / 2, c.height / 2);
    g.rotate((edits.rotate * Math.PI) / 180);
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
    const k = edits.crop;
    if (k) {
      g.fillStyle = "rgba(0,0,0,0.6)";
      g.beginPath();
      g.rect(0, 0, c.width, c.height);
      g.rect(
        k.left * c.width,
        k.top * c.height,
        k.width * c.width,
        k.height * c.height
      );
      g.fill("evenodd");
    }
  }, [img, edits]);
  return (
    <Box
      aria-label="Edited photo preview"
      component="canvas"
      ref={canvas}
      sx={{ display: "block", maxWidth: 1, mx: "auto" }}
    />
  );
};

const PhotoDialog = ({
  curator,
  onClose,
  onDone,
  photo,
}: {
  curator: boolean;
  onClose: () => void;
  onDone: () => void;
  photo: IPhoto;
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const canEdit = curator || (photo.mine && !photo.visible);
  const [form, setForm] = useState({
    credit: photo.credit,
    description: photo.description ?? "",
    tags: photo.tags,
    year: photo.year,
  });
  const [edits, setEdits] = useState<IPhotoEdits>(photo.edits ?? { rotate: 0 });
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (
    body: Record<string, unknown> | null,
    done: string,
    method = "PATCH"
  ) => {
    setBusy(true);
    try {
      await fetcherTrigger(`/api/photos/${photo.id}`, {
        arg: { body, method },
      });
      enqueueSnackbar(<SnackbarText>{done}</SnackbarText>, {
        variant: "success",
      });
      onDone();
    } catch (error) {
      enqueueSnackbar(
        <SnackbarText>
          <strong>{(error as Error).message}</strong>
        </SnackbarText>,
        { variant: "error" }
      );
    } finally {
      setBusy(false);
    }
  };
  const crop = edits.crop ?? { height: 1, left: 0, top: 0, width: 1 };
  const setCrop = (c: typeof crop) =>
    setEdits({
      ...edits,
      crop:
        c.left === 0 && c.top === 0 && c.width === 1 && c.height === 1
          ? undefined
          : c,
    });
  const pct = (n: number) => Math.round(n * 100);

  return (
    <Dialog fullWidth maxWidth="md" onClose={onClose} open>
      <DialogContent>
        {editing ? (
          <EditPreview edits={edits} url={src(photo, "original")} />
        ) : (
          <Box
            alt={photo.description ?? `Photo ${photo.id}`}
            component="img"
            src={src(photo, "full")}
            sx={{
              display: "block",
              maxHeight: "60vh",
              maxWidth: 1,
              mx: "auto",
            }}
          />
        )}
        <Stack direction="row" flexWrap="wrap" gap={1} sx={{ my: 1 }}>
          <Chip label={photo.year} size="small" />
          {photo.creditName && (
            <Chip label={`📷 ${photo.creditName}`} size="small" />
          )}
          {photo.visible ? (
            <Chip color="success" label="Approved" size="small" />
          ) : (
            <Chip label="Private" size="small" />
          )}
          {photo.removalRequested && (
            <Chip color="warning" label="Removal requested" size="small" />
          )}
        </Stack>
        {curator && photo.removal_note && (
          <Alert severity="warning" sx={{ mb: 1 }}>
            Removal request: {photo.removal_note}
          </Alert>
        )}

        {editing && (
          <Box sx={{ my: 2 }}>
            <Stack alignItems="center" direction="row" gap={1}>
              <IconButton
                aria-label="Rotate left"
                onClick={() =>
                  setEdits({
                    ...edits,
                    crop: undefined,
                    rotate: ((edits.rotate + 270) %
                      360) as IPhotoEdits["rotate"],
                  })
                }
              >
                <RotateLeftIcon />
              </IconButton>
              <IconButton
                aria-label="Rotate right"
                onClick={() =>
                  setEdits({
                    ...edits,
                    crop: undefined,
                    rotate: ((edits.rotate + 90) %
                      360) as IPhotoEdits["rotate"],
                  })
                }
              >
                <RotateRightIcon />
              </IconButton>
              <Button onClick={() => setEdits({ rotate: 0 })} size="small">
                Back to the original
              </Button>
            </Stack>
            <Typography variant="body2">Crop: left to right</Typography>
            <Slider
              getAriaLabel={(i) => (i ? "Crop right" : "Crop left")}
              onChange={(_e: Event, v: number | number[]) => {
                const [a, b] = v as number[];
                if (b - a < 5) return; // the server keeps at least 5%
                setCrop({ ...crop, left: a / 100, width: (b - a) / 100 });
              }}
              value={[pct(crop.left), pct(crop.left + crop.width)]}
            />
            <Typography variant="body2">Crop: top to bottom</Typography>
            <Slider
              getAriaLabel={(i) => (i ? "Crop bottom" : "Crop top")}
              onChange={(_e: Event, v: number | number[]) => {
                const [a, b] = v as number[];
                if (b - a < 5) return;
                setCrop({ ...crop, height: (b - a) / 100, top: a / 100 });
              }}
              value={[pct(crop.top), pct(crop.top + crop.height)]}
            />
          </Box>
        )}

        {canEdit ? (
          <Stack gap={2} sx={{ mt: 2 }}>
            <TextField
              label="Description"
              multiline
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              value={form.description}
            />
            <TextField
              helperText="Separate with commas, e.g. gate, sunrise, crew"
              label="Tags"
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              value={form.tags}
            />
            <Stack direction="row" gap={2}>
              <TextField
                label="Credit"
                onChange={(e) =>
                  setForm({
                    ...form,
                    credit: e.target.value as IPhoto["credit"],
                  })
                }
                select
                sx={{ flex: 1 }}
                value={form.credit}
              >
                {CREDITS.map((c) => (
                  <MenuItem key={c.value} value={c.value}>
                    {c.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Year"
                onChange={(e) =>
                  setForm({ ...form, year: Number(e.target.value) })
                }
                select
                sx={{ width: 120 }}
                value={form.year}
              >
                {YEARS.map((y) => (
                  <MenuItem key={y} value={y}>
                    {y}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
          </Stack>
        ) : (
          <>
            {photo.description && <Typography>{photo.description}</Typography>}
            {photo.tags && (
              <Typography color="text.secondary" variant="body2">
                {photo.tags}
              </Typography>
            )}
            {photo.mine && (
              <Typography sx={{ mt: 1 }} variant="body2">
                This photo has been approved, so it may already be in use. You
                can ask us to remove it, and we&apos;ll decide whether we can.
              </Typography>
            )}
          </>
        )}

        {curator && (
          <FormControlLabel
            control={
              <Switch
                checked={photo.visible}
                disabled={busy}
                onChange={(e) =>
                  send(
                    { visible: e.target.checked },
                    e.target.checked ? "Approved" : "Made private"
                  )
                }
              />
            }
            label="Approved: signed-in volunteers can see it"
            sx={{ mt: 2 }}
          />
        )}

        {asking && (
          <TextField
            fullWidth
            label="Why should it be removed?"
            multiline
            onChange={(e) => setNote(e.target.value)}
            sx={{ mt: 2 }}
            value={note}
          />
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        {photo.visible && !photo.removalRequested && !curator && (
          <Button
            disabled={busy || (asking && !note.trim())}
            onClick={() =>
              asking
                ? send({ removal: { note } }, "Removal requested")
                : setAsking(true)
            }
          >
            {asking ? "Send removal request" : "Request removal"}
          </Button>
        )}
        {curator && photo.removalRequested && (
          <Button
            disabled={busy}
            onClick={() => send({ removal: null }, "Request cleared")}
          >
            Keep it (clear request)
          </Button>
        )}
        {curator && (
          <Button href={`${src(photo, "full")}&download=1`}>Download</Button>
        )}
        {canEdit && (
          <Button
            color="error"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Delete this photo for good?"))
                send(null, "Photo deleted", "DELETE");
            }}
          >
            Delete
          </Button>
        )}
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose}>Close</Button>
        {canEdit && !editing && (
          <Button onClick={() => setEditing(true)}>Edit picture</Button>
        )}
        {canEdit && (
          <Button
            disabled={busy}
            onClick={() =>
              send(editing ? { ...form, edits } : form, "Photo saved")
            }
            variant="contained"
          >
            Save
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

const Upload = ({ onDone }: { onDone: () => void }) => {
  const [meta, setMeta] = useState({
    credit: "playa",
    description: "",
    tags: "",
    year: thisYear(),
  });
  const [agreed, setAgreed] = useState(false);
  const [progress, setProgress] = useState<null | { done: number; of: number }>(
    null
  );
  const [result, setResult] = useState<null | {
    added: number;
    failed: string[];
    skipped: number;
  }>(null);

  const upload = async (list: FileList | null) => {
    const files = Array.from(list ?? []).slice(0, MAX_BATCH);
    if (!files.length) return;
    const r = { added: 0, failed: [] as string[], skipped: 0 };
    setResult(null);
    for (const [i, file] of files.entries()) {
      setProgress({ done: i, of: files.length });
      const body = new FormData();
      Object.entries(meta).forEach(([k, v]) => body.append(k, String(v)));
      body.append("consent", "yes");
      body.append("file", file);
      try {
        const res = await fetch("/api/photos", { body, method: "POST" });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) r.failed.push(`${file.name}: ${j.message ?? res.status}`);
        else if (j.duplicate) r.skipped += 1;
        else r.added += 1;
      } catch {
        r.failed.push(`${file.name}: couldn't send it`);
      }
    }
    setProgress(null);
    setResult(r);
    onDone();
  };

  const picker = (label: string, camera: boolean) => (
    <Button
      component="label"
      disabled={!agreed || progress !== null}
      startIcon={camera ? <AddAPhotoIcon /> : <PhotoLibraryIcon />}
      variant={camera ? "outlined" : "contained"}
    >
      {label}
      <input
        accept="image/*,.heic,.heif"
        capture={camera ? "environment" : undefined}
        hidden
        multiple={!camera}
        onChange={(e) => {
          upload(e.target.files);
          e.target.value = "";
        }}
        type="file"
      />
    </Button>
  );

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Typography component="h2" sx={{ mb: 1 }} variant="h5">
          Add photos
        </Typography>
        <Typography sx={{ mb: 2 }} variant="body2">
          Up to {MAX_BATCH} at a time, 25 MB each. iPhone photos are converted
          to JPEG, and location data is removed. Your photos stay private until
          we approve them.
        </Typography>
        <Stack direction={{ sm: "row", xs: "column" }} gap={2} sx={{ mb: 2 }}>
          <TextField
            label="Year"
            onChange={(e) => setMeta({ ...meta, year: Number(e.target.value) })}
            select
            sx={{ minWidth: 110 }}
            value={meta.year}
          >
            {YEARS.map((y) => (
              <MenuItem key={y} value={y}>
                {y}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Credit"
            onChange={(e) => setMeta({ ...meta, credit: e.target.value })}
            select
            sx={{ minWidth: 170 }}
            value={meta.credit}
          >
            {CREDITS.map((c) => (
              <MenuItem key={c.value} value={c.value}>
                {c.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            fullWidth
            helperText="For all photos in this batch; edit each one after"
            label="Tags"
            onChange={(e) => setMeta({ ...meta, tags: e.target.value })}
            value={meta.tags}
          />
        </Stack>
        <TextField
          fullWidth
          label="Description"
          multiline
          onChange={(e) => setMeta({ ...meta, description: e.target.value })}
          sx={{ mb: 2 }}
          value={meta.description}
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
          }
          label={
            <EditableContent
              fallbackHtml={CONSENT_FALLBACK}
              slug="photos.consent"
            />
          }
          sx={{ alignItems: "flex-start", mb: 2 }}
        />
        <Stack direction="row" flexWrap="wrap" gap={2}>
          {picker("Choose photos", false)}
          {picker("Take a photo", true)}
        </Stack>
        {progress && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="body2">
              Uploading {progress.done + 1} of {progress.of}…
            </Typography>
            <LinearProgress
              value={(progress.done / progress.of) * 100}
              variant="determinate"
            />
          </Box>
        )}
        {result && (
          <Alert
            severity={result.failed.length ? "warning" : "success"}
            sx={{ mt: 2 }}
          >
            {result.added} added
            {result.skipped ? `, ${result.skipped} already uploaded` : ""}
            {result.failed.length ? `, ${result.failed.length} failed:` : "."}
            {result.failed.map((f) => (
              <Box key={f}>{f}</Box>
            ))}
          </Alert>
        )}
      </CardContent>
    </Card>
  );
};

export const Photos = () => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  const curator = checkIsContentEditor(accountType, roleList);
  const [view, setView] = useState<"curate" | "mine" | "shared">("mine");
  const { data, mutate } = useSWR<IPhoto[]>(
    `/api/photos?view=${view}`,
    fetcherGet
  );
  const [open, setOpen] = useState<IPhoto | null>(null);

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/volunteers-greeting.jpg)",
          backgroundSize: "cover",
        }}
        text="Photos"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Tabs onChange={(_, v) => setView(v)} sx={{ mb: 2 }} value={view}>
          <Tab label="My photos" value="mine" />
          <Tab label="Shared" value="shared" />
          {curator && <Tab label="Curate" value="curate" />}
        </Tabs>
        {view === "mine" && <Upload onDone={() => mutate()} />}
        {view === "curate" && (
          <Typography sx={{ mb: 2 }} variant="body2">
            Everyone&apos;s photos, removal requests first. Approve a photo to
            let signed-in volunteers see it.
          </Typography>
        )}
        {data && !data.length && (
          <Typography color="text.secondary">
            {view === "mine"
              ? "No photos yet."
              : view === "shared"
                ? "No approved photos yet."
                : "Nobody has uploaded photos yet."}
          </Typography>
        )}
        <ImageList cols={4} gap={8} sx={{ m: 0 }}>
          {(data ?? []).map((p) => (
            <ImageListItem
              key={p.id}
              onClick={() => setOpen(p)}
              sx={{ cursor: "pointer" }}
            >
              <img
                alt={p.description ?? `Photo ${p.id}`}
                loading="lazy"
                src={src(p, "thumb")}
                style={{ aspectRatio: "1", objectFit: "cover" }}
              />
              <ImageListItemBar
                subtitle={p.creditName ?? ""}
                title={
                  p.removalRequested
                    ? "⚠️ Removal requested"
                    : view !== "shared"
                      ? p.visible
                        ? "Approved"
                        : "Private"
                      : String(p.year)
                }
              />
            </ImageListItem>
          ))}
        </ImageList>
      </Container>
      {open && (
        <PhotoDialog
          curator={curator}
          key={open.id}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            mutate();
          }}
          photo={open}
        />
      )}
    </>
  );
};
