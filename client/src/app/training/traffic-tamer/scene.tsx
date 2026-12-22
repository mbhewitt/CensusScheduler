"use client";

// Gate Road from above for the Traffic Tamer practice (#959): traffic comes
// from Gate (left) and drives toward the Greeters (right). Lane 1 is at the
// bottom, next to the Data Beast. Plain SVG, no assets.

import { Box } from "@mui/material";
import { keyframes } from "@mui/system";

import type { Scene, Zone } from "@/lib/trafficTamer";

const speed = keyframes`from { transform: translateX(-24px) } to { transform: translateX(10px) }`;

// top edge of lane n (1 to 5)
const laneTop = (n: number) => 62 + (5 - n) * 32;
const AHEAD = 80; // Census Ahead signs
const SLOW = 232; // Census Slow signs

const SPOTS: Record<
  "safe" | "work",
  Record<Zone, { h: number; w: number; x: number; y: number }>
> = {
  safe: {
    a: { h: 28, w: 356, x: 2, y: 1 },
    b: { h: 30, w: 356, x: 2, y: 143 },
    c: { h: 72, w: 356, x: 2, y: 226 },
  },
  work: {
    a: { h: 160, w: AHEAD - 4, x: 2, y: 62 },
    b: { h: 160, w: SLOW - AHEAD - 4, x: AHEAD + 2, y: 62 },
    c: { h: 160, w: 356 - SLOW, x: SLOW + 2, y: 62 },
  },
};

const Label = (p: {
  anchor?: "end" | "middle" | "start";
  children: React.ReactNode;
  size?: number;
  x: number;
  y: number;
}) => (
  <text
    fill="#2f2f2f"
    fontFamily="sans-serif"
    fontSize={p.size ?? 10}
    fontWeight={700}
    textAnchor={p.anchor ?? "start"}
    x={p.x}
    y={p.y}
  >
    {p.children}
  </text>
);

// a vehicle from above, facing right
const Car = ({
  color,
  long,
  x,
  y,
}: {
  color: string;
  long?: boolean;
  x: number;
  y: number;
}) => (
  <g transform={`translate(${x} ${y})`}>
    <rect
      fill={color}
      height={22}
      rx={5}
      stroke="#0007"
      width={long ? 66 : 36}
      y={-11}
    />
    <rect
      fill="#bfe3f2"
      height={16}
      rx={2}
      width={8}
      x={long ? 52 : 23}
      y={-8}
    />
  </g>
);

// a volunteer from above; the face points the way they look
const Figure = ({
  me,
  x,
  y,
}: {
  me?: boolean;
  x: number;
  y: number;
}) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx={2} cy={0} fill="#fff" rx={5} ry={10} stroke="#333" />
    <circle cx={0} cy={0} fill={me ? "#ea008b" : "#8d5524"} r={5} />
    <path d="M-4 -3 L-9 0 L-4 3 Z" fill="#333" />
    {me && (
      <Label anchor="middle" size={11} x={0} y={-13}>
        You
      </Label>
    )}
  </g>
);

export const RoadScene = ({
  onZone,
  scene,
}: {
  onZone?: (zone: Zone) => void;
  scene: Scene;
}) => {
  const zones = scene.zones && SPOTS[scene.zones];
  return (
    <Box
      aria-label={[
        "Gate Road from above, with five sampling lanes",
        scene.dust && "in a dust storm",
        scene.night && "at night",
        scene.car === "fast" && "a truck coming fast",
        scene.car === "talk" && "a driver leaning out to talk",
        scene.door && "a car door swinging open beside a sampler",
        zones && "three places are marked A, B and C",
      ]
        .filter(Boolean)
        .join(", ")}
      component="svg"
      role="img"
      sx={{ display: "block", maxWidth: 640, mx: "auto", width: "100%" }}
      viewBox="0 0 360 300"
    >
      <rect fill="#e8dcc4" height={300} width={360} />
      <rect fill="#dccdae" height={32} width={360} y={30} />
      <rect fill="#d8c9aa" height={160} width={360} y={62} />
      <Label x={4} y={16}>
        ← Gate: traffic comes from here
      </Label>
      <Label anchor="end" x={356} y={16}>
        Greeters →
      </Label>
      <Label anchor="middle" x={180} y={50}>
        Lanes 6–10
      </Label>
      {[30, 62, 222].map((y) => (
        <line
          key={y}
          stroke="#c0392b"
          strokeDasharray="2 10"
          strokeWidth={5}
          x1={0}
          x2={360}
          y1={y}
          y2={y}
        />
      ))}
      {[1, 2, 3, 4, 5].map((n) => (
        <g key={n}>
          {n < 5 && (
            <line
              stroke="#fff"
              strokeDasharray="14 12"
              x1={0}
              x2={360}
              y1={laneTop(n)}
              y2={laneTop(n)}
            />
          )}
          <Label x={4} y={laneTop(n) + 20}>
            {n}
          </Label>
          {[AHEAD, SLOW].map((x) => (
            <path
              d={`M${x} ${laneTop(n) + 5} h14 l-5 7 l5 7 h-14 Z`}
              fill="#ea008b"
              key={x}
            />
          ))}
          <Figure x={318} y={laneTop(n) + (n === 1 ? 16 : 32)} />
        </g>
      ))}
      <Label anchor="middle" x={AHEAD + 6} y={236}>
        CENSUS AHEAD
      </Label>
      <Label anchor="middle" x={SLOW + 6} y={236}>
        CENSUS SLOW
      </Label>
      <g transform="translate(262 246)">
        <rect fill="#f4f1ea" height={30} rx={4} stroke="#0008" width={74} />
        <rect fill="#2f2f2f" height={8} width={14} x={10} y={30} />
        <rect fill="#2f2f2f" height={8} width={14} x={50} y={30} />
        <Label anchor="middle" x={37} y={19}>
          Data Beast
        </Label>
      </g>

      {scene.car === "queue" && (
        <>
          <Car color="#2e86c1" x={262} y={laneTop(2) + 16} />
          <Car color="#c0392b" x={216} y={laneTop(2) + 16} />
          <Car color="#27ae60" x={170} y={laneTop(2) + 16} />
          <Car color="#8e44ad" x={30} y={laneTop(3) + 16} />
        </>
      )}
      {scene.door && (
        <>
          <line
            stroke="#2e86c1"
            strokeWidth={4}
            x1={290}
            x2={305}
            y1={laneTop(2) + 5}
            y2={laneTop(2) - 10}
          />
          <Label anchor="end" x={312} y={laneTop(2) - 14}>
            door
          </Label>
        </>
      )}
      {scene.car === "talk" && (
        <>
          <Car color="#c0392b" x={104} y={laneTop(2) + 16} />
          <g transform={`translate(146 ${laneTop(2) + 6})`}>
            <rect fill="#fff" height={16} rx={8} stroke="#0006" width={30} />
            <Label anchor="middle" x={15} y={12}>
              Hi?
            </Label>
          </g>
        </>
      )}
      {scene.car === "fast" && (
        <Box
          component="g"
          sx={{
            "@media (prefers-reduced-motion: no-preference)": {
              animation: `${speed} 1.2s ease-in infinite`,
            },
          }}
        >
          {[-6, 0, 6].map((dy) => (
            <line
              key={dy}
              stroke="#555"
              strokeWidth={2}
              x1={26}
              x2={52}
              y1={laneTop(3) + 16 + dy}
              y2={laneTop(3) + 16 + dy}
            />
          ))}
          <Car color="#7f8c8d" long x={56} y={laneTop(3) + 16} />
        </Box>
      )}
      {!scene.zones && <Figure me x={150} y={laneTop(2)} />}

      {scene.dust && <rect fill="#b8945a" height={300} opacity={0.6} width={360} />}
      {scene.night && (
        <>
          <rect fill="#0b0b2e" height={300} opacity={0.62} width={360} />
          <circle cx={150} cy={laneTop(2)} fill="#fff59d" opacity={0.45} r={16} />
        </>
      )}

      {zones &&
        // a tap shortcut; the buttons under the picture do the same by keyboard
        (Object.entries(zones) as [Zone, (typeof zones)[Zone]][]).map(
          ([zone, r]) => (
            <g
              aria-hidden
              cursor="pointer"
              data-zone={zone}
              key={zone}
              onClick={() => onZone?.(zone)}
            >
              <rect
                {...{ height: r.h, width: r.w, x: r.x, y: r.y }}
                fill="#ea008b"
                fillOpacity={0.1}
                stroke="#ea008b"
                strokeDasharray="6 4"
                strokeWidth={2}
              />
              <circle cx={r.x + r.w / 2} cy={r.y + r.h / 2} fill="#fff" r={11} />
              <Label
                anchor="middle"
                size={14}
                x={r.x + r.w / 2}
                y={r.y + r.h / 2 + 5}
              >
                {zone.toUpperCase()}
              </Label>
            </g>
          )
        )}
    </Box>
  );
};
