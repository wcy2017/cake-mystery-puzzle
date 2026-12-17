"use strict";
(() => {
const $ = (id) => document.getElementById(id), KEY = "cakeMystery.v1";
const Logic = window.CakeLogic;
let levels = [], li = 0, L = null, pos = {}, sel = null, marks = new Set(), markMode = false, locked = false, failed = new Set();
let done = {}, autoSpeak = true, art = { board: null, sprites: {} }, artToken = 0;
try { const s = JSON.parse(localStorage.getItem(KEY) || "{}"); done = s.done || {}; if (s.autoSpeak === false) autoSpeak = false; } catch (e) { /* ignore broken save */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ done, autoSpeak })); } catch (e) { /* storage unavailable */ } };
const info = (id) => (id === "cake" ? { id: "cake", emoji: (L.item && L.item.emoji) || "🎂", name: (L.item && L.item.name) || "蛋糕" } : L.characters.find((c) => c.id === id));
const ids = () => Logic.entities(L);
const animals = () => L.characters.map((c) => c.id);
const occupant = (r, c) => ids().find((id) => pos[id] && pos[id][0] === r && pos[id][1] === c) || null;

// Read-aloud (Web Speech API). Voices depend on the device; some have no Chinese voice.
const canSpeak = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
function speak(parts) {
  if (!canSpeak()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const voice = (synth.getVoices() || []).find((v) => /^zh/i.test(v.lang));
  [].concat(parts).forEach((t) => {
    const u = new SpeechSynthesisUtterance(t);
    u.lang = voice ? voice.lang : "zh-CN"; if (voice) u.voice = voice;
    u.rate = 0.85; u.pitch = 1.1;
    synth.speak(u);
  });
  return true;
}
const say = (t, aloud) => { $("msg").textContent = t || ""; if (t && aloud !== false && autoSpeak) speak(t); };
const clueText = (c) => Logic.describe(L, c);
const readAll = () => {
  const parts = [L.story].concat(L.clues.map((c, i) => "线索" + (i + 1) + "，" + clueText(c)));
  if (!speak(parts)) $("msg").textContent = "这台设备不支持朗读。";
};

// Optional artwork (L.art). Missing or broken images fall back to colours and emoji.
const loadImg = (src) => new Promise((res) => {
  if (typeof Image === "undefined" || !src) { res(null); return; }
  const im = new Image(); im.onload = () => res(src); im.onerror = () => res(null); im.src = src;
});
function applyArt() {
  const on = !!art.board;
  $("stage").classList.toggle("art", on);
  $("stage").classList.toggle("paint", on && !!L.art.paint);
  $("stage").style.backgroundImage = on ? "url(" + art.board + ")" : "";
  $("board").style.inset = on ? (L.art.inset || 0) * 100 + "%" : "0";
}
function loadArt() {
  const token = ++artToken, a = L.art;
  art = { board: null, sprites: {} }; applyArt();
  if (!a) return;
  const names = Object.keys(a.sprites || {});
  Promise.all([loadImg(a.board)].concat(names.map((n) => loadImg(a.sprites[n])))).then((r) => {
    if (token !== artToken) return;
    art.board = r[0]; names.forEach((n, i) => { if (r[i + 1]) art.sprites[n] = r[i + 1]; });
    applyArt(); render();
  });
}

function loadLevel(i) {
  li = Math.max(0, Math.min(levels.length - 1, i)); L = levels[li];
  pos = {}; ids().forEach((id) => { pos[id] = null; });
  pos.cake = L.cake.slice();
  sel = null; marks = new Set(); markMode = false; locked = false; failed = new Set();
  if (canSpeak()) window.speechSynthesis.cancel();
  $("title").textContent = (done[L.id] ? "✓ " : "") + (li + 1) + ". " + L.title;
  $("story").textContent = L.story;
  $("prev").hidden = $("next").hidden = levels.length < 2;
  const list = $("clues"); list.replaceChildren();
  L.clues.forEach((c) => {
    const item = document.createElement("li"), pics = document.createElement("span"), txt = document.createElement("span"), btn = document.createElement("button");
    pics.className = "pics"; pics.textContent = Logic.icons(L, c).join(" ");
    txt.className = "ctext"; txt.textContent = clueText(c);
    btn.className = "say"; btn.textContent = "🔊"; btn.setAttribute("aria-label", "朗读：" + clueText(c));
    btn.onclick = () => { if (!speak(clueText(c))) $("msg").textContent = "这台设备不支持朗读。"; };
    item.append(pics, txt, btn);
    list.appendChild(item);
  });
  $("win").classList.add("hidden"); say("", false);
  buildBoard(); render(); renderSound(); loadArt();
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
  animals().forEach((id) => {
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
    if (obj && art.sprites[obj.id]) {
      const im = document.createElement("img");
      im.src = art.sprites[obj.id]; im.alt = obj.name;
      if (L.art.multiply) im.className = "mul";
      d.appendChild(im);
    } else if (obj) d.textContent = obj.emoji;
    else if (who) d.textContent = info(who).emoji;
    else if (marks.has(i)) { const x = document.createElement("span"); x.className = "x"; x.textContent = "✖"; d.appendChild(x); }
    d.setAttribute("aria-label", (r + 1) + "行" + "ABCDEFGH"[c] + "列" + (obj ? obj.name : who ? info(who).name : ""));
  });
  [...$("tray").children].forEach((k, i) => {
    const id = animals()[i];
    k.classList.toggle("sel", sel === id); k.classList.toggle("placed", !!pos[id]);
  });
  [...$("clues").children].forEach((item, i) => item.classList.toggle("bad", failed.has(i)));
  $("btn-mark").setAttribute("aria-pressed", String(markMode));
}

function renderSound() {
  $("btn-auto").textContent = autoSpeak ? "🔔 自动提示：开" : "🔕 自动提示：关";
  $("btn-auto").setAttribute("aria-pressed", String(autoSpeak));
}

function onChip(id) {
  if (locked) return;
  if (sel === id) sel = null; else { sel = id; pos[id] = null; markMode = false; }
  failed = new Set(); say("", false); render();
}

function onCell(r, c) {
  if (locked) return;
  const i = r * L.size + c, cell = $("board").children[i];
  if (L.objects.some((o) => o.at[0] === r && o.at[1] === c)) { cell.classList.remove("shake"); void cell.offsetWidth; cell.classList.add("shake"); say("这里有东西，不能放。"); return; }
  const who = occupant(r, c);
  if (markMode) { if (!who) { if (marks.has(i)) marks.delete(i); else marks.add(i); } render(); return; }
  failed = new Set(); say("", false);
  if (sel) {
    if (who) { say("这个格子已经有人了。"); return; }
    pos[sel] = [r, c]; marks.delete(i); sel = null; render(); verify();
  } else if (who && who !== "cake") { sel = who; pos[who] = null; render(); }
}

function verify() {
  const res = Logic.check(L, pos);
  if (!res.complete) return;
  if (res.rowCol.length) { say("有两个角色在同一行或同一列啦。"); return; }
  if (res.failed.length) { failed = new Set(res.failed); render(); say("红框里的线索还没有对上。"); return; }
  locked = true; done[L.id] = true; save();
  const thief = info(res.thief), room = L.roomNames[L.rooms[pos.cake[0]][pos.cake[1]]];
  const text = (L.culprit || "小偷") + "是" + thief.name + "！它和" + info("cake").name + "一起在" + room + "。";
  $("win-emoji").textContent = thief.emoji;
  $("win-text").textContent = text;
  $("btn-onward").hidden = levels.length < 2 || li === levels.length - 1;
  $("win").classList.remove("hidden");
  $("title").textContent = "✓ " + (li + 1) + ". " + L.title;
  if (autoSpeak) speak(text);
}

$("btn-mark").onclick = () => { if (locked) return; markMode = !markMode; sel = null; render(); };
$("btn-reset").onclick = () => loadLevel(li);
$("btn-again").onclick = () => loadLevel(li);
$("btn-onward").onclick = () => loadLevel(li + 1);
$("prev").onclick = () => loadLevel(li - 1);
$("next").onclick = () => loadLevel(li + 1);
$("btn-read").onclick = readAll;
$("btn-auto").onclick = () => { autoSpeak = !autoSpeak; if (!autoSpeak && canSpeak()) window.speechSynthesis.cancel(); save(); renderSound(); };
if (canSpeak()) window.speechSynthesis.getVoices();
else $("btn-read").hidden = true;

fetch("levels.json").then((r) => { if (!r.ok) throw Error("load"); return r.json(); })
  .then((d) => { levels = d.levels; loadLevel(0); })
  .catch(() => { $("story").textContent = "关卡加载失败，请刷新页面。"; });
})();
