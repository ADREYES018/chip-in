import { useEffect, useState } from "preact/hooks";

interface Remembered {
  id: string;
  name: string;
}

const KEY = "chip-in.groups";

/** Reads the device's remembered groups. Never leaves this browser. */
export function readRemembered(): Remembered[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) as Remembered[] : [];
  } catch {
    return [];
  }
}

/**
 * Group links live only on the device that created them — there are no
 * accounts, so localStorage is the only thing standing between Adriel and a
 * lost group. Remembering them here is what makes the app usable without
 * bookmarking every link by hand.
 */
export default function RecentGroups() {
  const [groups, setGroups] = useState<Remembered[] | null>(null);

  useEffect(() => setGroups(readRemembered()), []);

  function forget(id: string) {
    const next = readRemembered().filter((g) => g.id !== id);
    localStorage.setItem(KEY, JSON.stringify(next));
    setGroups(next);
  }

  // null means "not read yet" — rendering nothing avoids a flash of the empty
  // state before localStorage is available.
  if (groups === null || groups.length === 0) return null;

  return (
    <section class="mb-8">
      <h2 class="mb-3 text-[13px] font-extrabold uppercase tracking-wider text-muted">
        Your groups
      </h2>
      <div class="flex flex-col gap-2">
        {groups.map((g) => (
          <div
            key={g.id}
            class="card flex items-center justify-between gap-2 pr-2"
          >
            <a
              href={`/g/${g.id}`}
              class="min-w-0 flex-1 truncate px-4 py-3 text-[17px] font-bold"
            >
              {g.name}
            </a>
            <button
              type="button"
              class="btn btn-ghost shrink-0"
              onClick={() => forget(g.id)}
              aria-label={`Forget ${g.name}`}
            >
              Forget
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
