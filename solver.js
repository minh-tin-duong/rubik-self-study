// Beginner 3x3 solver that only uses the turns a child is taught.
// The cube is always held yellow centre up, white centre down. Every plan is a list of
// chunks {k: kind, m: [quarter-turn tokens]}; kinds pick the sentence the guide says.
const K3 = Cube.of(3);
const at3 = (st, x, y, z, f) => K3.color(st, K3.idx[[x * 2, y * 2, z * 2] + f]);
const centre = (st, f) => { const N = NORMAL[f]; return at3(st, ...N, f); };
const EDGES = [[0, 1], [1, 0], [0, -1], [-1, 0]], CORNERS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
// a cubie is home when each of its stickers matches the centre of the face it sits on
const homeAt = (st, x, y, z) => K3.groups[[x * 2, y * 2, z * 2]].every(i => K3.color(st, i) === centre(st, K3.pos[i].f));
const petals = st => EDGES.filter(([x, z]) => at3(st, x, 1, z, 'U') === 'D').length;
const crossN = st => EDGES.filter(([x, z]) => homeAt(st, x, -1, z)).length;
const cornerN = st => CORNERS.filter(([x, z]) => homeAt(st, x, -1, z)).length;
const midN = st => CORNERS.filter(([x, z]) => homeAt(st, x, 0, z)).length;
const yEdges = st => EDGES.filter(([x, z]) => at3(st, x, 1, z, 'U') === 'U').length;
const topEdges = st => EDGES.filter(([x, z]) => homeAt(st, x, 1, z)).length;
const placed = st => CORNERS.filter(([x, z]) => {
  const g = K3.groups[[x * 2, 2, z * 2]], s = a => a.sort().join('');
  return s(g.map(i => K3.color(st, i))) === s(g.map(i => centre(st, K3.pos[i].f)));
}).length;
const low = st => crossN(st) === 4 && cornerN(st) === 4 && midN(st) === 4;
const GOAL = [
  st => petals(st) + crossN(st) === 4,
  st => crossN(st) === 4,
  st => crossN(st) === 4 && cornerN(st) === 4,
  low,
  st => low(st) && yEdges(st) === 4,
  st => low(st) && topEdges(st) === 4,
  st => low(st) && topEdges(st) === 4 && placed(st) === 4,
  st => K3.isSolved(st)
];
const MAGIC = ['R', 'U', "R'", "U'"], FIN = ["R'", "D'", 'R', 'D'];
const A = s => s.split(' ');
const TO_RIGHT = A("U R U' R' U' F' U F"), TO_LEFT = A("U' L' U L U F U' F'");
const CROSS = A("F R U R' U' F'"), SUNE = A("R U R' U R U U R'"), CYCLE = A("U R U' L' U R' U' L");
const TURN = { y: [[], ['y'], ["y'"], ['y', 'y']], U: [[], ['U'], ["U'"], ['U', 'U']] };
const chunks = (...c) => c.filter(x => x[1].length).map(([k, m]) => ({ k, m }));
const flat = p => p.flatMap(c => c.m);

// shortest token sequence that makes ok(state) true
function search(st, moves, ok, max) {
  const dfs = (s, path, d) => {
    if (!d) return ok(s) ? path : null;
    for (const m of moves) {
      const l = path.length, t = m[0];
      if (l && path[l - 1] === Cube.invTok(t)) continue;
      if (l && path[l - 1] === t && (t.endsWith("'") || (l > 1 && path[l - 2] === t))) continue;
      const r = dfs(K3.run(s, m), path.concat(m), d - 1); if (r) return r;
    }
    return null;
  };
  for (let d = 0; d <= max; d++) { const r = dfs(st, [], d); if (r) return r; }
  return null;
}
const shortest = list => list.filter(Boolean).sort((a, b) => flat(a).length - flat(b).length)[0] || null;

// One small goal at a time: returns chunks that place the next piece (or finish the stage).
const STEP = [
  st => { const n = petals(st), r = search(st, [['F'], ["F'"], ['R'], ["R'"], ['L'], ["L'"], ['U'], ["U'"], ['y'], ["y'"]], s => petals(s) > n, 6); return r && chunks(['alg', r]); },
  st => { const n = crossN(st), r = search(st, [['U'], ["U'"], ['y'], ["y'"], ['F', 'F']], s => crossN(s) > n && petals(s) + crossN(s) === 4, 6); if (!r) return null; const c = []; r.slice(0, -2).forEach(m => { const k = m[0]; c.at(-1)?.[0] === k ? c.at(-1)[1].push(m) : c.push([k, [m]]); }); return chunks(...c, ['alg', r.slice(-2)]); },
  st => {
    const n = cornerN(st), c = [];
    for (const y of TURN.y) for (const u of TURN.U) for (let k = 1, m = []; k < 6; k++) { m = m.concat(MAGIC); const s = K3.run(st, [...y, ...u, ...m]); if (cornerN(s) > n && crossN(s) === 4) { c.push(chunks(['y', y], ['U', u], ...Array(k).fill(['alg', MAGIC]))); break; } }
    if (c.length) return shortest(c);
    for (const y of TURN.y) { const s = K3.run(st, y); if (!homeAt(s, 1, -1, 1) && K3.groups['2,-2,2'].some(i => K3.color(s, i) === 'D')) return chunks(['y', y], ['out', MAGIC]); }
    return null;
  },
  st => {
    const n = midN(st), c = [];
    for (const y of TURN.y) for (const u of TURN.U) for (const [k, m] of [['right', TO_RIGHT], ['left', TO_LEFT]]) { const s = K3.run(st, [...y, ...u, ...m]); if (midN(s) > n && cornerN(s) === 4) c.push(chunks(['y', y], ['U', u], [k, m])); }
    if (c.length) return shortest(c);
    for (const y of TURN.y) { const s = K3.run(st, y); if (!homeAt(s, 1, 0, 1) && K3.groups['2,0,2'].every(i => K3.color(s, i) !== 'U')) return chunks(['y', y], ['out', TO_RIGHT]); }
    return null;
  },
  st => { // dot, corner or line: at most three rounds
    let level = [{ s: st, p: [] }];
    for (let d = 0; d < 3; d++) { const next = []; for (const { s, p } of level) for (const u of TURN.U) { const q = [...p, ...chunks(['U', u], ['alg', CROSS])], t = K3.run(s, [...u, ...CROSS]); if (yEdges(t) === 4) return q; next.push({ s: t, p: q }); } level = next; }
    return null;
  },
  st => {
    let level = [{ s: st, p: [] }];
    for (let d = 0; d < 4; d++) {
      const hit = level.flatMap(({ s, p }) => TURN.U.map(u => topEdges(K3.run(s, u)) === 4 ? [...p, ...chunks(['U', u])] : null)); const r = shortest(hit); if (r) return r;
      level = level.flatMap(({ s, p }) => TURN.y.map(y => ({ s: K3.run(s, [...y, ...SUNE]), p: [...p, ...chunks(['y', y], ['alg', SUNE])] })));
    }
    return null;
  },
  st => {
    let level = [{ s: st, p: [] }];
    for (let d = 0; d < 4; d++) { const r = shortest(level.map(({ s, p }) => placed(s) === 4 ? p : null)); if (r) return r; level = level.flatMap(({ s, p }) => TURN.y.map(y => ({ s: K3.run(s, [...y, ...CYCLE]), p: [...p, ...chunks(['y', y], ['alg', CYCLE])] }))); }
    return null;
  },
  st => { // the lower layers look messy on the way, so plan right to the end
    const p = []; let s = st;
    for (let k = 0; k < 4 && !K3.isSolved(s); k++) {
      for (let r = 0; r < 4 && at3(s, 1, 1, 1, 'U') !== 'U'; r += 2) { p.push(...chunks(['alg', FIN], ['alg', FIN])); s = K3.run(s, [...FIN, ...FIN]); }
      if (K3.isSolved(s)) break;
      const u = TURN.U.find(u => K3.isSolved(K3.run(s, u))); // last alignment
      const v = u || ['U']; p.push(...chunks(['U', v])); s = K3.run(s, v); if (u) break;
    }
    return K3.isSolved(s) ? p : null;
  }
];
// A whole stage: [{chunk..}], each chunk also knows which pieces its small goal brings home.
function planStage(i, st) {
  const out = []; let s = st, guard = 0;
  while (!GOAL[i](s)) {
    const p = STEP[i](s); if (!p || !p.length || ++guard > 16) return null;
    const e = K3.run(s, flat(p));
    // the "hero": the piece this small goal is about (stages 1 to 4 place one piece at a time)
    let hero = null;
    if (i < 4) for (const g of Object.values(K3.groups)) {
      const [a] = g, ids = g.map(q => e[q]), [x, y, z] = K3.pos[a].c.map(v => v / 2);
      if (g.length < 2 || p.some(c => c.k === 'out')) continue;
      const was = K3.solved.find(q => st && s[q] === ids[0]), [px, py, pz] = K3.pos[was].c.map(v => v / 2);
      const okNow = i ? homeAt(e, x, y, z) && y === (i === 3 ? 0 : -1) && (i === 1 || i === 3 ? g.length === 2 : g.length === 3) : y === 1 && g.length === 2 && at3(e, x, 1, z, 'U') === 'D';
      const okWas = i ? homeAt(s, px, py, pz) : py === 1 && s[K3.idx[[px * 2, 2, pz * 2] + 'U']] === ids.find(q => K3.pos[q].f === 'D');
      if (okNow && !okWas) { hero = ids; break; }
    }
    p.forEach(c => out.push({ ...c, hero })); s = e;
  }
  return out;
}
const stageOf = st => { for (let i = 7; i >= 0; i--) if (GOAL[i](st)) return i + 1; return 0; }; // stages already done
function solveAll(st) { const all = []; for (let i = 0; i < 8; i++) { const p = planStage(i, st); if (!p) return null; all.push(p); st = K3.run(st, flat(p)); } return all; }
const pick = a => a[Math.random() * a.length | 0];
function mix(len, faces = 'RLUDF') { const o = []; while (o.length < len) { const t = pick(faces) + pick(['', "'"]); if (o.length && o.at(-1)[0] === t[0]) continue; o.push(t); } return o; }
// A start where stages before i are done and stage i is not.
function startFor(i) {
  const gen = [null, null, [MAGIC, [...MAGIC, ...MAGIC, ...MAGIC], A("L' U' L U")], [TO_RIGHT, TO_LEFT], [CROSS, SUNE, TO_RIGHT.concat(TO_RIGHT)], [SUNE], [CYCLE], null];
  for (;;) {
    let s = K3.solved;
    if (i === 0) s = K3.run(s, mix(10));
    else if (i === 1) { s = K3.run(s, mix(10)); const p = planStage(0, s); s = K3.run(s, flat(p)); }
    else if (i === 7) { // twist corners only: a clean finish undone
      const c = [2, 4]; let m = []; const turns = [pick(c), 0, 0, 0]; const j = 1 + (Math.random() * 3 | 0); turns[j] = 6 - turns[0];
      turns.forEach(k => { for (let r = 0; r < k; r++) m = m.concat(FIN); m.push('U'); }); s = K3.run(s, m);
    } else for (let k = 0; k < 7; k++) s = K3.run(s, [...pick(TURN.y), ...pick(TURN.U), ...pick(gen[i])]);
    if (stageOf(s) === i && (i !== 5 || flat(STEP[5](s)).length > 7)) return s;
  }
}
