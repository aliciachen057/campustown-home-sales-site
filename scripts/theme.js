(() => {
  const key = "campus-housing-atlas-theme";
  const preference = window.matchMedia("(prefers-color-scheme: dark)");
  let savedTheme = null;
  try {
    savedTheme = localStorage.getItem(key);
  } catch {
    // The site remains usable when browser storage is unavailable.
  }
  if (savedTheme !== "light" && savedTheme !== "dark") savedTheme = null;

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const button = document.getElementById("theme-toggle");
    if (button) button.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
    window.dispatchEvent(new Event("atlas-theme-change"));
  }

  applyTheme(savedTheme || (preference.matches ? "dark" : "light"));
  preference.addEventListener("change", (event) => {
    if (!savedTheme) applyTheme(event.matches ? "dark" : "light");
  });
  document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("theme-toggle");
    button.setAttribute("aria-label", `Switch to ${document.documentElement.dataset.theme === "dark" ? "light" : "dark"} mode`);
    button.addEventListener("click", () => {
      savedTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(savedTheme);
      const status = document.getElementById("theme-status");
      try {
        localStorage.setItem(key, savedTheme);
        status.textContent = `${savedTheme === "dark" ? "Dark" : "Light"} mode selected.`;
      } catch {
        status.textContent = `${savedTheme === "dark" ? "Dark" : "Light"} mode selected, but your browser could not save the preference.`;
      }
    });
  });
})();
