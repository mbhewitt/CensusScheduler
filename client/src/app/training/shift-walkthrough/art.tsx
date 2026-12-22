import { Box } from "@mui/material";
import { keyframes } from "@mui/system";

import { Clicker, Sampler, Vehicle } from "@/app/training/sampling-game/art";

// #969: one small drawing per stop, in the sampling game's house style. Nobody
// in them has a face. The drawings set the scene; they don't give the answer.

const PINK = "#ea008b";
const INK = "#2f2f2f";

const drive = keyframes`from { offset-distance: 0% } to { offset-distance: 100% }`;

const Label = ({
  anchor = "middle",
  children,
  size = 11,
  x,
  y,
}: {
  anchor?: "end" | "middle" | "start";
  children: string;
  size?: number;
  x: number;
  y: number;
}) => (
  <text
    fill={INK}
    fontFamily="sans-serif"
    fontSize={size}
    textAnchor={anchor}
    x={x}
    y={y}
  >
    {children}
  </text>
);

const Ground = () => (
  <>
    <rect fill="#f7f2eb" height={180} width={360} />
    <rect fill="#e8d9b5" height={40} width={360} y={140} />
  </>
);

// the Census bus: two open decks, black and pink
const DataBeast = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect fill={INK} height={34} rx={4} width={190} y={-48} />
    <rect fill={PINK} height={6} width={190} y={-28} />
    {[10, 46, 82, 118].map((w) => (
      <rect fill="#cfe8f3" height={14} key={w} width={28} x={w} y={-44} />
    ))}
    <rect fill="#cfe8f3" height={24} width={28} x={154} y={-44} />
    {[4, 45, 86, 127, 168, 186].map((p) => (
      <rect fill={INK} height={24} key={p} width={3} x={p} y={-72} />
    ))}
    <rect fill={INK} height={4} width={190} y={-74} />
    <text
      fill="#fff"
      fontFamily="sans-serif"
      fontSize={11}
      textAnchor="middle"
      x={80}
      y={-16}
    >
      DataBeast
    </text>
    {[32, 156].map((w) => (
      <g key={w}>
        <circle cx={w} cy={-10} fill="#111" r={12} />
        <circle cx={w} cy={-10} fill="#aaa" r={4} />
      </g>
    ))}
  </g>
);

const Coat = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 45)`}>
    <path d="M0 0 v8" stroke={INK} />
    <path d="M-14 12 L0 7 L14 12 L18 70 L-18 70 Z" fill="#fff" stroke="#0006" />
    <path d="M0 14 v56" stroke="#0004" />
    <circle cx={8} cy={28} fill={PINK} r={3.5} />
  </g>
);

const Table = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 130)`}>
    <rect fill="#8d6e4a" height={8} width={90} x={-45} y={-10} />
    <rect fill="#8d6e4a" height={22} width={5} x={-38} y={-2} />
    <rect fill="#8d6e4a" height={22} width={5} x={33} y={-2} />
  </g>
);

const Sheet = ({ text, turn }: { text: string; turn: string }) => (
  <g transform={turn}>
    <rect fill="#fff" height={72} stroke="#0006" width={58} x={-29} y={-36} />
    <rect fill={PINK} height={4} width={58} x={-29} y={-36} />
    <Label size={10} x={0} y={-18}>
      {text}
    </Label>
    {[-4, 6, 16, 26].map((y) => (
      <path d={`M-20 ${y} h40`} key={y} stroke="#0004" />
    ))}
  </g>
);

// a sketch of the streets between 3:00 and 9:00; the Man is top centre
const at = (r: number, hour: number) => {
  const a = (hour / 12) * 2 * Math.PI;
  return `${(180 + r * Math.sin(a)).toFixed(1)} ${(20 - r * Math.cos(a)).toFixed(1)}`;
};

const ROUTES = {
  back: "M180 232 L180 106 Q176 88 162 86",
  commissary: "M162 84 Q180 62 198 87 L214 146",
  gate: "M214 146 A130 130 0 0 1 180 150 L180 232",
};

const CityMap = ({ route }: { route: keyof typeof ROUTES }) => (
  <>
    <rect fill="#f7f2eb" height={250} width={360} />
    {[
      [50, "Esplanade"],
      [70, "A"],
      [130, "E"],
      [150, "G"],
      [175, ""],
    ].map(([r, name]) => (
      <g key={r}>
        <path
          d={`M${at(+r, 3)} A${r} ${r} 0 0 1 ${at(+r, 9)}`}
          fill="none"
          stroke="#c9b891"
          strokeWidth={4}
        />
        <Label size={9} x={180 - +r} y={14}>
          {String(name === "Esplanade" ? "" : name)}
        </Label>
      </g>
    ))}
    {[5.5, 6, 6.5].map((h) => (
      <path
        d={`M${at(50, h)} L${at(175, h)}`}
        key={h}
        stroke="#c9b891"
        strokeWidth={3}
      />
    ))}
    <path d="M180 195 L180 248" stroke="#8d6e4a" strokeWidth={6} />
    <circle cx={180} cy={20} fill={INK} r={4} />
    <Label x={180} y={14}>
      The Man
    </Label>
    <circle cx={180} cy={90} fill="#c9b891" r={13} />
    <Label size={9} x={180} y={58}>
      Center Camp
    </Label>
    <path
      d={ROUTES[route]}
      fill="none"
      stroke={PINK}
      strokeDasharray="6 4"
      strokeWidth={3}
    />
    <circle cx={162} cy={86} fill={INK} r={5} />
    <Label anchor="end" x={152} y={90}>
      Census Lab
    </Label>
    <circle cx={216} cy={155} fill={INK} r={5} />
    <Label anchor="start" x={226} y={159}>
      Commissary
    </Label>
    <circle cx={180} cy={232} fill={INK} r={5} />
    <Label anchor="start" x={190} y={214}>
      Gate Road
    </Label>
    <Label anchor="start" x={190} y={236}>
      Sampling point
    </Label>
    <Label anchor="end" size={9} x={354} y={244}>
      Sketch, not to scale
    </Label>
    <Box
      component="g"
      sx={{
        animation: `${drive} 3s ease-in-out both`,
        offsetDistance: "100%",
        offsetPath: `path("${ROUTES[route]}")`,
        offsetRotate: "0deg",
      }}
    >
      <rect fill={INK} height={11} rx={2} width={22} x={-11} y={-6} />
      <rect fill={PINK} height={3} width={22} x={-11} y={-1} />
    </Box>
  </>
);

const SCENES: Record<string, { art: React.ReactNode; label: string }> = {
  arrive: {
    art: (
      <>
        <Ground />
        <path d="M40 140 Q110 20 180 140 Z" fill="#fff" stroke="#0006" />
        <rect fill={INK} height={45} width={34} x={93} y={95} />
        <rect fill={PINK} height={22} width={90} x={65} y={55} />
        <text
          fill="#fff"
          fontFamily="sans-serif"
          fontSize={13}
          textAnchor="middle"
          x={110}
          y={70}
        >
          Census Lab
        </text>
        <Table x={250} />
        <rect fill={INK} height={26} rx={3} width={20} x={240} y={93} />
        <rect fill="#cfe8f3" height={19} width={16} x={242} y={96} />
        <Sampler pose="idle" x={310} y={150} />
      </>
    ),
    label: "The Census Lab tent, with a tablet on a table outside",
  },
  bags: {
    art: (
      <>
        <Ground />
        {["2a", "4b", "2b", "4a"].map((name, i) => (
          <g key={name} transform={`translate(${65 + i * 77} 90)`}>
            <path d="M-14 0 Q0 -26 14 0" fill="none" stroke={INK} />
            <rect fill={INK} height={52} rx={6} width={56} x={-28} />
            <rect fill="#fff" height={24} width={32} x={-16} y={14} />
            <Label size={14} x={0} y={31}>
              {name}
            </Label>
          </g>
        ))}
      </>
    ),
    label: "Four sampling bags marked 2a, 4b, 2b and 4a",
  },
  board: {
    art: (
      <>
        <Ground />
        <DataBeast x={60} y={155} />
        <Sampler pose="idle" x={290} y={160} />
      </>
    ),
    label: "The DataBeast, a two-deck bus, waiting for its team",
  },
  clicker: {
    art: (
      <>
        <Ground />
        <Sampler pose="idle" x={180} y={160} />
        <path d="M230 140 l10 -30 l10 30 Z" fill="#ff7a00" />
      </>
    ),
    label: "A sampler in the lane at the end of sampling",
  },
  coat: {
    art: (
      <>
        <Ground />
        <path d="M80 45 H280 M90 45 V150 M270 45 V150" stroke={INK} />
        <Coat x={125} />
        <Coat x={180} />
        <Coat x={235} />
      </>
    ),
    label: "A rack of white lab coats with Census patches",
  },
  food: {
    art: (
      <>
        <Ground />
        <rect fill="#8d6e4a" height={36} width={230} x={40} y={104} />
        {[65, 125, 185, 245].map((x) => (
          <g key={x}>
            <rect fill="#ccc" height={10} width={44} x={x - 22} y={94} />
            <path d={`M${x - 14} 94 q14 -18 28 0`} fill="#7a9e4a" />
          </g>
        ))}
        <Sampler pose="idle" x={310} y={160} />
      </>
    ),
    label: "The food counter at Commissary",
  },
  forms: {
    art: (
      <>
        <Ground />
        <Sheet text="9" turn="translate(100 85) rotate(-9)" />
        <Sheet text="6 · 2 of 2" turn="translate(180 98) rotate(6)" />
        <Sheet text="6 · 1 of 2" turn="translate(262 82) rotate(-3)" />
      </>
    ),
    label:
      "Three filled forms out of order: clicker 9, then clicker 6 person 2, then clicker 6 person 1",
  },
  home: {
    art: <CityMap route="back" />,
    label:
      "Map: the DataBeast drives from the Gate Road sampling point back to Census Lab",
  },
  pack: {
    art: (
      <>
        <Ground />
        <DataBeast x={30} y={150} />
        <rect fill="#fff" height={8} width={12} x={270} y={158} />
        <path d="M300 166 l16 -4" stroke="#d4a017" strokeWidth={4} />
        <circle cx={250} cy={168} fill={PINK} r={3} />
        <Sampler pose="idle" x={320} y={145} />
      </>
    ),
    label: "The DataBeast ready to leave, with a few things on the ground",
  },
  sample: {
    art: (
      <>
        <Ground />
        <g transform="translate(40 165)">
          <Vehicle kind="sedan" people={2} />
        </g>
        <Sampler pose="stop" x={260} y={165} />
      </>
    ),
    label: "A car rolling up to a sampler in your lane",
  },
  sit: {
    art: (
      <>
        <Ground />
        <Sampler pose="idle" x={65} y={150} />
        <Sampler pose="idle" x={110} y={150} />
        <Table x={88} />
        <Sampler pose="wave" x={285} y={150} />
        <Table x={285} />
      </>
    ),
    label: "Two tables: your team at one, someone waving from the other",
  },
  teams: {
    art: (
      <>
        <rect fill="#e8d9b5" height={180} width={360} />
        {[1, 2, 3, 4, 5].map((n) => (
          <g key={n}>
            <path
              d={`M0 ${22 + n * 28} H360`}
              stroke="#fff"
              strokeDasharray="10 8"
            />
            <Label anchor="start" x={6} y={11 + n * 28}>
              {`Lane ${n}`}
            </Label>
            {[130, 146].map((x) => (
              <circle
                cx={x}
                cy={8 + n * 28}
                fill="#fff"
                key={x}
                r={7}
                stroke={PINK}
                strokeWidth={3}
              />
            ))}
          </g>
        ))}
        {[36, 92, 148].map((y) => (
          <circle cx={275} cy={y} fill="#ff7a00" key={y} r={7} stroke={INK} />
        ))}
        <rect fill={INK} height={16} rx={3} width={70} x={95} y={3} />
        <Label anchor="start" x={172} y={15}>
          DataBeast
        </Label>
        <Label x={138} y={176}>
          Teams of two
        </Label>
        <Label x={275} y={176}>
          Traffic Tamers
        </Label>
      </>
    ),
    label:
      "Gate Road from above: a pair of samplers in each of lanes 1 to 5, the DataBeast beside lane 1 and three Traffic Tamers further along",
  },
  "to-commissary": {
    art: <CityMap route="commissary" />,
    label: "Map: the DataBeast drives from Census Lab to Commissary",
  },
  "to-gate": {
    art: <CityMap route="gate" />,
    label:
      "Map: the DataBeast drives from Commissary out to the Gate Road sampling point",
  },
  wash: {
    art: (
      <>
        <Ground />
        <rect fill={INK} height={20} width={110} x={30} y={20} />
        <text
          fill="#fff"
          fontFamily="sans-serif"
          fontSize={12}
          textAnchor="middle"
          x={85}
          y={34}
        >
          Commissary
        </text>
        {[70, 130].map((x) => (
          <g key={x}>
            <rect
              fill="#9fb4bd"
              height={14}
              rx={6}
              width={46}
              x={x - 23}
              y={100}
            />
            <rect fill="#666" height={26} width={6} x={x - 3} y={114} />
            <path d={`M${x} 100 v-18 h10 v6`} fill="none" stroke="#666" />
            <circle cx={x + 10} cy={94} fill="#4aa3d8" r={2.5} />
          </g>
        ))}
        <rect fill="#8d6e4a" height={30} width={80} x={190} y={110} />
        <Table x={315} />
      </>
    ),
    label: "Outside Commissary: washing basins, a food counter and a table",
  },
};

export const StopArt = ({ id }: { id: string }) => {
  const { art, label } = SCENES[id];
  const map = id === "home" || id.startsWith("to-");
  return (
    <Box
      sx={{
        // the borrowed figure and clicker animate too
        "@media (prefers-reduced-motion: reduce)": {
          "& *": {
            animation: "none !important",
            transition: "none !important",
          },
        },
        mb: 1,
      }}
    >
      <Box
        aria-label={label}
        component="svg"
        role="img"
        sx={{
          borderRadius: 1,
          display: "block",
          height: "auto",
          width: "100%",
        }}
        viewBox={map ? "0 0 360 250" : "0 0 360 180"}
      >
        {art}
      </Box>
      {(id === "clicker" || id === "sample") && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 1 }}>
          <Clicker count={id === "sample" ? 6 : 247} />
        </Box>
      )}
    </Box>
  );
};
