// The fruits the juice and mojito bar buys, and what makes each one right for juice. Browser-safe: the
// Fruit check screen shows the names and hand checks; the AI gets the same notes (src/lib/fruitCheck.ts).

export type Verdict = "YES" | "MAYBE" | "NO";

export interface Fruit {
  id: string;
  name: string;
  emoji: string;
  /** what the AI looks for: ready for juice today, ready tomorrow, and what rules it out */
  today: string;
  tomorrow: string;
  reject: string;
  /** the quick check by hand that the camera can't do */
  hand: string;
  /** keeps ripening after it's picked (a green one can be bought for tomorrow) */
  ripens: boolean;
}

export const FRUITS: Fruit[] = [
  {
    id: "mango",
    name: "Mango",
    emoji: "🥭",
    today: "Fully ripe for its kind (TJC and Karthakolomban turn yellow-orange with a blush; Willard and some others stay greener): even colour, smooth tight skin, plump, a little give.",
    tomorrow: "Mature and full-sized but still firm, colour just turning from green near the stem, no damage.",
    reject: "Wrinkled or shrivelled skin, large black or sunken soft patches, mould or dark rot at the stem, cuts or splits, leaking sap, very soft or bruised, hard and dark green all over (picked too young, never sweetens).",
    hand: "Smell the stem end: sweet and fruity means ripe. Press gently near the stem: a little give is perfect.",
    ripens: true,
  },
  {
    id: "pineapple",
    name: "Pineapple",
    emoji: "🍍",
    today: "Golden-yellow from the base at least halfway up, eyes flat and full, fresh green crown, firm all over.",
    tomorrow: "Yellow just starting at the base (bottom third), green above, fresh crown, firm and heavy-looking.",
    reject: "Dark orange-brown or bronze skin (overripe), soft, wet or sunken spots, mould on the base, cracks leaking juice, dry brown crown, completely dark green and hard.",
    hand: "Smell the base: sweet, not sour or like vinegar. A leaf from the middle of the crown should pull out with a gentle tug.",
    ripens: false,
  },
  {
    id: "watermelon",
    name: "Watermelon",
    emoji: "🍉",
    today: "Creamy yellow ground spot (where it lay on the field), dull not shiny rind, even stripes, symmetrical shape, brownish webbing or sugar spots are good signs, dry brown stem.",
    tomorrow: "Same as today: watermelon doesn't ripen after picking, but a good whole one keeps for days.",
    reject: "White or pale green ground spot (picked unripe), very shiny rind, soft or sunken patches, cracks, bruises, mould, lopsided or dented shape, green fresh stem.",
    hand: "Knock on it: a deep hollow sound is good, a dull thud is not. It should feel heavy for its size.",
    ripens: false,
  },
  {
    id: "papaya",
    name: "Papaya",
    emoji: "🧡",
    today: "Mostly yellow-orange skin (over half), gives slightly when pressed, small freckles are fine.",
    tomorrow: "A quarter to a half turning yellow, rest green, firm, smooth unblemished skin.",
    reject: "Large dark sunken spots, mould, very soft or wet patches, cuts, wrinkled skin, completely dark green and hard (may never ripen well).",
    hand: "Press with your thumb: slight give like a ripe avocado. Smell near the stem: sweet, not fermented.",
    ripens: true,
  },
  {
    id: "avocado",
    name: "Avocado",
    emoji: "🥑",
    today: "For dark-skinned kinds: purple-black, even colour. For Sri Lankan green-skinned kinds: glossy green, the camera can't tell ripeness, so rely on the press check. Smooth skin with no dents.",
    tomorrow: "Firm, full and undamaged, green to just turning colour.",
    reject: "Dents, sunken or cracked patches, mould at the stem, very wrinkled loose skin, dark sticky patches.",
    hand: "Press gently near the stem with your palm (not fingertips): a slight give is ripe. Flick off the little stem cap: green underneath is good, brown is overripe.",
    ripens: true,
  },
  {
    id: "lime",
    name: "Lime",
    emoji: "🍋",
    today: "Bright green to yellow-green, glossy thin smooth skin, round and plump.",
    tomorrow: "Same as today: limes don't ripen after picking but keep several days.",
    reject: "Hard dry thick skin, shrivelled or wrinkled, brown or soft patches, mould, very pale dull yellow (old and dry).",
    hand: "Squeeze gently: a little give means juicy. A heavy lime for its size has more juice.",
    ripens: false,
  },
  {
    id: "passion-fruit",
    name: "Passion fruit",
    emoji: "🟣",
    today: "Deep purple (or deep yellow for yellow kinds), slightly wrinkled skin is GOOD: it means ripe and sweet. Looks heavy and full.",
    tomorrow: "Smooth, full colour, firm: it wrinkles and sweetens in a day or two.",
    reject: "Mould, cracks or splits, very shrivelled and light (dried out), soft mushy patches, mostly green.",
    hand: "Shake it: you should hear and feel juice moving inside. It should feel heavy for its size.",
    ripens: true,
  },
  {
    id: "strawberry",
    name: "Strawberry",
    emoji: "🍓",
    today: "Bright glossy red all the way to the top, fresh green leafy cap, firm and plump.",
    tomorrow: "Only if perfectly fresh, dry and firm: strawberries don't ripen after picking and spoil fast.",
    reject: "White or green shoulders (won't ripen), mould or fuzz, mushy or leaking, dull dark red, dry brown caps, wet or crushed berries in the box.",
    hand: "Smell them: sweet strawberry smell. Check the bottom of the box for crushed or mouldy ones.",
    ripens: false,
  },
  {
    id: "mint",
    name: "Mint",
    emoji: "🌿",
    today: "Bright green perky leaves, firm stems, strong fresh smell.",
    tomorrow: "Very fresh and perky (keep it cool with stems in water).",
    reject: "Wilted or limp leaves, black, brown or yellow leaves, slimy stems, dark wet patches.",
    hand: "Rub a leaf: a strong fresh mint smell. Stems should snap, not bend.",
    ripens: false,
  },
];

export const fruitById = (id: string | null | undefined) => FRUITS.find((f) => f.id === id);

/** The one-line answer the staff see first */
export function headline(today: Verdict, tomorrow: Verdict): { text: string; tone: "good" | "later" | "ok" | "bad"; icon: string } {
  if (today === "YES") return { text: "Perfect for juice today", tone: "good", icon: "✅" };
  if (tomorrow === "YES") return { text: "Buy for tomorrow", tone: "later", icon: "🕒" };
  if (today === "MAYBE" || tomorrow === "MAYBE") return { text: "OK, not the best", tone: "ok", icon: "🟡" };
  return { text: "Don't buy", tone: "bad", icon: "❌" };
}
