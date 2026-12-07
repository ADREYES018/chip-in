# Chip In

Split a bill across a group, track who front-paid what, and get the shortest
list of payments that settles everyone up.

- **Live:** https://chip-in--main.adreyes018.deno.net
- **Status:** Active — v1 deployed to Deno Deploy 2026-08-23.
- **Target:** No fixed date. Side project.

## Why It Matters

Adriel front-pays for group things and works out who owes what by hand. This
does the arithmetic and puts each payee's IBAN one tap away from the person who
owes them.

Not tied to a top-three priority. Deliberately small.

## How It Works

1. Create a group at `/`. You land on a private link — bookmark it, there is no
   other way back.
2. Add people. Pick a preset face for each person. On the private People tab,
   tap anyone to edit their name, face, IBAN, or account name later.
3. Log expenses: what it was, how much, who paid, who it splits across.
4. "Who owes who" nets everything down. Three people with three separate payers
   settle in two transfers, not six.
5. `Share` gives a separate link to send the group. Link holders can see
   balances, copy IBANs, add bills they paid for, and change faces. They cannot
   edit people's names or bank details, remove people, or delete bills.

## Access Model

No accounts, no passwords. Two unguessable 128-bit links per group:

- `/g/<id>` — full access. Private. Anyone holding it can change or delete
  anything.
- `/s/<token>` — view, copy IBANs, and add an expense. Safe to send.

|                                 | owner `/g/<id>` | share `/s/<token>` |
| ------------------------------- | --------------- | ------------------ |
| View balances, copy IBAN        | yes             | yes                |
| Add bill                        | yes             | yes                |
| Choose or clear a person's face | yes             | yes                |
| Rename people or edit bank info | yes             | no                 |
| Add / remove people             | yes             | no                 |
| Delete bill                     | yes             | no                 |

Enforced in the POST handler from the route the request arrived on, never by
hiding buttons. The allowlist in `lib/actions.ts` fails closed: an action added
later is refused on the share surface until it is deliberately permitted.

Accepted trade: a share-link holder can add a junk expense. For a group of
friends that is noise, and the owner can delete it.

Both carry `X-Robots-Tag: noindex`. The trade is deliberate: a personal utility
for a handful of friends does not warrant an auth system, but the edit link is a
credential, so treat it like one.

## IBANs

Stored as typed, displayed masked (`AE07 •••• 3456`), revealed only on tap.

The full number is deliberately **not** part of the page payload — island props
get serialized into the initial HTML, so passing one through publishes it. It is
fetched from `/api/<key>/iban?person=<id>` only when someone taps copy.

This bug has appeared twice: first on the reveal component, then again when the
share view gained an add-expense form holding the full `Person[]`. `PersonRef`
in `lib/types.ts` is the safe subset to hand an island, and `lib/leak.test.ts`
fails the build if either mistake returns.

Not encrypted at rest, and that is on purpose. An IBAN is printed on invoices;
knowing one lets someone send money, not withdraw it. Encrypting a value the app
must decrypt to display buys nothing when the key sits beside the data. The real
control is who holds the link.

## Money

Integer fils (AED minor units) everywhere, never floats. Split equally, by item,
percent, shares or exact amounts, plus tax, service, tip and discount
(`lib/split.ts`). Uneven division gives the remainder to the payer, so the
person who fronted the cash is never quietly short-changed.

## Stack

Deno Fresh 2 + Preact islands + Tailwind v4, on Deno KV. Same stack as
`../topmed-leave/`. Targets Deno Deploy.

```bash
deno task check   # fmt + lint + typecheck
deno test -A
deno task dev     # localhost:5173
```

`lib/settle.ts` carries the load-bearing logic and the bulk of the tests.

## Settling up

A settlement is recorded, never applied as a deletion. Expenses stay true to
what was spent and settling is a separate fact layered on top, so the history
stays honest and a mis-tap is undoable. `computeBalances` treats a settlement as
exactly equivalent to a transfer, which is why settling every outstanding
payment lands every balance on zero.

## Finding your groups again

There are no accounts, so a group link is the only way back in. Opening one
records it in `localStorage`, and the home page lists what this device has seen.
That list never leaves the browser: on a different device, the link is still the
only way in.

## Layout

Bills, Receipts and People tabs. Bills shows who pays who, then every bill, with
one Add bill button. Receipts gives each person an itemised share to copy into
chat. On the share link, People only picks faces.

## Design

Soft, phone-first cards, pastel friend tiles, preset faces, and ticket-style
receipts. The 96 faces live at `/avatars/01.jpg` through `/avatars/96.jpg`.
People without a picked face show initials. Faces are presets only: there is no
upload or face builder.

Light, Dark, and System themes are available. System is the default. Theme
colors come from `assets/styles.css`; components should use its canvas, surface,
raised, text, muted, border, green, coral, header, cream, and tile color
utilities instead of adding page-specific colors.

## Key Dates

- 2026-08-23 — project opened, v1 built and verified locally

## Not Built

Considered and deliberately left out, roughly by how much they would add.

### Partial settlement from the UI

The maths already handles it — `computeBalances` accepts any settlement amount —
but `Mark as paid` only offers the full outstanding sum.

### Going international

Two separate problems, worth not conflating.

**Payment details, not "IBAN".** IBAN is regional (Europe, Middle East, parts of
Africa). It is meaningless in the US and wrong across most of Asia. More to the
point, half of what people actually use is not a bank account at all:

| Region      | What people use                           |
| ----------- | ----------------------------------------- |
| UAE, Europe | IBAN                                      |
| UK          | Sort code + account number                |
| US          | Routing + account, Zelle, Venmo, Cash App |
| Philippines | GCash, Maya, bank account                 |
| India       | UPI ID (`name@bank`)                      |
| Brazil      | Pix key (phone, email, or CPF)            |
| Singapore   | PayNow (phone or NRIC)                    |
| Australia   | PayID, or BSB + account                   |

A field named `iban` cannot honestly hold a GCash number. The fix is to stop
modelling a bank account and model a payment method:

```ts
interface PaymentMethod {
  label: string; // "GCash", "IBAN", "PayPal" — whatever the person calls it
  value: string;
}
// Person gains: methods: PaymentMethod[]
```

Free-text label and value, a copy button per row. No per-country validation and
no format table to maintain, so it works in countries nobody thought about.
`looksLikeIban` in `lib/iban.ts` would be dropped; it was always deliberately
loose.

**Multi-currency is a maths problem, not a formatting one.** Printing `$`
instead of `AED` is trivial. Summing 100 USD and 100 AED into one balance is not
meaningful, and `computeBalances` sums plain integers.

Three levels, ascending cost:

1. **Currency per group.** Each group picks one at creation. The maths never
   changes, because within a group everything is one unit. Roughly 90% of the
   value for a fraction of the work — the recommended starting point.
2. **Currency per expense, settled in the group's currency.** Store the original
   amount _and_ the converted amount, with the rate frozen at entry. Freezing
   matters: a live rate makes old balances drift silently.
3. **Full multi-currency balances.** Everyone owes everyone in several
   currencies at once. Genuinely hard, and not worth it here.

One thing to protect in the meantime: `amountFils` is named for a specific
currency. Going international turns it into `amountMinor` plus a `currency`
field, and renaming a stored field once there is real data in it is the annoying
part.

### Other

- Recurring expenses, receipt scanning, payment links, friends picking their own
  items, live paid status.
- Deployment. Runs locally; Deno Deploy is the intended target.
