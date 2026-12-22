"use client";

import { Box, ButtonBase, Typography } from "@mui/material";

import type { BeastLook, Part } from "@/lib/databeast";

// Side view of the DataBeast, in the flat style of the other game art: cab on
// the right, shaded deck on top, ladder at the back. Not to scale. The 3D
// model lives in another project; this drawing stands on its own.

// where each part is, in the drawing's 400 x 300 units: [x, y, width, height]
const AREAS: Record<Part, [number, number, number, number]> = {
  battery: [252, 70, 56, 54],
  cab: [290, 128, 60, 82],
  cable: [350, 212, 50, 50],
  deck: [68, 44, 182, 80],
  door: [168, 130, 56, 84],
  headlight: [350, 164, 50, 48],
  ladder: [6, 116, 58, 134],
  moop: [170, 248, 90, 46],
  tire: [112, 204, 56, 46],
  water: [66, 156, 54, 48],
};

const DARK = "#2f2f2f";
const BODY = "#7a1f2b";
const METAL = "#8d8d8d";

const Wheel = ({ flat, x }: { flat?: boolean; x: number }) => (
  <g>
    <ellipse
      cx={x}
      cy={flat ? 231 : 226}
      fill={DARK}
      rx={flat ? 27 : 22}
      ry={flat ? 16 : 22}
    />
    <circle cx={x} cy={flat ? 229 : 226} fill={METAL} r="8" />
  </g>
);

const Ladder = ({ down }: { down: boolean }) => {
  // two rails and the rungs between them, from the top end to the bottom end
  const [x1, y1, x2, y2] = down ? [52, 124, 8, 244] : [46, 120, 46, 200];
  return (
    <g stroke={METAL} strokeLinecap="round" strokeWidth="4">
      <line x1={x1} x2={x2} y1={y1} y2={y2} />
      <line x1={x1 + 14} x2={x2 + 14} y1={y1} y2={y2} />
      {[0.12, 0.3, 0.48, 0.66, 0.84].map((t) => (
        <line
          key={t}
          x1={x1 + (x2 - x1) * t}
          x2={x1 + 14 + (x2 - x1) * t}
          y1={y1 + (y2 - y1) * t}
          y2={y1 + (y2 - y1) * t}
        />
      ))}
    </g>
  );
};

const Drawing = ({ look }: { look: BeastLook }) => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 400 300" width="100%">
    <rect fill={look.night ? "#1c2340" : "#cfe4f2"} height="300" width="400" />
    <rect
      fill={look.night ? "#5b5040" : "#d9c49a"}
      height="56"
      width="400"
      y="244"
    />
    {look.night && (
      <g fill="#fff">
        <circle cx="30" cy="30" r="1.5" />
        <circle cx="120" cy="18" r="1.5" />
        <circle cx="330" cy="40" r="1.5" />
        <circle cx="370" cy="90" r="1.5" />
        <circle cx="300" cy="14" r="1.5" />
      </g>
    )}

    {/* flag */}
    <line stroke={METAL} strokeWidth="3" x1="60" x2="60" y1="10" y2="120" />
    <path d="M60 12 L32 20 L60 32 Z" fill="#ea008b" />

    {/* shade roof, posts, railing and floor of the deck */}
    <g stroke={METAL} strokeWidth="4">
      <line x1="82" x2="82" y1="58" y2="120" />
      <line x1="240" x2="240" y1="58" y2="120" />
      <line x1="62" x2="296" y1="96" y2="96" />
      <line x1="120" x2="120" y1="96" y2="120" />
      <line x1="200" x2="200" y1="96" y2="120" />
      <line x1="296" x2="296" y1="96" y2="120" />
    </g>
    <path d="M70 46 H252 L246 62 H76 Z" fill="#b9b4ac" />
    <rect fill="#6b4a32" height="8" rx="4" width="88" x="118" y="108" />
    <rect fill={DARK} height="6" width="244" x="56" y="118" />

    {/* winch batteries */}
    <g fill="#23527c">
      <rect height="16" width="18" x="260" y="102" />
      {!look.noSpare && <rect height="16" width="18" x="284" y="102" />}
    </g>
    <g fill={DARK}>
      <rect height="4" width="4" x="263" y="98" />
      <rect height="4" width="4" x="271" y="98" />
      {!look.noSpare && (
        <>
          <rect height="4" width="4" x="287" y="98" />
          <rect height="4" width="4" x="295" y="98" />
        </>
      )}
    </g>

    {/* painted box body */}
    <rect fill={BODY} height="90" width="232" x="62" y="124" />
    <path d="M70 214 L118 124 H142 L94 214 Z" fill="#e8792b" />
    <path d="M118 214 L166 124 H178 L130 214 Z" fill="#ea008b" />
    <path d="M230 214 L272 124 H292 L250 214 Z" fill="#bc9958" />
    <path d="M262 214 L294 156 V178 L276 214 Z" fill="#2e8b83" />

    {/* side door */}
    {look.door ? (
      <g>
        <rect fill="#140c0c" height="82" width="40" x="176" y="132" />
        <path
          d="M216 132 L238 122 V224 L216 214 Z"
          fill="#a63a45"
          stroke={DARK}
          strokeWidth="2"
        />
      </g>
    ) : (
      <g>
        <rect
          fill="none"
          height="82"
          stroke="#fff"
          strokeWidth="3"
          width="40"
          x="176"
          y="132"
        />
        <rect fill="#cfe4f2" height="22" width="28" x="182" y="140" />
        <circle cx="208" cy="176" fill="#fff" r="3" />
      </g>
    )}

    {/* water */}
    <path
      d="M70 198 H118 V204 H70 Z M70 198 V168 M118 198 V168"
      fill={DARK}
      stroke={DARK}
      strokeWidth="3"
    />
    {look.noWater ? (
      <rect
        fill="none"
        height="32"
        stroke="#fff"
        strokeDasharray="5 4"
        strokeWidth="2"
        width="38"
        x="75"
        y="165"
      />
    ) : (
      <g>
        <rect fill="#e8792b" height="34" rx="5" width="38" x="75" y="164" />
        <rect fill="#fff" height="6" width="14" x="87" y="158" />
        <text
          fill="#fff"
          fontSize="10"
          fontWeight="700"
          textAnchor="middle"
          x="94"
          y="185"
        >
          WATER
        </text>
      </g>
    )}

    {/* cab */}
    <path d="M294 134 H330 L348 172 V214 H294 Z" fill={BODY} />
    <path d="M300 142 H326 L339 170 H300 Z" fill="#cfe4f2" />
    <rect fill="#fff" height="14" rx="2" width="24" x="304" y="180" />
    <rect fill={DARK} height="8" width="290" x="60" y="212" />

    {/* headlight */}
    {look.night && !look.lightsOff && (
      <path d="M350 188 L400 168 V222 Z" fill="#fff59d" opacity="0.7" />
    )}
    <circle
      cx="348"
      cy="194"
      fill={look.lightsOff || !look.night ? METAL : "#fff59d"}
      r="7"
      stroke={DARK}
      strokeWidth="2"
    />

    <Wheel flat={look.flat} x={140} />
    <Wheel x={316} />

    <Ladder down={Boolean(look.ladderDown)} />

    {/* charging post and the Electric cord */}
    <rect fill={DARK} height="46" width="10" x="382" y="200" />
    <rect fill="#ffd54f" height="14" width="16" x="379" y="198" />
    {look.cable ? (
      <path
        d="M386 210 C386 262 352 256 346 212"
        fill="none"
        stroke="#e8792b"
        strokeWidth="5"
      />
    ) : (
      <g fill="none" stroke="#e8792b" strokeWidth="3">
        <ellipse cx="387" cy="222" rx="11" ry="6" />
        <ellipse cx="387" cy="227" rx="11" ry="6" />
        <ellipse cx="387" cy="232" rx="11" ry="6" />
      </g>
    )}

    {/* matter out of place */}
    {look.moop && (
      <g>
        <path d="M182 268 l14 -6 6 10 -14 8 Z" fill="#fff" />
        <rect
          fill="#2e8b83"
          height="9"
          rx="4"
          transform="rotate(-18 222 280)"
          width="24"
          x="210"
          y="276"
        />
        <path d="M242 262 l12 4 -4 10 -10 -5 Z" fill="#ea008b" />
      </g>
    )}
  </svg>
);

export interface BeastSpot {
  label: string; // what is there, for screen readers, without judging it
  mark?: { color: string; dashed?: boolean; text: string };
  part: Part;
  pressed?: boolean;
}

// The drawing with a real button over each part, so it works by touch,
// keyboard and screen reader alike
export const BeastPicture = ({
  look = {},
  onTap,
  spots = [],
}: {
  look?: BeastLook;
  onTap?: (part: Part) => void;
  spots?: BeastSpot[];
}) => (
  <Box sx={{ lineHeight: 0, position: "relative" }}>
    <Drawing look={look} />
    {spots.map(({ label, mark, part, pressed }) => {
      const [x, y, w, h] = AREAS[part];
      return (
        <ButtonBase
          aria-label={mark ? `${label}. ${mark.text}` : label}
          aria-pressed={pressed}
          data-part={part}
          focusRipple
          key={part}
          onClick={() => onTap?.(part)}
          sx={{
            border: mark
              ? `3px ${mark.dashed ? "dashed" : "solid"} ${mark.color}`
              : "2px dashed rgba(47,47,47,0.45)",
            borderRadius: 1,
            height: `${h / 3}%`,
            left: `${x / 4}%`,
            position: "absolute",
            top: `${y / 3}%`,
            width: `${w / 4}%`,
            "&.Mui-focusVisible": {
              outline: "4px solid #ea008b",
              zIndex: 1,
            },
          }}
        >
          {mark && (
            <Typography
              aria-hidden
              component="span"
              sx={{
                background: mark.color,
                bottom: 0,
                color: "#fff",
                fontWeight: 700,
                lineHeight: 1.2,
                position: "absolute",
                px: 0.5,
                right: 0,
              }}
              variant="caption"
            >
              {mark.text}
            </Typography>
          )}
        </ButtonBase>
      );
    })}
  </Box>
);
