// Illustrations for non-pizza menu items (keeps the whole menu in one hand-drawn style)
export function ItemArt({ art, className }: { art?: string | null; className?: string }) {
  // "kind:#colour" (the iced coffee cup also takes "coffee:#top:#milk", e.g. chocolate milk)
  const [kind, color = "#F25C54", color2] = (art || "").split(":");
  switch (kind) {
    case "juice":
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="108" rx="30" ry="5" fill="#000" opacity=".18" />
          <path d="M36 30 L84 30 L77 104 Q76 108 72 108 L48 108 Q44 108 43 104 Z" fill="#fff" opacity=".9" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M39 46 L81 46 L76 102 Q75.5 104 73 104 L47 104 Q44.5 104 44 102 Z" fill={color} />
          <path d="M45 52 L48 98" stroke="#fff" strokeOpacity=".45" strokeWidth="4" strokeLinecap="round" />
          <path d="M70 8 L62 52" stroke="#262626" strokeWidth="5" strokeLinecap="round" />
          <path d="M70 8 L62 52" stroke="#EE4224" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="5 5" />
          <circle cx="84" cy="32" r="13" fill={color} stroke="#262626" strokeWidth="3" />
          <path d="M84 21 L84 43 M73 32 L95 32 M76 24 L92 40 M92 24 L76 40" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" />
        </svg>
      );
    case "mojito":
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="108" rx="28" ry="5" fill="#000" opacity=".18" />
          <path d="M34 26 L86 26 L80 104 Q79 108 75 108 L45 108 Q41 108 40 104 Z" fill="#E9FBF3" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M37 40 L83 40 L78 102 L42 102 Z" fill={color} opacity=".55" />
          {[[48, 60], [66, 54], [56, 78], [70, 86], [46, 92]].map(([x, y], i) => (
            <rect key={i} x={x - 6} y={y - 6} width="12" height="12" rx="3" fill="#fff" opacity=".75" transform={`rotate(${i * 23} ${x} ${y})`} />
          ))}
          <path d="M50 70 q8 -10 16 0 q-8 10 -16 0Z" fill="#3F9D45" />
          <path d="M60 84 q8 -10 16 0 q-8 10 -16 0Z" fill="#3F9D45" />
          <circle cx="40" cy="30" r="12" fill="#C5E063" stroke="#262626" strokeWidth="3" />
          <circle cx="40" cy="30" r="7" fill="none" stroke="#fff" strokeWidth="1.5" opacity=".7" />
          <path d="M74 4 L66 48" stroke="#262626" strokeWidth="5" strokeLinecap="round" />
          <path d="M84 18 q6 -12 14 -6 q-4 10 -14 6Z M88 22 q12 -2 12 8 q-10 2 -12 -8Z" fill="#3F9D45" stroke="#262626" strokeWidth="2" />
        </svg>
      );
    case "panini":
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="100" rx="44" ry="7" fill="#000" opacity=".18" />
          <path d="M14 74 Q60 50 106 74 L100 90 Q60 74 20 90 Z" fill="#F7CF55" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M18 80 Q60 62 102 80" stroke="#C8321F" strokeWidth="5" fill="none" />
          <path d="M16 70 Q60 22 104 70 Q60 52 16 70Z" fill="#D9934A" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          {[34, 50, 66, 82].map((x) => (
            <path key={x} d={`M${x - 6} ${58 - (x === 50 || x === 66 ? 10 : 2)} l12 6`} stroke="#7A4317" strokeWidth="4" strokeLinecap="round" />
          ))}
          <path d="M20 90 Q60 74 100 90 L98 96 Q60 84 22 96 Z" fill="#C98A3E" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      );
    case "sub":
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="92" rx="50" ry="6" fill="#000" opacity=".18" />
          <path d="M8 66 Q8 50 26 48 L96 48 Q114 50 112 66 Q112 74 100 76 L20 76 Q8 74 8 66Z" fill="#D9934A" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M14 70 Q30 62 46 70 Q62 62 78 70 Q94 62 108 70" stroke="#3F9D45" strokeWidth="6" fill="none" strokeLinecap="round" />
          <rect x="14" y="70" width="92" height="9" rx="4" fill="#C8662B" />
          {[24, 40, 56, 72, 88].map((x) => (
            <rect key={x} x={x} y="71" width="10" height="6" rx="2" fill="#8E3D16" opacity=".7" />
          ))}
          <path d="M16 80 Q60 88 104 80 L102 86 Q60 94 18 86Z" fill="#C98A3E" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M30 56 l10 -4 M54 54 l10 -4 M78 56 l10 -4" stroke="#F8DDA6" strokeWidth="3" strokeLinecap="round" />
          <path d="M20 66 q40 -8 80 0" stroke="#F4F1E8" strokeWidth="3" fill="none" strokeDasharray="4 6" />
        </svg>
      );
    case "sandwich":
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="98" rx="42" ry="6" fill="#000" opacity=".18" />
          <path d="M16 86 L60 22 L104 86 Z" fill="#F3D9A4" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M22 80 L60 26 L98 80" stroke="#C98A3E" strokeWidth="6" fill="none" strokeLinejoin="round" />
          <path d="M24 74 Q42 66 60 74 Q78 66 96 74" stroke="#3F9D45" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M28 80 L92 80 L96 86 L24 86Z" fill="#C8662B" stroke="#262626" strokeWidth="2" />
          <path d="M34 66 L86 66" stroke="#EE4224" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case "deal":
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <circle cx="50" cy="62" r="40" fill="#E9B66B" stroke="#262626" strokeWidth="3" />
          <circle cx="50" cy="62" r="32" fill="#D7351E" />
          {[[38, 50], [62, 56], [46, 74], [60, 78], [34, 66]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="6" fill="#A62417" />
          ))}
          <rect x="78" y="40" width="30" height="50" rx="6" fill="#B8E986" stroke="#262626" strokeWidth="3" />
          <path d="M96 20 L90 44" stroke="#262626" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case "lasagna":
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="102" rx="46" ry="7" fill="#000" opacity=".18" />
          <path d="M14 46 L106 46 L98 98 L22 98 Z" fill="#B8B8B8" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <rect x="24" y="52" width="72" height="12" rx="3" fill="#F2D27C" />
          <rect x="24" y="64" width="72" height="8" fill="#C8321F" />
          <rect x="24" y="72" width="72" height="8" fill="#F2D27C" />
          <rect x="24" y="80" width="72" height="8" fill="#B23A1E" />
          <path d="M24 52 q10 -10 18 -2 q8 -10 18 0 q10 -10 18 0 q8 -8 18 2" fill="#FBE29A" stroke="#D9A21A" strokeWidth="2" />
          <circle cx="40" cy="46" r="3" fill="#C98A3E" />
          <circle cx="70" cy="44" r="3.5" fill="#C98A3E" />
          <path d="M84 36 q8 -6 6 -14" stroke="#3F9D45" strokeWidth="4" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "garlicbread":
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="96" rx="40" ry="6" fill="#000" opacity=".18" />
          <path d="M20 80 Q20 40 60 36 Q100 40 100 80 Z" fill="#E9B66B" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M30 74 Q32 50 60 46 Q88 50 90 74Z" fill="#F8DDA6" />
          {[[44, 60], [60, 56], [74, 62], [52, 68], [68, 70]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3" fill="#3F9D45" />
          ))}
          <path d="M40 66 q20 -10 40 0" stroke="#F7CF55" strokeWidth="6" strokeLinecap="round" opacity=".8" fill="none" />
          <rect x="20" y="78" width="80" height="8" rx="3" fill="#C98A3E" stroke="#262626" strokeWidth="3" />
        </svg>
      );
    case "slice":
      // a slice of pizza: crust on top, cheese, toppings in the item's colour
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="108" rx="30" ry="5" fill="#000" opacity=".18" />
          <path d="M22 32 Q60 16 98 32 L63 102 Q60 108 57 102 Z" fill="#F2C14E" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M27 40 Q60 26 93 40" stroke="#D7351E" strokeWidth="4" fill="none" opacity=".55" />
          {[[46, 50], [70, 52], [58, 64], [52, 79], [65, 76], [60, 92]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i === 5 ? 4 : 6} fill={color} stroke="#262626" strokeWidth="1.5" />
          ))}
          <path d="M19 31 Q60 11 101 31 L97 40 Q60 23 23 40 Z" fill="#D9934A" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M34 30 l8 -3 M56 24 l8 0 M78 27 l8 3" stroke="#F8DDA6" strokeWidth="3" strokeLinecap="round" />
          <path d="M44 66 q2 10 -1 16" stroke="#F7D57A" strokeWidth="4" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "shake":
      // a milkshake: thick, whipped cream on top, a cherry and a straw
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="108" rx="28" ry="5" fill="#000" opacity=".18" />
          <path d="M78 6 L70 44" stroke="#262626" strokeWidth="5" strokeLinecap="round" />
          <path d="M78 6 L70 44" stroke="#EE4224" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="5 5" />
          <path d="M37 38 L83 38 L77 104 Q76 108 72 108 L48 108 Q44 108 43 104 Z" fill={color} stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M44 50 L48 100" stroke="#fff" strokeOpacity=".45" strokeWidth="4" strokeLinecap="round" />
          <path d="M40 62 Q60 68 80 62" stroke="#fff" strokeOpacity=".35" strokeWidth="3" fill="none" />
          <path d="M33 40 Q31 26 46 27 Q48 14 62 18 Q74 12 78 26 Q90 26 87 40 Z" fill="#FFF8EA" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="58" cy="14" r="6.5" fill="#D7351E" stroke="#262626" strokeWidth="2" />
          <path d="M60 8 q3 -6 9 -6" stroke="#262626" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "coffee":
      // iced coffee: clear cup, coffee over milk, ice, a dome lid
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="108" rx="28" ry="5" fill="#000" opacity=".18" />
          <path d="M72 2 L64 46" stroke="#262626" strokeWidth="5" strokeLinecap="round" />
          <path d="M36 36 L84 36 L78 104 Q77 108 73 108 L47 108 Q43 108 42 104 Z" fill="#fff" opacity=".92" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M39 50 L81 50 L79.6 70 L40.4 70 Z" fill={color} />
          <path d="M40.4 70 L79.6 70 L77 102 Q76.5 104 74 104 L46 104 Q43.5 104 43 102 Z" fill={color2 ?? "#EAD7B7"} />
          <path d="M41 70 Q50 64 60 70 Q70 76 79 70" stroke={color2 ?? "#EAD7B7"} strokeWidth="4" fill="none" />
          {[[50, 56], [67, 60], [56, 84], [69, 90]].map(([x, y], i) => (
            <rect key={i} x={x - 6} y={y - 6} width="12" height="12" rx="3" fill="#fff" opacity=".7" transform={`rotate(${i * 21} ${x} ${y})`} />
          ))}
          <path d="M31 36 Q60 12 89 36 Z" fill="#F4F1E8" opacity=".9" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <rect x="29" y="33" width="62" height="7" rx="3.5" fill="#fff" stroke="#262626" strokeWidth="3" />
        </svg>
      );
    case "falooda":
      // falooda: rose syrup, basil seeds, noodles, milk, ice cream and nuts on top
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="110" rx="24" ry="4.5" fill="#000" opacity=".18" />
          <path d="M39 32 L81 32 L76 106 Q75.5 110 71 110 L49 110 Q44.5 110 44 106 Z" fill="#fff" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M44.9 92 L75.1 92 L74.4 104 Q74 106 71.5 106 L48.5 106 Q46 106 45.6 104 Z" fill="#E8457A" />
          <path d="M44 78 L76 78 L75.1 92 L44.9 92 Z" fill="#F7E3C8" />
          <path d="M47 82 q4 6 8 0 q4 -6 8 0 q4 6 8 0 M47 88 q4 -5 8 0 q4 5 8 0 q4 -5 8 0" stroke="#D9A86A" strokeWidth="1.8" fill="none" />
          <path d="M42 46 L78 46 L76 78 L44 78 Z" fill={color} />
          {[[50, 56], [58, 62], [66, 54], [70, 68], [53, 71], [62, 74], [47, 64]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1.8" fill="#262626" opacity=".75" />
          ))}
          <path d="M46 52 L48 74" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy="30" r="17" fill="#FFF3D6" stroke="#262626" strokeWidth="3" />
          <path d="M50 22 l4 -2 M63 18 l5 2 M70 28 l3 3 M54 34 l4 1" stroke="#7FB34A" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M58 26 q3 -4 6 0 M47 30 q3 -3 6 0 M66 36 q3 -3 6 0" stroke="#D9934A" strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="62" cy="13" r="5" fill="#D7351E" stroke="#262626" strokeWidth="2" />
        </svg>
      );
    case "protein":
      // a protein shaker bottle
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="108" rx="26" ry="5" fill="#000" opacity=".18" />
          <rect x="54" y="6" width="12" height="12" rx="3" fill="#EE4224" stroke="#262626" strokeWidth="3" />
          <path d="M40 34 L43 18 L77 18 L80 34 Z" fill="#3A3A3A" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <rect x="38" y="32" width="44" height="74" rx="9" fill={color} stroke="#262626" strokeWidth="3" />
          <rect x="38" y="56" width="44" height="26" fill="#fff" opacity=".9" />
          <path d="M50 69 h20 M48 63 v12 M72 63 v12 M45 65.5 v7 M75 65.5 v7" stroke="#262626" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M44 40 L44 50 M44 88 L44 98" stroke="#fff" strokeOpacity=".5" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case "bowl":
      // a protein bowl: salad, chicken, tomato, cucumber, yogurt dressing
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="102" rx="44" ry="6" fill="#000" opacity=".18" />
          <path d="M18 58 q6 -16 18 -8 q6 -16 20 -6 q10 -14 20 -2 q12 -10 18 4 q10 0 8 12 Z" fill="#7DBE4B" stroke="#262626" strokeWidth="2.5" strokeLinejoin="round" />
          {[[34, 50], [48, 46], [62, 44]].map(([x, y], i) => (
            <rect key={i} x={x - 7} y={y - 5} width="14" height="10" rx="3" fill={color} stroke="#262626" strokeWidth="2" transform={`rotate(${i * 17 - 12} ${x} ${y})`} />
          ))}
          <circle cx="78" cy="48" r="6" fill="#E8412C" stroke="#262626" strokeWidth="2" />
          <circle cx="90" cy="54" r="6" fill="#CFE8A9" stroke="#262626" strokeWidth="2" />
          <circle cx="90" cy="54" r="2.5" fill="#9CC46A" />
          <path d="M42 56 q8 -6 16 0 q8 6 16 0" stroke="#FFFDF5" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M14 58 L106 58 Q102 96 60 98 Q18 96 14 58 Z" fill="#FFFFFF" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M20 70 Q60 76 100 70" stroke="#EE4224" strokeWidth="4" fill="none" opacity=".8" />
        </svg>
      );
    case "box":
      // a breakfast box: boiled eggs, chicken and salad in a kraft box
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="102" rx="46" ry="6" fill="#000" opacity=".18" />
          <path d="M16 58 L26 22 L94 22 L104 58 Z" fill="#E7CDA2" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M22 58 q6 -12 16 -6 q8 -10 18 -2" fill="#7DBE4B" stroke="#262626" strokeWidth="2" />
          {[[36, 52], [52, 50]].map(([x, y], i) => (
            <g key={i}>
              <ellipse cx={x} cy={y} rx="10" ry="7" fill="#FFFDF5" stroke="#262626" strokeWidth="2" />
              <circle cx={x} cy={y} r="4" fill="#F5B921" />
            </g>
          ))}
          {[[70, 50], [84, 52], [77, 44]].map(([x, y], i) => (
            <rect key={i} x={x - 7} y={y - 5} width="14" height="10" rx="3" fill={color} stroke="#262626" strokeWidth="2" transform={`rotate(${i * 25 - 15} ${x} ${y})`} />
          ))}
          <path d="M12 56 L108 56 L101 96 L19 96 Z" fill="#D9B98A" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <path d="M44 76 h32" stroke="#EE4224" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case "water":
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <ellipse cx="60" cy="108" rx="20" ry="4" fill="#000" opacity=".18" />
          <rect x="52" y="8" width="16" height="10" rx="2" fill="#3AB0FF" stroke="#262626" strokeWidth="3" />
          <path d="M48 18 L72 18 L76 32 L76 102 Q76 108 70 108 L50 108 Q44 108 44 102 L44 32 Z" fill="#D9F2FF" stroke="#262626" strokeWidth="3" strokeLinejoin="round" />
          <rect x="44" y="52" width="32" height="24" fill="#EE4224" />
          <path d="M50 64 h20" stroke="#fff" strokeWidth="3" />
          <path d="M50 36 L50 98" stroke="#fff" strokeWidth="3" opacity=".7" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" className={className}>
          <circle cx="60" cy="60" r="40" fill="#F8EDD6" stroke="#262626" strokeWidth="3" />
          <path d="M42 60 h36 M60 42 v36" stroke="#EE4224" strokeWidth="6" strokeLinecap="round" />
        </svg>
      );
  }
}
