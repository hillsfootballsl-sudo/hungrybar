// Quick tags on the "How was your order?" sheet (also used to validate what's saved)
export const REVIEW_TAGS = {
  good: ["Tasty", "Hot & fresh", "On time", "Well packed", "Friendly", "Great value"],
  bad: ["Cold", "Late", "Missing item", "Wrong order", "Too oily", "Small portion"],
} as const;
export const ALL_TAGS: string[] = [...REVIEW_TAGS.good, ...REVIEW_TAGS.bad];
