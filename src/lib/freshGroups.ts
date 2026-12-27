// What Start fresh (Admin → Settings → Start fresh) can clear, and the words that confirm it. Browser-safe.

export const CONFIRM_WORDS = "START FRESH";

export const FRESH_GROUPS = [
  {
    id: "SALES",
    label: "Sales and orders",
    clears: "Every order (POS, website, Uber, PickMe) with its items and reviews, money in and out of the sectors, and the alerts list. Order numbers start again at #1, promo codes go back to 0 uses, and customers' order counts go back to 0.",
    keeps: "The menu, prices and promo codes themselves.",
    on: true,
  },
  {
    id: "TILL",
    label: "Shifts and cash drawer",
    clears: "Every shift with its opening and closing cash, cash in and cash out. An open shift is closed, so the cashier opens a new one.",
    keeps: "Staff and their PINs.",
    on: true,
  },
  {
    id: "STOCK",
    label: "Stock",
    clears: "Every stock item goes to 0, with all stock history (sales, wastage, counts) and every purchase.",
    keeps: "The stock items with their units, costs and low-stock levels, suppliers, and the recipes on the menu.",
    on: true,
  },
  {
    id: "MEALS",
    label: "Staff meals",
    clears: "Every staff meal recorded. Meal numbers start again at #1.",
    keeps: "",
    on: true,
  },
  {
    id: "EXPENSES",
    label: "Expenses",
    clears: "Every expense and bill payment (rent, salaries, electricity…).",
    keeps: "The monthly bill list, so this month's bills show as unpaid.",
    on: true,
  },
  {
    id: "REWARDS",
    label: "Customer points and stamps",
    clears: "Every customer's Hungry Points, stamp card stamps and free-item vouchers.",
    keeps: "Customer accounts, names, phone numbers and addresses.",
    on: true,
  },
  {
    id: "CUSTOMERS",
    label: "Customer accounts",
    clears: "Every customer who signed up on the website or was added at the till, with their addresses, points and stamps. They can sign up again with their phone number.",
    keeps: "",
    on: false,
  },
] as const;

export type FreshGroup = (typeof FRESH_GROUPS)[number]["id"];
