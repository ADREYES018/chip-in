import { useState } from "preact/hooks";
import type { Adjustment, PersonRef, SplitMode } from "../lib/types.ts";
import { breakdown, type ExpenseFields, parseExpense } from "../lib/split.ts";
import { formatAed } from "../lib/money.ts";
import { CATEGORIES } from "../lib/categories.ts";
import { initials } from "../components/initials.ts";
import Avatar from "../components/Avatar.tsx";
import CategoryIcon from "../components/CategoryIcon.tsx";

const MODES: [SplitMode, string][] = [
  ["equal", "Equal"],
  ["items", "By item"],
  ["percent", "Percent"],
  ["shares", "Shares"],
  ["exact", "Exact"],
];

const EXTRAS: [Adjustment["kind"], string][] = [
  ["tax", "Tax"],
  ["service", "Service"],
  ["tip", "Tip"],
  ["discount", "Discount"],
];

interface Item {
  name: string;
  amount: string;
  sharedBy: string[];
}

interface Extra {
  kind: Adjustment["kind"];
  mode: Adjustment["mode"];
  value: string;
}

// aria-pressed is passed as a string: the server renders a boolean true as a
// bare attribute, which the [aria-pressed="true"] styles do not match.
const CHECK = <span class="check-badge" aria-hidden="true">✓</span>;

const typed = (e: Event) => (e.target as HTMLInputElement).value;

/**
 * Add or edit a bill. Takes PersonRef, not Person: these props are serialized
 * into the page HTML.
 */
export default function BillForm(
  { people, postTo, initial, expenseId, defaultPaidBy }: {
    people: PersonRef[];
    postTo: string;
    initial?: ExpenseFields;
    /** Set when editing: the whole bill is replaced on save. */
    expenseId?: string;
    defaultPaidBy?: string;
  },
) {
  const ids = people.map((p) => p.id);
  const short = initials(people);
  const startMode = (initial?.splitMode ?? "equal") as SplitMode;
  const blankItem = (): Item => ({ name: "", amount: "", sharedBy: ids });
  const face = (p: PersonRef, size: 32 | 40 = 40) => (
    <Avatar
      id={p.id}
      name={p.name}
      avatar={p.avatar}
      size={size}
      label={short[p.id]}
      decorative
    />
  );

  const [description, setDescription] = useState(initial?.description ?? "");
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [paidBy, setPaidBy] = useState(
    initial?.paidBy ||
      (defaultPaidBy && ids.includes(defaultPaidBy)
        ? defaultPaidBy
        : ids[0] ?? ""),
  );
  const [mode, setMode] = useState<SplitMode>(startMode);
  const [sharedBy, setSharedBy] = useState<string[]>(
    initial && startMode === "equal"
      ? initial.sharedBy.split(",").filter((id) => id)
      : ids,
  );
  const [items, setItems] = useState<Item[]>(() => {
    const saved: Item[] = JSON.parse(initial?.items || "[]");
    return saved.length > 0 ? saved : [blankItem()];
  });
  // Typed values are kept per mode, so switching back and forth loses nothing.
  const [weights, setWeights] = useState<
    Partial<Record<SplitMode, Record<string, string>>>
  >(() => initial?.weights ? { [startMode]: JSON.parse(initial.weights) } : {});
  const [extras, setExtras] = useState<Extra[]>(
    () => JSON.parse(initial?.adjustments || "[]"),
  );

  const weighted = mode === "percent" || mode === "shares" || mode === "exact";
  // Shares start at one each. Percent and exact start blank.
  const weightOf = (id: string) =>
    weights[mode]?.[id] ?? (mode === "shares" ? "1" : "");

  const fields: ExpenseFields = {
    description,
    amount: mode === "items" ? "" : amount,
    paidBy,
    sharedBy: (mode === "equal" ? sharedBy : ids).join(","),
    splitMode: mode,
    items: mode === "items"
      ? JSON.stringify(
        items.filter((i) => i.name.trim() !== "" || i.amount.trim() !== ""),
      )
      : "",
    weights: weighted
      ? JSON.stringify(
        Object.fromEntries(ids.map((id) => [id, weightOf(id)])),
      )
      : "",
    adjustments: JSON.stringify(extras),
    category,
  };

  const result = parseExpense(fields, ids);
  const error = typeof result === "string" ? result : null;
  // Totals show as soon as the numbers work, before the bill has a name.
  const preview = parseExpense({
    ...fields,
    description: description.trim() || "Bill",
    paidBy: paidBy || ids[0],
  }, ids);
  const shares = typeof preview === "string" ? [] : breakdown(preview, ids);
  const total = typeof preview === "string" ? null : preview.amountFils;

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((p) => p !== id) : [...list, id];
  const setItem = (n: number, patch: Partial<Item>) =>
    setItems(items.map((it, i) => i === n ? { ...it, ...patch } : it));
  const setExtra = (n: number, patch: Partial<Extra>) =>
    setExtras(extras.map((x, i) => i === n ? { ...x, ...patch } : x));

  return (
    <form
      method="post"
      action={postTo}
      class="flex flex-col gap-5"
      // The keyboard's Enter key must not save a half-typed bill.
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.target as Element).tagName === "INPUT") {
          e.preventDefault();
        }
      }}
    >
      <input
        type="hidden"
        name="action"
        value={expenseId ? "edit-expense" : "add-expense"}
      />
      {expenseId
        ? <input type="hidden" name="expenseId" value={expenseId} />
        : null}
      {([
        "amount",
        "sharedBy",
        "splitMode",
        "items",
        "weights",
        "adjustments",
        "category",
      ] as const).map((name) => (
        <input key={name} type="hidden" name={name} value={fields[name]} />
      ))}

      <div>
        <label class="label" for="description">What was it</label>
        <input
          id="description"
          name="description"
          class="input"
          placeholder="Dinner"
          value={description}
          maxLength={80}
          autoComplete="off"
          onInput={(e) => setDescription(typed(e))}
        />
      </div>

      {mode !== "items" && (
        <div>
          <label class="label" for="bill-amount">Amount (AED)</label>
          <input
            id="bill-amount"
            class="input mono !text-[24px] !font-extrabold"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            autoComplete="off"
            onInput={(e) => setAmount(typed(e))}
          />
        </div>
      )}

      <fieldset class="min-w-0">
        <legend class="label">Category</legend>
        <div class="grid grid-cols-4 gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              class={`chip min-w-0 flex-col justify-center gap-1 rounded-2xl px-1 text-[12px] capitalize ${
                category === c ? "chip-on" : "text-muted"
              }`}
              aria-pressed={category === c ? "true" : "false"}
              // Optional: tapping the picked one again clears it.
              onClick={() => setCategory(category === c ? "" : c)}
            >
              <CategoryIcon category={c} />
              {c}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset class="min-w-0">
        <legend class="label">Who paid</legend>
        <div class="grid grid-cols-4 gap-2">
          {people.map((p) => (
            <label key={p.id} class="tile min-w-0 px-1">
              <input
                type="radio"
                name="paidBy"
                value={p.id}
                class="sr-only"
                checked={paidBy === p.id}
                onChange={() => setPaidBy(p.id)}
              />
              {face(p)}
              <span class="w-full truncate text-center">{p.name}</span>
              {CHECK}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <span class="label">Split</span>
        <div class="seg" role="group" aria-label="How to split">
          {MODES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              class="seg-btn"
              aria-pressed={mode === value ? "true" : "false"}
              onClick={() => setMode(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "equal" && (
          <>
            <div class="mt-3 flex items-center justify-between">
              <span class="text-[13px] font-bold text-muted">
                {sharedBy.length} of {people.length} selected
              </span>
              <button
                type="button"
                class="btn btn-ghost min-h-[36px] px-2 text-[13px] !text-accent"
                onClick={() =>
                  setSharedBy(sharedBy.length === people.length ? [] : ids)}
              >
                {sharedBy.length === people.length ? "Clear all" : "Select all"}
              </button>
            </div>
            <div class="mt-3 grid grid-cols-4 gap-2">
              {people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  class="tile min-w-0 px-1"
                  aria-pressed={sharedBy.includes(p.id) ? "true" : "false"}
                  onClick={() => setSharedBy(toggle(sharedBy, p.id))}
                >
                  {face(p)}
                  <span class="w-full truncate text-center">{p.name}</span>
                  {CHECK}
                </button>
              ))}
            </div>
          </>
        )}

        {weighted && (
          <div class="mt-3 flex flex-col gap-2">
            {people.map((p) => (
              <label key={p.id} class="flex items-center gap-3">
                {face(p, 32)}
                <span class="min-w-0 flex-1 truncate text-[17px] font-bold">
                  {p.name}
                </span>
                <input
                  class="input mono !w-28 text-right"
                  inputMode={mode === "shares" ? "numeric" : "decimal"}
                  placeholder="0"
                  value={weightOf(p.id)}
                  autoComplete="off"
                  onInput={(e) =>
                    setWeights({
                      ...weights,
                      [mode]: { ...weights[mode], [p.id]: typed(e) },
                    })}
                />
                <span class="w-12 text-[13px] font-extrabold text-muted">
                  {mode === "percent"
                    ? "%"
                    : mode === "shares"
                    ? "shares"
                    : "AED"}
                </span>
              </label>
            ))}
          </div>
        )}

        {mode === "items" && (
          <div class="mt-3 flex flex-col gap-3">
            {items.map((item, n) => (
              <div key={n} class="card p-3">
                <div class="flex gap-2">
                  <input
                    class="input min-w-0 flex-1"
                    placeholder="Item"
                    aria-label={`Item ${n + 1} name`}
                    value={item.name}
                    maxLength={40}
                    autoComplete="off"
                    onInput={(e) => setItem(n, { name: typed(e) })}
                  />
                  <input
                    class="input mono !w-24 text-right"
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-label={`Item ${n + 1} price`}
                    value={item.amount}
                    autoComplete="off"
                    onInput={(e) => setItem(n, { amount: typed(e) })}
                  />
                </div>
                <div class="mt-2 flex flex-wrap items-center gap-2">
                  {people.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      class={`relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 focus-visible:outline-2 focus-visible:outline-accent ${
                        item.sharedBy.includes(p.id)
                          ? "border-green"
                          : "border-transparent opacity-45"
                      }`}
                      aria-pressed={item.sharedBy.includes(p.id)
                        ? "true"
                        : "false"}
                      aria-label={p.name}
                      title={p.name}
                      onClick={() =>
                        setItem(n, { sharedBy: toggle(item.sharedBy, p.id) })}
                    >
                      {face(p, 32)}
                      {item.sharedBy.includes(p.id) && (
                        <span
                          class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-green text-[11px] font-extrabold text-on-green"
                          aria-hidden="true"
                        >
                          ✓
                        </span>
                      )}
                    </button>
                  ))}
                  {items.length > 1 && (
                    <button
                      type="button"
                      class="btn btn-ghost ml-auto"
                      aria-label={`Remove item ${n + 1}`}
                      onClick={() => setItems(items.filter((_, i) => i !== n))}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
            <button
              type="button"
              class="btn btn-secondary"
              onClick={() => setItems([...items, blankItem()])}
            >
              + Add item
            </button>
          </div>
        )}
      </div>

      <div>
        <span class="label">Extras</span>
        <div class="flex flex-col gap-2">
          {extras.map((x, n) => {
            const label = EXTRAS.find(([kind]) => kind === x.kind)![1];
            return (
              <div key={x.kind} class="flex items-center gap-2">
                <span class="w-[68px] shrink-0 text-[15px] font-bold">
                  {label}
                </span>
                <input
                  class="input mono min-w-0 flex-1 text-right"
                  inputMode="decimal"
                  placeholder="0"
                  aria-label={label}
                  value={x.value}
                  autoComplete="off"
                  onInput={(e) => setExtra(n, { value: typed(e) })}
                />
                <div class="seg shrink-0" role="group">
                  {(["percent", "amount"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      class="seg-btn"
                      aria-pressed={x.mode === m ? "true" : "false"}
                      onClick={() => setExtra(n, { mode: m })}
                    >
                      {m === "percent" ? "%" : "AED"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  class="icon-btn shrink-0"
                  aria-label={`Remove ${label}`}
                  onClick={() => setExtras(extras.filter((_, i) => i !== n))}
                >
                  ×
                </button>
              </div>
            );
          })}
          <div class="flex flex-wrap gap-2">
            {EXTRAS.filter(([kind]) => !extras.some((x) => x.kind === kind))
              .map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  class="chip"
                  onClick={() =>
                    setExtras([...extras, {
                      kind,
                      // A discount is usually a figure off, the rest a rate.
                      mode: kind === "discount" ? "amount" : "percent",
                      value: "",
                    }])}
                >
                  + {label}
                </button>
              ))}
          </div>
        </div>
      </div>

      {shares.length > 0 && (
        <div class="card p-4">
          <span class="label">Each person</span>
          <div class="flex flex-col gap-1">
            {people.map((p) => {
              const share = shares.find((s) => s.personId === p.id);
              return share
                ? (
                  <div
                    key={p.id}
                    class="flex items-center gap-3 text-[15px] font-bold"
                  >
                    {face(p, 32)}
                    <span class="min-w-0 flex-1 truncate">{p.name}</span>
                    <span class="mono shrink-0">
                      {formatAed(share.totalFils)}
                    </span>
                  </div>
                )
                : null;
            })}
          </div>
        </div>
      )}

      <div class="save-bar">
        <p
          role="status"
          class="mb-2 text-[13px] font-bold text-muted empty:hidden"
        >
          {error}
        </p>
        <button
          type="submit"
          class="btn btn-primary w-full"
          disabled={error !== null}
        >
          Save{total === null ? "" : ` · AED ${formatAed(total)}`}
        </button>
      </div>
    </form>
  );
}
