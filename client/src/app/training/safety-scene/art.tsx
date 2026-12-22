"use client";

// One 180x130 piece of the Gate sampling line per spot in the safety scene.
// Traffic comes from the left (Gate). People face left unless turned. Plain
// SVG; vehicles are the sampling game's.

import { Vehicle } from "@/app/training/sampling-game/art";
import type { Art } from "@/lib/safetyScene";

// feet at the edge of the lane (by the signposts) or in the path of a car
const EDGE = 124;
const PATH = 102;

const Person = ({
  arm,
  bare,
  goggles,
  light,
  mask,
  right,
  sandals,
  vest,
  x,
  y = EDGE,
}: {
  arm?: "phone" | "umbrella" | "up";
  bare?: boolean; // eyes and face uncovered in the dust: drawn wide
  goggles?: boolean;
  light?: boolean;
  mask?: boolean;
  right?: boolean;
  sandals?: boolean;
  vest?: boolean;
  x: number;
  y?: number;
}) => (
  // drawn facing left; mirrored to face right
  <g transform={`translate(${x} ${y}) scale(${right ? -1 : 1} 1)`}>
    <ellipse cx={0} cy={0} fill="#0003" rx={17} ry={4} />
    <rect fill="#34495e" height={24} width={7} x={-8} y={-26} />
    <rect fill="#34495e" height={24} width={7} x={2} y={-26} />
    {sandals ? (
      [-12, -2].map((sx) => (
        <g key={sx}>
          <ellipse cx={sx + 7} cy={-3} fill="#e0ac69" rx={8} ry={3.5} />
          <path
            d={`M${sx + 2} -5 l4 3 l4 -4`}
            fill="none"
            stroke="#c0392b"
            strokeWidth={2}
          />
          <rect fill="#6e2c00" height={2} width={17} x={sx - 1} y={-1} />
        </g>
      ))
    ) : (
      <>
        <rect fill="#1b1b1b" height={7} rx={3} width={14} x={-13} y={-7} />
        <rect fill="#1b1b1b" height={7} rx={3} width={14} x={-1} y={-7} />
      </>
    )}
    <path d="M-13 -22 L-11 -56 L11 -56 L13 -22 Z" fill="#fff" stroke="#0006" />
    <circle cx={-5} cy={-46} fill="#ea008b" r={3} />
    {vest && (
      <g>
        <path d="M-12 -32 L-11 -55 L11 -55 L12 -32 Z" fill="#f39c12" />
        <rect fill="#fdfefe" height={3} width={22} x={-11} y={-42} />
      </g>
    )}
    <circle cx={0} cy={-68} fill="#c68642" r={12} />
    {/* nose and cap brim: which way they face has to read at phone size */}
    <path d="M-11 -71 L-17 -66 L-10 -64 Z" fill="#c68642" />
    <path d="M-11 -73 Q0 -88 12 -72 Z" fill="#ea008b" />
    <path d="M-8 -77 L-24 -73 L-9 -73 Z" fill="#ea008b" />
    {goggles ? (
      <g>
        <rect fill="#222" height={3} width={24} x={-12} y={-72} />
        <rect fill="#1f618d" height={8} rx={3} width={13} x={-13} y={-75} />
      </g>
    ) : (
      <g>
        <circle cx={-6} cy={-70} fill="#fff" r={bare ? 3.5 : 2} />
        <circle cx={-6} cy={-70} fill="#000" r={bare ? 1.8 : 1.2} />
      </g>
    )}
    {mask && (
      <path d="M-12 -66 Q-4 -54 4 -64 L-12 -68 Z" fill="#aab7b8" stroke="#555" />
    )}
    {arm === "up" && (
      <g>
        <path d="M-8 -50 L-24 -68" stroke="#fff" strokeWidth={6} />
        <circle cx={-26} cy={-70} fill="#c68642" r={5} />
      </g>
    )}
    {arm === "phone" && (
      <g>
        <path d="M-6 -48 L-20 -54" stroke="#fff" strokeWidth={6} />
        <rect fill="#111" height={20} rx={2} width={11} x={-28} y={-68} />
        <rect fill="#7df9ff" height={16} width={7} x={-26} y={-66} />
        <circle cx={-22} cy={-58} fill="#7df9ff" opacity={0.25} r={17} />
      </g>
    )}
    {arm === "umbrella" && (
      <g>
        <line stroke="#333" strokeWidth={2} x1={-9} x2={-9} y1={-44} y2={-96} />
        <path d="M-38 -88 Q-9 -122 20 -88 Z" fill="#ea008b" stroke="#0006" />
      </g>
    )}
    {light && (
      <g>
        <circle cx={-10} cy={-52} fill="#fff59d" opacity={0.45} r={14} />
        <circle cx={-10} cy={-52} fill="#fff59d" r={4} />
      </g>
    )}
  </g>
);

// a close-up, because feet are tiny at phone size
const SandalCloseUp = () => (
  <g>
    <line stroke="#333" strokeWidth={2} x1={122} x2={104} y1={88} y2={118} />
    <g transform="translate(144 66)">
      <circle fill="#fdf2e9" r={30} stroke="#333" strokeWidth={2} />
      <path
        d="M-20 8 C-22 -2 -8 -2 -1 -5 C6 -8 7 -14 8 -23 L20 -21 L20 8 Z"
        fill="#c68642"
      />
      {[-19, -12, -6].map((cx) => (
        <circle cx={cx} cy={5} fill="#c68642" key={cx} r={4} stroke="#7b4a1e" />
      ))}
      <path
        d="M-12 -2 L-7 9 M2 -7 L6 9 M7 -14 L21 -12"
        stroke="#c0392b"
        strokeWidth={4}
      />
      <rect fill="#6e2c00" height={6} rx={3} width={46} x={-24} y={8} />
    </g>
  </g>
);

// facing right, toward the volunteers; x is its rear bumper
const Car = ({
  color = "#2e86c1",
  scale = 0.55,
  x,
  y = PATH,
}: {
  color?: string;
  scale?: number;
  x: number;
  y?: number;
}) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <Vehicle color={color} kind="sedan" people={1} />
  </g>
);

const Cone = ({ x }: { x: number }) => (
  <path
    d={`M${x - 7} ${EDGE} L${x} ${EDGE - 22} L${x + 7} ${EDGE} Z`}
    fill="#e67e22"
  />
);

// the Census signpost that marks the side of the lane
const Sign = ({ x }: { x: number }) => (
  <g>
    <rect fill="#555" height={70} width={3} x={x} y={EDGE - 70} />
    <path d={`M${x + 3} ${EDGE - 70} h22 v18 h-22 Z`} fill="#ea008b" />
  </g>
);

const StopSign = ({ x }: { x: number }) => (
  <g transform={`translate(${x} ${EDGE - 52})`}>
    <rect fill="#666" height={52} width={3} x={-1.5} />
    <polygon
      fill="#c0392b"
      points="-7,-16 7,-16 14,-9 14,3 7,10 -7,10 -14,3 -14,-9"
    />
    <text
      fill="#fff"
      fontFamily="sans-serif"
      fontSize={8}
      fontWeight={700}
      textAnchor="middle"
      y={0}
    >
      STOP
    </text>
  </g>
);

const Bubble = ({ text, w, x }: { text: string; w: number; x: number }) => (
  <g transform={`translate(${x} 6)`}>
    <rect fill="#fff" height={20} rx={9} stroke="#0007" width={w} />
    <text
      fill="#222"
      fontFamily="sans-serif"
      fontSize={11}
      fontWeight={700}
      textAnchor="middle"
      x={w / 2}
      y={14}
    >
      {text}
    </text>
  </g>
);

const DRAWINGS: Record<Art, React.ReactNode> = {
  side: (
    <>
      <Sign x={126} />
      <Person x={150} />
      <Car x={4} />
    </>
  ),
  // in the lane, right in the path of the car
  stopped: (
    <>
      <Sign x={150} />
      <Car x={8} />
      <Person x={114} y={PATH} />
    </>
  ),
  back: (
    <>
      <Sign x={152} />
      <Person right x={126} />
      <Car x={4} />
    </>
  ),
  lead: (
    <>
      <rect fill="#c0392b" height={4} width={180} y={EDGE - 2} />
      <Person arm="umbrella" x={96} />
    </>
  ),
  wave: (
    <>
      <StopSign x={104} />
      <Person arm="up" x={148} />
      <Car x={2} />
    </>
  ),
  phone: (
    <>
      <Sign x={130} />
      <Person arm="phone" x={104} />
    </>
  ),
  hitch: (
    <>
      <rect fill="#95a5a6" height={34} stroke="#0006" width={52} x={4} y={66} />
      <circle cx={28} cy={104} fill="#222" r={9} />
      <line stroke="#222" strokeWidth={5} x1={56} x2={92} y1={96} y2={96} />
      <g transform={`translate(92 ${EDGE - 10}) scale(0.55)`}>
        <Vehicle color="#c0392b" kind="pickup" people={1} />
      </g>
      <Person x={74} y={82} />
    </>
  ),
  covered: (
    <>
      <Sign x={126} />
      <Person goggles mask x={96} />
    </>
  ),
  meet: (
    <>
      <Car x={0} />
      <path
        d="M140 122 h-30 m7 -5 l-7 5 l7 5"
        fill="none"
        stroke="#333"
        strokeWidth={2.5}
      />
      <Person goggles mask x={106} y={PATH} />
      <StopSign x={162} />
    </>
  ),
  cross: (
    <>
      <Car x={2} />
      <Cone x={162} />
      <Person arm="up" goggles mask x={140} />
    </>
  ),
  goggles: (
    <>
      <Sign x={126} />
      <Person bare x={96} />
    </>
  ),
  park: (
    <>
      <Car x={20} />
      <Person goggles mask x={118} />
      <Bubble text="P" w={24} x={52} />
    </>
  ),
  lit: <Person light vest x={90} />,
  dark: <Person x={90} />,
  ride: (
    <>
      <Car scale={0.75} x={14} />
      <path d="M70 76 h22 v30 h-22 Z" fill="#222" />
      <line stroke="#2e86c1" strokeWidth={6} x1={92} x2={118} y1={76} y2={66} />
      <Person light x={94} y={108} />
    </>
  ),
  warn: (
    <>
      <Bubble text="Door opening!" w={96} x={42} />
      <Person light vest x={60} />
      <Person light right vest x={140} />
    </>
  ),
  along: (
    <>
      <Car x={2} y={64} />
      <Car color="#27ae60" x={96} y={64} />
      <Car color="#8e44ad" x={2} y={128} />
      <Car color="#c0392b" x={96} y={128} />
      <path
        d="M132 92 h30 m-7 -5 l7 5 l-7 5"
        fill="none"
        stroke="#333"
        strokeWidth={2.5}
      />
      <g transform="translate(90 98) scale(0.72)">
        <Person light right x={0} y={0} />
      </g>
    </>
  ),
  sandals: (
    <>
      <Person light sandals x={90} />
      <SandalCloseUp />
    </>
  ),
};

export const SpotArt = ({
  art,
  dust,
  night,
}: {
  art: Art;
  dust?: boolean;
  night?: boolean;
}) => (
  <svg aria-hidden display="block" viewBox="0 0 180 130" width="100%">
    <rect fill={night ? "#3a3f5c" : "#f0e6cf"} height={44} width={180} />
    <rect fill={night ? "#57556b" : "#d8c9aa"} height={86} width={180} y={44} />
    {[58, 116].map((y) => (
      <line
        key={y}
        stroke="#fff"
        strokeDasharray="14 12"
        strokeWidth={3}
        x1={0}
        x2={180}
        y1={y}
        y2={y}
      />
    ))}
    {DRAWINGS[art]}
    {dust && <rect fill="#b8945a" height={130} opacity={0.32} width={180} />}
    {night && <rect fill="#0b0b2e" height={130} opacity={0.25} width={180} />}
  </svg>
);
