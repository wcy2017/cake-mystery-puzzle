"use strict";
(() => {
const $ = (id) => document.getElementById(id), KEY = "cakeMystery.v1";
const Logic = window.CakeLogic;
let levels = [], li = 0, L = null, pos = {}, sel = null, marks = new Set(), markMode = false, locked = false, failed = new Set();
let done = {};
try { done = (JSON.parse(localStorage.getItem(KEY) || "{}").done) || {}; } catch (e) { /* ignore broken save */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ done })); } catch (e) { /* storage unavailable */ } };
const info = (id) => (id === "cake" ? { id: "cake", emoji: "🎂", name: "蛋糕" } : L.characters.find((c) => c.id === id));
const ids = () => Logic.entities(L);
const occupant = (r, c) => ids().find((id) => pos[id] && pos[id][0] === r && pos[id][1] === c) || null;
const say = (t) => { $("msg").textContent = t || ""; };

function loadLevel(i) {
  li = Math.max(0, Math.min(levels.length - 1, i)); L = levels[li];
  pos = {}; ids().forEach((id) => { pos[id] = null; });
  sel = null; marks = new Set(); markMode = false; locked = false; failed = new Set();
  $("title").textContent = (done[L.id] ? "✓ " : "") + (li + 1) + ". " + L.title;
  $("story").textContent = L.story;
  $("prev").hidden = $("next").hidden = levels.length < 2;
  const list = $("clues"); list.replaceChildren();
  L.clues.forEach((c) => {
    const li_ = document.createElement("li");
    li_.textContent = info(c.who).emoji + " " + Logic.describe(L, c);
    list.appendChild(li_);
  });
  $("win").classList.add("hidden"); say("");
  buildBoard(); render();
}

function buildBoard() {
  const b = $("board"), n = L.size;
  b.replaceChildren();
  b.style.gridTemplateColumns = "repeat(" + n + ",1fr)";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const d = document.createElement("div"), room = L.rooms[r][c];
    d.className = "cell room-" + room;
    if (r === 0 || L.rooms[r - 1][c] !== room) d.classList.add("edge-t");
    if (r === n - 1 || L.rooms[r + 1][c] !== room) d.classList.add("edge-b");
    if (c === 0 || L.rooms[r][c - 1] !== room) d.classList.add("edge-l");
    if (c === n - 1 || L.rooms[r][c + 1] !== room) d.classList.add("edge-r");
    d.setAttribute("role", "button");
    d.onclick = () => onCell(r, c);
    b.appendChild(d);
  }
  const t = $("tray"); t.replaceChildren();
  ids().forEach((id) => {
    const k = document.createElement("button");
    k.className = "chip"; k.textContent = info(id).emoji; k.setAttribute("aria-label", info(id).name);
    k.onclick = () => onChip(id);
    t.appendChild(k);
  });
}

function render() {
  const res = Logic.check(L, pos), bad = new Set(res.rowCol), n = L.size;
  [...$("board").children].forEach((d, i) => {
    const r = Math.floor(i / n), c = i % n, obj = L.objects.find((o) => o.at[0] === r && o.at[1] === c), who = occupant(r, c);
    d.replaceChildren();
    d.classList.toggle("object", !!obj);
    d.classList.toggle("conflict", !!who && bad.has(who));
    d.classList.toggle("target", sel !== null && !obj && !who && !markMode);
    if (obj) d.textContent = obj.emoji;
    else if (who) d.textContent = info(who).emoji;
    else if (marks.has(i)) { const x = document.createElement("span"); x.className = "x"; x.textContent = "✖"; d.appendChild(x); }
    d.setAttribute("aria-label", (r + 1) + "行" + "ABCDEFGH"[c] + "列" + (obj ? obj.name : who ? info(who).name : ""));
  });
  [...$("tray").children].forEach((k, i) => {
    const id = ids()[i];
    k.classList.toggle("sel", sel === id); k.classList.toggle("placed", !!pos[id]);
  });
  [...$("clues").children].forEach((li_, i) => li_.classList.toggle("bad", failed.has(i)));
  $("btn-mark").setAttribute("aria-pressed", String(markMode));
}

function onChip(id) {
  if (locked) return;
  if (sel === id) sel = null; else { sel = id; pos[id] = null; markMode = false; }
  failed = new Set(); say(""); render();
}

function onCell(r, c) {
  if (locked) return;
  const i = r * L.size + c, cell = $("board").children[i];
  if (L.objects.some((o) => o.at[0] === r && o.at[1] === c)) { cell.classList.remove("shake"); void cell.offsetWidth; cell.classList.add("shake"); say("这里有东西，不能放。"); return; }
  const who = occupant(r, c);
  if (markMode) { if (!who) { if (marks.has(i)) marks.delete(i); else marks.add(i); } render(); return; }
  failed = new Set(); say("");
  if (sel) {
    if (who) { say("这个格子已经有人了。"); return; }
    pos[sel] = [r, c]; marks.delete(i); sel = null; render(); verify();
  } else if (who) { sel = who; pos[who] = null; render(); }
}

function verify() {
  const res = Logic.check(L, pos);
  if (!res.complete) return;
  if (res.rowCol.length) { say("有两个角色在同一行或同一列啦。"); return; }
  if (res.failed.length) { failed = new Set(res.failed); render(); say("红框里的线索还没有对上。"); return; }
  if (!res.roomOk) { say("和蛋糕在同一个房间的，必须恰好有一只小动物。"); return; }
  locked = true; done[L.id] = true; save();
  const thief = info(res.thief);
  $("win-emoji").textContent = thief.emoji;
  $("win-text").textContent = "小偷是" + thief.name + "！蛋糕原来在" + L.roomNames[L.rooms[pos.cake[0]][pos.cake[1]]] + "，只有它在那里。";
  $("btn-onward").hidden = levels.length < 2 || li === levels.length - 1;
  $("win").classList.remove("hidden");
  $("title").textContent = "✓ " + (li + 1) + ". " + L.title;
}

$("btn-mark").onclick = () => { if (locked) return; markMode = !markMode; sel = null; render(); };
$("btn-reset").onclick = () => loadLevel(li);
$("btn-again").onclick = () => loadLevel(li);
$("btn-onward").onclick = () => loadLevel(li + 1);
$("prev").onclick = () => loadLevel(li - 1);
$("next").onclick = () => loadLevel(li + 1);

fetch("levels.json").then((r) => { if (!r.ok) throw Error("load"); return r.json(); })
  .then((d) => { levels = d.levels; loadLevel(0); })
  .catch(() => { $("story").textContent = "关卡加载失败，请刷新页面。"; });
})();
