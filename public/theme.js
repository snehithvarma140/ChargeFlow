/* Theme only: no location, station or booking state is changed. */
(() => {
  const key = "cf-color-theme-v1";
  const media = window.matchMedia("(prefers-color-scheme: light)");
  let preferred = null;
  try {
    const saved = localStorage.getItem(key);
    if (saved === "light" || saved === "dark") preferred = saved;
  } catch {}
  const root = document.documentElement;
  function apply(mode) {
    root.dataset.theme = mode;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "light" ? "#f0f8f2" : "#102f25");
    const button = document.getElementById("theme-toggle");
    if (button) {
      const label = mode === "light" ? "Switch to dark mode" : "Switch to light mode";
      button.setAttribute("aria-label", label);
      button.title = label;
    }
  }
  const systemMode = () => media.matches ? "light" : "dark";
  apply(preferred || systemMode());
  document.addEventListener("DOMContentLoaded", () => {
    apply(preferred || systemMode());
    document.getElementById("theme-toggle")?.addEventListener("click", () => {
      preferred = root.dataset.theme === "light" ? "dark" : "light";
      try { localStorage.setItem(key, preferred); } catch {}
      apply(preferred);
    });
  });
  media.addEventListener?.("change", () => { if (!preferred) apply(systemMode()); });
})();
