import { useEffect, useRef, useState } from "preact/hooks";
import type { GroupSummary } from "../routes/api/summary.ts";
import { formatAed } from "../lib/money.ts";
import { parseNames } from "../lib/names.ts";
import Avatar from "../components/Avatar.tsx";
import AvatarStack from "../components/AvatarStack.tsx";
import ProgressRing from "../components/ProgressRing.tsx";
import { initials } from "../components/initials.ts";
import ThemeToggle from "./ThemeToggle.tsx";

const GROUPS_KEY = "chip-in.groups";
const CREWS_KEY = "chip-in.crews";
const meKey = (id: string) => `chip-in.me.${id}`;
const CREW_LIMIT = 6;

type Filter = "all" | "unpaid" | "settled";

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

/** Decorative count-up for the hero balance. Instant under reduced motion. */
function useCountUp(target: number, active: boolean): number {
  const [display, setDisplay] = useState(target);
  const previous = useRef(target);

  useEffect(() => {
    if (!active) {
      previous.current = target;
      setDisplay(target);
      return;
    }
    if (
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      previous.current = target;
      setDisplay(target);
      return;
    }
    const startValue = previous.current;
    if (startValue === target) return;

    const duration = 420;
    const started = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startValue + (target - startValue) * eased);
      setDisplay(next);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        previous.current = target;
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active]);

  return display;
}

function BalanceCard(
  { groups, summaries, loaded, failed }: {
    groups: Remembered[];
    summaries: GroupSummary[];
    loaded: boolean;
    failed: boolean;
  },
) {
  const mine = summaries.flatMap((g) => g.mineFils ?? []);
  const owed = mine.filter((n) => n > 0).reduce((a, b) => a + b, 0);
  const owe = -mine.filter((n) => n < 0).reduce((a, b) => a + b, 0);
  const net = owed - owe;
  const animatedAbsNet = useCountUp(Math.abs(net), mine.length > 0);

  if (groups.length === 0) {
    return (
      <section class="overlap balance-card">
        <p class="text-[13px] font-extrabold uppercase tracking-[0.05em] text-on-green-strong">
          No sign-up needed
        </p>
        <h2 class="mt-1 text-[24px] leading-snug text-on-green">
          Track who paid for what.
        </h2>
        <p class="mt-2 text-[14px] font-bold text-on-green-strong">
          Start a group below and share one link with your crew.
        </p>
      </section>
    );
  }

  if (!loaded && !failed && mine.length === 0) {
    return (
      <section class="overlap balance-card" aria-busy="true">
        <p class="text-[13px] font-extrabold uppercase tracking-[0.05em] text-on-green-strong">
          Your balance
        </p>
        <div
          class="mt-2 h-10 w-44 animate-pulse rounded-xl bg-on-green-strong/15"
          aria-hidden="true"
        />
        <div
          class="mt-4 h-4 w-56 animate-pulse rounded-lg bg-on-green-strong/15"
          aria-hidden="true"
        />
      </section>
    );
  }

  if (mine.length === 0) {
    return (
      <section class="overlap balance-card">
        <p class="text-[13px] font-extrabold uppercase tracking-[0.05em] text-on-green-strong">
          Your balance
        </p>
        <h2 class="mt-1 text-[24px] leading-snug text-on-green">
          Pick who you are below
        </h2>
        <p class="mt-2 text-[13px] font-bold text-on-green-strong">
          Tap your face on a group card to see what you owe or are owed.
        </p>
      </section>
    );
  }

  return (
    <section class="overlap balance-card">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-[13px] font-extrabold uppercase tracking-[0.05em] text-on-green-strong">
          {net > 0 ? "You're owed" : net < 0 ? "You owe" : "All square"}
        </h2>
        <span class="text-[13px] font-bold text-on-green-strong">
          {mine.length} {mine.length === 1 ? "group" : "groups"}
        </span>
      </div>

      <p class="mono mt-1.5 text-[40px] font-extrabold leading-none tracking-tight text-on-green break-all">
        <span class="sr-only">AED {formatAed(Math.abs(net))}</span>
        <span aria-hidden="true">AED {formatAed(animatedAbsNet)}</span>
      </p>

      <div class="mt-4 grid grid-cols-2 gap-3 border-t border-on-green-strong/15 pt-3">
        <div>
          <p class="text-[12px] font-bold text-on-green-strong">You're owed</p>
          <p class="mono mt-0.5 text-[15px] font-extrabold text-on-green-strong">
            AED {formatAed(owed)}
          </p>
        </div>
        <div>
          <p class="text-[12px] font-bold text-on-green-strong">You owe</p>
          <p class="mono mt-0.5 text-[15px] font-extrabold text-on-green-strong">
            AED {formatAed(owe)}
          </p>
        </div>
      </div>
    </section>
  );
}

function QuickActions(
  { mostRecent, themeOpen, onToggleTheme, onNewGroup }: {
    mostRecent?: { id: string; name: string };
    themeOpen: boolean;
    onToggleTheme: () => void;
    onNewGroup: () => void;
  },
) {
  return (
    <section class="mt-5" aria-label="Quick actions">
      <div class="quick-actions">
        <a
          href="#new"
          class="quick-action text-text no-underline"
          onClick={onNewGroup}
        >
          <span class="quick-action-icon">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <span>New group</span>
        </a>

        {mostRecent
          ? (
            <a
              href={`/g/${mostRecent.id}/add`}
              class="quick-action text-text no-underline"
              aria-label={`Add bill to ${mostRecent.name}`}
            >
              <span class="quick-action-icon">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
                  <path d="M9 9h6M12 6v6M9 15h6" />
                </svg>
              </span>
              <span>Add bill</span>
            </a>
          )
          : (
            <button
              type="button"
              disabled
              class="quick-action pointer-events-none text-muted opacity-45"
              aria-label="Add bill (create a group first)"
            >
              <span class="quick-action-icon">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
                  <path d="M9 9h6M12 6v6M9 15h6" />
                </svg>
              </span>
              <span>Add bill</span>
            </button>
          )}

        <button
          type="button"
          class="quick-action text-text"
          aria-expanded={themeOpen}
          aria-controls="theme-panel"
          onClick={onToggleTheme}
        >
          <span
            class={`quick-action-icon ${
              themeOpen ? "!border-accent !bg-accent-soft" : ""
            }`}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          </span>
          <span>Theme</span>
        </button>
      </div>

      <div
        id="theme-panel"
        class={themeOpen ? "card anim-slide-in mt-3 p-3" : "hidden"}
      >
        <p class="mb-2 text-[13px] font-extrabold text-muted">Appearance</p>
        <ThemeToggle />
      </div>
    </section>
  );
}

function Mine({ fils }: { fils: number }) {
  const tone = fils > 0
    ? "bg-positive-soft text-positive"
    : fils < 0
    ? "bg-negative-soft text-negative"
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
  { group, index, summary, loaded, failed, editing, onPick, onForget }: {
    group: Remembered;
    index: number;
    summary?: GroupSummary;
    loaded: boolean;
    failed: boolean;
    editing: boolean;
    onPick: (personId: string | null) => void;
    onForget: () => void;
  },
) {
  const name = summary?.name ?? group.name;
  const due = summary ? summary.settledFils + summary.outstandingFils : 0;
  // Floor, so the ring never reads 100% while money is still outstanding.
  const percent = !summary
    ? 0
    : due > 0
    ? Math.floor(summary.settledFils * 100 / due)
    : summary.totalFils > 0 && summary.openTransfers === 0
    ? 100
    : 0;
  const meId = summary?.mineFils === undefined ? null : read(meKey(group.id));
  const me = summary?.people.find((p) => p.id === meId);
  const short = summary ? initials(summary.people) : {};

  return (
    <li
      class="card anim-slide-in overflow-hidden"
      style={{ animationDelay: `${Math.min(index, 5) * 45}ms` }}
    >
      <a href={`/g/${group.id}`} class="flex items-center gap-3 p-4">
        <div class="min-w-0 flex-1">
          <span class="block truncate text-[18px] font-extrabold text-text">
            {name}
          </span>
          <span class="mono mt-0.5 block text-[13px] font-bold text-muted">
            {!summary
              ? (loaded || failed ? "Tap to open" : "Loading...")
              : summary.totalFils === 0
              ? "No expenses yet"
              : `AED ${formatAed(summary.totalFils)} spent` +
                (summary.openTransfers === 0
                  ? ", all paid"
                  : `, ${summary.openTransfers} ${
                    summary.openTransfers === 1 ? "payment" : "payments"
                  } to go`)}
          </span>
          {summary &&
            (summary.people.length > 0 || summary.mineFils !== undefined) && (
            <div class="mt-3 flex flex-wrap items-center gap-2.5">
              {summary.people.length > 0 && (
                <AvatarStack people={summary.people} max={4} size={32} />
              )}
              {summary.mineFils !== undefined && (
                <Mine fils={summary.mineFils} />
              )}
            </div>
          )}
        </div>

        {summary
          ? (
            <span class="shrink-0">
              <ProgressRing percent={percent} size={56} label="paid" />
            </span>
          )
          : !loaded && !failed
          ? (
            <span
              class="h-14 w-14 shrink-0 animate-pulse rounded-full bg-border"
              aria-hidden="true"
            />
          )
          : null}
      </a>

      {editing
        ? (
          <div class="border-t border-border bg-canvas px-2 py-1">
            <button
              type="button"
              class="btn btn-ghost min-h-11 w-full !text-negative"
              onClick={onForget}
            >
              Remove from this device
            </button>
          </div>
        )
        : summary && summary.people.length > 0 && (
          <div class="border-t border-border bg-canvas">
            {me
              ? (
                <div class="flex items-center gap-2.5 py-2 pl-4 pr-2">
                  <Avatar
                    id={me.id}
                    name={me.name}
                    avatar={me.avatar}
                    size={32}
                    label={short[me.id]}
                    decorative
                  />
                  <p class="min-w-0 flex-1 truncate text-[13px] font-bold text-muted">
                    You are <span class="text-text">{me.name}</span>
                  </p>
                  <button
                    type="button"
                    class="btn btn-ghost min-h-11 shrink-0 !text-accent"
                    onClick={() => onPick(null)}
                    aria-label={`Change who you are in ${name}`}
                  >
                    Change
                  </button>
                </div>
              )
              : (
                <div class="px-4 py-2.5">
                  <p class="mb-1 text-[12px] font-extrabold uppercase tracking-[0.05em] text-muted">
                    I am
                  </p>
                  <div
                    class="strip"
                    role="group"
                    aria-label={`Who are you in ${name}?`}
                  >
                    {summary.people.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        class="strip-item min-h-11 py-1 transition-transform duration-150 active:scale-[0.97]"
                        onClick={() => onPick(p.id)}
                        aria-label={`I am ${p.name}`}
                      >
                        <Avatar
                          id={p.id}
                          name={p.name}
                          avatar={p.avatar}
                          size={40}
                          label={short[p.id]}
                          decorative
                        />
                        <span class="strip-name">{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}
    </li>
  );
}

function ReturningSkeleton() {
  return (
    <div class="hidden [[data-returning='1']_&]:block" aria-hidden="true">
      <div class="overlap balance-card">
        <div class="h-3.5 w-24 rounded bg-on-green-strong/15" />
        <div class="mt-2 h-10 w-44 rounded-xl bg-on-green-strong/15" />
        <div class="mt-4 grid grid-cols-2 gap-3 border-t border-on-green-strong/15 pt-3">
          <div class="h-8 w-24 rounded bg-on-green-strong/15" />
          <div class="h-8 w-24 rounded bg-on-green-strong/15" />
        </div>
      </div>

      <div class="quick-actions mt-5">
        <div class="flex flex-col items-center gap-1.5">
          <div class="h-14 w-14 rounded-full bg-surface border border-border" />
          <div class="h-3 w-14 rounded bg-border" />
        </div>
        <div class="flex flex-col items-center gap-1.5">
          <div class="h-14 w-14 rounded-full bg-surface border border-border" />
          <div class="h-3 w-12 rounded bg-border" />
        </div>
        <div class="flex flex-col items-center gap-1.5">
          <div class="h-14 w-14 rounded-full bg-surface border border-border" />
          <div class="h-3 w-10 rounded bg-border" />
        </div>
      </div>

      <div class="mt-6 flex flex-col gap-3">
        <div class="h-11 rounded-full bg-surface border border-border" />
        <div class="card h-28 animate-pulse" />
        <div class="card h-28 animate-pulse" />
      </div>
    </div>
  );
}

export default function Home(
  { error, initialNames = "" }: { error?: string; initialNames?: string },
) {
  const [hydrated, setHydrated] = useState(false);
  const [groups, setGroups] = useState<Remembered[]>([]);
  const [summaries, setSummaries] = useState<Record<string, GroupSummary>>({});
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [themeOpen, setThemeOpen] = useState(false);
  const [crews, setCrews] = useState<string[][]>([]);
  const [names, setNames] = useState(initialNames);
  const latest = useRef(0);
  const nameInput = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  function syncReturningAttr(list: Remembered[]) {
    if (typeof document === "undefined") return;
    if (list.length === 0) {
      document.documentElement.removeAttribute("data-returning");
    } else {
      document.documentElement.setAttribute("data-returning", "1");
    }
  }

  async function load() {
    const request = ++latest.current;
    const list = readList<Remembered>(GROUPS_KEY);
    setGroups(list);
    setHydrated(true);
    syncReturningAttr(list);
    if (list.length === 0) {
      setLoaded(true);
      return;
    }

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
      setLoaded(true);
    } catch {
      if (request === latest.current) {
        setFailed(true);
        setLoaded(true);
      }
    }
  }

  function forget(id: string) {
    const next = readList<Remembered>(GROUPS_KEY).filter((g) => g.id !== id);
    write(GROUPS_KEY, JSON.stringify(next));
    write(meKey(id), null);
    setGroups(next);
    setSummaries(({ [id]: _, ...rest }) => rest);
    syncReturningAttr(next);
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
    const crew = parseNames(field.current?.value ?? names);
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
  const unpaid = groups.filter((g) => !isSettled(g));
  const settled = groups.filter(isSettled);
  const visible = filter === "all"
    ? groups
    : filter === "unpaid"
    ? unpaid
    : settled;

  const mostRecent = groups[0]
    ? {
      id: groups[0].id,
      name: summaries[groups[0].id]?.name ?? groups[0].name,
    }
    : undefined;

  const focusNewGroup = () => {
    setTimeout(() => nameInput.current?.focus(), 60);
  };

  return (
    <>
      {!hydrated && <ReturningSkeleton />}

      <div class={!hydrated ? "[[data-returning='1']_&]:hidden" : undefined}>
        <BalanceCard
          groups={groups}
          summaries={Object.values(summaries)}
          loaded={loaded}
          failed={failed}
        />

        <QuickActions
          mostRecent={mostRecent}
          themeOpen={themeOpen}
          onToggleTheme={() => setThemeOpen((open) => !open)}
          onNewGroup={focusNewGroup}
        />

        {groups.length > 0 && (
          <section class="mt-6">
            {failed && (
              <p class="mb-3 text-[13px] font-bold text-negative" role="status">
                Could not load balances. Your groups still open.
              </p>
            )}

            <div class="mb-3 flex items-center justify-between gap-2">
              <h2 class="text-[19px]">Your groups</h2>
              <button
                type="button"
                class="btn btn-ghost min-h-11 !text-accent"
                onClick={() => setEditing(!editing)}
                aria-pressed={editing ? "true" : "false"}
              >
                {editing ? "Done" : "Edit"}
              </button>
            </div>

            <div class="tabs mb-3" role="group" aria-label="Filter groups">
              {(
                [
                  ["all", "All"],
                  ["unpaid", "Unpaid"],
                  ["settled", "Settled"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  class="tabs-item"
                  aria-pressed={filter === key ? "true" : "false"}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {visible.length > 0
              ? (
                <ul class="flex flex-col gap-3">
                  {visible.map((g, index) => (
                    <GroupCard
                      key={g.id}
                      group={g}
                      index={index}
                      summary={summaries[g.id]}
                      loaded={loaded}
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
                  ))}
                </ul>
              )
              : (
                <p class="card p-4 text-[15px] text-muted">
                  {filter === "unpaid"
                    ? "Nothing unpaid. Everyone is square."
                    : "No settled groups yet."}
                </p>
              )}
          </section>
        )}
      </div>

      <section id="new" class="card mt-8 scroll-mt-4 p-5">
        <h2 class="mb-4 text-[19px]">New group</h2>
        <form method="post" class="flex flex-col gap-4" onSubmit={saveCrew}>
          <div>
            <label class="label" for="name">Group name</label>
            <input
              ref={nameInput}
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
              <div class="mb-2.5">
                <p class="mb-1.5 text-[13px] font-bold text-muted">
                  Saved crews
                </p>
                <div
                  class="flex flex-wrap gap-2"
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
                        aria-pressed={names === value ? "true" : "false"}
                        onClick={() => setNames(value)}
                      >
                        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cream text-[11px] font-extrabold text-on-cream">
                          {crew.length}
                        </span>
                        <span class="truncate">{crewLabel(crew)}</span>
                      </button>
                    );
                  })}
                </div>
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
              value={names}
              onInput={(e) => setNames(e.currentTarget.value)}
            />
            <p id="names-hint" class="mt-1.5 text-[13px] text-muted">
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
          <button type="submit" class="btn btn-primary w-full">
            Create group
          </button>
        </form>
      </section>
    </>
  );
}
