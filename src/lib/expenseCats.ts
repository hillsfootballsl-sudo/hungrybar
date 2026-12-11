// Expense categories and how they were paid (safe to use in the browser)
export const EXPENSE_CATS = [
  { key: "RENT", label: "Rent", icon: "🏠", hint: "Shop rent, parking" },
  { key: "ELECTRICITY", label: "Electricity", icon: "⚡", hint: "CEB / LECO bill" },
  { key: "WATER", label: "Water", icon: "💧", hint: "Water board bill, drinking water cans" },
  { key: "GAS", label: "Gas", icon: "🔥", hint: "Cooking gas cylinders" },
  { key: "SALARY", label: "Staff salaries", icon: "👥", hint: "Salaries, wages, EPF/ETF, bonuses, overtime" },
  { key: "MARKETING", label: "Marketing & ads", icon: "📣", hint: "Facebook/Instagram ads, flyers, influencers, app promotions" },
  { key: "WEBSITE", label: "Website, apps & software", icon: "💻", hint: "Hosting, domain, database, SMS, POS and app subscriptions" },
  { key: "INTERNET", label: "Phone & internet", icon: "📶", hint: "Mobile bills, Wi-Fi, reloads" },
  { key: "REPAIRS", label: "Repairs & upkeep", icon: "🔧", hint: "Oven service, plumbing, equipment fixes" },
  { key: "CLEANING", label: "Cleaning & supplies", icon: "🧽", hint: "Soap, gloves, tissues, pest control" },
  { key: "BANK", label: "Bank & card fees", icon: "🏦", hint: "Card machine fees, PayHere fees, bank charges" },
  { key: "LICENCES", label: "Licences & taxes", icon: "📄", hint: "Trade licence, halal certificate, taxes" },
  { key: "TRANSPORT", label: "Transport", icon: "🛺", hint: "Trips to buy stock, fuel" },
  { key: "OTHER", label: "Other", icon: "📦", hint: "Anything else" },
] as const;
export type ExpenseCat = (typeof EXPENSE_CATS)[number]["key"];
export const CAT_KEYS = EXPENSE_CATS.map((c) => c.key) as [ExpenseCat, ...ExpenseCat[]];
export const catOf = (key: string) => EXPENSE_CATS.find((c) => c.key === key) ?? EXPENSE_CATS[EXPENSE_CATS.length - 1];

export const PAID_FROM = [
  { key: "BANK", label: "Bank transfer" },
  { key: "CARD", label: "Card" },
  { key: "CASH", label: "Cash (not from the till)" },
  { key: "DRAWER", label: "Cash from the till" },
] as const;
export type PaidFrom = (typeof PAID_FROM)[number]["key"];
export const PAID_KEYS = PAID_FROM.map((p) => p.key) as [PaidFrom, ...PaidFrom[]];
export const paidLabel = (key: string) => PAID_FROM.find((p) => p.key === key)?.label ?? key;

