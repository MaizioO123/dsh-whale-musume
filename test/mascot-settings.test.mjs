import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(rootDir, "assets", "dsh-whale-moe.js"), "utf8");

const start = source.indexOf("  function openMascotSettings() {");
const end = source.indexOf("\n  function showContextMenu(x, y) {", start);
assert.ok(start >= 0 && end > start, "could not locate openMascotSettings");
const code = source.slice(start, end);

test("打开看板娘设置：点设置入口后选择导航里的看板娘", () => {
  const clicked = [];
  let tick = null;
  let cleared = false;
  const navGeneral = { textContent: "通用", click() { clicked.push("通用"); } };
  const navMascot = { textContent: "看板娘", click() { clicked.push("看板娘"); } };
  const modal = { querySelectorAll(sel) { return sel === "nav button" ? [navGeneral, navMascot] : []; } };
  let modalOpen = false;
  const triggerBtn = { click() { clicked.push("trigger"); modalOpen = true; } };
  const trigger = { closest() { return triggerBtn; } };
  const doc = {
    querySelector(sel) {
      if (sel === '[data-slot="sidebar.settings"] button') return null;
      if (sel === '[data-slot="settings.trigger"]') return trigger;
      if (sel === '[data-shortcut-modal="settings"]') return modalOpen ? modal : null;
      return null;
    },
    querySelectorAll() { return []; }
  };
  const root = { setInterval(fn) { tick = fn; return 1; }, clearInterval() { cleared = true; } };
  const open = new Function("doc", "root", code + "\nreturn openMascotSettings;")(doc, root);
  open();
  assert.deepEqual(clicked, ["trigger"]);
  assert.ok(tick);
  tick();
  assert.deepEqual(clicked, ["trigger", "看板娘"]);
  assert.equal(cleared, true);
});

test("打开看板娘设置菜单项调用 openMascotSettings", () => {
  assert.match(source, /\{ label: "打开看板娘设置", action: function \(\) \{ openMascotSettings\(\); \} \}/);
});
