// 등급별 금액 계산기 (일리아나 계정 전용 메뉴)
// 품목마다 빈 별·은별·금별 금액을 적어 두면 브라우저에 저장되고, 수량만 바꿔서 합계를 볼 수 있어요.
const KEY = "hwari-calc-v1";
const GR = [
  ["e", "빈 별"],
  ["s", "은별"],
  ["g", "금별"],
];
const blank = () => ({
  name: "",
  p: { e: "", s: "", g: "" },
  q: { e: "", s: "", g: "" },
});
let rows = [blank()];
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || "null");
  if (Array.isArray(saved) && saved.length) rows = saved;
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(rows));
  } catch (e) {}
};
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const fmt = (n) => Math.round(n).toLocaleString("ko-KR");
const num = (v) => (v === "" || v == null || isNaN(+v) ? 0 : +v);
const rowSum = (r) => GR.reduce((s, [k]) => s + num(r.p[k]) * num(r.q[k]), 0);
const rowQty = (r) => GR.reduce((s, [k]) => s + num(r.q[k]), 0);
function totalsHTML() {
  const sum = rows.reduce((s, r) => s + rowSum(r), 0);
  const byG = GR.map(([k, n]) => [
    n,
    rows.reduce((s, r) => s + num(r.p[k]) * num(r.q[k]), 0),
    rows.reduce((s, r) => s + num(r.q[k]), 0),
  ]);
  return `<div class="metric"><div class="label">총 금액</div><div class="num moneyplus">${fmt(sum)}</div><small>수량 ${fmt(rows.reduce((s, r) => s + rowQty(r), 0))}개</small></div>${byG
    .map(
      ([n, v, q]) =>
        `<div class="metric"><div class="label">${n}</div><div class="num">${fmt(v)}</div><small>${fmt(q)}개</small></div>`,
    )
    .join("")}`;
}
function rowHTML(r, i) {
  return `<div class="cc-row" data-row="${i}">
  <div class="cc-top"><input class="cc-name" data-f="name" value="${esc(r.name)}" placeholder="품목 이름 (예: 만새기 민트 스테이크)" aria-label="품목 이름"><button type="button" class="small ghost" data-del="${i}" aria-label="이 줄 지우기">지우기</button></div>
  <div class="cc-cells">${GR.map(
    ([k, n]) =>
      `<div class="cc-cell"><span class="cc-g">${n}</span><label>금액<input type="number" inputmode="numeric" min="0" data-f="p.${k}" value="${esc(r.p[k])}" placeholder="0" aria-label="${n} 금액"></label><label>수량<input type="number" inputmode="numeric" min="0" data-f="q.${k}" value="${esc(r.q[k])}" placeholder="0" aria-label="${n} 수량"></label><small class="cc-sub" data-sub="${k}">${fmt(num(r.p[k]) * num(r.q[k]))}</small></div>`,
  ).join("")}</div>
  <div class="cc-rowsum">이 품목 합계 <b data-rowsum>${fmt(rowSum(r))}</b></div></div>`;
}
export function calcView() {
  return `<section class="panel cc"><div class="panelhead"><div><h2>등급별 금액 계산기</h2><p>금액은 한 번 적어 두면 저장돼요. 수량만 바꿔서 합계를 보세요.</p></div><div class="actions"><button type="button" id="ccClearQ" class="ghost">수량 비우기</button><button type="button" id="ccAdd" class="primary">+ 품목 추가</button></div></div>
  <div class="metrics cc-total" id="ccTotal">${totalsHTML()}</div>
  <div class="cc-rows" id="ccRows">${rows.map(rowHTML).join("")}</div></section>`;
}
export function bindCalc(root = document) {
  const box = root.querySelector("#ccRows");
  if (!box) return;
  const redraw = () => {
    save();
    box.innerHTML = rows.map(rowHTML).join("");
    root.querySelector("#ccTotal").innerHTML = totalsHTML();
  };
  // 입력할 때는 입력칸을 다시 그리지 않고 숫자만 바꿔요
  box.oninput = (e) => {
    const t = e.target,
      f = t.dataset.f,
      el = t.closest("[data-row]");
    if (!f || !el) return;
    const r = rows[+el.dataset.row];
    if (f === "name") r.name = t.value;
    else {
      const [a, k] = f.split(".");
      r[a][k] = t.value;
      el.querySelector(`[data-sub="${k}"]`).textContent = fmt(
        num(r.p[k]) * num(r.q[k]),
      );
      el.querySelector("[data-rowsum]").textContent = fmt(rowSum(r));
      root.querySelector("#ccTotal").innerHTML = totalsHTML();
    }
    save();
  };
  box.onclick = (e) => {
    const b = e.target.closest("[data-del]");
    if (!b) return;
    rows.splice(+b.dataset.del, 1);
    if (!rows.length) rows.push(blank());
    redraw();
  };
  root.querySelector("#ccAdd").onclick = () => {
    rows.push(blank());
    redraw();
    box.querySelector(".cc-row:last-child .cc-name")?.focus();
  };
  root.querySelector("#ccClearQ").onclick = () => {
    rows.forEach((r) => GR.forEach(([k]) => (r.q[k] = "")));
    redraw();
  };
}
