"use client";

import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import { keyframes } from "@mui/system";
import { type ReactNode, useRef, useState } from "react";

import {
  Bag,
  BlankFormsBox,
  DataSheet,
  FoldedForms,
  LastShiftForms,
  Pencils,
} from "@/app/training/sampling-bag/art";
import { Clicker } from "@/app/training/sampling-game/art";
import { Hero } from "@/components/layout/Hero";

// Mew 2026-12-17: what goes in the Random Sampling bag? Click a picture to
// read about it, drag it to the bag to pack it. Right ones fly in with a
// chime; wrong ones bonk and bounce back with the reason. Contents per the
// Random Sampling training. Nothing is saved.

interface Item {
  about: string; // on click: what it is, without giving the answer away
  id: string;
  inBag: boolean;
  name: string;
  pic: ReactNode;
  why: string; // on drop
}

const ITEMS: Item[] = [
  {
    about: "A silver tally counter. One click for each vehicle in your lane.",
    id: "clicker",
    inBag: true,
    name: "Clicker",
    pic: (
      <Box sx={{ zoom: 0.7 }}>
        <Clicker count={0} />
      </Box>
    ),
    why: "Yes! The clicker tells you which vehicle to sample. At the end of your shift, leave it on its last number; don't zero it out.",
  },
  {
    about: "Completed forms left over from the last Random Sampling shift.",
    id: "last-shift-forms",
    inBag: false,
    name: "Forms from the last Random Sampling shift",
    pic: <LastShiftForms />,
    why: "Not in the bag. Every shift hands its completed forms to the Shift Lead at the end of that shift. Mixed in with yours, they'd be counted under the wrong shift and lane.",
  },
  {
    about: "A box of fresh, empty Census sampling forms, standing on end.",
    id: "blank-forms",
    inBag: true,
    name: "Blank sampling forms",
    pic: <BlankFormsBox />,
    why: "Yes! One form for each person in a sampled vehicle who agrees, kids included.",
  },
  {
    about: "A card with the words to say when you invite people to take part.",
    id: "script",
    inBag: true,
    name: "Random Sampling script",
    pic: "📜",
    why: "Yes! The script keeps the invitation short and the same for everyone you sample.",
  },
  {
    about: "A squeaky rubber chicken.",
    id: "chicken",
    inBag: false,
    name: "Rubber chicken",
    pic: "🐔",
    why: "Not in the bag. Funny, but the bag is for sampling supplies, so you can find things fast.",
  },
  {
    about: "A handful of cheap mechanical pencils.",
    id: "pencils",
    inBag: true,
    name: "Pencils",
    pic: <Pencils />,
    why: "Yes! Hand out a pencil with each form, and collect it back with the form.",
  },
  {
    about: "A map of Black Rock City, handy for telling people where to go.",
    id: "map",
    inBag: false,
    name: "Map for giving directions",
    pic: "🗺️",
    why: "Not in the bag. Samplers only talk about the Census. Politely decline questions about directions, wait times or Greeter stuff.",
  },
  {
    about:
      "Completed forms from people you sampled this shift, each folded in half.",
    id: "this-shift-forms",
    inBag: true,
    name: "Folded-in-half forms from this shift",
    pic: <FoldedForms />,
    why: "Yes! Fold finished forms in half and keep them in the bag until you hand them to your Shift Lead at the end of your shift.",
  },
  {
    about: "A sheet of Census stickers.",
    id: "stickers",
    inBag: true,
    name: "Stickers",
    pic: "⭐",
    why: "Yes! When you collect the forms and pencils, hand out stickers and data sheets.",
  },
  {
    about: "A big brass bell.",
    id: "bell",
    inBag: false,
    name: "Greeter's bell",
    pic: "🔔",
    why: "Not in the bag. Ringing people in is the Greeters' job. Ours is the clicker and the forms.",
  },
  {
    about:
      "Pink half-sheets with the Census logo and some numbers about Black Rock City.",
    id: "data-sheets",
    inBag: true,
    name: "Data sheets",
    pic: <DataSheet />,
    why: "Yes! When you collect the forms and pencils, hand out data sheets and stickers.",
  },
  {
    about: "Cards with the interval numbers on them.",
    id: "interval-cards",
    inBag: true,
    name: "Interval cards",
    pic: "🔢",
    why: "Yes! The interval card has the interval numbers, so your clicker picks the right vehicles.",
  },
  {
    about: "A cold, sticky snow cone.",
    id: "snow-cone",
    inBag: false,
    name: "Snow cone",
    pic: "🍧",
    why: "Not in the bag. Melting ice and paper forms don't mix.",
  },
];
const NEED = ITEMS.filter((i) => i.inBag).length;

const DRAG_PX = 10; // less than this is a tap, not a drag (finger wobble)
const FLY_MS = 500;
const shake = keyframes`20%, 60% { transform: translateX(-8px) } 40%, 80% { transform: translateX(8px) }`;

let audio: AudioContext | null = null;
// notes: [start Hz, delay s, length s, end Hz]
const play = (
  type: OscillatorType,
  notes: [number, number, number, number][]
) => {
  try {
    audio ??= new AudioContext();
    for (const [from, at, len, to] of notes) {
      const t = audio.currentTime + at;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + len);
      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + len);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + len);
    }
  } catch {
    // no Web Audio: play on silently
  }
};
const chime = () =>
  play("sine", [
    [784, 0, 0.2, 784],
    [1175, 0.12, 0.4, 1175],
  ]);
const bonk = () => play("triangle", [[220, 0, 0.3, 60]]);

const shuffle = <T,>(a: T[]) =>
  a
    .map((x) => ({ r: Math.random(), x }))
    .sort((p, q) => p.r - q.r)
    .map((p) => p.x);

type Offset = { id: string; x: number; y: number };

export const SamplingBag = () => {
  // fixed first order (no hydration mismatch); shuffled on Play again
  const [order, setOrder] = useState(ITEMS);
  const [packed, setPacked] = useState<string[]>([]);
  const [bonks, setBonks] = useState(0);
  const [note, setNote] = useState<null | string>(null);
  const [wrong, setWrong] = useState<Item | null>(null);
  const [open, setOpen] = useState<Item | null>(null);
  const [drag, setDrag] = useState<null | Offset>(null);
  const [fly, setFly] = useState<null | Offset>(null);
  const [shaking, setShaking] = useState<null | string>(null);
  const [over, setOver] = useState(false);
  const start = useRef<null | Offset>(null);
  const dragEnded = useRef(0); // the click a mouse sends after a drag isn't a tap
  const bag = useRef<HTMLDivElement>(null);

  const overBag = (x: number, y: number) => {
    const r = bag.current?.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };

  // `at`: how far the item is dragged from its spot right now
  const drop = (item: Item, at = { x: 0, y: 0 }) => {
    if (!item.inBag) {
      bonk();
      setBonks((n) => n + 1);
      setNote(null);
      setWrong(item); // a popup like the item info, not the small note (Mew 12/17)
      setShaking(item.id);
      setTimeout(() => setShaking(null), 500);
      return;
    }
    chime();
    setNote(item.why);
    const r = document
      .getElementById(`bag-item-${item.id}`)
      ?.getBoundingClientRect();
    const b = bag.current?.getBoundingClientRect();
    if (r && b) {
      setFly({
        id: item.id,
        x: b.left + b.width / 2 - (r.left + r.width / 2 - at.x),
        y: b.top + b.height / 2 - (r.top + r.height / 2 - at.y),
      });
    }
    setTimeout(() => {
      setPacked((p) => [...p, item.id]);
      setFly(null);
    }, FLY_MS);
  };

  const again = () => {
    setOrder(shuffle(ITEMS));
    setPacked([]);
    setBonks(0);
    setNote(null);
  };

  const done = packed.length === NEED;

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text="What's in the sampling bag?"
      />
      <Container component="main" sx={{ pb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Pack the bag for a Random Sampling shift. Click a picture to see what
          it is, then drag it to the bag. Not everything here belongs!
        </Typography>
        <Stack
          direction={{ md: "row-reverse", xs: "column" }}
          spacing={3}
          sx={{ alignItems: { md: "flex-start", xs: "stretch" } }}
        >
          <Box
            sx={{
              // phones: the bag stays in view while you scroll to the items
              bgcolor: { md: "transparent", xs: "#f7f2ebee" },
              flexShrink: 0,
              position: "sticky",
              py: { md: 0, xs: 1 },
              textAlign: "center",
              top: { md: 80, sm: 64, xs: 56 }, // under the fixed header
              width: { md: 260 },
              zIndex: 5,
            }}
          >
            <Box
              aria-label={`Sampling bag, ${packed.length} of ${NEED} packed`}
              ref={bag}
              role="img"
              sx={{
                mx: "auto",
                transform: over ? "scale(1.08)" : "none",
                transition: "transform .15s",
                width: { md: 200, xs: 110 },
              }}
            >
              <Bag hot={over} />
            </Box>
            <Typography sx={{ fontWeight: "bold", mt: 1 }}>
              {packed.length} of {NEED} packed
            </Typography>
            <Stack
              direction="row"
              sx={{
                display: { md: "flex", xs: "none" },
                flexWrap: "wrap",
                gap: 0.5,
                justifyContent: "center",
                mt: 1,
              }}
            >
              {packed.map((id) => (
                <Chip
                  key={id}
                  label={ITEMS.find((i) => i.id === id)?.name}
                  size="small"
                />
              ))}
            </Stack>
          </Box>

          <Box sx={{ flexGrow: 1 }}>
            {done && (
              <Alert
                action={<Button onClick={again}>Play again</Button>}
                severity="success"
                sx={{ mb: 2 }}
              >
                Bag packed! You&apos;re ready for your shift.{" "}
                {bonks === 0
                  ? "Perfect, not one bonk."
                  : `${bonks} bonk${bonks === 1 ? "" : "s"} along the way.`}
              </Alert>
            )}
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
              {order
                .filter((i) => !packed.includes(i.id))
                .map((item) => {
                  const moving =
                    fly?.id === item.id
                      ? fly
                      : drag?.id === item.id
                        ? drag
                        : null;
                  return (
                    <Box
                      aria-label={item.name}
                      id={`bag-item-${item.id}`}
                      key={item.id}
                      // open on click, not pointerup: on touch the click
                      // lands after pointerup and would hit (and close) the
                      // dialog's backdrop
                      onClick={() => {
                        if (Date.now() - dragEnded.current > 400) setOpen(item);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setOpen(item);
                        }
                      }}
                      onPointerCancel={() => {
                        start.current = null;
                        setDrag(null);
                        setOver(false);
                      }}
                      onPointerDown={(e) => {
                        if (fly) return;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        start.current = {
                          id: item.id,
                          x: e.clientX,
                          y: e.clientY,
                        };
                      }}
                      onPointerMove={(e) => {
                        const s = start.current;
                        if (s?.id !== item.id) return;
                        const x = e.clientX - s.x;
                        const y = e.clientY - s.y;
                        if (drag || Math.hypot(x, y) > DRAG_PX) {
                          setDrag({ id: item.id, x, y });
                          setOver(overBag(e.clientX, e.clientY));
                        }
                      }}
                      onPointerUp={(e) => {
                        if (!start.current) return;
                        start.current = null;
                        if (!drag) return;
                        dragEnded.current = Date.now();
                        setDrag(null);
                        setOver(false);
                        if (overBag(e.clientX, e.clientY)) drop(item, drag);
                      }}
                      role="button"
                      sx={{
                        alignItems: "center",
                        animation:
                          shaking === item.id ? `${shake} .45s` : undefined,
                        bgcolor: "background.paper",
                        border: 1,
                        borderColor: "divider",
                        borderRadius: 2,
                        boxShadow: drag?.id === item.id ? 6 : 1,
                        cursor: drag?.id === item.id ? "grabbing" : "grab",
                        display: "flex",
                        flexDirection: "column",
                        height: { sm: 150, xs: 132 },
                        justifyContent: "space-between",
                        opacity: fly?.id === item.id ? 0 : 1,
                        p: 1,
                        position: "relative",
                        touchAction: "none",
                        transform: moving
                          ? `translate(${moving.x}px, ${moving.y}px)${fly?.id === item.id ? " scale(.2)" : ""}`
                          : "none",
                        transition:
                          drag?.id === item.id
                            ? "none"
                            : `transform ${FLY_MS}ms ease-in, opacity ${FLY_MS}ms ease-in`,
                        userSelect: "none",
                        width: { sm: 128, xs: 104 },
                        zIndex: moving ? 10 : 0,
                      }}
                      tabIndex={0}
                    >
                      <Box
                        aria-hidden
                        sx={{
                          alignItems: "center",
                          display: "flex",
                          flexGrow: 1,
                          fontSize: { sm: 56, xs: 48 },
                          justifyContent: "center",
                        }}
                      >
                        {item.pic}
                      </Box>
                      <Typography
                        sx={{ lineHeight: 1.2, textAlign: "center" }}
                        variant="body2"
                      >
                        {item.name}
                      </Typography>
                    </Box>
                  );
                })}
            </Box>
          </Box>
        </Stack>
      </Container>

      {/* fixed at the bottom so it shows wherever you've scrolled to */}
      <Snackbar
        anchorOrigin={{ horizontal: "center", vertical: "bottom" }}
        open={!!note}
      >
        <Alert
          onClose={() => setNote(null)}
          severity="success"
          sx={{ boxShadow: 6, maxWidth: 600 }}
          variant="filled"
        >
          {note}
        </Alert>
      </Snackbar>

      <Dialog onClose={() => setWrong(null)} open={!!wrong}>
        {wrong && (
          <>
            <DialogTitle sx={{ color: "error.main" }}>
              Bonk! {wrong.name}
            </DialogTitle>
            <DialogContent>
              <Box
                aria-hidden
                sx={{
                  display: "flex",
                  fontSize: 72,
                  justifyContent: "center",
                  mb: 1,
                }}
              >
                {wrong.pic}
              </Box>
              <Typography>{wrong.why}</Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setWrong(null)} variant="contained">
                Got it
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Dialog onClose={() => setOpen(null)} open={!!open}>
        {open && (
          <>
            <DialogTitle>{open.name}</DialogTitle>
            <DialogContent>
              <Box
                aria-hidden
                sx={{
                  display: "flex",
                  fontSize: 72,
                  justifyContent: "center",
                  mb: 1,
                }}
              >
                {open.pic}
              </Box>
              <Typography>{open.about}</Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setOpen(null)}>Close</Button>
              <Button
                onClick={() => {
                  const item = open;
                  setOpen(null);
                  drop(item);
                }}
                variant="contained"
              >
                Put it in the bag
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
};
