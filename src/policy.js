// The opponent weights are relative costs, not calibrated deal-in probabilities.
function danger(i, river, seen) {
  if (river.includes(i)) return 0;
  if (i >= 27) return [1, 0.78, 0.45, 0.16, 0.03][seen[i]];
  let n = i % 9,
    r = [0.63, 0.83, 0.95, 1, 1, 1, 0.95, 0.83, 0.63][n];
  let lanes = [-3, 3].filter(
    (d) => i + d >= 0 && Math.floor((i + d) / 9) === Math.floor(i / 9),
  );
  if (lanes.every((d) => river.includes(i + d))) r *= 0.52;
  else if (lanes.some((d) => river.includes(i + d))) r *= 0.82;
  if ((n === 0 && seen[i + 1] === 4) || (n === 8 && seen[i - 1] === 4))
    r *= 0.48;
  return r;
}
function futureDeck(seen, steps) {
  let deck = ids.flatMap((i) => Array(Math.max(0, 4 - seen[i])).fill(i)),
    seed = 1137;
  return Array.from({ length: 24 }, () => {
    let pool = deck.slice(),
      draw = [];
    while (pool.length && draw.length < steps) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      draw.push(pool.splice(seed % pool.length, 1)[0]);
    }
    return draw;
  });
}
function keepValue(c, i, o) {
  let n = i % 9,
    b =
      i < 27
        ? (n > 0 && c[i - 1] ? 3 : 0) +
          (n < 8 && c[i + 1] ? 3 : 0) +
          (n > 1 && c[i - 2] ? 1 : 0) +
          (n < 7 && c[i + 2] ? 1 : 0)
        : 0;
  return (
    b +
    (c[i] - 1) * 4 +
    (o.dora.includes(i) ? 3 : 0) +
    (i >= 31 || i === o.seat || i === o.round ? 1 : 0)
  );
}
function rollout(v, hand, o, paths) {
  let gains = 0,
    win = 0;
  for (let path of paths) {
    let c = hand.slice(),
      s = v.s;
    c[v.i]--;
    for (let j of path) {
      c[j]++;
      let now = sh(c, o.meld.length);
      if (now < 0) {
        let result = score(c, j, o);
        if (result) {
          win += Math.min(16000, result.pts);
          gains++;
          break;
        }
      }
      if (now >= s || now < 0) {
        c[j]--;
        continue;
      }
      let options = ids
        .filter((i) => c[i])
        .sort((a, b) => keepValue(c, a, o) - keepValue(c, b, o));
      for (let i of options) {
        c[i]--;
        if (sh(c, o.meld.length) === now) {
          s = now;
          gains++;
          break;
        }
        c[i]++;
      }
    }
  }
  return (gains * 12 + win / 480) / paths.length;
}
let lastPolicy = "",
  cachedPolicy;
function decide(state, o, threat, scores) {
  const key = JSON.stringify([state, o, threat, scores]);
  if (lastPolicy === key) return cachedPolicy;
  let rows = solve(state, [], o);
  if (typeof rows === "string" || rows[0].i < 0) return rows;
  if (o.riichi && state[1].length)
    return rows.filter((r) => r.i === state[1][0]);
  let hand = ids.map(() => 0),
    seen = hand.slice();
  for (let i of state[0].concat(state[1])) if (i >= 0) hand[i]++;
  for (let i of state.flat().concat(
    o.visible,
    o.meld.flatMap((g) => g.tiles),
  ))
    if (i >= 0) seen[i]++;
  let turn = state[2].filter((i) => i >= 0).length;
  let gap = scores ? scores[0] - Math.max(...scores.slice(1)) : 0;
  let rank = scores ? 1 + scores.filter((x) => x > scores[0]).length : 0;
  let defend =
    (gap > 0 ? 1.24 : rank === 4 ? 0.82 : rank === 3 ? 0.94 : 1) *
    (turn >= 12 ? 1.25 : 1);
  let chase =
    scores && rank > 1
      ? Math.min(...scores.filter((x) => x > scores[0])) - scores[0]
      : Infinity;
  let paths = futureDeck(seen, turn >= 16 ? 1 : 3);
  let low = rows[0].s;
  for (let v of rows) {
    let risk = threat.reduce((r, z) => r + danger(v.i, state[z], seen), 0);
    let value = o.dora.filter((i) => i === v.i).length;
    let points = v.s === 0 ? Math.min(27, v.points / 2200) : 0;
    if (!v.s && v.n && v.points / v.n >= chase) points += 5;
    let cost = defend * (low === 0 ? 26 : low === 1 ? 53 : 85) * risk;
    v.risk = risk;
    v.utility =
      -34 * v.s +
      Math.min(v.n, 48) * 0.85 +
      points -
      8 * value -
      cost -
      (v.fur ? 10 : 0);
    if (!v.s && !v.points) v.utility -= 42;
    if (!v.s && !v.n) v.utility -= 35;
  }
  rows.sort((a, b) => b.utility - a.utility);
  for (let v of rows.slice(0, 4)) v.utility += rollout(v, hand, o, paths);
  rows.sort((a, b) => b.utility - a.utility);
  lastPolicy = key;
  cachedPolicy = rows;
  return rows;
}
