const MEMBERS = [
  ["규민", "공급", { 사과: 3200, 빵: 1600 }, {}],
  ["김수민", "만새기", { 만새기: 200 }, { 만새기: 100, 민트: 100, 사과: 800 }],
  ["루미티", "만새기", { 만새기: 200 }, { 만새기: 100, 민트: 100, 사과: 800 }],
  [
    "바엘리사",
    "만새기",
    { 만새기: 200 },
    { 만새기: 100, 민트: 100, 사과: 800 },
  ],
  ["서월", "민트", { 민트: 200 }, { 민트: 100, 만새기: 100, 사과: 800 }],
  [
    "아고",
    "새알·버섯",
    { 새알: 100, 버섯: 100 },
    { 새알: 50, 버섯: 50, 빵: 800 },
  ],
  ["이장", "민트", { 민트: 200 }, { 민트: 100, 만새기: 100, 사과: 800 }],
  [
    "제이케이",
    "만새기",
    { 만새기: 200 },
    { 만새기: 100, 민트: 100, 사과: 800 },
  ],
  [
    "채고애",
    "새알·버섯",
    { 새알: 100, 버섯: 100 },
    { 새알: 50, 버섯: 50, 빵: 800 },
  ],
  ["허브링", "민트", { 민트: 200 }, { 민트: 100, 만새기: 100, 사과: 800 }],
  ["로로", "민트", { 민트: 200 }, { 민트: 100, 만새기: 100, 사과: 800 }],
].map(([name, team, base, penalty]) => ({
  name,
  team,
  base,
  penalty,
  changes: [],
}));
// 날짜별 규칙 변경. 12/17부터 다금바리·해초 팀 이자는 해초 100, 다금바리 100, 빵 800.
// 새알·버섯 팀 이자는 새알 50, 버섯 50, 빵 800 그대로.
// from 날짜(한국 시간)부터 그 날의 기본 할당량과, 전날 미납 시 붙는 이자가 바뀝니다.
// 재료 이름은 안에서는 그대로(민트, 만새기) 두고 화면에서만 12/17부터 해초, 다금바리로 보여 줍니다.
const RULE_1217 = "2026-12-17",
  PENALTY_1217 = { 민트: 100, 만새기: 100, 빵: 800 };
for (const m of MEMBERS) {
  if (m.name === "규민")
    m.changes.push({ from: RULE_1217, base: { 빵: 8400 }, penalty: {} });
  else
    m.changes.push({
      from: RULE_1217,
      base: { ...m.base },
      // 새알·버섯 팀은 지각해도 새알, 버섯(표고), 빵만 붙어요 (기존 이자 그대로)
      penalty: m.team === "새알·버섯" ? { ...m.penalty } : { ...PENALTY_1217 },
    });
}
// 12/26부터 규민은 빵 대신 호박 6,400개와 코코아콩 3,200개. 다른 사람은 재료 이름이 바뀌고 수량은 그대로예요.
// 바뀐 재료도 안에서는 예전 이름(만새기, 민트, 새알, 버섯)으로 저장하고 화면에서만 새 이름으로 보여 줘요(app.js의 RENAMES).
// 그래서 이월분과 밀린 수량이 새 재료로 1:1로 이어져요. 수량을 바꿀 때는 Supabase의 hwari_submit도 똑같이 바꿔야 해요.
const RULE_1226 = "2026-12-26";
MEMBERS.find((m) => m.name === "규민").changes.push({
  from: RULE_1226,
  base: { 호박: 6400, 코코아콩: 3200 },
  penalty: {},
});
// 12/26부터 로로·허브링은 선인장(새알)과 솔방울(버섯), 아고·채고애는 발광버섯(민트)으로 담당을 맞바꿔요.
for (const m of MEMBERS) {
  if (["로로", "허브링"].includes(m.name))
    m.changes.push({
      from: RULE_1226,
      base: { 새알: 100, 버섯: 100 },
      penalty: {},
    });
  if (["아고", "채고애"].includes(m.name))
    m.changes.push({
      from: RULE_1226,
      base: { 민트: 200 },
      penalty: {},
    });
}
// 한 번만 적용하는 특수 규칙. 채고애의 12/22까지 밀린 수량에 코코아콩 4,000개를 더해요.
// Supabase의 hwari_submit에도 똑같이 들어 있어요.
const EXTRA_DUE = { "채고애|2026-12-22": { 코코아콩: 4000 } };
// 하루 지각비. 이 날짜의 지각분부터 재료 이자 대신 걷어요. Supabase의 hwari_fee_claim과 같아야 해요.
const LATE_FEE = 1500000,
  LATE_FEE_FROM = "2026-12-26";
// 지각한 날 목록(하루에 한 건). completed는 그 날 재료를 뒤늦게 다 채운 날
const lateDays = (model, today) =>
  model.all.filter(
    (r) => r.day >= LATE_FEE_FROM && r.day < today && !r.holiday && !r.onTime,
  );
// 납품 휴일(한국 시간). 이 날은 납품을 받지 않고, 할당량도 이자도 붙지 않아요.
// 휴일 전부터 밀린 수량은 그대로 남고, 휴일이 끝난 첫 납품일부터 이자가 다시 붙어요.
// 날짜를 바꿀 때는 Supabase의 hwari_submit 함수에 있는 v_holidays도 똑같이 바꿔야 해요.
const HOLIDAYS = ["2026-12-23", "2026-12-24", "2026-12-25"];
const isHoliday = (day) => HOLIDAYS.includes(day);
// 휴일이지만 다음 납품일 재료를 미리 받는 날. 할당량과 이자는 없고, 받은 만큼 이월돼요.
// Supabase의 hwari_submit에 있는 v_prepay와 날짜가 같아야 해요.
const PREPAY_DAYS = ["2026-12-25"];
// 납품을 아예 받지 않는 날
const isClosed = (day) => isHoliday(day) && !PREPAY_DAYS.includes(day);
// 그 날 납품할 수 있는 재료의 기준 할당량. 미리 받는 휴일에는 다음 납품일의 할당량
function openBase(member, day) {
  if (!isClosed(day)) while (isHoliday(day)) day = shift(day, 1);
  return rule(member, day).base;
}
// 이 날까지 남아 있던 이월분은 모두 없애요(12/26 재료 개편). 밀린 수량은 그대로 남아요.
// Supabase의 hwari_submit에 있는 v_carry_reset과 날짜가 같아야 해요.
const CARRY_RESET = "2026-12-25";
function rule(member, day) {
  if (isHoliday(day)) return { base: {}, penalty: {} };
  let r = { base: member.base, penalty: member.penalty };
  for (const c of member.changes || []) if (day >= c.from) r = c;
  // 지각비를 걷는 날부터는 재료 이자가 없어요
  return day >= LATE_FEE_FROM ? { base: r.base, penalty: {} } : r;
}
const ITEMS = [
  "사과",
  "빵",
  "만새기",
  "민트",
  "새알",
  "버섯",
  "호박",
  "코코아콩",
];
const kdate = (d = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(d));
const shift = (d, n) =>
  new Date(Date.parse(d + "T00:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0),
  plus = (o, k, n) => {
    if (n) o[k] = (o[k] || 0) + n;
  },
  clone = (o) => ({ ...o });
function calculate(member, events, start, asof = kdate(), forecast = 31) {
  const rows = {},
    pool = {},
    donations = {},
    details = {},
    all = [];
  // owing: 전 납품일을 못 채워서 다음 납품일에 이자가 붙는 상태. 휴일 동안은 그대로 이어져요.
  let owing = false,
    lastWork = null;
  if (start > asof)
    return { rows, pool, donations, details, all, remaining: {} };
  const active = events
    .filter(
      (e) =>
        e.member === member.name &&
        !e.voided_at &&
        kdate(e.submitted_at) >= start &&
        kdate(e.submitted_at) <= asof,
    )
    .sort(
      (a, b) =>
        Date.parse(a.submitted_at) - Date.parse(b.submitted_at) ||
        String(a.id).localeCompare(String(b.id)),
    );
  const by = {};
  for (const e of active) (by[kdate(e.submitted_at)] ??= []).push(e);
  function allocate(item, qty, day, arr, source) {
    for (const r of all) {
      if (qty <= 0) break;
      const n = Math.min(qty, r.remaining[item] || 0);
      if (n) {
        r.remaining[item] -= n;
        plus(r.filled, item, n);
        arr.push({ day: r.day, item, qty: n, source });
        qty -= n;
        if (!total(r.remaining) && !r.completed) r.completed = day;
      }
    }
    return qty;
  }
  for (let d = start; d <= asof; d = shift(d, 1)) {
    if (d === CARRY_RESET) for (const k of ITEMS) delete pool[k];
    const rl = rule(member, d),
      penalty = owing ? clone(rl.penalty) : {},
      required = clone(rl.base);
    for (const [k, v] of Object.entries(EXTRA_DUE[member.name + "|" + d] || {}))
      plus(penalty, k, v);
    for (const [k, v] of Object.entries(penalty)) plus(required, k, v);
    const r = {
      day: d,
      base: clone(rl.base),
      penalty,
      required,
      remaining: clone(required),
      filled: {},
      prepaid: {},
      submitted: {},
      donated: {},
      carried: {},
      completed: null,
      missed: false,
      onTime: false,
    };
    rows[d] = r;
    all.push(r);
    for (const item of ITEMS) {
      if (pool[item]) {
        const a = [];
        pool[item] = allocate(item, pool[item], d, a, "이월");
        for (const v of a) plus(rows[v.day].prepaid, item, v.qty);
      }
    }
    for (const e of by[d] || []) {
      const applied = [];
      const left = allocate(e.item, e.quantity, d, applied, "납품");
      plus(r.submitted, e.item, e.quantity);
      if (e.mode === "carry") {
        plus(pool, e.item, left);
        plus(r.carried, e.item, left);
      } else {
        plus(donations, e.item, left);
        plus(r.donated, e.item, left);
      }
      details[e.id] = { applied, surplus: left, mode: e.mode };
    }
    if (isHoliday(d)) {
      r.holiday = true;
      // 휴일 사이에 관리자가 밀린 수량을 정리해 주면 이자가 붙지 않아요
      owing = owing && total(lastWork.remaining) > 0;
      continue;
    }
    r.onTime = !total(r.remaining);
    r.missed = d < asof && !r.onTime;
    owing = !r.onTime;
    lastWork = r;
  }
  const remaining = {};
  for (const r of all)
    for (const [k, v] of Object.entries(r.remaining)) plus(remaining, k, v);
  const projectionPool = clone(pool);
  const future = [];
  for (let i = 1; i <= forecast; i++) {
    const day = shift(asof, i),
      rl = rule(member, day),
      penalty = owing ? clone(rl.penalty) : {},
      required = clone(rl.base),
      covered = {};
    for (const [k, v] of Object.entries(penalty)) plus(required, k, v);
    for (const [k, v] of Object.entries(required)) {
      const n = Math.min(projectionPool[k] || 0, v);
      if (n) {
        projectionPool[k] -= n;
        covered[k] = n;
      }
    }
    future.push({ day, required, covered, penalty });
    if (!isHoliday(day)) owing = false;
  }
  return { rows, pool, donations, details, all, remaining, future };
}

export {
  MEMBERS,
  ITEMS,
  kdate,
  shift,
  total,
  plus,
  calculate,
  rule,
  isHoliday,
  isClosed,
  openBase,
  LATE_FEE,
  lateDays,
};
