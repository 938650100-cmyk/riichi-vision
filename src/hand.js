const label = (i) =>
    i < 0
      ? "未知"
      : i < 27
        ? (i % 9) + 1 + "万筒索"[(i / 9) | 0]
        : "东南西北白发中"[i - 27],
  ids = Array.from({ length: 34 }, (_, i) => i);
// Memoize all useful (sets, incomplete sets, pair) combinations within one suit.
const shapeMemo = new Map();
function suitShapes(c, b, end) {
  let code = b === 27 ? 100 : 0;
  for (let j = b; j < end; j++) code = code * 5 + c[j];
  if (shapeMemo.has(code)) return shapeMemo.get(code);
  let best = new Int8Array(10).fill(-1);
  function visit(i, m, t, p) {
    while (i < end && !c[i]) i++;
    if (i === end) {
      let k = m * 2 + p;
      if (t > best[k]) best[k] = t;
      return;
    }
    c[i]--;
    if (c[i] >= 2) {
      c[i] -= 2;
      visit(i, m + 1, t, p);
      c[i] += 2;
    }
    if (c[i]) {
      c[i]--;
      if (!p) visit(i, m, t, 1);
      if (t + m < 4) visit(i, m, t + 1, p);
      c[i]++;
    }
    if (b !== 27) {
      if (i + 2 < end && c[i + 1] && c[i + 2]) {
        c[i + 1]--;
        c[i + 2]--;
        visit(i, m + 1, t, p);
        c[i + 1]++;
        c[i + 2]++;
      }
      if (m + t < 4)
        for (let d = 1; d <= 2; d++)
          if (i + d < end && c[i + d]) {
            c[i + d]--;
            visit(i, m, t + 1, p);
            c[i + d]++;
          }
    }
    visit(i + 1, m, t, p);
    c[i]++;
  }
  visit(b, 0, 0, 0);
  let result = [];
  for (let j = 0; j < 10; j++)
    if (best[j] >= 0) result.push([j >> 1, best[j], j % 2]);
  if (shapeMemo.size >= 24000) shapeMemo.clear();
  shapeMemo.set(code, result);
  return result;
}
function sh(c, fixed = 0) {
  let pairs = 0,
    kinds = 0,
    yao = 0,
    yp = 0;
  for (let i of ids)
    if (c[i]) {
      kinds++;
      pairs += +(c[i] >= 2);
      if (i >= 27 || i % 9 === 0 || i % 9 === 8) {
        yao++;
        if (c[i] > 1) yp = 1;
      }
    }
  let best = fixed
    ? 10
    : Math.min(6 - pairs + Math.max(0, 7 - kinds), 13 - yao - yp);
  let suits = [
    suitShapes(c, 0, 9),
    suitShapes(c, 9, 18),
    suitShapes(c, 18, 27),
    suitShapes(c, 27, 34),
  ];
  function join(k, m, t, p) {
    if (k === 4) {
      best = Math.min(best, 8 - 2 * m - Math.min(t, 4 - m) - p);
      return;
    }
    for (let [x, y, z] of suits[k])
      if (p + z <= 1) join(k + 1, m + x, t + y, p + z);
  }
  join(0, fixed, 0, 0);
  return best;
}
function solve(a, threat = [], o = { meld: [], tsumo: true }) {
  let f = o.meld.length,
    need = 14 - 3 * f;
  if (a.flat().includes(-2)) return "有未识别牌位，请先标注";
  let hand = a[0].concat(a[1]).filter((i) => i >= 0);
  let before = hand.length === need - 1;
  if (!before && hand.length !== need)
    return "暗手 " + hand.length + " / " + need + "　请核对暗手和吃碰杠";
  let c = ids.map(() => 0),
    seen = c.slice();
  for (let i of a.flat().concat(
    o.meld.flatMap((x) => x.tiles),
    o.visible || [],
  ))
    if (i >= 0 && ++seen[i] > 4) return label(i) + "超过四张，请核对";
  hand.forEach((i) => c[i]++);
  let already = sh(c, f) < 0;
  if (already) {
    let w = hand[hand.length - 1],
      v = score(c, w, o);
    if (v) {
      if (!o.tsumo) {
        c[w]--;
        let fur = a[2].some((i) => {
          if (i < 0 || c[i] >= 4) return false;
          c[i]++;
          let yes = sh(c, f) < 0;
          c[i]--;
          return yes;
        });
        c[w]++;
        if (fur) return "自家牌河振听，不能荣和。请改为自摸或核对和牌张。";
      }
      return (o.tsumo ? "自摸 " : "荣和 ") + label(w) + " · " + v.desc;
    }
  }
  let rows = [];
  for (let i of before ? [-1] : ids)
    if (before || c[i]) {
      if (!before) c[i]--;
      let s = sh(c, f),
        n = 0,
        wait = [],
        fur = false,
        points = 0,
        detail = [];
      for (let j of ids)
        if (c[j] < 4) {
          c[j]++;
          if (sh(c, f) < s) {
            if (!s && (a[2].includes(j) || i === j)) fur = true;
            if (seen[j] < 4) {
              if (!s) {
                let v = score(c, j, o);
                detail.push(label(j) + "　" + (v ? v.desc : "无役，不能和牌"));
                if (v) points += v.pts * (4 - seen[j]);
              }
              n += 4 - seen[j];
              wait.push(label(j) + "×" + (4 - seen[j]));
            }
          }
          c[j]--;
        }
      if (!before) c[i]++;
      rows.push({
        i,
        s,
        n,
        wait,
        fur,
        detail,
        already,
        points: fur && !o.tsumo ? 0 : points,
        safe: threat.filter((k) => a[k].includes(i)).length,
      });
    }
  return rows.sort(
    (a, b) =>
      b.safe - a.safe ||
      a.s - b.s ||
      (o.weighted ? b.points - a.points : 0) ||
      b.n - a.n,
  );
}
const st = (s) => (s ? s + " 向听" : "听牌");
const nextDora = (i) =>
  i < 27
    ? i % 9 === 8
      ? i - 8
      : i + 1
    : i === 30
      ? 27
      : i === 33
        ? 31
        : i + 1;
