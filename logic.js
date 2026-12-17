"use strict";
// Shared rules for the cake mystery grid puzzle (browser and Node).
(function (root) {
  const at = (L, p) => L.rooms[p[0]][p[1]];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const isBlocked = (L, p) => L.objects.some((o) => same(o.at, p));
  // "Beside" = share an edge AND sit in the same room.
  const beside = (L, a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1 && at(L, a) === at(L, b);
  const entities = (L) => [...L.characters.map((c) => c.id), "cake"];
  const fixedPos = (L) => ({ cake: L.cake });

  // true / false, or null when a needed entity is not placed yet
  function clueHolds(L, clue, pos) {
    const p = pos[clue.who];
    if (!p) return null;
    if (clue.type === "inRoom") return at(L, p) === clue.room;
    if (clue.type === "notInRoom") return at(L, p) !== clue.room;
    if (clue.type === "beside") return beside(L, p, L.objects.find((o) => o.id === clue.object).at);
    const q = pos[clue.target];
    if (!q) return null;
    if (clue.type === "below") return p[0] > q[0];
    if (clue.type === "above") return p[0] < q[0];
    if (clue.type === "leftOf") return p[1] < q[1];
    if (clue.type === "rightOf") return p[1] > q[1];
    throw new Error("unknown clue type " + clue.type);
  }

  // The thing being searched for has the internal id "cake"; a level may rename it with L.item = { emoji, name }.
  const name = (L, id) => (id === "cake" ? ((L.item && L.item.name) || "蛋糕") : L.characters.find((c) => c.id === id).name);
  function describe(L, c) {
    const w = name(L, c.who);
    switch (c.type) {
      case "inRoom": return w + "在" + L.roomNames[c.room];
      case "notInRoom": return w + "不在" + L.roomNames[c.room];
      case "beside": return w + "紧挨着" + L.objects.find((o) => o.id === c.object).name;
      case "below": return w + "在" + name(L, c.target) + "的下面";
      case "above": return w + "在" + name(L, c.target) + "的上面";
      case "leftOf": return w + "在" + name(L, c.target) + "的左边";
      case "rightOf": return w + "在" + name(L, c.target) + "的右边";
    }
    return "";
  }

  const REL = { beside: "🤝", below: "⬇️", above: "⬆️", leftOf: "⬅️", rightOf: "➡️", inRoom: "📍", notInRoom: "🚫" };
  const emojiOf = (L, id) => (id === "cake" ? ((L.item && L.item.emoji) || "🎂") : L.characters.find((c) => c.id === id).emoji);
  // Picture version of a clue (for children who cannot read yet): [who, relation, target]
  function icons(L, c) {
    const rel = REL[c.type];
    if (c.type === "beside") return [emojiOf(L, c.who), rel, L.objects.find((o) => o.id === c.object).emoji];
    if (c.type === "inRoom" || c.type === "notInRoom") return [emojiOf(L, c.who), rel, (L.roomEmoji && L.roomEmoji[c.room]) || L.roomNames[c.room]];
    return [emojiOf(L, c.who), rel, emojiOf(L, c.target)];
  }

  const animalsInCakeRoom = (L, pos) =>
    L.characters.map((c) => c.id).filter((id) => pos[id] && pos.cake && at(L, pos[id]) === at(L, pos.cake));

  // Inspect a (possibly partial) placement. pos: id -> [row, col] | null
  function check(L, pos, clues) {
    const ids = entities(L), placed = ids.filter((id) => pos[id]);
    const rowCol = new Set(), blockedIds = [];
    for (const a of placed) {
      if (isBlocked(L, pos[a])) blockedIds.push(a);
      for (const b of placed) if (a < b && (pos[a][0] === pos[b][0] || pos[a][1] === pos[b][1])) { rowCol.add(a); rowCol.add(b); }
    }
    const failed = [];
    (clues || L.clues).forEach((c, i) => { if (clueHolds(L, c, pos) === false) failed.push(i); });
    const complete = placed.length === ids.length;
    const inRoom = complete ? animalsInCakeRoom(L, pos) : [];
    const solved = complete && !rowCol.size && !blockedIds.length && !failed.length;
    return { complete, rowCol: [...rowCol], blocked: blockedIds, failed, thief: solved && inRoom.length === 1 ? inRoom[0] : null, solved };
  }

  function permutations(n) {
    const out = [];
    const rec = (a, rest) => { if (!rest.length) out.push(a); else rest.forEach((x, i) => rec([...a, x], rest.filter((_, j) => j !== i))); };
    rec([], Array.from({ length: n }, (_, i) => i));
    return out;
  }

  // Every placement that satisfies all rules and clues (fine for boards up to about 6x6).
  function solveAll(L, clues) {
    const ids = entities(L), perms = permutations(L.size), out = [];
    for (const rows of perms) for (const cols of perms) {
      const pos = {};
      ids.forEach((id, i) => { pos[id] = [rows[i], cols[i]]; });
      if (pos.cake[0] !== L.cake[0] || pos.cake[1] !== L.cake[1]) continue;
      if (check(L, pos, clues || L.clues).solved) out.push(pos);
    }
    return out;
  }

  const api = { icons, fixedPos, clueHolds, describe, check, solveAll, entities, isBlocked, name };
  root.CakeLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
