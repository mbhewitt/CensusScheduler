"use client";

// Drawings for the sampling game (#911): side-view vehicles, the silver
// tally clicker, the Gate lane and the Airport table. Plain SVG + CSS
// transitions, no assets to load (works on the playa server too).

import { Box } from "@mui/material";
import { keyframes } from "@mui/system";
import { useEffect, useRef, useState } from "react";

import type { Person, VehicleKind } from "@/lib/samplingGame";

const SKIN = ["#f1c27d", "#c68642", "#8d5524", "#e0ac69", "#ffdbac"];
const blink = keyframes`50% { opacity: 0.2 }`;
const roll = keyframes`from { transform: translateY(-100%) } to { transform: translateY(0) }`;
const wave = keyframes`0%,100% { transform: rotate(-40deg) } 50% { transform: rotate(-80deg) }`;
const puff = keyframes`from { opacity: .7; transform: scale(.4) } to { opacity: 0; transform: scale(1.6) translateX(-20px) }`;

const Wheel = ({ x, y = 0, r = 11 }: { r?: number; x: number; y?: number }) => (
  <g>
    <circle cx={x} cy={y} fill="#222" r={r} />
    <circle cx={x} cy={y} fill="#999" r={r * 0.45} />
  </g>
);

// heads in the windows, one per person (up to what fits)
const Heads = ({
  people,
  xs,
  y,
}: {
  people: number;
  xs: number[];
  y: number;
}) => (
  <>
    {xs.slice(0, people).map((x, i) => (
      <circle
        cx={x}
        cy={y}
        fill={SKIN[i % SKIN.length]}
        key={x}
        r={6}
        stroke="#0003"
      />
    ))}
  </>
);

const Window = (p: { h: number; w: number; x: number; y: number }) => (
  <rect
    fill="#bfe3f2"
    height={p.h}
    rx={3}
    stroke="#2228"
    width={p.w}
    x={p.x}
    y={p.y}
  />
);

// one vehicle, facing right, wheels on y = 0; returns its width too
export const VEHICLE_WIDTH: Record<VehicleKind, number> = {
  artcar: 170,
  boxtruck: 200,
  bus: 270,
  le: 160,
  pickup: 175,
  rv: 240,
  sedan: 150,
  van: 165,
  water: 210,
};

export const Vehicle = ({
  color = "#c0392b",
  kind,
  people,
}: {
  color?: string;
  kind: VehicleKind;
  people: number;
}) => {
  switch (kind) {
    case "sedan":
      return (
        <g>
          <path
            d="M5 -12 L5 -32 Q8 -38 30 -40 L50 -60 L105 -60 L125 -40 Q145 -38 148 -28 L148 -12 Z"
            fill={color}
            stroke="#0006"
          />
          <Window h={18} w={30} x={55} y={-56} />
          <Window h={18} w={28} x={90} y={-56} />
          <Heads people={people} xs={[103, 70, 62, 80]} y={-46} />
          <Wheel x={35} y={-11} />
          <Wheel x={118} y={-11} />
        </g>
      );
    case "pickup":
      return (
        <g>
          <rect
            fill={color}
            height={28}
            stroke="#0006"
            width={95}
            x={5}
            y={-42}
          />
          <path
            d="M100 -12 L100 -72 L140 -72 L160 -46 Q172 -44 172 -30 L172 -12 Z"
            fill={color}
            stroke="#0006"
          />
          <Window h={20} w={34} x={108} y={-68} />
          <Heads people={people} xs={[130, 116]} y={-57} />
          {people > 2 && <Heads people={people - 2} xs={[40, 62]} y={-48} />}
          <rect fill="#2c3e50" height={14} width={18} x={20} y={-56} />
          <rect fill="#16a085" height={10} width={22} x={55} y={-52} />
          <Wheel x={35} y={-11} />
          <Wheel x={145} y={-11} />
        </g>
      );
    case "van":
      return (
        <g>
          <path
            d="M5 -12 L5 -78 Q5 -84 12 -84 L130 -84 L160 -50 L162 -12 Z"
            fill={color}
            stroke="#0006"
          />
          {[15, 52, 89].map((x) => (
            <Window h={22} key={x} w={32} x={x} y={-76} />
          ))}
          <Window h={22} w={22} x={128} y={-76} />
          <Heads people={people} xs={[139, 105, 68, 31]} y={-63} />
          <Wheel x={35} y={-11} />
          <Wheel x={132} y={-11} />
        </g>
      );
    case "rv":
      return (
        <g>
          <path
            d="M5 -14 L5 -110 Q5 -116 12 -116 L200 -116 Q215 -116 215 -100 L215 -70 L235 -45 L236 -14 Z"
            fill="#f4f1ea"
            stroke="#0006"
          />
          <rect fill={color} height={8} width={230} x={5} y={-60} />
          <rect fill={color} height={6} width={200} x={5} y={-48} />
          <Window h={24} w={40} x={25} y={-100} />
          <Window h={24} w={40} x={110} y={-100} />
          <Window h={26} w={20} x={210} y={-74} />
          <rect
            fill="#ddd"
            height={50}
            stroke="#0005"
            width={22}
            x={170}
            y={-66}
          />
          <Heads people={people} xs={[219, 45, 130, 58]} y={-86} />
          <Wheel r={13} x={45} y={-13} />
          <Wheel r={13} x={190} y={-13} />
        </g>
      );
    case "boxtruck":
      return (
        <g>
          <rect
            fill="#eee"
            height={92}
            stroke="#0006"
            width={140}
            x={5}
            y={-104}
          />
          <text
            fill="#c0392b"
            fontFamily="sans-serif"
            fontSize={16}
            fontWeight={700}
            x={22}
            y={-55}
          >
            CAMP STUFF
          </text>
          <path
            d="M145 -12 L145 -80 L178 -80 L196 -50 L198 -12 Z"
            fill={color}
            stroke="#0006"
          />
          <Window h={22} w={24} x={152} y={-74} />
          <Heads people={people} xs={[166]} y={-62} />
          <Wheel x={40} y={-11} />
          <Wheel x={172} y={-11} />
        </g>
      );
    case "artcar":
      return (
        <g>
          <path
            d="M5 -12 Q0 -70 70 -82 Q140 -90 168 -40 L168 -12 Z"
            fill={color}
            stroke="#0006"
          />
          {[30, 60, 95, 130].map((x, i) => (
            <circle
              cx={x}
              cy={-40 - (i % 2) * 14}
              fill={SKIN[(i + 2) % 5]}
              key={x}
              r={7}
            />
          ))}
          <circle cx={150} cy={-50} fill="#fff" r={8} />
          <circle cx={152} cy={-50} fill="#000" r={4} />
          <circle cx={70} cy={-98} fill="url(#disco)" r={16} stroke="#999" />
          <line stroke="#555" x1={70} x2={70} y1={-82} y2={-84} />
          <Heads people={people} xs={[115, 95, 75, 55]} y={-70} />
          <Wheel x={35} y={-11} />
          <Wheel x={140} y={-11} />
        </g>
      );
    case "bus":
      return (
        <g>
          <path
            d="M5 -14 L5 -110 Q5 -118 14 -118 L250 -118 Q266 -118 266 -100 L268 -14 Z"
            fill="#fff"
            stroke="#0007"
          />
          <rect fill="#ea008b" height={14} width={262} x={5} y={-62} />
          <text
            fill="#2f2f2f"
            fontFamily="sans-serif"
            fontSize={15}
            fontWeight={800}
            x={40}
            y={-30}
          >
            BURNER EXPRESS
          </text>
          {[20, 62, 104, 146, 188].map((x) => (
            <Window h={26} key={x} w={36} x={x} y={-104} />
          ))}
          <Window h={36} w={22} x={238} y={-104} />
          <Heads people={5} xs={[38, 80, 122, 164, 206]} y={-90} />
          <Wheel r={14} x={50} y={-14} />
          <Wheel r={14} x={225} y={-14} />
        </g>
      );
    case "water":
      return (
        <g>
          <rect fill="#7f8c8d" height={10} width={140} x={5} y={-26} />
          <rect
            fill="#d5d8dc"
            height={58}
            rx={28}
            stroke="#0006"
            width={140}
            x={5}
            y={-86}
          />
          <text
            fill="#2471a3"
            fontFamily="sans-serif"
            fontSize={18}
            fontWeight={800}
            x={40}
            y={-50}
          >
            WATER
          </text>
          <path
            d="M150 -12 L150 -86 L186 -86 L206 -52 L208 -12 Z"
            fill="#f1c40f"
            stroke="#0006"
          />
          <Window h={24} w={26} x={157} y={-80} />
          <Heads people={1} xs={[172]} y={-67} />
          {[20, 50, 80, 110].map((x) => (
            <circle cx={x} cy={4} fill="#5dade2" key={x} opacity={0.6} r={3} />
          ))}
          <Wheel x={40} y={-11} />
          <Wheel x={110} y={-11} />
          <Wheel x={182} y={-11} />
        </g>
      );
    case "le":
      return (
        <g>
          <path
            d="M5 -12 L5 -60 Q5 -66 12 -66 L110 -66 L135 -42 Q155 -40 158 -28 L158 -12 Z"
            fill="#fdfefe"
            stroke="#0007"
          />
          <rect fill="#1b2631" height={18} width={150} x={6} y={-38} />
          <Window h={20} w={34} x={30} y={-62} />
          <Window h={20} w={30} x={72} y={-62} />
          <Heads people={1} xs={[90]} y={-51} />
          <rect fill="#c0392b" height={7} width={18} x={55} y={-74} />
          <Box
            component="rect"
            fill="#2e86c1"
            height={7}
            sx={{ animation: `${blink} .6s infinite` }}
            width={18}
            x={73}
            y={-74}
          />
          <Wheel x={35} y={-11} />
          <Wheel x={128} y={-11} />
        </g>
      );
  }
};

// a Census sampler in a white lab coat; wave = waving traffic on,
// stop = hand up
export const Sampler = ({
  pose,
  x,
  y,
}: {
  pose: "idle" | "stop" | "wave";
  x: number;
  y: number;
}) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx={0} cy={0} fill="#0002" rx={14} ry={4} />
    <rect fill="#333" height={18} width={5} x={-6} y={-18} />
    <rect fill="#333" height={18} width={5} x={1} y={-18} />
    <path d="M-12 -16 L-10 -48 L10 -48 L12 -16 Z" fill="#fff" stroke="#0005" />
    <circle cx={6} cy={-38} fill="#ea008b" r={3} />
    <circle cx={0} cy={-56} fill="#e0ac69" r={8} />
    <rect fill="#ea008b" height={3} width={18} x={-9} y={-63} />
    <Box
      component="g"
      sx={{
        animation: pose === "wave" ? `${wave} .5s ease-in-out 3` : undefined,
        transform: pose === "stop" ? "rotate(-150deg)" : "rotate(-20deg)",
        transformBox: "view-box",
        transformOrigin: `${x + 9}px ${y - 46}px`,
        transition: "transform .3s",
      }}
    >
      <rect
        fill="#fff"
        height={20}
        rx={3}
        stroke="#0005"
        width={6}
        x={7}
        y={-47}
      />
      <circle cx={10} cy={-26} fill="#e0ac69" r={3.5} />
    </Box>
  </g>
);

// where a vehicle is in the lane
export type Spot = "away" | "gone" | "past" | "stopped";
const STOP_X = 250; // the vehicle's front stops here, at the cone

export const GateScene = ({
  color,
  kind,
  lane,
  people,
  pose,
  spot,
}: {
  color?: string;
  kind?: VehicleKind;
  lane: number;
  people: number;
  pose: "idle" | "stop" | "wave";
  spot: Spot;
}) => {
  const w = kind ? VEHICLE_WIDTH[kind] : 0;
  const x = spot === "stopped" ? STOP_X - w : spot === "away" ? -w - 20 : 460;
  return (
    <Box
      component="svg"
      role="img"
      aria-label={kind ? `A ${kind} in lane ${lane}` : `Lane ${lane}`}
      sx={{ display: "block", maxHeight: 260, width: "100%" }}
      viewBox="0 0 400 220"
    >
      <defs>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#8ec5e8" />
          <stop offset="1" stopColor="#f7e3c4" />
        </linearGradient>
        <radialGradient id="disco">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#aab7c4" />
        </radialGradient>
      </defs>
      <rect fill="url(#sky)" height={120} width={400} />
      <path
        d="M0 95 L40 70 L80 88 L130 60 L190 92 L240 72 L300 90 L350 66 L400 86 L400 120 L0 120 Z"
        fill="#b9a48a"
      />
      <rect fill="#e8dcc4" height={100} width={400} y={118} />
      <rect fill="#d8c9aa" height={52} width={400} y={140} />
      {[0, 60, 120, 180, 240, 300, 360].map((dx) => (
        <rect fill="#fff8" height={3} key={dx} width={30} x={dx + 10} y={139} />
      ))}
      {[40, 150, 340].map((cx) => (
        <path
          d={`M${cx - 6} 196 L${cx} 180 L${cx + 6} 196 Z`}
          fill="#e67e22"
          key={cx}
        />
      ))}
      <g>
        <rect fill="#666" height={40} width={3} x={STOP_X + 18} y={150} />
        <polygon
          fill="#c0392b"
          points={`${STOP_X + 12},140 ${STOP_X + 27},140 ${STOP_X + 32},148 ${STOP_X + 27},156 ${STOP_X + 12},156 ${STOP_X + 7},148`}
        />
        <text
          fill="#fff"
          fontFamily="sans-serif"
          fontSize={6}
          fontWeight={700}
          x={STOP_X + 10}
          y={150}
        >
          STOP
        </text>
      </g>
      <g transform="translate(330 118)">
        <rect fill="#666" height={60} width={2} x={0} y={0} />
        <path d="M2 0 Q20 6 14 30 Q8 50 2 56 Z" fill="#ea008b" />
        <text
          fill="#fff"
          fontFamily="sans-serif"
          fontSize={7}
          fontWeight={700}
          transform="rotate(90 6 8)"
          x={6}
          y={8}
        >
          CENSUS
        </text>
      </g>
      <text
        fill="#2f2f2f"
        fontFamily="sans-serif"
        fontSize={11}
        fontWeight={700}
        x={8}
        y={212}
      >
        Lane {lane}
      </text>
      {kind && (
        <g
          style={{
            transform: `translate(${x}px, 186px)`,
            transition:
              spot === "gone" || spot === "away"
                ? "none"
                : "transform 1.3s ease-in-out",
          }}
        >
          <Vehicle color={color} kind={kind} people={people} />
          {spot !== "stopped" && spot !== "gone" && (
            <Box
              component="circle"
              cx={-6}
              cy={-8}
              fill="#d8c9aa"
              r={8}
              sx={{
                animation: `${puff} .5s linear infinite`,
                transformBox: "fill-box",
              }}
            />
          )}
        </g>
      )}
      <Sampler pose={pose} x={STOP_X + 45} y={208} />
    </Box>
  );
};

export const AirportScene = ({
  card,
  cast,
  spot,
}: {
  card?: number; // the interval card they carry (Mew 11/30)
  cast: Person[];
  spot: Spot;
}) => (
  <Box sx={{ position: "relative" }}>
    <Box
      component="svg"
      role="img"
      aria-label="The Census table at the Airport"
      sx={{ display: "block", maxHeight: 260, width: "100%" }}
      viewBox="0 0 400 220"
    >
      <rect fill="#8ec5e8" height={130} width={400} />
      <path
        d="M0 110 L60 90 L120 108 L200 84 L280 106 L340 88 L400 104 L400 130 L0 130 Z"
        fill="#b9a48a"
      />
      <rect fill="#e8dcc4" height={90} width={400} y={128} />
      <rect fill="#9aa1a6" height={12} width={400} y={140} />
      <g fill="#ecf0f1" stroke="#7f8c8d" transform="translate(250 112)">
        <path d="M0 10 L60 10 L75 4 L80 10 L60 14 L0 14 Z" />
        <path d="M25 10 L40 -6 L46 -6 L38 10 Z" />
      </g>
      <rect fill="#fff" height={36} stroke="#0004" width={140} x={30} y={160} />
      <rect fill="#ea008b" height={14} width={140} x={30} y={160} />
      <text
        fill="#fff"
        fontFamily="sans-serif"
        fontSize={10}
        fontWeight={800}
        x={66}
        y={171}
      >
        CENSUS
      </text>
      <Sampler pose="idle" x={100} y={160} />
      <g transform="translate(200 200)">
        <rect fill="#2f2f2f" height={24} width={10} x={-5} y={-24} />
        <circle cx={0} cy={-32} fill="#c68642" r={7} />
        <text fontSize={9} x={-18} y={-44}>
          📋 Lead
        </text>
      </g>
    </Box>
    {cast.length > 0 && (
      <Box
        sx={{
          bottom: "14%",
          display: "flex",
          fontSize: { sm: 52, xs: 36 },
          gap: 0.5,
          left: spot === "stopped" ? "52%" : spot === "away" ? "105%" : "-30%",
          position: "absolute",
          transition:
            spot === "gone" || spot === "away"
              ? "none"
              : "left 1.3s ease-in-out",
        }}
      >
        {cast.map((p) => (
          <span key={p.name}>{p.face}</span>
        ))}
        {card !== undefined && (
          <Box
            aria-label={`Interval card ${card}`}
            component="span"
            sx={{
              alignSelf: "center",
              background: "#fff",
              border: "2px solid #ea008b",
              borderRadius: 1,
              boxShadow: "0 1px 4px #0005",
              color: "#2f2f2f",
              fontFamily: "sans-serif",
              fontSize: { sm: 18, xs: 14 },
              fontWeight: 800,
              lineHeight: 1.1,
              px: 0.75,
              py: 0.25,
              transform: "rotate(-8deg)",
            }}
          >
            🎫 #{card}
          </Box>
        )}
        <span>🧳</span>
      </Box>
    )}
  </Box>
);

// the silver mechanical tally counter; `count` changes roll its digits and
// press the plunger
export const Clicker = ({
  count,
  onPress,
}: {
  count: number;
  onPress?: () => void;
}) => {
  const [pressed, setPressed] = useState(false);
  const prev = useRef(count);
  useEffect(() => {
    if (count === prev.current) return;
    prev.current = count;
    setPressed(true);
    const t = setTimeout(() => setPressed(false), 160);
    return () => clearTimeout(t);
  }, [count]);
  const digits = String(count).padStart(4, "0").split("");
  return (
    <Box
      aria-label={`Clicker reads ${count}`}
      onClick={onPress}
      role="img"
      sx={{
        cursor: onPress ? "pointer" : "default",
        position: "relative",
        userSelect: "none",
        width: 96,
      }}
    >
      <Box
        sx={{
          background: "linear-gradient(#ddd, #888)",
          border: "1px solid #555",
          borderRadius: "4px 4px 0 0",
          height: 16,
          mx: "auto",
          transform: pressed ? "translateY(6px)" : "none",
          transition: "transform .08s",
          width: 22,
        }}
      />
      <Box
        sx={{
          alignItems: "center",
          background:
            "radial-gradient(circle at 35% 30%, #fff, #c9ced3 40%, #7b8288)",
          border: "2px solid #5d6369",
          borderRadius: "50%",
          boxShadow: "0 3px 6px #0005",
          display: "flex",
          height: 84,
          justifyContent: "center",
          width: 96,
        }}
      >
        <Box
          sx={{
            background: "#111",
            border: "2px solid #444",
            borderRadius: 1,
            display: "flex",
            px: 0.5,
          }}
        >
          {digits.map((d, i) => (
            <Box
              key={i}
              sx={{
                color: "#fff",
                fontFamily: "monospace",
                fontSize: 20,
                height: 26,
                lineHeight: "26px",
                overflow: "hidden",
                textAlign: "center",
                width: 15,
              }}
            >
              <Box key={`${i}-${d}`} sx={{ animation: `${roll} .2s ease-out` }}>
                {d}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
      <Box
        sx={{
          border: "5px solid #9aa0a6",
          borderRadius: "50%",
          height: 34,
          mt: "-8px",
          mx: "auto",
          width: 34,
        }}
      />
    </Box>
  );
};
