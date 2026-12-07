import { useEffect, useState } from "preact/hooks";
import { THEME_KEY, type ThemeChoice } from "../lib/theme.ts";

const CHOICES: [ThemeChoice, string][] = [
  ["system", "System"],
  ["light", "Light"],
  ["dark", "Dark"],
];

/** Light / Dark / System. The script in _app.tsx does the applying. */
export default function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored === "light" || stored === "dark") setChoice(stored);
    } catch {
      // Storage blocked: stays on System.
    }
  }, []);

  const pick = (next: ThemeChoice) => {
    (globalThis as { chipInTheme?: (c: ThemeChoice) => void })
      .chipInTheme?.(next);
    setChoice(next);
  };

  return (
    <div class="seg" role="group" aria-label="Theme">
      {CHOICES.map(([value, label]) => (
        <button
          key={value}
          type="button"
          class="seg-btn"
          aria-pressed={choice === value ? "true" : "false"}
          onClick={() => pick(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
