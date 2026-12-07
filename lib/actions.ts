import type { Group } from "./types.ts";
import {
  addExpense,
  addPeople,
  addPerson,
  addSettlement,
  removeExpense,
  removePerson,
  removeSettlement,
  setAvatar,
  updateExpense,
  updatePerson,
} from "./db.ts";
import { parseExpense } from "./split.ts";
import { isAvatarId } from "./avatars.ts";
import { looksLikeIban, normalizeIban } from "./iban.ts";

/**
 * Which surface a request arrived through.
 *
 * "owner" is the private /g/<id> link, "share" the /s/<token> one. The share
 * link is deliberately not read-only any more: people can log an expense they
 * paid for and pick a face. Everything destructive stays with the owner.
 */
export type Surface = "owner" | "share";

/**
 * The only actions a share-link visitor may perform.
 *
 * This is an allowlist, not a denylist: a new action added later is refused on
 * the share surface until someone deliberately adds it here. Getting that
 * default backwards is how a delete ends up reachable by anyone with the link.
 */
// set-avatar is cosmetic and reversible: it writes one preset id and nothing
// else on the person, so a link holder choosing faces is acceptable.
const SHARE_ALLOWED = new Set(["add-expense", "set-avatar"]);

export function isAllowed(surface: Surface, action: string): boolean {
  return surface === "owner" || SHARE_ALLOWED.has(action);
}

export type ActionResult =
  /** This surface may not perform the action: answer 403. */
  | { status: "forbidden" }
  /** Rejected input, nothing stored. Do not redirect as though it saved. */
  | { status: "invalid"; error: string }
  /**
   * Done, or nothing to do. `just` is set only when something was stored:
   * "bill:<expenseId>" or "paid:<fromPersonId>-<toPersonId>", for ?just=.
   */
  | { status: "ok"; just?: string };

/**
 * Applies one form submission to a group.
 *
 * Permission is decided here, on the server, from the route the request came
 * through, never from what the page chose to render.
 */
export async function runAction(
  surface: Surface,
  group: Group,
  form: FormData,
): Promise<ActionResult> {
  const action = String(form.get("action") ?? "");
  if (!isAllowed(surface, action)) return { status: "forbidden" };

  const id = group.id;

  if (action === "add-expense" || action === "edit-expense") {
    const field = (name: string) => String(form.get(name) ?? "");
    const expense = parseExpense(
      {
        description: field("description"),
        amount: field("amount"),
        paidBy: field("paidBy"),
        sharedBy: field("sharedBy"),
        splitMode: field("splitMode"),
        items: field("items"),
        weights: field("weights"),
        adjustments: field("adjustments"),
        category: field("category"),
      },
      group.people.map((p) => p.id),
    );
    // A string is a validation error: nothing is stored.
    if (typeof expense === "string") {
      return { status: "invalid", error: expense };
    }
    const saved = action === "add-expense"
      ? await addExpense(id, expense)
      : await updateExpense(id, field("expenseId"), expense) &&
        field("expenseId");
    return saved ? { status: "ok", just: `bill:${saved}` } : { status: "ok" };
  }

  if (action === "set-avatar") {
    const personId = String(form.get("personId") ?? "");
    const avatar = String(form.get("avatar") ?? "");
    if (!group.people.some((p) => p.id === personId)) {
      return { status: "invalid", error: "That person is not in this group." };
    }
    if (avatar !== "" && !isAvatarId(avatar)) {
      return { status: "invalid", error: "Unknown avatar." };
    }
    await setAvatar(id, personId, avatar === "" ? null : avatar);
    return { status: "ok" };
  }

  if (action === "add-people") {
    await addPeople(id, String(form.get("names") ?? ""));
    return { status: "ok" };
  }

  if (action === "add-person") {
    const name = String(form.get("personName") ?? "").trim();
    const rawIban = String(form.get("iban") ?? "").trim();
    const accountName = String(form.get("accountName") ?? "").trim();
    if (name !== "") {
      const iban = rawIban !== "" && looksLikeIban(rawIban)
        ? normalizeIban(rawIban)
        : null;
      await addPerson(
        id,
        name.slice(0, 40),
        iban,
        accountName === "" ? null : accountName.slice(0, 60),
      );
    }
    return { status: "ok" };
  }

  if (action === "edit-person") {
    const personId = String(form.get("personId") ?? "");
    const name = String(form.get("personName") ?? "").trim();
    const rawIban = String(form.get("iban") ?? "").trim();
    const accountName = String(form.get("accountName") ?? "").trim();

    if (group.people.some((p) => p.id === personId) && name !== "") {
      // An empty IBAN field clears a stored one; a malformed value leaves the
      // field untouched rather than silently wiping what was already there.
      const iban = rawIban === ""
        ? null
        : looksLikeIban(rawIban)
        ? normalizeIban(rawIban)
        : undefined;

      await updatePerson(id, personId, {
        name: name.slice(0, 40),
        accountName: accountName === "" ? null : accountName.slice(0, 60),
        ...(iban === undefined ? {} : { iban }),
      });
    }
    return { status: "ok" };
  }

  if (action === "remove-person") {
    await removePerson(id, String(form.get("personId") ?? ""));
    return { status: "ok" };
  }

  if (action === "remove-expense") {
    await removeExpense(id, String(form.get("expenseId") ?? ""));
    return { status: "ok" };
  }

  if (action === "settle") {
    const fromPersonId = String(form.get("fromPersonId") ?? "");
    const toPersonId = String(form.get("toPersonId") ?? "");
    const amountFils = Number(form.get("amountFils") ?? "");

    const known = new Set(group.people.map((p) => p.id));
    if (
      known.has(fromPersonId) &&
      known.has(toPersonId) &&
      fromPersonId !== toPersonId &&
      Number.isSafeInteger(amountFils) &&
      amountFils > 0
    ) {
      await addSettlement(id, { fromPersonId, toPersonId, amountFils });
      return { status: "ok", just: `paid:${fromPersonId}-${toPersonId}` };
    }
    return { status: "ok" };
  }

  if (action === "unsettle") {
    await removeSettlement(id, String(form.get("settlementId") ?? ""));
    return { status: "ok" };
  }

  // Unknown action from the owner: nothing to do, but not a permission failure.
  return { status: "ok" };
}

/**
 * runAction for callers that only care about permission: false means answer
 * 403. It hides validation errors, so routes that save bills use runAction.
 */
export async function applyAction(
  surface: Surface,
  group: Group,
  form: FormData,
): Promise<boolean> {
  return (await runAction(surface, group, form)).status !== "forbidden";
}
