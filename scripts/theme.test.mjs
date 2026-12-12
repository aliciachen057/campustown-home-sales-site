import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("./theme.js", import.meta.url), "utf8");

function setup({ stored = null, dark = false, storageBlocked = false } = {}) {
  const listeners = {};
  const button = {
    setAttribute(name, value) { this[name] = value; },
    addEventListener(name, callback) { listeners[name] = callback; }
  };
  const status = {};
  const document = {
    documentElement: { dataset: {} },
    getElementById(id) { return id === "theme-toggle" ? button : status; },
    addEventListener(name, callback) { listeners[name] = callback; }
  };
  const preference = {
    matches: dark,
    addEventListener(name, callback) { listeners.system = callback; }
  };
  const storage = {
    getItem() { if (storageBlocked) throw new Error("blocked"); return stored; },
    setItem(key, value) { if (storageBlocked) throw new Error("blocked"); stored = value; }
  };
  runInNewContext(source, {
    document,
    localStorage: storage,
    window: { matchMedia: () => preference, dispatchEvent() {} },
    Event
  });
  return { document, button, status, listeners, stored: () => stored };
}

test("theme follows the system until a manual choice is saved", () => {
  const page = setup({ dark: true });
  assert.equal(page.document.documentElement.dataset.theme, "dark");
  page.listeners.system({ matches: false });
  assert.equal(page.document.documentElement.dataset.theme, "light");
  page.listeners.DOMContentLoaded();
  page.listeners.click();
  assert.equal(page.stored(), "dark");
  assert.equal(page.button["aria-label"], "Switch to light mode");
  page.listeners.system({ matches: false });
  assert.equal(page.document.documentElement.dataset.theme, "dark");
  assert.equal(setup({ stored: page.stored() }).document.documentElement.dataset.theme, "dark");
});

test("invalid or unavailable storage falls back to system and reports save failure", () => {
  assert.equal(setup({ stored: "invalid", dark: true }).document.documentElement.dataset.theme, "dark");
  const page = setup({ storageBlocked: true });
  page.listeners.DOMContentLoaded();
  page.listeners.click();
  assert.equal(page.document.documentElement.dataset.theme, "dark");
  assert.match(page.status.textContent, /could not save/);
});
