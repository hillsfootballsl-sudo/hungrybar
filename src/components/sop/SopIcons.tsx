// Drawn step pictures for the kitchen recipe sheets: one small illustration per kind of step
// (weigh the dough, spread the sauce, bake, cut, blend, muddle…). Same flat style as ItemArt:
// dark outlines, the brand's tomato / mustard / basil, cream dough.
import type { ReactNode } from "react";

const O = "#262626"; // outline
const T = "#EE4224"; // tomato
const M = "#F5A524"; // mustard
const B = "#3F7D3A"; // basil
const D = "#F3E0B8"; // dough
const W = "#FFFFFF";
const S = "#C9C9C9"; // steel
const line = { stroke: O, strokeWidth: 3.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const disc = (fill = D, rx = 36, ry = 22, cy = 56) => <ellipse cx="48" cy={cy} rx={rx} ry={ry} fill={fill} {...line} />;
const sauceDisc = (cy = 56) => (
  <>
    {disc(D, 36, 22, cy)}
    <ellipse cx="48" cy={cy} rx="29" ry="17" fill={T} />
  </>
);

const ICONS: Record<string, ReactNode> = {
  dough: (
    <>
      <ellipse cx="48" cy="64" rx="36" ry="7" fill={W} {...line} />
      <path d="M18 70 h60 l-4 14 h-52 z" fill={S} {...line} />
      <rect x="36" y="74" width="24" height="7" rx="2" fill={B} />
      <ellipse cx="48" cy="46" rx="22" ry="16" fill={D} {...line} />
      <ellipse cx="41" cy="40" rx="7" ry="4" fill={W} opacity=".7" />
    </>
  ),
  stretch: (
    <>
      {disc()}
      <ellipse cx="48" cy="56" rx="27" ry="15" fill="#F8EBCB" />
      {[
        ["M48 40 v-16", "M42 29 l6 -7 l6 7"],
        ["M48 72 v14", "M42 81 l6 7 l6 -7"],
        ["M20 56 h-12", "M13 50 l-7 6 l7 6"],
        ["M76 56 h12", "M83 50 l7 6 l-7 6"],
      ].map(([a, b], i) => (
        <g key={i} stroke={T} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d={a} />
          <path d={b} />
        </g>
      ))}
    </>
  ),
  roll: (
    <>
      {disc(D, 38, 20, 62)}
      <g transform="rotate(-18 48 40)">
        <rect x="14" y="32" width="68" height="16" rx="8" fill={M} {...line} />
        <rect x="4" y="36" width="12" height="8" rx="4" fill="#B9791A" {...line} />
        <rect x="80" y="36" width="12" height="8" rx="4" fill="#B9791A" {...line} />
      </g>
    </>
  ),
  pan: (
    <>
      <rect x="10" y="40" width="76" height="40" rx="5" fill="#4A4A4A" {...line} />
      <rect x="17" y="46" width="62" height="28" rx="3" fill={D} />
      <path d="M62 12 q10 14 0 20 q-10 -6 0 -20 z" fill={M} {...line} />
      <path d="M30 58 q10 -6 20 0 t20 0" stroke="#E7B54A" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  sauce: (
    <>
      {sauceDisc(60)}
      <path d="M48 60 m-4 0 a4 3 0 1 1 8 0 a9 6 0 1 1 -17 0 a14 10 0 1 1 28 0" stroke="#A7240E" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M58 30 L84 8" {...line} />
      <ellipse cx="54" cy="34" rx="11" ry="7" fill={S} {...line} />
    </>
  ),
  cheese: (
    <>
      {sauceDisc(62)}
      <ellipse cx="48" cy="62" rx="26" ry="14" fill="#F7CF55" />
      {[[30, 20], [44, 12], [58, 22], [70, 14], [38, 32], [62, 34]].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="10" height="4" rx="2" fill="#F7CF55" stroke="#C99A1A" strokeWidth="1.5" transform={`rotate(${i * 35} ${x + 5} ${y + 2})`} />
      ))}
    </>
  ),
  meat: (
    <>
      {sauceDisc()}
      <ellipse cx="48" cy="56" rx="26" ry="14" fill="#F7CF55" />
      {[[34, 52], [52, 48], [62, 60], [42, 64]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="7" ry="4.5" fill="#B5281A" stroke="#7D1B0B" strokeWidth="1.5" />
      ))}
      {[[56, 66], [30, 60], [46, 54]].map(([x, y], i) => (
        <rect key={i} x={x - 4} y={y - 3} width="8" height="6" rx="2" fill="#8A4A24" stroke="#5A2E14" strokeWidth="1.5" />
      ))}
    </>
  ),
  veg: (
    <>
      {sauceDisc()}
      <ellipse cx="48" cy="56" rx="26" ry="14" fill="#F7CF55" />
      {[[34, 54], [58, 50], [50, 64]].map(([x, y], i) => (
        <path key={i} d={`M${x - 6} ${y} a6 4 0 1 1 12 0 a6 4 0 1 1 -12 0`} fill="none" stroke={B} strokeWidth="3" />
      ))}
      {[[42, 50], [64, 60], [30, 62]].map(([x, y], i) => (
        <path key={i} d={`M${x - 6} ${y + 2} q6 -7 12 0`} fill="none" stroke="#8E3B8A" strokeWidth="3" strokeLinecap="round" />
      ))}
    </>
  ),
  stripes: (
    <>
      <rect x="10" y="30" width="76" height="46" rx="6" fill="#B9791A" {...line} />
      <rect x="16" y="36" width="64" height="34" rx="3" fill="#F7CF55" />
      <rect x="20" y="42" width="56" height="8" rx="4" fill={T} />
      <rect x="20" y="56" width="56" height="8" rx="4" fill={T} />
    </>
  ),
  sprinkle: (
    <>
      {disc(D, 36, 18, 70)}
      <ellipse cx="48" cy="70" rx="29" ry="13" fill="#F7CF55" />
      <rect x="40" y="8" width="18" height="28" rx="5" fill={W} {...line} transform="rotate(25 49 22)" />
      {[[30, 46], [40, 52], [52, 48], [36, 58], [58, 56]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2" fill={B} />
      ))}
    </>
  ),
  oven: (
    <>
      <rect x="8" y="16" width="80" height="66" rx="8" fill="#4A4A4A" {...line} />
      <rect x="16" y="34" width="64" height="40" rx="5" fill="#1B1B1B" stroke={S} strokeWidth="2.5" />
      <path d="M30 70 q4 -14 10 -6 q2 -12 8 -16 q4 10 8 14 q4 -6 8 0 q4 6 2 8 z" fill={T} />
      <path d="M40 70 q4 -8 8 -4 q4 -4 6 0 q2 4 0 4 z" fill={M} />
      <circle cx="24" cy="25" r="4" fill={M} />
      <circle cx="38" cy="25" r="4" fill={S} />
      <rect x="54" y="21" width="26" height="8" rx="2" fill={B} />
    </>
  ),
  cutter: (
    <>
      {disc(D, 34, 22, 60)}
      <ellipse cx="48" cy="60" rx="27" ry="16" fill="#F7CF55" />
      <path d="M48 44 v32 M22 60 h52 M30 49 l36 22 M66 49 l-36 22" stroke="#C99A1A" strokeWidth="2" />
      <circle cx="72" cy="28" r="13" fill={S} {...line} />
      <circle cx="72" cy="28" r="3" fill={O} />
      <path d="M62 18 L44 4" {...line} strokeWidth="6" />
    </>
  ),
  spatula: (
    <>
      <rect x="10" y="38" width="64" height="44" rx="5" fill="#F7CF55" stroke="#B9791A" strokeWidth="4" />
      <path d="M42 38 v44 M10 60 h64" stroke="#B9791A" strokeWidth="3" />
      <path d="M60 30 l22 -18" {...line} strokeWidth="6" />
      <rect x="52" y="28" width="20" height="14" rx="3" fill={S} {...line} transform="rotate(-40 62 35)" />
    </>
  ),
  box: (
    <>
      <path d="M10 46 L48 30 L86 46 L48 62 Z" fill="#F1DDB3" {...line} />
      <path d="M10 46 v18 L48 80 V62 Z" fill="#E9CB8E" {...line} />
      <path d="M86 46 v18 L48 80 V62 Z" fill="#DDB265" {...line} />
      <rect x="36" y="40" width="22" height="10" rx="2" fill={W} stroke={T} strokeWidth="2" transform="skewY(-22) translate(0 18)" />
    </>
  ),
  tray: (
    <>
      <rect x="8" y="58" width="80" height="12" rx="4" fill={S} {...line} />
      <rect x="22" y="38" width="52" height="20" rx="8" fill="#E9B04C" {...line} />
      <path d="M30 46 h36" stroke="#B9791A" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  bread: (
    <>
      <path d="M10 56 q38 -30 76 0 q-2 8 -8 8 h-60 q-6 0 -8 -8 z" fill="#E9B04C" {...line} />
      <path d="M12 60 q36 22 72 0" fill="#F8E7C2" {...line} />
      <path d="M26 44 l6 -4 M44 38 l6 -2 M62 42 l6 2" stroke="#B9791A" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  spread: (
    <>
      <rect x="10" y="46" width="64" height="34" rx="8" fill="#F8E7C2" {...line} />
      <path d="M18 60 q14 -8 28 0 t26 0" stroke={T} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M58 38 L88 10" {...line} strokeWidth="5" />
      <path d="M44 52 L60 36 l6 6 L50 58 z" fill={S} {...line} />
    </>
  ),
  press: (
    <>
      <rect x="8" y="58" width="80" height="20" rx="5" fill="#4A4A4A" {...line} />
      <path d="M12 52 L80 30 L86 38 L18 60 Z" fill="#6E6E6E" {...line} />
      <rect x="22" y="50" width="52" height="10" rx="4" fill="#E9B04C" stroke="#B9791A" strokeWidth="2" />
      <path d="M30 20 q4 -6 0 -12 M46 16 q4 -6 0 -12 M62 12 q4 -6 0 -12" stroke={T} strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  knife: (
    <>
      <path d="M12 78 L52 30 L84 78 Z" fill="#F8E7C2" {...line} />
      <path d="M22 72 h52" stroke={T} strokeWidth="4" />
      <path d="M28 66 h40" stroke={B} strokeWidth="4" />
      <path d="M70 10 L40 52" {...line} strokeWidth="6" />
      <path d="M70 10 l12 -4 l-6 12 z" fill={S} {...line} />
    </>
  ),
  wrap: (
    <>
      <rect x="10" y="38" width="76" height="30" rx="14" fill="#F1F1F1" {...line} />
      <path d="M26 38 l8 30 M46 38 l8 30 M66 38 l8 30" stroke={S} strokeWidth="2" />
      <rect x="36" y="44" width="24" height="16" rx="3" fill={W} stroke={T} strokeWidth="2.5" />
      <path d="M41 52 h14" stroke={T} strokeWidth="2" />
    </>
  ),
  fruit: (
    <>
      <path d="M30 30 q22 -12 34 6 q10 20 -8 34 q-22 12 -32 -8 q-6 -18 6 -32 z" fill={M} {...line} />
      <path d="M48 22 q4 -10 12 -12" stroke={B} strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M56 16 q10 -4 14 4 q-8 4 -14 -4 z" fill={B} />
      {[[70, 74], [82, 66], [80, 82]].map(([x, y], i) => (
        <rect key={i} x={x - 5} y={y - 5} width="10" height="10" rx="2" fill="#FFC94A" stroke="#B9791A" strokeWidth="2" />
      ))}
    </>
  ),
  blend: (
    <>
      <path d="M26 14 h44 l-6 50 h-32 z" fill="#E8F5FF" {...line} />
      <path d="M30 34 h36 l-3 28 h-30 z" fill={M} />
      <path d="M40 54 l16 -6 M40 48 l16 6" stroke={O} strokeWidth="2.5" strokeLinecap="round" />
      <rect x="22" y="64" width="52" height="20" rx="5" fill="#4A4A4A" {...line} />
      <circle cx="48" cy="74" r="4" fill={T} />
      <rect x="22" y="8" width="52" height="8" rx="3" fill={O} />
    </>
  ),
  ice: (
    <>
      {[[18, 48, -8], [46, 40, 10], [34, 18, 4]].map(([x, y, r], i) => (
        <g key={i} transform={`rotate(${r} ${x + 16} ${y + 16})`}>
          <rect x={x} y={y} width="32" height="32" rx="6" fill="#D9F1FF" {...line} />
          <path d={`M${x + 7} ${y + 9} h10`} stroke={W} strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  pour: (
    <>
      <path d="M52 52 h32 l-5 36 h-22 z" fill="#E8F5FF" {...line} />
      <path d="M55 66 h26 l-3 20 h-20 z" fill={M} />
      <g transform="rotate(-40 30 30)">
        <path d="M14 14 h32 l-4 40 h-24 z" fill="#E8F5FF" {...line} />
        <path d="M17 30 h26 l-3 22 h-20 z" fill={M} />
      </g>
      <path d="M52 26 q8 10 10 26" stroke={M} strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
  garnish: (
    <>
      <circle cx="62" cy="56" r="22" fill="#C5E063" {...line} />
      <circle cx="62" cy="56" r="15" fill="#E7F4B5" />
      <path d="M62 41 v30 M47 56 h30 M51 45 l22 22 M73 45 l-22 22" stroke="#C5E063" strokeWidth="2" />
      <path d="M14 40 q8 -26 30 -20 q-4 24 -30 20 z" fill={B} {...line} />
      <path d="M20 36 q10 -8 20 -12" stroke="#A9E0A4" strokeWidth="2" fill="none" />
      <path d="M18 62 q14 -14 28 0 q-14 14 -28 0 z" fill={B} {...line} />
    </>
  ),
  lid: (
    <>
      <path d="M28 34 h40 l-6 52 h-28 z" fill="#E8F5FF" {...line} />
      <path d="M31 46 h34 l-4 38 h-26 z" fill={M} />
      <path d="M24 34 q24 -16 48 0 z" fill={W} {...line} />
      <path d="M54 26 L62 4" stroke={T} strokeWidth="5" strokeLinecap="round" />
      <rect x="36" y="58" width="24" height="12" rx="2" fill={W} stroke={T} strokeWidth="2" />
    </>
  ),
  muddle: (
    <>
      <path d="M22 30 h52 l-6 56 h-40 z" fill="#E9FBF3" {...line} />
      <path d="M30 66 q8 -8 16 0 q-8 8 -16 0 z" fill={B} />
      <path d="M48 74 q8 -8 16 0 q-8 8 -16 0 z" fill={B} />
      <path d="M34 78 h24" stroke="#C5E063" strokeWidth="6" strokeLinecap="round" />
      <rect x="44" y="4" width="10" height="64" rx="5" fill="#B9791A" {...line} transform="rotate(10 49 36)" />
    </>
  ),
  soda: (
    <>
      <path d="M58 86 h26 l-3 -40 h-20 z" fill="#E8F5FF" {...line} />
      <g transform="rotate(-50 36 34)">
        <path d="M28 6 h14 v10 q8 6 8 16 v40 h-30 v-40 q0 -10 8 -16 z" fill="#B7E3C4" {...line} />
        <rect x="27" y="2" width="16" height="6" rx="2" fill={B} />
      </g>
      <path d="M54 34 q10 4 14 16" stroke="#9FD7F7" strokeWidth="5" strokeLinecap="round" fill="none" />
      {[[66, 60], [74, 70], [68, 78]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.5" fill={W} stroke="#9FD7F7" strokeWidth="1.5" />
      ))}
    </>
  ),
  stir: (
    <>
      <path d="M22 30 h52 l-6 56 h-40 z" fill="#E9FBF3" {...line} />
      <path d="M30 60 q18 -10 36 0" stroke={B} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M62 52 l6 8 l-10 2" stroke={B} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M56 8 L46 78" {...line} strokeWidth="4" />
      <ellipse cx="46" cy="80" rx="6" ry="3" fill={S} {...line} />
    </>
  ),
  squeeze: (
    <>
      <path d="M14 60 a22 22 0 0 1 44 0 z" fill="#C5E063" {...line} />
      <path d="M20 60 a16 16 0 0 1 32 0" fill="#E7F4B5" />
      <path d="M36 44 v16 M24 50 l12 10 M48 50 l-12 10" stroke="#C5E063" strokeWidth="2" />
      <path d="M50 30 a22 22 0 0 1 32 26" fill="#C5E063" {...line} />
      {[[40, 72], [50, 82], [30, 84]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y - 6} q4 6 0 8 q-4 -2 0 -8 z`} fill="#C5E063" stroke="#8BA83A" strokeWidth="1.5" />
      ))}
    </>
  ),
  fridge: (
    <>
      <path d="M36 22 h24 v8 q8 6 8 16 v38 h-40 v-38 q0 -10 8 -16 z" fill="#CFEFFF" {...line} />
      <rect x="35" y="14" width="26" height="9" rx="3" fill="#3C8DD6" {...line} />
      <rect x="31" y="50" width="34" height="16" rx="2" fill={W} stroke="#3C8DD6" strokeWidth="2" />
      {[[16, 30], [80, 40], [18, 64], [80, 72]].map(([x, y], i) => (
        <path key={i} d={`M${x - 6} ${y} h12 M${x} ${y - 6} v12 M${x - 4} ${y - 4} l8 8 M${x + 4} ${y - 4} l-8 8`} stroke="#3C8DD6" strokeWidth="2" strokeLinecap="round" />
      ))}
    </>
  ),
  check: (
    <>
      <circle cx="48" cy="48" r="34" fill={B} {...line} />
      <path d="M32 50 l11 11 l22 -24" stroke={W} strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  note: (
    <>
      <rect x="18" y="14" width="60" height="72" rx="6" fill={W} {...line} />
      <rect x="34" y="8" width="28" height="12" rx="4" fill={M} {...line} />
      <path d="M30 38 h36 M30 52 h36 M30 66 h24" stroke={S} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  // before you start
  hands: (
    <>
      <path d="M26 86 v-30 q0 -6 6 -6 v-20 q0 -6 6 -6 t6 6 v-6 q0 -6 6 -6 t6 6 v6 q0 -6 6 -6 t6 6 v34 q0 26 -26 28 z" fill="#F6C9A8" {...line} />
      {[[16, 20], [80, 26], [14, 46]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y - 7} q6 8 0 12 q-6 -4 0 -12 z`} fill="#9FD7F7" stroke="#3C8DD6" strokeWidth="1.5" />
      ))}
    </>
  ),
  gloves: (
    <>
      <path d="M26 88 v-30 q0 -6 6 -6 v-22 q0 -6 6 -6 t6 6 v-6 q0 -6 6 -6 t6 6 v6 q0 -6 6 -6 t6 6 v34 q0 24 -26 30 z" fill="#3C8DD6" {...line} />
      <rect x="24" y="78" width="42" height="12" rx="3" fill="#2B6CA8" {...line} />
    </>
  ),
  sanitise: (
    <>
      <path d="M34 34 h28 v50 h-28 z" fill="#B7E3C4" {...line} />
      <path d="M40 34 v-10 h20 l12 -6 v8 l-12 0 v8" fill={W} {...line} />
      <rect x="38" y="50" width="20" height="16" rx="2" fill={W} />
      {[[80, 26], [86, 36], [80, 46]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.5" fill="#9FD7F7" />
      ))}
    </>
  ),
  date: (
    <>
      <path d="M14 30 h50 l18 18 l-18 18 h-50 z" fill={W} {...line} />
      <circle cx="68" cy="48" r="4" fill={O} />
      <path d="M24 42 h28 M24 54 h20" stroke={T} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
};

export const HYGIENE_ICONS = ["hands", "gloves", "sanitise", "date"];

/** One drawn step picture. Unknown keys get the clipboard. */
export function SopIcon({ name, className }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      {ICONS[name] ?? ICONS.note}
    </svg>
  );
}
