const el = (id) => document.getElementById(id);
const examples = [
  ["123456m123p45s11z7z", "4p", "19m2p", false],
  ["135m247p128s12345z", "7s", "1m6p9s", true],
  ["113355m2299p77s4z6z", "3z", "19s7z", false],
];
function review() {
  const result = el("result");
  el("tiles").replaceChildren();
  try {
    const h = parseTiles(el("hand").value),
      visible = parseTiles(el("indicator").value),
      river = parseTiles(el("river").value);
    if (h.length !== 14 || visible.length > 5)
      throw Error("请输入 14 张手牌，指示牌最多 5 张。");
    const state = [h.slice(0, 13), h.slice(13), [], [], river, []];
    const o = {
      meld: [],
      visible,
      dora: visible.map(nextDora),
      tsumo: true,
      seat: 28,
      round: 27,
    };
    const threat = el("reach").checked;
    const rows = decide(state, o, threat ? [4] : [], null);
    el("tiles").innerHTML = h
      .map(
        (i) =>
          '<b class="s' +
          Math.floor(i / 9) +
          '">' +
          label(i)[0] +
          "<br><em>" +
          (label(i)[1] || "字") +
          "</em></b>",
      )
      .join("");
    if (typeof rows === "string") {
      result.textContent = rows;
      return;
    }
    result.innerHTML = rows
      .slice(0, 3)
      .map((r, j) => {
        const risk = !threat
          ? ""
          : r.risk === 0
            ? "现物"
            : r.risk < 0.6
              ? "较低风险"
              : "需留意";
        return (
          "<article><span>" +
          risk +
          "</span><small>" +
          ["首选", "备选 02", "备选 03"][j] +
          "</small><b>打 " +
          label(r.i) +
          "</b>" +
          st(r.s) +
          "　·　有效 " +
          r.n +
          " 张<div>" +
          r.wait.slice(0, 4).join("　") +
          (r.wait.length > 4 ? " 等" : "") +
          "</div></article>"
        );
      })
      .join("");
  } catch (e) {
    result.textContent = e.message;
  }
}
function example() {
  const [hand, ind, river, reach] = examples[el("demo").selectedIndex];
  el("hand").value = hand;
  el("indicator").value = ind;
  el("river").value = river;
  el("reach").checked = reach;
  review();
}
el("demo").onchange = example;
el("reach").onchange = review;
el("form").onsubmit = (e) => {
  e.preventDefault();
  review();
};
example();
el("file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const out = el("prediction");
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = 12;
    canvas.height = 14;
    const g = canvas.getContext("2d");
    g.drawImage(bitmap, 0, 0, 12, 14);
    bitmap.close();
    const f = Array.from(g.getImageData(0, 0, 12, 14).data).filter(
      (_, i) => i % 4 !== 3,
    );
    const [id, conf] = faceScores(f, 0);
    const name = classifyFace(f, 0) < 0 ? "待确认" : label(id);
    out.textContent = name + " · 最高类别分数 " + (100 * conf).toFixed(1) + "%";
  } catch {
    out.textContent = "无法读取图片";
  }
};
