"use strict";
// node tools/validate.js : checks every level in levels.json (structure, cake given, unique solution, exactly one thief, no useless clue).
const fs = require("fs"), path = require("path");
const Logic = require("../logic.js");
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "levels.json"), "utf8"));
let bad = 0;
const fail = (id, msg) => { bad++; console.error("FAIL " + id + ": " + msg); };

for (const L of data.levels) {
  const n = L.size, ids = Logic.entities(L);
  if (L.rooms.length !== n || L.rooms.some((r) => r.length !== n)) { fail(L.id, "rooms must be " + n + "x" + n); continue; }
  if (ids.length !== n) { fail(L.id, "need " + (n - 1) + " characters plus the cake"); continue; }
  if (L.rooms.join("").split("").some((ch) => !L.roomNames[ch])) fail(L.id, "room without a name");
  for (const c of L.clues) if (!ids.includes(c.who) || (c.target && !ids.includes(c.target))) fail(L.id, "clue refers to unknown id");
  const sol = L.solution, cur = Logic.check(L, sol);
  if (!L.cake || JSON.stringify(L.cake) !== JSON.stringify(sol.cake)) fail(L.id, "level.cake must equal solution.cake");
  if (!cur.solved) fail(L.id, "declared solution breaks a rule: " + JSON.stringify(cur));
  else if (!cur.thief) fail(L.id, "solution must have exactly one animal in the cake's room");
  const all = Logic.solveAll(L);
  if (all.length !== 1) fail(L.id, "expected exactly 1 solution, found " + all.length);
  else if (JSON.stringify(all[0]) !== JSON.stringify(sol)) fail(L.id, "solver solution differs from declared solution");
  L.clues.forEach((c, i) => {
    const rest = L.clues.filter((_, j) => j !== i);
    if (Logic.solveAll(L, rest).length === 1) fail(L.id, "clue " + (i + 1) + " is not needed: " + Logic.describe(L, c));
  });
  console.log("level " + L.id + ": " + (bad ? "see errors" : "ok") + " (" + all.length + " solution)");
}
process.exit(bad ? 1 : 0);
