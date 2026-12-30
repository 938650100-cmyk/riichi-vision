const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  vm = require("node:vm"),
  path = require("node:path");
const sandbox = vm.createContext({ assert, console });
for (const name of ["score", "hand", "policy", "face-net", "vision"])
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "../src", name + ".js"), "utf8"),
    sandbox,
  );
vm.runInContext("(" + checks.toString() + ")()", sandbox);
function checks() {
  let count = 0;
  function test(s, expected, o = {}, sets = "", points = 0) {
    let hand = parseTiles(s),
      c = ids.map((i) => hand.filter((j) => j === i).length),
      meld = sets ? sets.split(" ").map(decode) : [];
    assert.equal(hand.length + 3 * meld.length, 14, s);
    assert.equal(sh(c, meld.length), -1, s);
    let v = score(c, hand.at(-1), { ...o, meld });
    for (let key of expected.split(" "))
      assert((v?.desc || "无役").includes(key), s + " " + key + " " + v?.desc);
    if (points) assert.equal(v.pts, points);
    count++;
  }
  test("123m123p123s55p456s", "平和 三色同顺 30符", {}, "", 3900);
  test(
    "123m123p123s55p456s",
    "平和 三色同顺 20符 自摸",
    { tsumo: true },
    "",
    5200,
  );
  test("234m345p456s22p678s", "断幺九 立直 一发", { riichi: 1, ippatsu: true });
  test("123456789m22p456s", "一气通贯 两立直", { riichi: 2 });
  test("123123m456p66s789s", "一杯口");
  test("112233m445566p77s", "二杯口");
  test("1122m3344p5577s22z", "七对子 25符", {}, "", 1600);
  test("111m111p111s55z999m", "三色同刻 对对和 三暗刻 混老头");
  test("111555666z77z", "小三元 自风 场风 白 发", { seat: 27 }, "999p");
  test("123789m111p99s789s", "纯全带幺九");
  test("123789m111p99s111z", "混全带幺九");
  test("123456789m22m456m", "清一色");
  test("123456789m22m777z", "混一色 中");
  test("11z777m", "三杠子", {}, "1111s 5555m 8888p");
  test("123m456p789s22z", "无役", { bonus: 4 }, "456m");
  test("123m456p789s22z", "河底捞鱼", { event: "last" }, "456m");
  test("123m456p789s22z", "海底摸月", { event: "last", tsumo: true }, "456m");
  test("123m456p789s22z", "抢杠", { event: "kan" }, "456m");
  test("123m456p789s22z", "岭上开花", { event: "kan", tsumo: true }, "4444m");
  test("19m19p19s12345671z", "国士无双十三面");
  test("119m19p19s1234567z", "国士无双 ·");
  test("11123456789995m", "纯正九莲宝灯");
  test("11123455678999m", "九莲宝灯 ·");
  test("11122233344455z", "大四喜 字一色 四暗刻单骑");
  test("11122233344z789s", "小四喜");
  test("555666777z22m123s", "大三元");
  test("22233344466688s", "绿一色");
  test("111999m111999p11s", "清老头");
  test("111222333m55s666p", "四暗刻", { tsumo: true });
  test("11z", "四杠子", {}, "1111m 2222p 3333s *4444z");
  test("123m123p123s55p456s", "天和", {
    event: "first",
    tsumo: true,
    seat: 27,
  });
  test("123m123p123s55p456s", "地和", { event: "first", tsumo: true });
  test("123m456p789s22z", "立直", { riichi: 1 }, "*4444m");
  assert.equal([8, 17, 26, 30, 33].map(nextDora).join(), "0,9,18,27,31");
  assert.equal(
    danger(
      3,
      [3],
      ids.map(() => 0),
    ),
    0,
  );
  assert.equal(classifyFace([], 0), -2);
  assert.equal(faceScores(Array(504).fill(120), 0).length, 2);
  const h = parseTiles("123456m123p45s11z7z"),
    a = [h.slice(0, 13), h.slice(13), [], [], [], []],
    o = { meld: [], visible: [], dora: [], tsumo: true };
  assert.equal(solve(a)[0].i, 33);
  assert.equal(solve(a)[0].n, 8);
  assert.equal(decide(a, o, [], null)[0].i, 33);
  assert.match(
    solve([parseTiles("11111m123p123s123m"), [], [], [], [], []]),
    /超过/,
  );
  console.log(count + " checks passed");
}
