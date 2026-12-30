// 0..8 man, 9..17 pin, 18..26 sou, 27..33 honors
const ya = (i) => i >= 27 || i % 9 === 0 || i % 9 === 8;
function parseTiles(s) {
  s = s.toLowerCase().replace(/[ ,，]/g, "");
  if (!/^(?:[1-9]+[mps]|[1-7]+z)*$/.test(s))
    throw Error("牌码格式错误，请用 123m、456p、789s、11z 等格式");
  return (s.match(/\d+[mpsz]/g) || []).flatMap((g) =>
    [...g.slice(0, -1)].map(
      (d) => "mpsz".indexOf(g.slice(-1)) * 9 + Number(d) - 1,
    ),
  );
}
function decode(s) {
  let hidden = s.startsWith("*"),
    tiles = parseTiles(s.replace(/^\*/, "")).sort((x, y) => x - y),
    i = tiles[0];
  let seq =
    tiles.length === 3 &&
    i < 27 &&
    i % 9 <= 6 &&
    tiles[1] === i + 1 &&
    tiles[2] === i + 2;
  if (
    (!seq && (![3, 4].includes(tiles.length) || tiles.some((v) => v !== i))) ||
    (hidden && tiles.length !== 4)
  )
    throw Error("副露请每组填一个顺子、刻子或杠，星号只用于暗杠");
  return { i, seq, tiles, kan: tiles.length === 4, open: !hidden };
}
function score(c, w, o = {}) {
  let {
    meld = [],
    seat = 28,
    round = 27,
    riichi = 0,
    bonus = 0,
    tsumo = false,
    event = "",
    ippatsu = false,
    dora = [],
  } = o;
  let closed = !meld.some((g) => g.open),
    all = c
      .flatMap((n, i) => Array(n).fill(i))
      .concat(meld.flatMap((g) => g.tiles));
  let suits = new Set(all.filter((i) => i < 27).map((i) => (i / 9) | 0)).size,
    hon = all.some((i) => i >= 27),
    best = null;
  let value = (i) => +(i === round) + +(i === seat) + +(i >= 31);
  function calc(g, p, win, kind = "") {
    let y = [],
      yak = [],
      han = 0,
      mult = 0,
      fu = 20;
    function add(n, h = 1) {
      han += h;
      y.push(n + h + "番");
    }
    function big(n, h = 1) {
      mult += h;
      yak.push(n + (h === 2 ? "（双倍）" : ""));
    }
    let trip = g.filter((x) => !x.seq),
      tt = trip.map((x) => x.i),
      ss = g.filter((x) => x.seq).map((x) => x.i);
    let exposed = (x) => x.open || (!tsumo && x === win),
      暗 = trip.filter((x) => !exposed(x)).length;
    let pair = win === "pair",
      kans = trip.filter((x) => x.kan).length;
    if (kind === "orphans") {
      let pure = c[w] === 2;
      big(pure ? "国士无双十三面" : "国士无双", pure ? 2 : 1);
    }
    if (all.every((i) => i >= 27)) big("字一色");
    if (all.every((i) => i < 27 && ya(i))) big("清老头");
    if (all.every((i) => [19, 20, 21, 23, 25, 32].includes(i))) big("绿一色");
    if (tt.filter((i) => i >= 31).length === 3) big("大三元");
    let wind = tt.filter((i) => i >= 27 && i <= 30).length;
    if (wind === 4) big("大四喜", 2);
    if (wind === 3 && p >= 27 && p <= 30) big("小四喜");
    if (暗 === 4) big(pair ? "四暗刻单骑" : "四暗刻", pair ? 2 : 1);
    if (kans === 4) big("四杠子");
    if (!meld.length && suits === 1 && !hon) {
      let base = Math.floor(w / 9) * 9,
        pat = [3, 1, 1, 1, 1, 1, 1, 1, 3];
      if (pat.every((n, i) => c[base + i] >= n)) {
        let pure = c[w] === pat[w % 9] + 1;
        big(pure ? "纯正九莲宝灯" : "九莲宝灯", pure ? 2 : 1);
      }
    }
    if (event === "first" && tsumo && !meld.length)
      big(seat === 27 ? "天和" : "地和");
    if (closed && riichi) {
      add(riichi === 2 ? "两立直" : "立直", riichi);
      if (ippatsu) add("一发");
    }
    if (tsumo && closed) add("门前清自摸和");
    if (event === "last") add(tsumo ? "海底摸月" : "河底捞鱼");
    if (event === "kan" && (!tsumo || kans)) add(tsumo ? "岭上开花" : "抢杠");
    if (all.every((i) => !ya(i))) add("断幺九");
    if (all.every(ya)) add("混老头", 2);
    if (suits === 1) add(hon ? "混一色" : "清一色", (hon ? 3 : 6) - +!closed);
    if (kind === "pairs") {
      add("七对子", 2);
      fu = 25;
    } else if (!kind) {
      let tight =
        pair ||
        (win.seq &&
          (w === win.i + 1 ||
            (win.i % 9 === 0 && w === win.i + 2) ||
            (win.i % 9 === 6 && w === win.i)));
      let pin = closed && ss.length === 4 && !value(p) && !tight;
      if (pin) add("平和");
      if (closed) {
        let dup = [...new Set(ss)].reduce(
          (n, i) => n + Math.floor(ss.filter((j) => j === i).length / 2),
          0,
        );
        if (dup) add(dup === 2 ? "二杯口" : "一杯口", dup === 2 ? 3 : 1);
      }
      for (let i of tt) {
        if (i === seat) add("自风");
        if (i === round) add("场风");
        if (i >= 31) add("役牌" + label(i));
      }
      if (tt.filter((i) => i >= 31).length === 2 && p >= 31) add("小三元", 2);
      if (!ss.length) add("对对和", 2);
      if (暗 === 3) add("三暗刻", 2);
      if (kans === 3) add("三杠子", 2);
      let tri = (v) =>
        v.some((i) => i < 9 && v.includes(i + 9) && v.includes(i + 18));
      if (tri(tt)) add("三色同刻", 2);
      if (tri(ss)) add("三色同顺", closed ? 2 : 1);
      if (
        [0, 9, 18].some(
          (i) => ss.includes(i) && ss.includes(i + 3) && ss.includes(i + 6),
        )
      )
        add("一气通贯", closed ? 2 : 1);
      if (
        ss.length &&
        ya(p) &&
        tt.every(ya) &&
        ss.every((i) => i % 9 === 0 || i % 9 === 6)
      )
        add(hon ? "混全带幺九" : "纯全带幺九", (hon ? 2 : 3) - +!closed);
      fu +=
        2 * value(p) +
        (tight ? 2 : 0) +
        (tsumo ? (pin ? 0 : 2) : closed ? 10 : 0);
      for (let x of trip)
        fu += (x.kan ? 8 : 2) * (exposed(x) ? 1 : 2) * (ya(x.i) ? 2 : 1);
      fu = fu === 20 && !tsumo ? 30 : Math.ceil(fu / 10) * 10;
    }
    if (!han && !mult) return;
    let extra =
      bonus + dora.reduce((n, i) => n + all.filter((j) => j === i).length, 0);
    if (extra) add("宝牌合计", extra);
    let base = mult
      ? 8000 * mult
      : han >= 13
        ? 8000
        : han >= 11
          ? 6000
          : han >= 8
            ? 4000
            : han >= 6
              ? 3000
              : Math.min(2000, fu * 2 ** (han + 2));
    let up = (n) => Math.ceil(n / 100) * 100,
      bank = seat === 27;
    let pts = tsumo
      ? up(2 * base) + 2 * up(bank ? 2 * base : base)
      : up(base * (bank ? 6 : 4));
    let desc =
      (mult
        ? yak.join("、") + " · " + mult + "倍役满"
        : y.join("、") + " · " + han + "番" + fu + "符") +
      " · " +
      pts +
      "点";
    if (!best || pts > best.pts || (pts === best.pts && han > best.han))
      best = { desc, pts, han, fu, mult };
  }
  if (!meld.length) {
    if (c.filter((n) => n === 2).length === 7) calc([], -1, null, "pairs");
    if (ids.filter(ya).every((i) => c[i])) calc([], -1, null, "orphans");
  }
  let t = c.slice();
  function split(p, g) {
    let i = t.findIndex((n) => n > 0);
    if (i < 0) {
      if (g.length + meld.length !== 4) return;
      let groups = g.concat(meld);
      if (w === p) calc(groups, p, "pair");
      for (let x of g)
        if (x.i === w || (x.seq && w > x.i && w <= x.i + 2)) calc(groups, p, x);
      return;
    }
    if (t[i] >= 3) {
      t[i] -= 3;
      split(p, g.concat({ i }));
      t[i] += 3;
    }
    if (i < 27 && i % 9 <= 6 && t[i + 1] && t[i + 2]) {
      t[i]--;
      t[i + 1]--;
      t[i + 2]--;
      split(p, g.concat({ i, seq: true }));
      t[i]++;
      t[i + 1]++;
      t[i + 2]++;
    }
  }
  for (let p of ids)
    if (t[p] >= 2) {
      t[p] -= 2;
      split(p, []);
      t[p] += 2;
    }
  return best;
}
