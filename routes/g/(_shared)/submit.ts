import { HttpError } from "fresh";
import type { Group } from "../../../lib/types.ts";
import type { ExpenseFields } from "../../../lib/split.ts";
import {
  isAllowed,
  NEEDS_DEVICE_COOKIE,
  runAction,
  type Surface,
} from "../../../lib/actions.ts";
import {
  canSettleTransfer,
  hashDevice,
  isHttpsRequest,
  makeDeviceCookieHeader,
  mintDeviceSecret,
  resolveActor,
} from "../../../lib/claim.ts";
import { formatAed, parseAed } from "../../../lib/money.ts";
import { computeBalances, settle } from "../../../lib/settle.ts";
import { fieldsFromForm } from "../../../components/billFields.ts";
import type { Tab } from "../../../components/TabBar.tsx";

/** Nothing was stored. */
export interface Rejection {
  status: number;
  error: string;
  back: Tab;
  /** Set for a bill, so the form comes back with what was typed. */
  bill?: { fields: ExpenseFields; expenseId?: string };
}

const PEOPLE_ACTIONS = new Set([
  "add-people",
  "add-person",
  "edit-person",
  "remove-person",
  "set-avatar",
  "release-claim",
]);

/**
 * One form post, for both links. Returns where to 303 to after a save, or why
 * there was none. `base` is "/g/<id>" or "/s/<token>".
 */
export async function submit(
  surface: Surface,
  group: Group,
  form: FormData,
  base: string,
  req: Request,
): Promise<{ location: string; setCookie?: string } | Rejection> {
  const action = String(form.get("action") ?? "");
  // Before any validation, so a refused action never hears why it was invalid.
  if (!isAllowed(surface, action)) throw new HttpError(403);

  let { actor, secret } = await resolveActor(req, group.id);
  let setCookie: string | undefined;
  if (!secret && NEEDS_DEVICE_COOKIE.has(action)) {
    secret = mintDeviceSecret();
    actor = { deviceHash: await hashDevice(group.id, secret) };
    setCookie = makeDeviceCookieHeader(secret, isHttpsRequest(req));
  }
  const returnTab = String(form.get("returnTab") ?? "");
  const back: Tab = action === "claim-person" || action === "unclaim-person"
    ? (returnTab === "balances" || returnTab === "receipts" ||
        returnTab === "people"
      ? returnTab
      : "balances")
    : PEOPLE_ACTIONS.has(action)
    ? "people"
    : "balances";
  const isBill = action === "add-expense" || action === "edit-expense";
  const reject = (error: string, status = 400): Rejection => ({
    status,
    error,
    back,
  });

  if (action === "settle") {
    if (
      !canSettleTransfer(
        surface,
        group,
        String(form.get("toPersonId") ?? ""),
        actor,
      )
    ) throw new HttpError(403);
    const typed = form.get("amountAed");
    if (typed !== null) {
      const fils = parseAed(String(typed));
      if (fils === null) return reject("Enter an amount like 45.50.");
      form.set("amountFils", String(fils));
    }
    const ids = group.people.map((p) => p.id);
    const owed = settle(
      computeBalances(ids, group.expenses, group.settlements),
    ).find((t) =>
      t.fromPersonId === form.get("fromPersonId") &&
      t.toPersonId === form.get("toPersonId")
    )?.amountFils;
    // Also stops a second tap from recording the same payment twice.
    if (owed === undefined) {
      return reject("That payment is not owed any more. Check the list again.");
    }
    // A slipped decimal point would otherwise flip who owes whom.
    if (Number(form.get("amountFils")) > owed) {
      return reject(`Only AED ${formatAed(owed)} is owed. Enter that or less.`);
    }
  }

  const result = await runAction(surface, group, form, actor);
  if (result.status === "forbidden") throw new HttpError(403);

  if (result.status === "invalid") {
    if (!isBill) return reject(result.error);
    const expenseId = action === "edit-expense"
      ? String(form.get("expenseId") ?? "")
      : undefined;
    if (expenseId && !group.expenses.some((e) => e.id === expenseId)) {
      return reject("That bill has been deleted.");
    }
    return {
      ...reject(result.error, 422),
      bill: {
        fields: fieldsFromForm(form, group.people.map((p) => p.id)),
        expenseId,
      },
    };
  }

  // "ok" without a marker means a bill or payment was not stored.
  if ((isBill || action === "settle") && !result.just) {
    return reject(
      isBill ? "That bill has been deleted." : "That payment was not recorded.",
    );
  }

  let location = `${base}?tab=${back}`;
  if (result.just) {
    location += `&just=${encodeURIComponent(result.just)}`;
    // Land on the new bill so its entrance is seen.
    if (isBill) location += `#${result.just.replace(":", "-")}`;
  }
  return { location, ...(setCookie ? { setCookie } : {}) };
}
