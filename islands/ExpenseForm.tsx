import { useState } from "preact/hooks";
import type { PersonRef } from "../lib/types.ts";
import { parseAed } from "../lib/money.ts";

/**
 * Takes PersonRef, not Person, deliberately: these props are serialized into
 * the page HTML, and the form has no use for anyone's IBAN.
 */
export default function ExpenseForm({ people }: { people: PersonRef[] }) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState(people[0]?.id ?? "");
  const [sharedBy, setSharedBy] = useState<string[]>(people.map((p) => p.id));

  const amountValid = parseAed(amount) !== null;
  const canSubmit = description.trim() !== "" &&
    amountValid &&
    paidBy !== "" &&
    sharedBy.length > 0;

  function toggleShared(id: string) {
    setSharedBy((current) =>
      current.includes(id) ? current.filter((p) => p !== id) : [...current, id]
    );
  }

  const allSelected = sharedBy.length === people.length;

  return (
    <form method="post" class="flex flex-col gap-4">
      <input type="hidden" name="action" value="add-expense" />
      <input type="hidden" name="sharedBy" value={sharedBy.join(",")} />

      <div>
        <label class="label" for="description">What was it</label>
        <input
          id="description"
          name="description"
          class="input"
          placeholder="Dinner"
          value={description}
          maxLength={80}
          onInput={(e) => setDescription((e.target as HTMLInputElement).value)}
        />
      </div>

      <div>
        <label class="label" for="amount">Amount (AED)</label>
        <input
          id="amount"
          name="amount"
          class="input mono"
          inputMode="decimal"
          placeholder="0.00"
          value={amount}
          onInput={(e) => setAmount((e.target as HTMLInputElement).value)}
        />
        {amount !== "" && !amountValid
          ? (
            <p class="mt-1 text-[13px] font-bold text-negative">
              Enter an amount like 45.50
            </p>
          )
          : null}
      </div>

      <div>
        <span class="label">Who paid</span>
        <div class="flex flex-wrap gap-2">
          {people.map((p) => (
            <label
              key={p.id}
              class={`chip ${paidBy === p.id ? "chip-on" : ""}`}
            >
              <input
                type="radio"
                name="paidBy"
                value={p.id}
                class="sr-only"
                checked={paidBy === p.id}
                onChange={() => setPaidBy(p.id)}
              />
              {p.name}
            </label>
          ))}
        </div>
      </div>

      <div>
        <div class="flex items-center justify-between">
          <span class="label">Split between</span>
          <button
            type="button"
            class="btn btn-ghost !text-[11px]"
            onClick={() =>
              setSharedBy(allSelected ? [] : people.map((p) => p.id))}
          >
            {allSelected ? "Clear" : "Everyone"}
          </button>
        </div>
        <div class="flex flex-wrap gap-2">
          {people.map((p) => (
            <button
              key={p.id}
              type="button"
              class={`chip ${sharedBy.includes(p.id) ? "chip-on" : ""}`}
              onClick={() => toggleShared(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
        {sharedBy.length === 0
          ? (
            <p class="mt-1 text-[13px] font-bold text-negative">
              Pick at least one person
            </p>
          )
          : null}
      </div>

      <button type="submit" class="btn btn-primary" disabled={!canSubmit}>
        Add expense
      </button>
    </form>
  );
}
