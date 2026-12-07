import type { Group, Surface } from "./types.ts";
export type { Surface } from "./types.ts";
import type { Actor } from "./claim.ts";
import {
  canClaimPerson,
  canEditExpense,
  canSettleTransfer,
  canUnsettle,
  safeEqual,
} from "./claim.ts";
import { parseExpense } from "./split.ts";
import { isAvatarId } from "./avatars.ts";
import { looksLikeIban, normalizeIban } from "./iban.ts";

/**
 * Which surface a request arrived through.
 *
 * "owner" is the private /g/<id> link, "share" the /s/<token> one. The share
 * link allows visitors to manage their own bills and settle payments due to
 * their claimed person. Person management remains owner-only.
 */
/**
 * The only actions a share-link visitor may perform.
 *
 * This is an allowlist, not a denylist: a new action added later is refused on
 * the share surface until someone deliberately adds it here. Getting that
 * default backwards is how a delete ends up reachable by anyone with the link.
 */
const SHARE_ALLOWED = new Set([
  "add-expense",
  "edit-expense",
  "remove-expense",
  "settle",
  "unsettle",
  "set-avatar",
  "claim-person",
  "unclaim-person",
]);

export const NEEDS_DEVICE_COOKIE: ReadonlySet<string> = new Set([
  "add-expense",
  "claim-person",
]);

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
   * "bill:<expenseId>" or "paid:<settlementId>", for ?just=.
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
  actor: Actor = { deviceHash: null },
): Promise<ActionResult> {
  const action = String(form.get("action") ?? "");
  if (!isAllowed(surface, action)) return { status: "forbidden" };

  const {
    addExpense,
    addPeople,
    addPerson,
    addSettlement,
    claimPerson,
    releaseClaim,
    removeExpense,
    removePerson,
    removeSettlement,
    setAvatar,
    setCustomAvatar,
    unclaimPerson,
    updateExpense,
    updatePerson,
  } = await import("./db.ts");
  const id = group.id;

  if (action === "edit-expense" && surface === "share") {
    const existing = group.expenses.find((e) =>
      e.id === String(form.get("expenseId") ?? "")
    );
    if (!existing || !canEditExpense("share", existing, actor)) {
      return { status: "forbidden" };
    }
  }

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
      ? await addExpense(id, expense, actor.deviceHash ?? undefined)
      : await updateExpense(id, field("expenseId"), expense) &&
        field("expenseId");
    return saved ? { status: "ok", just: `bill:${saved}` } : { status: "ok" };
  }

  if (action === "set-avatar") {
    const personId = String(form.get("personId") ?? "");
    const avatar = String(form.get("avatar") ?? "");
    const avatarData = String(form.get("avatarData") ?? "");
    if (!group.people.some((p) => p.id === personId)) {
      return { status: "invalid", error: "That person is not in this group." };
    }
    if (avatarData) {
      const match = /^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/
        .exec(avatarData);
      if (!match) {
        return { status: "invalid", error: "Unsupported photo format." };
      }
      const bin = atob(match[2]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const saved = await setCustomAvatar(id, personId, match[1], bytes);
      if (!saved) {
        return {
          status: "invalid",
          error: "Photo is too large. Pick a smaller image.",
        };
      }
      return { status: "ok" };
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
    const expenseId = String(form.get("expenseId") ?? "");
    if (surface === "share") {
      const existing = group.expenses.find((e) => e.id === expenseId);
      if (!existing || !canEditExpense("share", existing, actor)) {
        return { status: "forbidden" };
      }
    }
    await removeExpense(id, expenseId);
    return { status: "ok" };
  }

  if (action === "settle") {
    const fromPersonId = String(form.get("fromPersonId") ?? "");
    const toPersonId = String(form.get("toPersonId") ?? "");
    const amountFils = Number(form.get("amountFils") ?? "");
    if (!canSettleTransfer(surface, group, toPersonId, actor)) {
      return { status: "forbidden" };
    }

    const known = new Set(group.people.map((p) => p.id));
    if (
      known.has(fromPersonId) &&
      known.has(toPersonId) &&
      fromPersonId !== toPersonId &&
      Number.isSafeInteger(amountFils) &&
      amountFils > 0
    ) {
      const settlementId = await addSettlement(id, {
        fromPersonId,
        toPersonId,
        amountFils,
      });
      return settlementId
        ? { status: "ok", just: `paid:${settlementId}` }
        : { status: "ok" };
    }
    return { status: "ok" };
  }

  if (action === "unsettle") {
    const settlementId = String(form.get("settlementId") ?? "");
    if (surface === "share") {
      const existing = group.settlements.find((s) => s.id === settlementId);
      if (!existing || !canUnsettle("share", group, existing, actor)) {
        return { status: "forbidden" };
      }
    }
    await removeSettlement(id, settlementId);
    return { status: "ok" };
  }

  if (action === "claim-person") {
    const personId = String(form.get("personId") ?? "");
    if (!actor.deviceHash) return { status: "forbidden" };
    const person = group.people.find((p) => p.id === personId);
    if (!person) {
      return { status: "invalid", error: "That person is not in this group." };
    }
    if (!canClaimPerson(surface, person, actor)) return { status: "forbidden" };
    const claimed = await claimPerson(
      id,
      personId,
      actor.deviceHash,
      surface === "owner",
    );
    if (!claimed) return { status: "forbidden" };
    return { status: "ok" };
  }

  if (action === "unclaim-person") {
    const personId = String(form.get("personId") ?? "");
    if (!actor.deviceHash) return { status: "forbidden" };
    const person = group.people.find((p) => p.id === personId);
    if (
      surface === "share" &&
      (!person || !safeEqual(person.claimHash, actor.deviceHash))
    ) return { status: "forbidden" };
    await unclaimPerson(id, personId, actor.deviceHash);
    return { status: "ok" };
  }

  if (action === "release-claim") {
    await releaseClaim(id, String(form.get("personId") ?? ""));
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
  actor: Actor = { deviceHash: null },
): Promise<boolean> {
  return (await runAction(surface, group, form, actor)).status !== "forbidden";
}
