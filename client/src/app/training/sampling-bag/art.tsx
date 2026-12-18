// Pictures for the sampling bag game (Mew 12/17): drawn to look like the real
// things — the black shoulder bag, the 2026 Random Sample form, the pink data
// sheet, cheap mechanical pencils.

const INK = "#111";
const PENCIL = "#1565c0";

// The Random Sample form: round Census logo, the gray "A Census Volunteer Will
// Complete This Section" bar over its grid, then lines of questions. `filled`
// adds pencil marks; `folded` shows only the top half with the crease.
const Form = ({
  filled = false,
  folded = false,
  x = 0,
  y = 0,
}: {
  filled?: boolean;
  folded?: boolean;
  x?: number;
  y?: number;
}) => (
  <g transform={`translate(${x} ${y})`}>
    <rect
      fill="#fff"
      height={folded ? 40 : 80}
      stroke="#888"
      strokeWidth=".8"
      width="40"
    />
    <circle cx="20" cy="11" fill="none" r="8" stroke={INK} strokeWidth="2.2" />
    <text fontSize="2.9" fontWeight="bold" textAnchor="middle" x="20" y="12.3">
      CENSUS
    </text>
    <rect fill="#bbb" height="3" width="34" x="3" y="22" />
    <rect
      fill="none"
      height="11"
      stroke={INK}
      strokeWidth=".6"
      width="34"
      x="3"
      y="25"
    />
    <path
      d="M24 25 V36 M3 30.5 H24 M10 30.5 V36 M17 30.5 V36"
      stroke={INK}
      strokeWidth=".4"
    />
    {folded ? (
      <path d="M0 40 H40" stroke="#999" strokeDasharray="2 1" strokeWidth="1" />
    ) : (
      [42, 48, 52, 58, 62, 68, 72].map((ly) => (
        <rect
          fill="#999"
          height="1.2"
          key={ly}
          width={ly % 10 ? 22 : 30}
          x="4"
          y={ly}
        />
      ))
    )}
    {filled && (
      <g fill="none" stroke={PENCIL} strokeWidth="1">
        <ellipse cx="9" cy="33" rx="3" ry="2" />
        <path d="M27 29 l3 2 l3 -3 M27 33 h7" />
        {!folded && (
          <path d="M28 43 q3 -2 6 0 M6 54 l2 2 l3 -4 M6 64 l2 2 l3 -4" />
        )}
      </g>
    )}
  </g>
);

export const BlankFormsBox = () => (
  <svg height="80" viewBox="0 0 60 84" width="57">
    {[8, 13, 18].map((x) => (
      <Form key={x} x={x} y={2 + (x % 3)} />
    ))}
    <rect
      fill="#c8a165"
      height="48"
      stroke="#7a5c2e"
      strokeWidth="2"
      width="54"
      x="3"
      y="34"
    />
    <text fontSize="8" fontWeight="bold" textAnchor="middle" x="30" y="62">
      FORMS
    </text>
  </svg>
);

export const LastShiftForms = () => (
  <svg height="80" viewBox="0 0 52 88" width="47">
    <Form filled x={10} y={6} />
    <Form filled x={2} y={2} />
  </svg>
);

export const FoldedForms = () => (
  <svg height="60" viewBox="0 0 50 50" width="60">
    <Form filled folded x={8} y={8} />
    <Form filled folded x={2} y={2} />
  </svg>
);

// pink half-sheet: logo, a little bar chart and some numbers
export const DataSheet = () => (
  <svg height="58" viewBox="0 0 84 56" width="87">
    <rect
      fill="#f8bbd9"
      height="54"
      rx="1"
      stroke="#c2185b"
      strokeWidth=".8"
      width="82"
      x="1"
      y="1"
    />
    <image height="18" href="/general/logo-census.png" width="18" x="5" y="5" />
    <rect fill="#880e4f" height="2.5" width="46" x="28" y="8" />
    <rect fill="#880e4f" height="1.5" width="34" x="28" y="14" />
    {[18, 30, 24, 38, 14].map((h, i) => (
      <rect
        fill="#ea008b"
        height={h * 0.6}
        key={i}
        width="5"
        x={8 + i * 7}
        y={50 - h * 0.6}
      />
    ))}
    {[30, 36, 42, 48].map((ly) => (
      <g key={ly}>
        <rect fill="#880e4f" height="1.5" width="18" x="48" y={ly - 1.5} />
        <text fill="#880e4f" fontSize="5" fontWeight="bold" x="68" y={ly}>
          {ly}%
        </text>
      </g>
    ))}
  </svg>
);

// cheap mechanical pencils: see-through plastic barrel, clip, eraser cap
export const Pencils = () => (
  <svg height="70" viewBox="0 0 70 70" width="70">
    {["#4fc3f7", "#f06292", "#ffd54f"].map((c, i) => (
      <g
        key={c}
        transform={`translate(${12 + i * 14} 6) rotate(${20 - i * 10} 4 30)`}
      >
        <rect
          fill="#fff"
          height="6"
          rx="1.5"
          stroke="#999"
          strokeWidth=".6"
          width="6"
          x="1"
          y="0"
        />
        <rect
          fill={c}
          fillOpacity=".75"
          height="40"
          rx="1"
          stroke="#555"
          strokeWidth=".6"
          width="8"
          y="6"
        />
        <rect fill="#555" height="30" width="1" x="3.5" y="10" />
        <rect
          fill={c}
          height="14"
          rx=".8"
          stroke="#555"
          strokeWidth=".4"
          width="2"
          x="7"
          y="6"
        />
        <path
          d="M0 46 L8 46 L5 54 L3 54 Z"
          fill="#cfd8dc"
          stroke="#555"
          strokeWidth=".6"
        />
        <path d="M3.6 54 h0.8 v4 h-0.8 Z" fill="#333" />
      </g>
    ))}
  </svg>
);

// the black sampling bag with its shoulder strap; `hot` while an item is
// dragged over it
export const Bag = ({ hot }: { hot: boolean }) => {
  const edge = hot ? "#ea008b" : "#3a3a3a";
  return (
    <svg viewBox="0 0 160 190" width="100%">
      {/* long shoulder strap, hanging loose above the bag */}
      <path
        d="M22 104 C14 -26 146 -26 138 104"
        fill="none"
        stroke={hot ? "#ea008b" : "#2b2b2b"}
        strokeWidth="6"
      />
      <rect fill="#666" height="10" rx="2" width="10" x="17" y="98" />
      <rect fill="#666" height="10" rx="2" width="10" x="133" y="98" />
      <rect fill="#1b1b1b" height="84" rx="10" width="140" x="10" y="104" />
      <path
        d="M10 114 Q10 104 20 104 H140 Q150 104 150 114 V146 Q80 160 10 146 Z"
        fill="#262626"
        stroke={edge}
        strokeWidth="2"
      />
      <path
        d="M16 116 V142 M144 116 V142 M18 145 Q80 157 142 145"
        fill="none"
        stroke="#555"
        strokeDasharray="3 2"
      />
      <rect fill="#888" height="8" rx="1.5" width="14" x="73" y="148" />
      <rect
        fill="#fff"
        height="22"
        rx="1"
        stroke="#999"
        width="66"
        x="47"
        y="114"
      />
      <text fontSize="9" fontWeight="bold" textAnchor="middle" x="80" y="124">
        CENSUS
      </text>
      <text fontSize="7" textAnchor="middle" x="80" y="133">
        Random Sampling
      </text>
    </svg>
  );
};
