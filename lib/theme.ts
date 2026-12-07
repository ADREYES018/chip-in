/**
 * Light, dark or system. The inline script in routes/_app.tsx is the only thing
 * that writes data-theme; islands/ThemeToggle.tsx asks it to.
 */
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_KEY = "chip-in.theme";

/** Browser chrome colour. Matches --color-canvas in assets/styles.css. */
export const THEME_COLOR = { light: "#F4F6F5", dark: "#0B1116" };

/**
 * Runs in <head> before first paint, so there is no flash. Storage can be
 * blocked (private browsing): the choice then lasts for the page only.
 */
export const THEME_SCRIPT = `(function () {
  var key = "${THEME_KEY}";
  var dark = matchMedia("(prefers-color-scheme: dark)");
  var choice;
  function read() {
    try { choice = localStorage.getItem(key); } catch (e) {}
  }
  function apply() {
    var theme = choice === "light" || choice === "dark"
      ? choice
      : dark.matches ? "dark" : "light";
    var root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark"
      ? "${THEME_COLOR.dark}"
      : "${THEME_COLOR.light}");
  }
  window.chipInTheme = function (next) {
    choice = next;
    try { localStorage.setItem(key, next); } catch (e) {}
    apply();
  };
  read();
  apply();
  dark.addEventListener("change", apply);
  addEventListener("pageshow", function () { read(); apply(); });
})();`;
