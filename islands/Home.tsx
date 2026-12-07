import { useEffect, useRef, useState } from "preact/hooks";
import type { GroupSummary } from "../routes/api/summary.ts";
import { formatAed } from "../lib/money.ts";
import { parseNames } from "../lib/names.ts";

const GROUPS_KEY = "chip-in.groups";
const CREWS_KEY = "chip-in.crews";
const meKey = (id: string) => `chip-in.me.${id}`;
const CREW_LIMIT = 6;

interface Remembered {
  id: string;
  name: string;
}

// Storage can be blocked (private browsing). The page still works without it.
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readList<T>(key: string): T[] {
  try {
    const value = JSON.parse(read(key) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Nothing to do.
  }
}

function crewLabel(crew: string[]): string {
  const shown = crew.slice(0, 3).join(", ");
  return crew.length > 3 ? `${shown} +${crew.length - 3}` : shown;
}

function Hero({ summaries }: { summaries: GroupSummary[] }) {
  const mine = summaries.flatMap((g) => g.mineFils ?? []);
  if (mine.length === 0) return null;

  const owed = mine.filter((n) => n > 0).reduce((a, b) => a + b, 0);
  const owe = -mine.filter((n) => n < 0).reduce((a, b) => a + b, 0);
  const net = owed - owe;
  const tone = net > 0
    ? "border-positive bg-positive-soft"
    : net < 0
    ? "border-negative bg-negative-soft"
    : "border-border bg-surface";

  return (
    <section class={`rounded-chip border-2 p-5 ${tone}`} aria-live="polite">
      <h2 class="text-[17px]">
        {net > 0 ? "You're owed" : net < 0 ? "You owe" : "You're all square"}
      </h2>
      {net !== 0 && (
        <p class="mono mt-1 text-[44px] font-extrabold leading-none tracking-tight break-all">
          AED {formatAed(Math.abs(net))}
        </p>
      )}
      <p class="mono mt-3 text-[13px] font-bold">
        {owed > 0 && owe > 0
          ? `Owed to you ${formatAed(owed)}, you owe ${formatAed(owe)}`
          : `Across ${mine.length} ${mine.length === 1 ? "group" : "groups"}`}
      </p>
    </section>
  );
}

function Mine({ fils }: { fils: number }) {
  const tone = fils > 0
    ? "bg-positive-soft"
    : fils < 0
    ? "bg-negative-soft"
    : "bg-canvas text-muted";
  return (
    <span
      class={`mono shrink-0 rounded-chip px-2.5 py-1 text-[13px] font-extrabold ${tone}`}
    >
      {fils > 0
        ? `Owed ${formatAed(fils)}`
        : fils < 0
        ? `Owe ${formatAed(-fils)}`
        : "Square"}
    </span>
  );
}

function GroupCard(
  { group, summary, failed, editing, onPick, onForget }: {
    group: Remembered;
    summary?: GroupSummary;
    failed: boolean;
    editing: boolean;
    onPick: (personId: string | null) => void;
    onForget: () => void;
  },
) {
  const name = summary?.name ?? group.name;
  const due = summary ? summary.settledFils + summary.outstandingFils : 0;
  // Floor, so the bar never reads full while money is still outstanding.
  const percent = due ? Math.floor(summary!.settledFils * 100 / due) : 0;
  const me = summary?.mineFils === undefined
    ? undefined
    : summary.people.find((p) => p.id === read(meKey(group.id)));

  return (
    <li class="card overflow-hidden">
      <a href={`/g/${group.id}`} class="block p-4">
        <span class="flex items-center justify-between gap-3">
          <span class="min-w-0 truncate text-[19px] font-extrabold">
            {name}
          </span>
          {summary?.mineFils !== undefined && <Mine fils={summary.mineFils} />}
        </span>
        <span class="mono mt-1 block text-[13px] font-bold text-muted">
          {!summary
            ? failed ? "Tap to open" : "Loading..."
            : summary.totalFils === 0
            ? "No expenses yet"
            : `AED ${formatAed(summary.totalFils)} spent` +
              (summary.openTransfers === 0
                ? ", all paid"
                : `, ${summary.openTransfers} ${
                  summary.openTransfers === 1 ? "payment" : "payments"
                } to go`)}
        </span>
        {due > 0 && (
          <span class="mt-3 block">
            <span
              class="block h-2.5 overflow-hidden rounded-full bg-border"
              aria-hidden="true"
            >
              <span
                class="block h-full rounded-full bg-positive"
                style={{ width: `${percent}%` }}
              />
            </span>
            <span class="mono mt-1.5 block text-[13px] font-bold text-muted">
              {formatAed(summary!.settledFils)} of {formatAed(due)} paid back
            </span>
          </span>
        )}
      </a>

      {editing
        ? (
          <div class="border-t-2 border-border bg-canvas px-2 py-1">
            <button
              type="button"
              class="btn btn-ghost min-h-11 w-full !text-text"
              onClick={onForget}
            >
              Remove from this device
            </button>
          </div>
        )
        : summary && summary.people.length > 0 && (
          <div class="flex items-center gap-2 border-t-2 border-border bg-canvas py-2 pl-4">
            {me
              ? (
                <>
                  <p class="min-w-0 flex-1 truncate text-[13px] font-bold text-muted">
                    You are <span class="text-text">{me.name}</span>
                  </p>
                  <button
                    type="button"
                    class="btn btn-ghost mr-2 min-h-11 shrink-0 !text-accent"
                    onClick={() => onPick(null)}
                    aria-label={`Change who you are in ${name}`}
                  >
                    Change
                  </button>
                </>
              )
              : (
                <div
                  class="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-0.5 pr-4"
                  role="group"
                  aria-label={`Who are you in ${name}?`}
                >
                  <span class="shrink-0 text-[13px] font-extrabold">
                    I am
                  </span>
                  {summary.people.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      class="chip min-h-11 shrink-0"
                      onClick={() => onPick(p.id)}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              )}
          </div>
        )}
    </li>
  );
}

export default function Home(
  { error, initialNames = "" }: { error?: string; initialNames?: string },
) {
  const [groups, setGroups] = useState<Remembered[]>([]);
  const [summaries, setSummaries] = useState<Record<string, GroupSummary>>({});
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [crews, setCrews] = useState<string[][]>([]);
  const [names, setNames] = useState(initialNames);
  const latest = useRef(0);
  const field = useRef<HTMLTextAreaElement>(null);

  async function load() {
    const request = ++latest.current;
    const list = readList<Remembered>(GROUPS_KEY);
    setGroups(list);
    if (list.length === 0) return;

    try {
      const res = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groups: list.map(({ id }) => ({ id, me: read(meKey(id)) })),
        }),
      });
      if (!res.ok) throw new Error();
      const data: { groups: GroupSummary[]; missing: string[] } = await res
        .json();
      if (request !== latest.current) return;

      // Only the server saying "gone" forgets a group, never a failed request.
      // If every group is "gone", suspect the database, not the groups: keep
      // the links, they are the only way back in.
      if (data.groups.length > 0) data.missing.forEach(forget);
      setSummaries(Object.fromEntries(data.groups.map((g) => [g.id, g])));
      setFailed(false);
    } catch {
      if (request === latest.current) setFailed(true);
    }
  }

  function forget(id: string) {
    const next = readList<Remembered>(GROUPS_KEY).filter((g) => g.id !== id);
    write(GROUPS_KEY, JSON.stringify(next));
    write(meKey(id), null);
    setGroups(next);
    setSummaries(({ [id]: _, ...rest }) => rest);
  }

  useEffect(() => {
    setCrews(readList<string[]>(CREWS_KEY));
    load();
    // Coming back with the browser's back button restores a stale page.
    const refresh = (e: PageTransitionEvent) => e.persisted && load();
    addEventListener("pageshow", refresh);
    return () => removeEventListener("pageshow", refresh);
  }, []);

  function saveCrew() {
    const crew = parseNames(field.current?.value ?? "");
    if (crew.length < 2) return;
    const key = (c: string[]) => c.map((n) => n.toLowerCase()).sort().join();
    const rest = readList<string[]>(CREWS_KEY)
      .filter((c) => key(c) !== key(crew));
    write(CREWS_KEY, JSON.stringify([crew, ...rest].slice(0, CREW_LIMIT)));
  }

  const isSettled = (g: Remembered) => {
    const s = summaries[g.id];
    return !!s && s.totalFils > 0 && s.openTransfers === 0;
  };
  const open = groups.filter((g) => !isSettled(g));
  const settled = groups.filter(isSettled);

  const card = (g: Remembered) => (
    <GroupCard
      key={g.id}
      group={g}
      summary={summaries[g.id]}
      failed={failed}
      editing={editing}
      onPick={(personId) => {
        write(meKey(g.id), personId);
        load();
      }}
      onForget={() => {
        const name = summaries[g.id]?.name ?? g.name;
        if (
          confirm(
            `Remove ${name} from this device? You will need its link to get back.`,
          )
        ) forget(g.id);
      }}
    />
  );

  return (
    <>
      {groups.length === 0
        ? (
          <p class="mt-6 text-[24px] font-extrabold leading-snug">
            Track who paid for what. We work out who owes who.
          </p>
        )
        : (
          <div class="mt-6 flex flex-col gap-6">
            <Hero summaries={Object.values(summaries)} />
            {failed && (
              <p class="text-[13px] font-bold" role="status">
                Could not load balances. Your groups still open.
              </p>
            )}

            <section>
              <div class="mb-2 flex items-center justify-between gap-2">
                <h2 class="text-[19px]">Your groups</h2>
                <button
                  type="button"
                  class="btn btn-ghost min-h-11 !text-accent"
                  onClick={() => setEditing(!editing)}
                  aria-pressed={editing}
                >
                  {editing ? "Done" : "Edit"}
                </button>
              </div>
              {open.length > 0
                ? <ul class="flex flex-col gap-3">{open.map(card)}</ul>
                : (
                  <p class="card p-4 text-[15px] text-muted">
                    Nothing open. Everyone is paid up.
                  </p>
                )}
              {settled.length > 0 && (
                <details class="card details-card mt-3">
                  <summary class="details-summary text-[15px] font-extrabold">
                    Settled ({settled.length})
                  </summary>
                  <div class="details-body">
                    <ul class="flex flex-col gap-3">{settled.map(card)}</ul>
                  </div>
                </details>
              )}
            </section>
          </div>
        )}

      <section id="new" class="mt-10 scroll-mt-4">
        <h2 class="mb-3 text-[19px]">New group</h2>
        <form method="post" class="flex flex-col gap-4" onSubmit={saveCrew}>
          <div>
            <label class="label" for="name">Group name</label>
            <input
              id="name"
              name="name"
              class="input"
              placeholder="Weekend trip"
              maxLength={60}
              required
              autoComplete="off"
            />
          </div>
          <div>
            <label class="label" for="names">Who's in?</label>
            {crews.length > 0 && (
              <div
                class="mb-2 flex flex-wrap gap-2"
                role="group"
                aria-label="Saved crews"
              >
                {crews.map((crew) => {
                  const value = crew.join(", ");
                  return (
                    <button
                      key={value}
                      type="button"
                      class={`chip min-h-11 max-w-full text-left ${
                        names === value ? "chip-on" : ""
                      }`}
                      aria-pressed={names === value}
                      onClick={() => {
                        field.current!.value = value;
                        setNames(value);
                      }}
                    >
                      {crewLabel(crew)}
                    </button>
                  );
                })}
              </div>
            )}
            <textarea
              id="names"
              name="names"
              class="input resize-y"
              rows={3}
              maxLength={1000}
              placeholder="Sam, Ali, Priya"
              aria-describedby="names-hint"
              autoComplete="off"
              autoCapitalize="words"
              ref={field}
              onInput={(e) => setNames(e.currentTarget.value)}
            >
              {initialNames}
            </textarea>
            <p id="names-hint" class="mt-1 text-[13px] text-muted">
              Commas or new lines. Include yourself.
            </p>
          </div>
          {error
            ? (
              <p class="text-[13px] font-bold text-negative" role="alert">
                {error}
              </p>
            )
            : null}
          <button type="submit" class="btn btn-primary min-h-12">
            Create group
          </button>
        </form>
      </section>
    </>
  );
}
