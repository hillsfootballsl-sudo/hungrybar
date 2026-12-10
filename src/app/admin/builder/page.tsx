import { FormDialog } from "@/components/admin/FormDialog";
import { ToppingMatrix } from "@/components/admin/ToppingMatrix";
import { Card, lkr, PageHeader, Table } from "@/components/admin/ui";
import { saveBuildOption, saveCrust, saveSize } from "@/lib/actions/admin";
import { BUILDER_NAME, BUILDER_TYPES, groupsOf } from "@/lib/build";
import { db } from "@/lib/db";

export const metadata = { title: "Builders & recipes" };

/** Pictures the live builders can draw for a choice */
const VISUALS = [
  "watermelon", "papaya", "pineapple", "mango", "avocado", "passion", "strawberry", "lime", "mint", "soda",
  "sugar0", "sugar1", "sugar2", "sugar3", "ice0", "ice1", "ice2", "toasted", "soft", "mayo", "tomato_sauce",
  "chicken", "beef", "pepperoni", "sausage", "prawn", "cheese", "paneer", "onion", "pepper_green", "pepper_red",
  "capsicum", "mushroom", "olive", "jalapeno", "tomato", "corn", "basil", "chilli",
];

export default async function BuilderAdmin() {
  const [sizes, crusts, toppings, ings, options] = await Promise.all([
    db.pizzaSize.findMany({ orderBy: { sortOrder: "asc" }, include: { box: true } }),
    db.crust.findMany({ orderBy: { sortOrder: "asc" }, include: { dough: true } }),
    db.topping.findMany({ orderBy: [{ group: "asc" }, { sortOrder: "asc" }], include: { sizes: true } }),
    db.ingredient.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, isPackaging: true, category: true, unit: true } }),
    db.buildOption.findMany({ orderBy: [{ builder: "asc" }, { sortOrder: "asc" }], include: { ingredient: { select: { name: true, unit: true } } } }),
  ]);
  const optionFields = (type: (typeof BUILDER_TYPES)[number]) => [
    { name: "group", label: "Step", type: "select" as const, options: groupsOf(type).map((g) => ({ value: g.key, label: `${g.label} (${g.mode === "ONE" ? "pick one" : g.mode === "SHARE" ? "share the glass" : "add portions"})` })), half: true },
    { name: "name", label: "Name", type: "text" as const, half: true },
    { name: "visual", label: "Picture", type: "select" as const, options: VISUALS.map((v) => ({ value: v, label: v.replace(/_/g, " ") })), half: true },
    { name: "ingredientId", label: "Stock item used", type: "select" as const, options: [{ value: "", label: "— none (no stock) —" }, ...ings.filter((i) => !i.isPackaging).map((i) => ({ value: i.id, label: `${i.name} (${i.unit})` }))], half: true },
    { name: "quantity", label: type === "JUICE" ? "Amount per portion (fruits: a full glass)" : "Amount per portion", type: "number" as const, half: true, hint: "In the stock item's unit (g, ml, pcs)" },
    { name: "price", label: type === "JUICE" ? "Price per portion (fruits: full-glass difference)" : "Price per portion (Rs)", type: "number" as const, half: true, hint: "Fruits: + or − on the glass price. Mixed fruits share it" },
    { name: "maxPortions", label: "Most portions", type: "number" as const, half: true },
    { name: "sortOrder", label: "Order", type: "number" as const, half: true },
    { name: "isDefault", label: "Starting choice (pick-one steps)", type: "checkbox" as const, half: true },
    { name: "isVeg", label: "Vegetarian", type: "checkbox" as const, half: true },
    { name: "active", label: "Active", type: "checkbox" as const },
  ];
  const boxOpts = [{ value: "", label: "— none —" }, ...ings.filter((i) => i.isPackaging).map((i) => ({ value: i.id, label: i.name }))];
  const doughOpts = [{ value: "", label: "— none —" }, ...ings.filter((i) => !i.isPackaging).map((i) => ({ value: i.id, label: i.name }))];
  const sizeFields = [
    { name: "name", label: "Name", type: "text" as const, half: true },
    { name: "short", label: "Short code (POS)", type: "text" as const, half: true },
    { name: "persons", label: "Serves", type: "number" as const, half: true },
    { name: "shape", label: "Shape", type: "select" as const, options: [{ value: "ROUND", label: "Round" }, { value: "RECT", label: "Rectangle (Detroit)" }], half: true },
    { name: "doughGrams", label: "Dough (g)", type: "number" as const, half: true },
    { name: "basePrice", label: "Custom builder base price", type: "number" as const, half: true, hint: "Plain base before sauce/cheese/toppings" },
    { name: "royalty", label: "Royalty per pizza (Rs)", type: "number" as const, half: true },
    { name: "charity", label: "Charity per pizza (Rs)", type: "number" as const, half: true },
    { name: "boxId", label: "Box", type: "select" as const, options: boxOpts },
    { name: "sortOrder", label: "Order", type: "number" as const, half: true },
    { name: "inBuilder", label: "Offer in Build-your-own", type: "checkbox" as const, half: true },
    { name: "active", label: "Active", type: "checkbox" as const },
  ];
  const crustFields = [
    { name: "name", label: "Name", type: "text" as const },
    { name: "description", label: "Description", type: "text" as const },
    { name: "extraPrice", label: "Extra price (Rs)", type: "number" as const, half: true },
    { name: "doughFactor", label: "Dough multiplier", type: "number" as const, half: true, hint: "1 = full dough, 0.8 = 20% less" },
    { name: "doughId", label: "Dough stock item", type: "select" as const, options: doughOpts },
    { name: "sortOrder", label: "Order", type: "number" as const, half: true },
    { name: "active", label: "Active", type: "checkbox" as const, half: true },
  ];
  return (
    <div>
      <PageHeader title="Builders & recipes" sub="These amounts drive automatic stock deduction and food cost for everything sold: preset or custom pizzas, juices, mini subs and sandwiches." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Sizes" actions={<FormDialog trigger="+ Size" triggerClass="btn-ghost btn-sm" title="New size" action={saveSize} initial={{ shape: "ROUND", persons: 1, sortOrder: 10, inBuilder: true, active: true, boxId: "" }} fields={sizeFields} />}>
          <Table head={["Size", "Dough", "Base price", "Royalty", "Charity", "Box", ""]}>
            {sizes.map((s) => (
              <tr key={s.id} className={s.active ? "" : "opacity-50"}>
                <td className="font-bold">{s.name} <span className="text-xs text-char-400">{s.short}{s.shape === "RECT" ? " · rect" : ""}</span></td>
                <td>{s.doughGrams}g</td>
                <td>{lkr(s.basePrice)}</td>
                <td>{lkr(s.royalty)}</td>
                <td>{lkr(s.charity)}</td>
                <td className="text-xs">{s.box?.name ?? "—"}</td>
                <td><FormDialog trigger="Edit" triggerClass="btn-ghost btn-sm" title={`Edit ${s.name}`} action={saveSize} initial={{ ...s, boxId: s.boxId ?? "" }} fields={sizeFields} /></td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title="Bases / crusts" actions={<FormDialog trigger="+ Base" triggerClass="btn-ghost btn-sm" title="New base" action={saveCrust} initial={{ extraPrice: 0, doughFactor: 1, sortOrder: 10, active: true, doughId: crusts[0]?.doughId ?? "" }} fields={crustFields} />}>
          <Table head={["Base", "Extra", "Dough", ""]}>
            {crusts.map((c) => (
              <tr key={c.id} className={c.active ? "" : "opacity-50"}>
                <td><p className="font-bold">{c.name}</p><p className="text-xs text-char-400">{c.description}</p></td>
                <td>{c.extraPrice ? lkr(c.extraPrice) : "free"}</td>
                <td className="text-xs">{c.dough?.name ?? "—"} × {c.doughFactor}</td>
                <td><FormDialog trigger="Edit" triggerClass="btn-ghost btn-sm" title={`Edit ${c.name}`} action={saveCrust} initial={{ ...c, description: c.description ?? "", doughId: c.doughId ?? "" }} fields={crustFields} /></td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
      <Card title="Toppings — grams & price per portion, per size" className="mt-4">
        <ToppingMatrix
          sizes={sizes.map((s) => ({ id: s.id, short: s.short, name: s.name }))}
          ingredients={ings}
          toppings={toppings.map((t) => ({ id: t.id, name: t.name, group: t.group, visual: t.visual, ingredientId: t.ingredientId ?? "", maxPortions: t.maxPortions, unitLabel: t.unitLabel, isVeg: t.isVeg, active: t.active, sortOrder: t.sortOrder, sizes: Object.fromEntries(t.sizes.map((x) => [x.sizeId, { grams: x.grams, price: x.price }])) }))}
        />
      </Card>
      {BUILDER_TYPES.map((type) => {
        const rows = options.filter((o) => o.builder === type);
        return (
          <Card
            key={type}
            title={`${BUILDER_NAME[type]} builder: choices`}
            className="mt-4"
            actions={<FormDialog trigger="+ Choice" triggerClass="btn-ghost btn-sm" title={`New ${BUILDER_NAME[type].toLowerCase()} choice`} action={saveBuildOption} extra={{ builder: type }} initial={{ group: groupsOf(type)[0].key, visual: VISUALS[0], ingredientId: "", quantity: 0, price: 0, maxPortions: 2, sortOrder: 50, isDefault: false, isVeg: true, active: true }} fields={optionFields(type)} />}
          >
            <p className="mb-2 text-sm text-char-500">
              {type === "JUICE"
                ? "A glass is Rs on the item plus the fruit difference. Up to 3 fruits share one glass: each uses its share of the amount, and the price is the average of their differences."
                : "Each portion adds its amount and price. Items on the menu come with what their recipe has; customers can take things out or add more."}
            </p>
            <Table head={["Step", "Choice", "Stock used", "Price", "Max", "", ""]}>
              {groupsOf(type).flatMap((g) =>
                rows
                  .filter((o) => o.group === g.key)
                  .map((o) => (
                    <tr key={o.id} className={o.active ? "" : "opacity-50"}>
                      <td className="text-xs font-bold uppercase text-char-500">{g.label}</td>
                      <td className="font-bold">
                        {o.name}
                        {o.isDefault && <span className="ml-1.5 rounded bg-basil/10 px-1.5 text-[11px] font-bold text-basil">start</span>}
                        {!o.isVeg && <span className="ml-1.5 rounded bg-tomato/10 px-1.5 text-[11px] font-bold text-tomato">non-veg</span>}
                      </td>
                      <td className="text-xs">{o.ingredient ? `${o.ingredient.name} · ${o.quantity} ${o.ingredient.unit}` : "—"}</td>
                      <td>{o.price ? `${o.price > 0 ? "+" : "−"}${lkr(Math.abs(o.price))}` : "free"}</td>
                      <td>{g.mode === "ONE" ? "1" : o.maxPortions}</td>
                      <td className="text-xs text-char-400">{o.visual}</td>
                      <td>
                        <FormDialog trigger="Edit" triggerClass="btn-ghost btn-sm" title={`Edit ${o.name}`} action={saveBuildOption} extra={{ builder: type }} initial={{ ...o, ingredientId: o.ingredientId ?? "" }} fields={optionFields(type)} />
                      </td>
                    </tr>
                  )),
              )}
            </Table>
          </Card>
        );
      })}
    </div>
  );
}
