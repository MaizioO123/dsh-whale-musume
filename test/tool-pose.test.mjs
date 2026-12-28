import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(rootDir, "assets", "dsh-whale-moe.js"), "utf8");

const start = source.indexOf("  var TOOL_POSES = Object.freeze([");
const end = source.indexOf("\n  function statePose(computed, view) {", start);
assert.ok(start >= 0 && end > start, "could not locate TOOL_POSES/detectToolPose");
const code = source.slice(start, end);

function makeDetect(doc, toolPosePref = null) {
  const root = { localStorage: { getItem: (key) => (key === "whale-moe:toolPose" ? toolPosePref : null) } };
  const activeTool = source.split(/\r?\n/).find(l => l.trim().startsWith("var ACTIVE_TOOL ="));
  return new Function("root", "doc", "isVisible", activeTool + "\n" + code + "\nreturn detectToolPose;")(root, doc, () => true);
}

function el(tool, state, text) {
  return {
    textContent: text ?? "",
    getAttribute(name) {
      if (name === "data-tool") return tool ?? null;
      if (name === "data-state") return state ?? null;
      return null;
    }
  };
}

function docWith({ active = [], legacy = [] }) {
  return {
    querySelectorAll(selector) {
      return selector.startsWith('[data-tool][data-state="running"]') ? active : legacy;
    }
  };
}

test("DSH 0.3.0: active [data-tool] rows drive the per-tool work pose", () => {
  const pwsh = el("pwsh", "running", "运行中 运行命令 Read foo");
  assert.equal(makeDetect(docWith({ active: [pwsh] }))(), "work-slack-phone");
  const write = el("write", "running", "写入文件");
  assert.equal(makeDetect(docWith({ active: [write] }))(), "work-meeting");
  const search = el("grep", "running", "搜索文本");
  assert.equal(makeDetect(docWith({ active: [search] }))(), "work-idea");
  const preparing = el("write", "preparing", "准备写入");
  assert.equal(makeDetect(docWith({ active: [preparing] }))(), "work-meeting");
});

test("data-tool attribute value participates in matching", () => {
  const apply = el("apply_patch", "running", "改一下");
  assert.equal(makeDetect(docWith({ active: [apply] }))(), "work-meeting");
});

test("0.3.0 decoys (empty spinner / session-panel button) do not count as a tool pose", () => {
  const doc = docWith({ legacy: [el(null, "ongoing", ""), el(null, null, "子智能体后台任务1自动电脑操作会话面板"), el(null, "ongoing", "")] });
  assert.equal(makeDetect(doc)(), "");
});

test("an unrecognized active tool row falls back to running instead of scanning legacy nodes", () => {
  const doc = docWith({ active: [el("plugin_manager", "running", "工具调用 plugin_manager")], legacy: [el(null, null, "搜索 查找")] });
  assert.equal(makeDetect(doc)(), "");
});

test("the latest active tool wins; legacy selector fallback still works for old hosts", () => {
  assert.equal(makeDetect(docWith({ active: [el("pwsh", "running", "运行命令"), el("write", "running", "写入")] }))(), "work-meeting");
  assert.equal(makeDetect(docWith({ legacy: [el(null, null, "正在搜索…")] }))(), "work-idea");
});

test("toolPose preference still disables the feature", () => {
  const doc = docWith({ active: [el("pwsh", "running", "运行命令")] });
  assert.equal(makeDetect(doc, "0")(), "");
});
