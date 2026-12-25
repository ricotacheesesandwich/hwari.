import { CONFIG } from "./config.js";
import {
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
} from "./engine.js";
import { profitView, bindProfit } from "./profit.js";
import { calcView, bindCalc } from "./calc.js";
// 요리 수익 검색 메뉴는 이 계정에서만 보여요
const PROFIT_USERS = ["일리아나"];
// 계산기 메뉴는 이 계정들에게 보여요
const CALC_USERS = ["일리아나", "로로"];
// 사람별 테마 색. 여기 없는 계정은 기본 분홍이에요
const USER_PALETTE = {
  로로: "green",
  규민: "sky",
  서월: "jade",
  허브링: "lavender",
  루미티: "mauve",
};
// 다크 모드 전환 버튼은 이 계정들에게 보여요. 고른 모드는 이 브라우저에 기억해요
const DARK_USERS = ["루미티"];
const MODE_KEY = "hwali-mode";
const darkOn = () =>
  DARK_USERS.includes(me?.name) && localStorage.getItem(MODE_KEY) === "dark";
const stagedConfirm = new Set();
const DEMO = false,
  KEY = "hwari-v2-demo-1";
const ACCOUNTS = [
  ...Array.from({ length: 4 }, (_, i) => ({
    name: "관리자 " + (i + 1),
    role: i < 2 ? "editor" : "viewer",
  })),
  ...MEMBERS.map((m) => ({ name: m.name, role: "supplier" })),
  { name: "일리아나", role: "cook" },
];
let me = null,
  db,
  events = [],
  ledger = [],
  audit = [],
  cooking = [],
  history = [],
  carryChecks = [],
  lateFees = [],
  start = kdate(),
  serverOffset = 0,
  sim = "",
  page = "overview",
  period = "2026-12-04",
  selected = kdate(),
  personalMonth = kdate().slice(0, 7) + "-01",
  models = {},
  toastTimer;
let ledgerMonth = null,
  operationStart = "2026-12-04",
  activityStart = null;
const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  fmt = (n) => Number(n || 0).toLocaleString("ko-KR"),
  money = (n) => fmt(n) + "원",
  list = (o, day) =>
    Object.entries(o || {})
      .filter(([, v]) => v > 0)
      .map(([k, v]) => `${lbl(k, day)} ${fmt(v)}개`)
      .join(" · ") || "없음";
// 화면에 보이는 재료 이름만 날짜에 따라 바뀌어요. 저장되는 값은 그대로 민트, 만새기, 새알, 버섯이에요.
// 최신 날짜가 위로 오게 적어 주세요.
const RENAMES = [
  [
    "2026-12-25",
    { 만새기: "철갑상어", 민트: "발광버섯", 새알: "선인장", 버섯: "솔방울" },
  ],
  ["2026-12-17", { 만새기: "다금바리", 민트: "해초" }],
];
function lbl(item, day) {
  const d = day || today();
  return RENAMES.find(([from]) => d >= from)?.[1][item] || item;
}
// 여러 날을 합친 재료별 수량. 이름은 lbl로 그날의 이름을 붙여서 넘겨요
const namedList = (sum) =>
  Object.entries(sum)
    .map(([k, v]) => `${k} ${fmt(v)}개`)
    .join(" · ") || "없음";
// 재료별 누적 기부량. 기부한 날에 쓰던 이름으로 보여 줘요
const giftList = (model) => {
  const sum = {};
  for (const r of model.all)
    for (const [k, v] of Object.entries(r.donated)) plus(sum, lbl(k, r.day), v);
  return namedList(sum);
};
// 그 날 적용되는 기본 할당량과 이자
const ruleNow = (m, day) => rule(m, day || today());
const timestamp = () =>
    sim && DEMO
      ? new Date(sim + ":00+09:00").toISOString()
      : new Date(Date.now() + serverOffset).toISOString(),
  today = () => kdate(timestamp()),
  time = (t) =>
    new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(t)),
  dt = (t) => kdate(t) + " " + time(t),
  uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    Date.now() + "-" + Math.random().toString(36).slice(2);
const editor = () => me?.role === "editor",
  admin = () => ["editor", "viewer"].includes(me?.role),
  cook = () => me?.role === "cook",
  canConfirm = () => editor() || cook(),
  own = () => MEMBERS.find((m) => m.name === me.name),
  active = () => events.filter((e) => !e.voided_at),
  validLedger = () => ledger.filter((e) => !e.voided_at),
  showMembers = () => (admin() || cook() ? MEMBERS : [own()]);
function notify(t) {
  // 팝업(dialog)이 열려 있으면 바깥 알림은 흐린 배경 뒤에 가려지므로 팝업 안으로 옮겨요
  const toast = $("#toast"),
    d = $("#modal"),
    host = d?.open ? d : document.body;
  if (toast.parentNode !== host) host.appendChild(toast);
  if (host === d && !d.dataset.toastBack) {
    d.dataset.toastBack = "1";
    d.addEventListener("close", () => {
      if (d.contains(toast)) document.body.appendChild(toast);
    });
  }
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 3800);
}
function save() {
  localStorage.setItem(
    KEY,
    JSON.stringify({
      events,
      ledger,
      audit,
      cooking,
      start,
      sim,
      carryChecks,
      lateFees,
    }),
  );
}
function seed(clean = false) {
  events = [];
  ledger = [];
  audit = [];
  cooking = [];
  sim = "";
  start = kdate();
  if (!clean) {
    start = shift(kdate(), -1);
    for (const m of MEMBERS) {
      for (const [item, quantity] of Object.entries(m.base)) {
        if (m.name !== "김수민")
          events.push({
            id: uid(),
            member: m.name,
            item,
            quantity,
            mode: "carry",
            submitted_at: start + "T08:00:00+09:00",
            confirmed_at: start + "T10:00:00+09:00",
            confirmed_by: "관리자 1",
          });
      }
    }
    for (const m of MEMBERS.slice(0, 5)) {
      if (m.name === "김수민") continue;
      for (const [item, quantity] of Object.entries(m.base))
        events.push({
          id: uid(),
          member: m.name,
          item,
          quantity,
          mode: "carry",
          submitted_at: new Date(
            Math.min(Date.now(), Date.parse(kdate() + "T09:00:00+09:00")),
          ).toISOString(),
          confirmed_at: null,
        });
    }
    ledger = [
      {
        id: uid(),
        entry_date: start,
        kind: "income",
        category: "전체 요리 판매",
        amount: 2986000,
        note: "체험용 예시",
        created_at: start + "T15:00:00+09:00",
      },
      {
        id: uid(),
        entry_date: start,
        kind: "expense",
        category: "재료 구매",
        amount: 48000,
        note: "체험용 예시",
        created_at: start + "T15:01:00+09:00",
      },
    ];
  }
  save();
}
// 로그인이 만료되면 요청이 비로그인으로 가서 "permission denied"나 JWT 오류가 나요.
const isAuthError = (e) =>
  /permission denied|jwt|auth session missing|refresh token|not authenticated|invalid claim/i.test(
    String(e?.message || e || ""),
  );
let sessionExpiredNote = "";
async function showError(e) {
  if (!DEMO && db && isAuthError(e)) {
    // 로그인이 살아 있으면 진짜 권한 오류이니 그대로 보여 주고,
    // 로그인이 풀렸으면(토큰 갱신 실패) 로그인 화면으로 보내요
    let alive = false;
    try {
      const { data } = await db.auth.getSession();
      alive = !!data?.session;
    } catch {}
    if (alive) {
      notify(e?.message || String(e));
      return;
    }
    try {
      await db.auth.signOut({ scope: "local" });
    } catch {}
    if ($("#modal").open) $("#modal").close();
    me = null;
    sessionExpiredNote =
      "로그인이 만료됐어요. 다시 로그인해 주세요. 방금 한 작업은 저장되지 않았으니 로그인 후 다시 해 주세요.";
    render();
    return;
  }
  notify(e?.message || String(e));
}
function unwrap(r) {
  if (r.error) throw r.error;
  return r.data;
}
async function load() {
  if (DEMO) {
    let s;
    try {
      s = JSON.parse(localStorage.getItem(KEY));
    } catch {}
    if (s) ({ events, ledger, audit, cooking, start, sim } = s);
    else seed();
    carryChecks = s?.carryChecks || [];
    lateFees = s?.lateFees || [];
    return;
  }
  const clock = unwrap(await db.rpc("hwari_clock"));
  serverOffset = Date.parse(clock) - Date.now();
  const settings = unwrap(
    await db.from("hwari_settings").select("*").eq("id", 1).single(),
  );
  operationStart = settings.start_date;
  start = settings.calculation_start_date || operationStart;
  activityStart = settings.activity_start_at || null;
  const fetchAll = async (t) => {
    let all = [];
    for (let i = 0; ; i += 500) {
      const r = unwrap(
        await db
          .from(t)
          .select("*")
          .order("id")
          .range(i, i + 499),
      );
      all.push(...r);
      if (r.length < 500) return all;
    }
  };
  [events, ledger, audit, cooking, history] = await Promise.all(
    [
      "hwari_deliveries",
      "hwari_ledger",
      "hwari_audit",
      "hwari_cooking",
      "hwari_history",
    ].map(fetchAll),
  );
  // 이월 확인 표가 아직 없으면(SQL 실행 전) 빈 목록으로 두고 나머지는 그대로 보여 줘요
  try {
    carryChecks = await fetchAll("hwari_carry_checks");
  } catch {
    carryChecks = [];
  }
  try {
    lateFees = await fetchAll("hwari_late_fees");
  } catch {
    lateFees = [];
  }
}
const historical = (name, day) =>
  history.find((h) => h.member === name && h.day === day);
const pending = (e) => !e.legacy_credit && !e.confirmed_at;
// 이 날짜부터 이월로 채워진 날은 관리자가 확인하기 전까지 노란색(이월 확인 대기)으로 보여요
const CARRY_CHECK_FROM = "2026-12-17";
const carryCheck = (name, day) =>
  carryChecks.find((c) => c.member === name && c.day === day);
const carryPending = (name, day) => {
  const r = models[name]?.rows[day];
  return !!(
    r &&
    day >= CARRY_CHECK_FROM &&
    day <= today() &&
    total(r.prepaid) > 0 &&
    !carryCheck(name, day)
  );
};
function dataSig() {
  try {
    return JSON.stringify([
      events,
      ledger,
      audit,
      cooking,
      typeof history !== "undefined" && Array.isArray(history) ? history : 0,
      carryChecks,
      lateFees,
      start,
      today(),
    ]);
  } catch {
    return String(Math.random());
  }
}
function covered(name, day) {
  if (isHoliday(day)) return false;
  const h = historical(name, day),
    model = models[name],
    r = model?.rows[day],
    f = model?.future?.find((x) => x.day === day);
  return h
    ? h.checked
    : !!(
        r?.onTime ||
        r?.completed ||
        (f && total(f.covered) === total(f.required))
      );
}
function recompute() {
  models = {};
  for (const m of showMembers())
    models[m.name] = calculate(
      m,
      events.filter(
        (e) => Date.parse(e.submitted_at) <= Date.parse(timestamp()),
      ),
      start,
      today(),
    );
}
function metric(label, n, sub) {
  return `<div class="metric"><div class="label">${label}</div><div class="num">${n}</div><small>${sub}</small></div>`;
}
function panel(title, sub, body, right = "") {
  return `<section class="panel"><div class="panelhead"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${right}</div>${body}</section>`;
}
function table(headers, rows, extra = "") {
  return `<div class="tablewrap stackable"><table ${extra}><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${
    rows.length
      ? rows
          .map(
            (r) =>
              `<tr>${r
                .map(
                  (v, i) =>
                    `<td data-label="${String(headers[i] ?? "")
                      .replace(/<[^>]*>/g, "")
                      .replace(/"/g, "&quot;")}">${v}</td>`,
                )
                .join("")}</tr>`,
          )
          .join("")
      : `<tr><td colspan="${headers.length}" class="empty">기록이 없습니다.</td></tr>`
  }</tbody></table></div>`;
}
function badge(t, c = "") {
  return `<span class="badge ${c}">${t}</span>`;
}
function progress(p) {
  return `<div class="barline"><i style="width:${Math.max(0, Math.min(p, 100))}%"></i></div>`;
}
function state(m, d) {
  const model = models[m.name],
    r = model.rows[d];
  const h = historical(m.name, d);
  if (h)
    return h.checked
      ? ["ok", "✓", "기존 출석표 완료"]
      : ["future", "–", "기존 미체크 · 이자 미소급"];
  if (d < operationStart) return ["future", "·", "운영 시작 전"];
  if (d < start) return ["future", "·", "이전 기록 없음 · 이자 미소급"];
  if (isHoliday(d)) return ["future holiday", "휴", "휴일 · 납품 없음"];
  if (d > today()) {
    const f = model.future?.find((x) => x.day === d);
    return f && total(f.covered) > 0
      ? [
          total(f.covered) === total(f.required) ? "pre" : "partial",
          total(f.covered) === total(f.required) ? "✓" : "◐",
          "이월 예정 " + list(f.covered, d),
        ]
      : ["future", "·", "예정"];
  }
  if (!r) return ["future", "·", "기록 없음"];
  if (r.onTime) {
    const es = active().filter(
      (e) => e.member === m.name && kdate(e.submitted_at) === d,
    );
    if (!es.some(pending) && carryPending(m.name, d))
      return ["carry", "✓", "이월 충당 · 확인 대기"];
    return [
      es.some(pending) ? "wait" : "ok",
      "✓",
      es.some(pending)
        ? "납품 완료 · 실물 확인 대기"
        : es.some((e) => e.legacy_credit)
          ? "기존 표 완료"
          : "기한 내 완료",
    ];
  }
  if (r.completed) return ["late", "✓", "지각 완료 " + r.completed];
  if (d < today()) return ["late", "!", "기한 초과 · " + list(r.remaining, d)];
  if (total(r.filled) > 0) return ["partial", "◐", "부분 납품"];
  return ["miss", "–", "미납품"];
}
function hasGift(name, day) {
  return total(models[name]?.rows[day]?.donated || {}) > 0;
}
function calendar() {
  const days = Array.from({ length: 28 }, (_, i) => shift(period, i)),
    workCount = days.filter((d) => !isHoliday(d)).length,
    members = showMembers();
  let html = `<div class="tablewrap cal-wrap"><table class="calendar" data-stamp="c${period}${members.length}"><thead><tr><th>담당자</th><th>완료·선납 일수</th><th>달성률</th><th>진행 현황</th>${days.map((d) => `<th class="${d === today() ? "tcol-h" : ""}">${Number(d.slice(5, 7))}/${Number(d.slice(8))}<small>${["일", "월", "화", "수", "목", "금", "토"][new Date(d + "T00:00Z").getUTCDay()]}</small></th>`).join("")}</tr></thead><tbody>`;
  let ri = 0;
  for (const m of members) {
    ri++;
    const n = days.filter((d) => covered(m.name, d)).length,
      p = (n / workCount) * 100;
    html += `<tr><td>${m.name}</td><td>${n}일</td><td>${p.toFixed(1)}%</td><td>${progress(p)}</td>${days
      .map((d, j) => {
        const [c, mark, t] = state(m, d);
        return `<td class="cell ${c} ${c === "late" && mark === "✓" ? "late-done" : ""} ${d === today() ? "tcol" : ""}" style="--r:${ri}"><button data-detail="${m.name}|${d}" title="${esc(t)}" aria-label="${m.name} ${d} ${esc(t)}"><i class="mk">${mark}</i>${hasGift(m.name, d) ? '<span class="gift-star" title="기부">★</span>' : ""}</button></td>`;
      })
      .join("")}</tr>`;
  }
  if (admin()) {
    for (const [label, fn] of [
      [
        "일별 완료 인원",
        (d) =>
          isHoliday(d)
            ? "휴일"
            : members.filter((m) => covered(m.name, d)).length + "명",
      ],
      [
        "일별 달성률",
        (d) =>
          isHoliday(d)
            ? "–"
            : Math.round(
                (members.filter((m) => covered(m.name, d)).length / 11) * 100,
              ) + "%",
      ],
    ])
      html += `<tr class="sumrow"><td colspan="4">${label}</td>${days.map((d) => `<td class="${d === today() ? "tcol-s" : ""}">${fn(d)}</td>`).join("")}</tr>`;
  }
  return (
    html +
    '</tbody></table></div><div class="legend cal-legend"><span class="ck ok"><i>✓</i>완료</span><span class="ck wait"><i>✓</i>확인 대기</span><span class="ck carry"><i>✓</i>이월 확인 대기</span><span class="ck late-done"><i>✓</i>지각 완료</span><span class="ck late"><i>!</i>기한 초과</span><span class="ck partial"><i>◐</i>부분 납품</span><span class="ck pre"><i>✓</i>이월 예정</span><span class="ck miss"><i>–</i>미납품</span><span class="ck future"><i>·</i>예정</span><span class="ck future"><i>휴</i>휴일</span><span><b class="gift-star">★</b> 기부</span><span class="cal-hint">칸을 누르면 하루 내역서 · 표는 잡고 좌우로 끌 수 있어요</span></div>'
  );
}
function defaultPeriod() {
  const d = today(),
    n = Math.max(
      0,
      Math.floor(
        (Date.parse(d + "T00:00Z") - Date.parse(operationStart + "T00:00Z")) /
          86400000 /
          28,
      ),
    );
  return shift(operationStart, n * 28);
}
function periodControl() {
  return `<div class="actions"><button data-period="-28">‹</button><input id="period" type="date" value="${period}" aria-label="출석표 시작일"><button data-period="28">›</button></div>`;
}
let logFilters = { person: "", from: "", to: "", type: "" };
const PAGE_SIZE = 10;
let pages = {},
  stampSeen = {};
function paged(key, rows) {
  const n = Math.max(1, Math.ceil(rows.length / PAGE_SIZE)),
    p = Math.min(Math.max(1, pages[key] || 1), n);
  pages[key] = p;
  return {
    rows: rows.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE),
    bar: pager(key, p, n, rows.length),
  };
}
function pager(key, p, n, count) {
  if (n <= 1)
    return count ? `<p class="pager-count">총 ${fmt(count)}건</p>` : "";
  const nums = [
      ...new Set([1, n, p - 1, p, p + 1].filter((x) => x >= 1 && x <= n)),
    ].sort((a, b) => a - b),
    out = [];
  nums.forEach((x, i) => {
    if (i && x - nums[i - 1] > 1)
      out.push('<span class="pager-gap" aria-hidden="true">…</span>');
    out.push(
      `<button type="button" class="pager-num ${x === p ? "on" : ""}" data-page="${key}|${x}" ${x === p ? 'aria-current="page"' : ""} aria-label="${x}쪽">${x}</button>`,
    );
  });
  return `<nav class="pager" aria-label="쪽 이동"><span class="pager-count">총 ${fmt(count)}건 · ${p} / ${n}쪽</span><div class="pager-btns"><button type="button" class="pager-arrow" data-page="${key}|${p - 1}" ${p <= 1 ? "disabled" : ""} aria-label="이전 쪽">‹</button>${out.join("")}<button type="button" class="pager-arrow" data-page="${key}|${p + 1}" ${p >= n ? "disabled" : ""} aria-label="다음 쪽">›</button></div></nav>`;
}
function stampOnce(key) {
  if (stampSeen[key]) return "";
  stampSeen[key] = 1;
  return "stamp";
}
let navPrev = null;
function moveNavInd() {
  const nav = document.querySelector?.(".nav"),
    ind = nav?.querySelector?.(".nav-ind"),
    act = nav?.querySelector?.("button.active");
  if (!ind || !act || typeof act.offsetLeft !== "number") return;
  const to = {
      x: act.offsetLeft,
      y: act.offsetTop,
      w: act.offsetWidth,
      h: act.offsetHeight,
    },
    set = (r) => {
      ind.style.transform = `translate(${r.x}px,${r.y}px)`;
      ind.style.width = r.w + "px";
      ind.style.height = r.h + "px";
    };
  if (
    navPrev &&
    (navPrev.x !== to.x || navPrev.y !== to.y) &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    ind.style.transition = "none";
    set(navPrev);
    ind.getBoundingClientRect();
    ind.style.transition = "";
    requestAnimationFrame(() => set(to));
  } else {
    ind.style.transition = "none";
    set(to);
    ind.getBoundingClientRect?.();
    ind.style.transition = "";
  }
  navPrev = to;
}
if (typeof window !== "undefined" && window.addEventListener)
  window.addEventListener("resize", () => {
    navPrev = null;
    moveNavInd();
  });
let stampArm = null;
function armStamp() {
  if (stampArm) {
    stampArm.abort();
    stampArm = null;
  }
  const t = document.querySelector?.("table.calendar[data-stamp]");
  if (!t || !t.dataset?.stamp || !document.addEventListener) return;
  const key = t.dataset.stamp;
  if (stampSeen[key]) return;
  const ac = new AbortController();
  stampArm = ac;
  let started = false;
  const go = () => {
    if (stampSeen[key]) return;
    stampSeen[key] = 1;
    t.classList.add("stamp-go");
    ac.abort();
  };
  const start = () => {
    if (started) return;
    started = true;
    if (typeof IntersectionObserver === "undefined") return go();
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((x) => x.isIntersecting)) {
          io.disconnect();
          go();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(t);
    ac.signal.addEventListener("abort", () => io.disconnect());
  };
  ["scroll", "wheel", "touchmove"].forEach((ev) =>
    document.addEventListener(ev, start, {
      passive: true,
      capture: true,
      signal: ac.signal,
    }),
  );
}
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("click", (e) => {
    if (!e.target.closest?.(".hg-halo")) return;
    hgFlipUntil = Date.now() + 1150;
    document.querySelectorAll(".hourglass").forEach((h) => {
      h.classList.remove("is-flipping");
      void h.getBoundingClientRect();
      h.classList.add("is-flipping");
    });
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-page]");
    if (!b || b.disabled) return;
    const [k, n] = b.dataset.page.split("|");
    pages[k] = Number(n);
    render();
    const a = document.getElementById("pg-" + k);
    if (a)
      a.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
  });
  let drag = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const w = e.target.closest?.(".tablewrap,.ledger-cal-scroll");
    if (
      !w ||
      w.scrollWidth <= w.clientWidth ||
      e.target.closest("input,select,textarea,label")
    )
      return;
    drag = { w, x: e.clientX, left: w.scrollLeft, moved: false };
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 5) {
      drag.moved = true;
      drag.w.classList.add("dragging");
    }
    if (drag.moved) drag.w.scrollLeft = drag.left - dx;
  });
  document.addEventListener("pointerup", () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.w.classList.remove("dragging");
    if (d.moved) {
      const stop = (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      document.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(
        () => document.removeEventListener("click", stop, { capture: true }),
        50,
      );
    }
  });
}
function logEntries(rows = active()) {
  return [
    ...rows
      .filter((e) => !e.legacy_credit)
      .map((e) => ({
        at: e.submitted_at,
        actor: e.member,
        member: e.member,
        type: "납품 등록",
        desc: `${lbl(e.item, kdate(e.submitted_at))} ${fmt(e.quantity)}개${models[e.member]?.details[e.id]?.surplus ? " · " + (e.mode === "carry" ? "이월" : "기부") + " " + fmt(models[e.member].details[e.id].surplus) + "개" : ""}`,
      })),
    ...rows
      .filter((e) => e.confirmed_at && !e.legacy_credit)
      .map((e) => ({
        at: e.confirmed_at,
        actor: e.confirmed_by || "관리자",
        member: e.member,
        type: "실물 확인",
        desc:
          e.member +
          " " +
          lbl(e.item, kdate(e.submitted_at)) +
          " " +
          fmt(e.quantity) +
          "개",
      })),
    ...audit
      .filter((a) => admin() || cook() || a.member === me.name)
      .map((a) => ({
        at: a.created_at,
        actor: a.actor,
        member: a.member,
        type: a.action,
        desc: a.detail,
      })),
    ...cooking.flatMap((x) => [
      ...(x.legacy_import
        ? []
        : [
            {
              at: x.created_at,
              actor: x.actor,
              member: "일리아나",
              type: "요리 납품",
              desc:
                x.dish +
                " " +
                fmt(x.quantity) +
                "개" +
                (cookDay(x) !== kdate(x.created_at)
                  ? " · " + cookDay(x) + " 요리"
                  : ""),
            },
          ]),
      ...(x.received_at
        ? [
            {
              at: x.received_at,
              actor: x.received_by || "관리자",
              member: "일리아나",
              type: "요리 수령",
              desc: x.dish + " " + fmt(x.quantity) + "개",
            },
          ]
        : []),
    ]),
    ...ledger
      .filter((x) => x.created_at && x.actor !== "기존 데이터 이전")
      .map((x) => ({
        at: x.created_at,
        actor: x.actor || "관리자",
        type: "가계부 등록",
        desc: x.category + " " + money(x.amount),
      })),
  ]
    .filter(
      (x) =>
        x.actor !== "기존 데이터 이전" &&
        (!activityStart || Date.parse(x.at) >= Date.parse(activityStart)),
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
function logs(rows = active(), limit = 20, filter = null, pageKey = "") {
  let x = logEntries(rows)
    .filter(
      (r) =>
        !filter ||
        ((!filter.person ||
          r.actor === filter.person ||
          r.member === filter.person) &&
          (!filter.from || kdate(r.at) >= filter.from) &&
          (!filter.to || kdate(r.at) <= filter.to) &&
          (!filter.type || r.type === filter.type)),
    )
    .slice(0, limit);
  let bar = "";
  if (pageKey) {
    const pg = paged(pageKey, x);
    x = pg.rows;
    bar = pg.bar;
  }
  return x.length
    ? x
        .map(
          (r) =>
            `<div class="log"><span class="dot"></span><div><strong>${esc(r.actor)} · ${esc(r.type)}</strong><p>${esc(r.desc)}</p></div><time>${dt(r.at)}</time></div>`,
        )
        .join("") + bar
    : '<div class="empty">조건에 맞는 활동 기록이 없습니다.</div>';
}
function logsView() {
  const types = [
    ...new Set([
      "납품 등록",
      "실물 확인",
      "납품 정정",
      "납품 취소",
      "요리 납품",
      "요리 수령",
      "가계부 등록",
      "가계부 정정",
      "가계부 취소",
      ...logEntries().map((x) => x.type),
    ]),
  ];
  const opt = (v, sel) =>
    `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(v)}</option>`;
  return panel(
    "활동 로그",
    "등록자 또는 대상자, 날짜 범위, 활동 종류를 기준으로 조회",
    `<div class="log-filters"><div class="field"><label>사람</label><select id="logPerson"><option value="">전체</option>${ACCOUNTS.map((a) => opt(a.name, logFilters.person)).join("")}</select></div><div class="field"><label>시작 날짜</label><input id="logFrom" type="date" value="${logFilters.from}"></div><div class="field"><label>종료 날짜</label><input id="logTo" type="date" value="${logFilters.to}"></div><div class="field"><label>활동 종류</label><select id="logType"><option value="">전체</option>${types.map((t) => opt(t, logFilters.type)).join("")}</select></div><button id="resetLogs">초기화</button></div><div id="filteredLogs" class="page-anchor" data-anchor="logs"><span id="pg-logs" class="pg-anchor"></span>${logs(active(), Infinity, logFilters, "logs")}</div>`,
  );
}
const HG_GLASS =
  "M22 20H128C128 64 86 97 78.6 115C86 133 128 166 128 210H22C22 166 64 133 71.4 115C64 97 22 64 22 20Z";
let hgPrevDay = null,
  hgFlipUntil = 0,
  hgSeq = 0,
  hgIntro = false;
function hourglass() {
  const id = "hgclip" + ++hgSeq;
  return `<svg class="hourglass" viewBox="0 0 150 230" aria-hidden="true" focusable="false"><defs><clipPath id="${id}"><path d="${HG_GLASS}"/></clipPath></defs><g class="hg-body"><path class="hg-glass" d="${HG_GLASS}"/><g clip-path="url(#${id})"><path class="hg-sand hg-top" d=""/><line class="hg-stream" x1="75" y1="112" x2="75" y2="204"/><g class="hg-grains"><circle cx="75" cy="119" r="2.3"/><circle cx="73.8" cy="119" r="1.8"/><circle cx="76.2" cy="119" r="2"/><circle cx="74.6" cy="119" r="1.7"/><circle cx="75.4" cy="119" r="2.1"/></g><path class="hg-sand hg-pile" d=""/></g><path class="hg-shine" d="M33 31C35 57 49 78 61 92"/><rect class="hg-post" x="12" y="16" width="5" height="198" rx="2.5"/><rect class="hg-post" x="133" y="16" width="5" height="198" rx="2.5"/><rect class="hg-cap" x="7" y="7" width="136" height="13" rx="6.5"/><rect class="hg-cap" x="7" y="210" width="136" height="13" rx="6.5"/></g></svg>`;
}
function sand(svg, f) {
  f = Math.max(0, Math.min(1, f));
  const top = 91 * Math.sqrt(f),
    pile = 84 * Math.pow(1 - f, 1.15),
    y = 207 - pile,
    ty = 115 - top;
  svg
    .querySelector(".hg-top")
    .setAttribute(
      "d",
      top < 0.5
        ? ""
        : `M0 ${ty.toFixed(2)}Q75 ${(ty + 7).toFixed(2)} 150 ${ty.toFixed(2)}V116H0Z`,
    );
  svg
    .querySelector(".hg-pile")
    .setAttribute(
      "d",
      pile < 0.5
        ? ""
        : `M0 236V${(y + 9).toFixed(2)}Q75 ${(y - 15).toFixed(2)} 150 ${(y + 9).toFixed(2)}V236Z`,
    );
  svg
    .querySelector(".hg-stream")
    .setAttribute("y2", Math.max(118, y - 3).toFixed(2));
  svg.style.setProperty("--fall", Math.max(8, y - 122).toFixed(1) + "px");
  svg.classList.toggle("is-still", f <= 0 || f >= 1);
}
function timeBlock() {
  return `<div class="timebox"><div class="hg-halo">${hourglass()}</div><div class="time-label">자정까지 남은 시간</div><div class="time-value" id="countdown" role="timer"><b data-cd="0">--</b><small>시간</small><b data-cd="1">--</b><small>분</small><b data-cd="2">--</b><small>초</small></div><div class="time-sub">${today()} 24:00 KST 마감</div></div>`;
}
function hero() {
  return timeBlock();
}
function overview() {
  const done = MEMBERS.filter(
    (m) => models[m.name].rows[today()]?.onTime,
  ).length;
  return (
    `<section class="today-row admin-today"><div class="admin-lead"><h2>매일의 납품, 한눈에.</h2><p class="muted">한국 시간 자정 마감 · 납품 시간과 실물 확인 시간을 별도로 기록합니다.</p><div class="metrics">${metric("총 납품 인원", "11명", "재료 납품자")}${metric("오늘 할당량 완료", isHoliday(today()) ? "휴일" : done + " / 11명", isHoliday(today()) ? "오늘은 납품을 받지 않아요" : "기한 내 수량 충족")}${metric("하루 납품 달성률", isHoliday(today()) ? "–" : ((done / 11) * 100).toFixed(1) + "%", isHoliday(today()) ? "휴일은 달성률에서 빠져요" : "오늘 기본량 및 이자 충족 인원")}${metric("실물 확인 대기", active().filter(pending).length + "건", "전체 미확인 재료 기록")}</div></div>${timeBlock()}</section>` +
    panel(
      "일일 납품 완료 체크리스트",
      period + " ~ " + shift(period, 27) + " · 날짜별 칸을 클릭하여 확인",
      calendar(),
      periodControl(),
    ) +
    feePanelAdmin() +
    panel(
      "완성 요리 수령 확인",
      "일리아나가 등록한 최종 요리를 수령한 후 체크하세요.",
      cookingTable(cookingPending()),
      `<div class="actions">${badge(cookingPending().length + "건 미확인")}<button class="small" data-nav="cookingLogs">요리 로그 보기</button></div>`,
    ) +
    `<div class="split">${panel("오늘의 납품 현황", "기본 할당량 + 이자 + 이전 미납", dailyTable())}${panel("최근 활동 로그", "등록 시각 · 실물 확인 · 수정 이력", logs(active(), 8), '<button class="small" data-nav="logs">전체 보기</button>')}</div>`
  );
}
function dailyTable() {
  return table(
    ["담당자", "기본 할당량", "남은 납품량", "상태"],
    MEMBERS.map((m) => {
      const r = models[m.name],
        st = state(m, today());
      return [
        m.name,
        isHoliday(today()) ? "휴일" : list(ruleNow(m).base),
        list(r?.remaining),
        badge(
          st[2].split(" · ")[0],
          st[0] === "late" ? "late" : st[0] === "ok" ? "ok" : "",
        ),
      ];
    }),
  );
}
function quota(m) {
  const model = models[m.name],
    r = model.rows[today()];
  if (!r) return '<p class="empty">운영 시작 전입니다.</p>';
  const overdue = {};
  for (const old of model.all.filter((x) => x.day < today()))
    for (const [k, v] of Object.entries(old.remaining)) plus(overdue, k, v);
  const ks = ITEMS.filter((k) => r.required[k] || overdue[k] || model.pool[k]);
  const rest = isHoliday(today())
    ? '<p class="muted">오늘은 납품 휴일이에요. 할당량과 이자가 붙지 않아요.' +
      (isClosed(today()) ? "" : " 미리 내면 다음 납품일로 이월돼요.") +
      "</p>"
    : "";
  if (!ks.length)
    return rest || '<p class="empty">오늘 납품할 재료가 없습니다.</p>';
  return `${rest}<div class="quota">${ks
    .map((k) => {
      const req = r.required[k] || 0,
        left = (r.remaining[k] || 0) + (overdue[k] || 0),
        goal = req + (overdue[k] || 0),
        filled = goal - left,
        chip = !left
          ? '<span class="qchip done"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>완료</span>'
          : overdue[k]
            ? '<span class="qchip late"><b aria-hidden="true">!</b>이전 미납 포함</span>'
            : filled > 0
              ? '<span class="qchip part"><b aria-hidden="true">◐</b>진행 중</span>'
              : "";
      return `<div class="quota-row ${left ? "" : "is-done"}"><div class="qtop"><strong class="qname">${lbl(k)}</strong>${chip}</div><div class="qvalue"><b>${fmt(left)}</b><span>개 남음</span></div>${progress(goal ? (filled / goal) * 100 : 100)}<p>${fmt(filled)} / ${fmt(goal)}개 충당 · 기본 ${fmt(r.base[k])} · 이자 ${fmt(r.penalty[k])} · 이전 미납 ${fmt(overdue[k])} · 이월 충당 ${fmt(r.prepaid[k])}</p></div>`;
    })
    .join("")}</div>`;
}
function donationView(m) {
  const model = models[m.name],
    gifts = model.all.filter((r) => total(r.donated) > 0).reverse();
  return `<div class="donation-summary"><div><span class="muted">누적 기부 수량</span><strong>${fmt(total(model.donations))}개</strong></div><div><span class="muted">재료별 기부량</span><p>${giftList(model)}</p></div></div>${donationChart(model)}<p class="subtle gift-note">최근 7일 기부량입니다. 재료 기부는 수량으로 집계합니다. 골드 환산 기준은 설정되지 않았습니다.</p>`;
}
function overduePanel(m) {
  const rows = models[m.name].all.filter(
    (r) => r.day < today() && total(r.remaining) > 0,
  );
  return rows.length
    ? panel(
        "이월된 미납 내역",
        "기한이 지난 미납분만 표시합니다. 충당이 완료되면 자동으로 사라집니다.",
        table(
          ["미납일", "기본 할당량", "발생 이자", "충당량", "남은 수량"],
          rows.map((r) => [
            r.day,
            list(r.base, r.day),
            list(r.penalty, r.day),
            list(r.filled, r.day),
            `<strong class="moneyminus">${list(r.remaining, r.day)}</strong>`,
          ]),
        ),
      )
    : "";
}
function deliveryItems(m, model) {
  return ITEMS.filter(
    (k) =>
      openBase(m, today())[k] ||
      model.remaining[k] > 0 ||
      model.rows[today()]?.penalty[k],
  );
}
function monthShift(d, n) {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCMonth(x.getUTCMonth() + n);
  return x.toISOString().slice(0, 10);
}
function personalCalendar(m) {
  const model = models[m.name],
    first = personalMonth,
    last = shift(monthShift(first, 1), -1),
    offset = new Date(first + "T00:00:00Z").getUTCDay(),
    count = Number(last.slice(8)),
    n = Array.from({ length: count }, (_, i) => shift(first, i)).filter((d) =>
      covered(m.name, d),
    ).length;
  const labels = {
    ok: "완료",
    wait: "확인 대기",
    carry: "이월 확인 대기",
    pre: "이월 예정",
    partial: "부분 납품",
    late: "기한 초과",
    miss: "미납품",
    future: "예정",
    "future holiday": "휴일",
  };
  return `<div class="month-summary"><strong>${Number(first.slice(5, 7))}월 완료·선납 ${n}일</strong><span class="muted">날짜를 선택하면 납품 시각과 상세 기록을 확인할 수 있습니다.</span></div><div class="month-grid dot-cal ${stampOnce("p" + m.name + first)}">${["일", "월", "화", "수", "목", "금", "토"].map((w, i) => `<div class="weekday ${i === 0 || i === 6 ? "weekend" : ""}">${w}</div>`).join("")}${Array.from(
    { length: Math.ceil((offset + count) / 7) * 7 },
    (_, i) => {
      const d = shift(first, i - offset);
      if (d < first || d > last) return '<div class="month-blank"></div>';
      const [c, mark, desc] = state(m, d),
        r = model.rows[d],
        f = model.future?.find((x) => x.day === d),
        label = historical(m.name, d)
          ? historical(m.name, d).checked
            ? "기존 완료"
            : "기존 미체크"
          : c === "late" && r?.completed
            ? "지각 완료"
            : c === "future" && d < operationStart
              ? "운영 전"
              : labels[c],
        amount = r ? total(r.filled) : f ? total(f.covered) : 0;
      return `<button class="month-day ${c} ${c === "late" && mark === "✓" ? "late-done" : ""} ${d < today() ? "past" : ""} ${d === today() ? "is-today" : ""}" style="--i:${i}" data-detail="${m.name}|${d}" title="${esc(desc)}" aria-label="${d} ${esc(desc)}"><span class="day-top"><strong>${Number(d.slice(8))}</strong>${d === today() ? '<span class="today-label">오늘</span>' : ""}</span><span class="day-state"><b aria-hidden="true"${isHoliday(d) ? ' style="visibility:visible"' : ""}>${mark}</b><span class="state-label">${label}</span>${hasGift(m.name, d) ? '<span class="gift-star" title="기부">★</span>' : ""}</span>${amount ? `<span class="day-amount">${fmt(amount)}개 충당</span>` : ""}</button>`;
    },
  ).join(
    "",
  )}</div><div class="legend dot-legend"><span class="cal-key ok"><i>✓</i>완료</span><span class="cal-key wait"><i>✓</i>확인 대기</span><span class="cal-key carry"><i>✓</i>이월 확인 대기</span><span class="cal-key pre"><i>✓</i>이월 예정</span><span class="cal-key partial"><i>◐</i>부분 납품</span><span class="cal-key late late-done"><i>✓</i>지각 완료</span><span class="cal-key late"><i>!</i>기한 초과</span><span class="cal-key miss"><i>–</i>미납품</span><span class="cal-key none"><i>·</i>기록 없음</span><span class="cal-key none"><i>휴</i>휴일</span><span><b class="gift-star">★</b> 기부</span></div>`;
}
function monthControl() {
  return `<div class="actions month-controls"><button data-month="-1" aria-label="이전 달">‹</button><strong>${personalMonth.slice(0, 4)}년 ${Number(personalMonth.slice(5, 7))}월</strong><button data-month="1" aria-label="다음 달">›</button><button data-month="today" class="small">오늘</button></div>`;
}
function stat(icon, tone, label, sub, value, unit) {
  return `<div class="stat"><span class="stat-icon ${tone}" aria-hidden="true"><svg viewBox="0 0 24 24">${icon}</svg></span><div class="stat-text"><strong>${label}</strong><small>${sub}</small></div><div class="stat-num">${value}<small>${unit}</small></div></div>`;
}
function personal() {
  const m = own(),
    model = models[m.name],
    days = Array.from({ length: 28 }, (_, i) => shift(period, i)),
    n = days.filter((d) => covered(m.name, d)).length,
    workCount = days.filter((d) => !isHoliday(d)).length;
  return (
    `<section class="today-row"><div class="today-pair"><button type="button" class="deliver-cta" id="openDelivery"><span class="cta-fizz" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="cta-plus" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span><span class="cta-title">납품하기</span><span class="cta-sub">${isClosed(today()) ? "오늘은 납품 휴일이라 받지 않아요" : isHoliday(today()) ? "오늘 내면 다음 납품일로 이월돼요" : "재료와 수량을 넣으면 지금 시각으로 기록돼요"}</span></button><div class="today-quota"><h2 class="section-label">오늘의 할당량</h2>${quota(m)}</div></div>${timeBlock()}</section><section class="lower-row"><div class="lower-main">${panel("나의 납품 출석표", "", personalCalendar(m), monthControl())}</div><aside class="stats" aria-label="나의 납품 요약"><h2>한눈에 보기</h2>${stat('<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>', "rose", "오늘 남은 수량", "이전 미납 · 오늘 이자 포함", fmt(total(model.remaining)), "개")}${stat('<path d="M5 12.5l4.5 4.5L19 7.5"/>', "pale", "기간 완료·선납", ((n / workCount) * 100).toFixed(1) + `% 달성 · ${workCount}일 기준`, n, "일")}${stat('<path d="M4 12h11M11 7l5 5-5 5M20 5v14"/>', "ink", "이월 잔량", list(model.pool), fmt(total(model.pool)), "개")}${stat('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>', "soft", "누적 기부량", giftList(model), fmt(total(model.donations)), "개")}</aside></section>` +
    panel(
      "나의 기부 내역",
      "기부한 재료의 누적 수량과 날짜별 기록",
      donationView(m),
    ) +
    overduePanel(m) +
    feePanelOwn(m) +
    panel(
      "나의 납품 기록",
      dateLabel(today()) + " · 오늘 등록한 기록만 보여요",
      recordTable(
        active().filter(
          (e) => e.member === m.name && kdate(e.submitted_at) === today(),
        ),
      ),
      '<button type="button" class="history-open" data-nav="records"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h7"/><circle cx="17.5" cy="16.5" r="3"/><path d="M19.7 18.7 22 21"/></svg>기록보기</button>',
    )
  );
}
function deliveryNumbers(m, model, k) {
  const r = model.rows[today()],
    left = model.remaining[k] || 0,
    old = model.all
      .filter((x) => x.day < today())
      .reduce((v, x) => v + (x.remaining[k] || 0), 0),
    goal = (r?.required[k] || 0) + old;
  return {
    goal,
    left,
    filled: Math.max(0, goal - left),
    base: r?.base[k] || 0,
    penalty: r?.penalty[k] || 0,
    old,
  };
}
let recFilters = { from: "", to: "", item: "", status: "", surplus: "" };
const recDone = (e) => !!(e.legacy_credit || e.confirmed_at);
function historyRows(m) {
  const f = recFilters;
  return active().filter((e) => {
    if (e.member !== m.name) return false;
    const d = kdate(e.submitted_at),
      x = models[e.member]?.details[e.id];
    if (f.from && d < f.from) return false;
    if (f.to && d > f.to) return false;
    if (f.item && e.item !== f.item) return false;
    if (f.status === "done" && !recDone(e)) return false;
    if (f.status === "wait" && recDone(e)) return false;
    if (f.surplus === "none" && x?.surplus) return false;
    if (
      (f.surplus === "carry" || f.surplus === "donate") &&
      !(x?.surplus && e.mode === f.surplus)
    )
      return false;
    return true;
  });
}
function historyRanges() {
  const t = today();
  return [
    ["today", "오늘", t, t],
    ["week", "최근 7일", shift(t, -6), t],
    ["month", "이번 달", t.slice(0, 8) + "01", t],
    ["all", "전체", "", ""],
  ];
}
function historyBody(m) {
  const rows = historyRows(m),
    sum = {};
  rows.forEach((e) =>
    plus(sum, lbl(e.item, kdate(e.submitted_at)), Number(e.quantity)),
  );
  const days = new Set(rows.map((e) => kdate(e.submitted_at))).size;
  return `<div class="history-summary"><div><span>기록</span><strong>${fmt(rows.length)}건</strong></div><div><span>납품 일수</span><strong>${fmt(days)}일</strong></div><div><span>합계 수량</span><strong>${fmt(total(sum))}개</strong></div><p>${rows.length ? namedList(sum) : "조건에 맞는 기록이 없어요"}</p></div><span id="pg-rec" class="pg-anchor"></span>${((
    pg,
  ) => recordTable(pg.rows) + pg.bar)(
    paged(
      "rec",
      rows
        .slice()
        .sort(
          (a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at),
        ),
    ),
  )}`;
}
function openHistory() {
  page = "records";
  render();
  scrollTo(0, 0);
}
function recordsView() {
  const m = own();
  if (!m) return "";
  const items = ITEMS.filter(
    (k) =>
      m.base[k] ||
      ruleNow(m).base[k] ||
      ruleNow(m).penalty[k] ||
      active().some((e) => e.member === m.name && e.item === k),
  );
  const opt = (v, t, sel) =>
    `<option value="${v}" ${v === sel ? "selected" : ""}>${t}</option>`;
  const f = recFilters;
  return panel(
    "전체 납품 기록",
    "기간, 재료, 확인 상태로 골라 볼 수 있어요",
    `<div class="history-filters"><div class="range-chips" role="group" aria-label="기간 빠르게 고르기">${historyRanges()
      .map(
        ([k, t]) =>
          `<button type="button" class="chip" data-range="${k}">${t}</button>`,
      )
      .join(
        "",
      )}</div><div class="history-fields"><div class="field"><label for="hFrom">시작 날짜</label><input id="hFrom" type="date" value="${f.from}"></div><div class="field"><label for="hTo">종료 날짜</label><input id="hTo" type="date" value="${f.to}"></div><div class="field"><label for="hItem">재료</label><select id="hItem">${opt("", "전체", f.item)}${items.map((k) => opt(k, lbl(k), f.item)).join("")}</select></div><div class="field"><label for="hStatus">실물 확인</label><select id="hStatus">${opt("", "전체", f.status)}${opt("done", "확인 완료", f.status)}${opt("wait", "확인 대기", f.status)}</select></div><div class="field"><label for="hSurplus">초과분</label><select id="hSurplus">${opt("", "전체", f.surplus)}${opt("carry", "이월", f.surplus)}${opt("donate", "기부", f.surplus)}${opt("none", "초과 없음", f.surplus)}</select></div><button type="button" class="ghost history-reset" id="hReset">초기화</button></div></div><div id="historyBody" aria-live="polite">${historyBody(m)}</div>`,
    '<button type="button" class="history-open" data-nav="overview">← 나의 납품</button>',
  );
}
function bindRecordsPage() {
  const m = own(),
    d = document;
  if (!m || !$("#historyBody")) return;
  const sync = () => {
    const r = historyRanges().find(
      ([, , a, b]) => a === recFilters.from && b === recFilters.to,
    );
    d.querySelectorAll("[data-range]").forEach((b) => {
      const on = !!r && b.dataset.range === r[0];
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
    });
  };
  const refresh = () => {
    pages.rec = 1;
    $("#historyBody").innerHTML = historyBody(m);
    sync();
    bindRecords();
  };
  const read = () => {
    recFilters = {
      from: $("#hFrom").value,
      to: $("#hTo").value,
      item: $("#hItem").value,
      status: $("#hStatus").value,
      surplus: $("#hSurplus").value,
    };
    if (recFilters.from && recFilters.to && recFilters.from > recFilters.to) {
      [recFilters.from, recFilters.to] = [recFilters.to, recFilters.from];
      $("#hFrom").value = recFilters.from;
      $("#hTo").value = recFilters.to;
    }
    refresh();
  };
  ["#hFrom", "#hTo", "#hItem", "#hStatus", "#hSurplus"].forEach(
    (id) => ($(id).onchange = read),
  );
  d.querySelectorAll("[data-range]").forEach(
    (b) =>
      (b.onclick = () => {
        const [, , a, c] = historyRanges().find(
          (x) => x[0] === b.dataset.range,
        );
        $("#hFrom").value = a;
        $("#hTo").value = c;
        read();
      }),
  );
  $("#hReset").onclick = () => {
    $("#hFrom").value = "";
    $("#hTo").value = "";
    $("#hItem").value = "";
    $("#hStatus").value = "";
    $("#hSurplus").value = "";
    read();
  };
  sync();
}
function openDelivery(initial = {}) {
  if (me?.role !== "supplier") return;
  recompute();
  const m = own(),
    model = models[m.name],
    items = deliveryItems(m, model);
  if (today() < start) return notify("운영 시작 전입니다.");
  if (isClosed(today()))
    return notify("오늘은 납품 휴일이에요. 납품을 받지 않아요.");
  const pick = items.includes(initial.item) ? initial.item : items[0];
  modal(
    "납품하기",
    `<form id="submitDelivery" class="delivery-form"><fieldset class="item-pick"><legend>납품할 재료</legend><div class="item-chips">${items.map((k) => `<label class="item-chip"><input type="radio" name="itemPick" value="${k}" ${k === pick ? "checked" : ""}><span>${lbl(k)}</span></label>`).join("")}</div><select id="item" hidden aria-hidden="true" tabindex="-1">${items.map((k) => `<option ${k === pick ? "selected" : ""}>${k}</option>`).join("")}</select></fieldset><div id="deliveryNeed" class="need-card"></div><div class="qty-field"><label for="qty">실제 납품 수량</label><div class="qty-input"><input id="qty" type="number" inputmode="numeric" min="1" max="100000000" step="1" required placeholder="0" value="${initial.quantity || ""}"><span aria-hidden="true">개</span></div><div class="qty-quick" role="group" aria-label="수량 빠르게 넣기"><button type="button" class="chip" data-fill="left">남은 만큼</button><button type="button" class="chip" data-add="100">+100</button><button type="button" class="chip" data-add="1000">+1,000</button></div></div><div id="deliveryPreview" class="delivery-preview" aria-live="polite"></div><div class="sheet-actions"><button type="button" id="cancelDelivery" class="ghost">취소</button><button class="primary" type="submit">납품하기</button></div></form>`,
    () => {
      $("#modal").classList.add("delivery-dialog");
      $("#modal").querySelector(".modal-heading .close")?.remove();
      $("#modal").addEventListener(
        "close",
        () => $("#modal").classList.remove("delivery-dialog"),
        { once: true },
      );
      const update = () => {
        const k = $("#item").value,
          q = Math.max(0, Number($("#qty").value) || 0),
          { goal, left, filled, base, penalty, old } = deliveryNumbers(
            m,
            model,
            k,
          ),
          applied = Math.min(q, left),
          over = Math.max(0, q - left),
          after = filled + applied,
          pct = goal ? Math.min(100, (after / goal) * 100) : 100;
        $("#deliveryNeed").classList.toggle("is-done", !left);
        $("#deliveryNeed").innerHTML =
          `<div class="need-main"><span class="need-label">${left ? "오늘 더 필요한 수량" : isHoliday(today()) ? "휴일이라 낸 만큼 이월돼요" : "오늘 할당량을 다 채웠어요"}</span><strong class="need-num">${fmt(left)}<small>개</small></strong></div><div class="need-tags"><span>기본 <b>${fmt(base)}</b></span><span>이자 <b>${fmt(penalty)}</b></span><span>이전 미납 <b>${fmt(old)}</b></span></div>`;
        $("#deliveryPreview").innerHTML =
          `<div class="pv-head"><span>납품 후 예상 충당량</span><strong>${fmt(after)}<small> / ${fmt(goal)}개</small></strong><em>${pct.toFixed(0)}%</em></div><div class="entry-progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${goal ? (filled / goal) * 100 : 100}%"></i><b style="width:${goal ? (applied / goal) * 100 : 0}%"></b></div><div class="preview-legend"><span>기존 충당 ${fmt(filled)}개</span><span>이번 충당 ${fmt(applied)}개</span></div><div class="preview-bottom"><span>납품 후 남은 수량 <strong>${fmt(left - applied)}개</strong></span>${over ? `<span class="over-count">초과 수량 <strong>+${fmt(over)}개</strong></span>` : ""}</div>`;
      };
      $("#item").onchange = () => {
        $("#qty").value = "";
        update();
      };
      document.querySelectorAll('input[name="itemPick"]').forEach(
        (r) =>
          (r.onchange = () => {
            $("#item").value = r.value;
            $("#item").onchange();
          }),
      );
      document.querySelectorAll("[data-fill]").forEach(
        (b) =>
          (b.onclick = () => {
            const l = deliveryNumbers(m, model, $("#item").value).left;
            $("#qty").value = l || "";
            update();
            $("#qty").focus();
          }),
      );
      document.querySelectorAll("[data-add]").forEach(
        (b) =>
          (b.onclick = () => {
            $("#qty").value = Math.min(
              1e8,
              (Number($("#qty").value) || 0) + Number(b.dataset.add),
            );
            update();
          }),
      );
      $("#qty").oninput = update;
      $("#cancelDelivery").onclick = () => $("#modal").close();
      update();
      $("#submitDelivery").onsubmit = (e) => {
        e.preventDefault();
        const item = $("#item").value,
          quantity = Number($("#qty").value);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1e8)
          return notify("수량을 확인하세요.");
        recompute();
        if (!deliveryItems(m, models[m.name]).includes(item))
          return notify("현재 납품 가능한 재료가 아닙니다.");
        const left = models[m.name].remaining[item] || 0,
          over = Math.max(0, quantity - left);
        if (over) {
          $("#modal").close();
          overDialog({ item, quantity }, left, over);
        } else submitPersonal({ item, quantity }, "carry", left, e.submitter);
      };
    },
  );
}
function overDialog(entry, left, over) {
  modal(
    "초과 납품 수량 확인",
    `<div class="over-alert"><span class="over-icon" aria-hidden="true">+</span><div><strong>현재 납품된 수량이 더 많습니다.</strong><p>입력한 ${lbl(entry.item)} ${fmt(entry.quantity)}개 중 ${fmt(Math.min(left, entry.quantity))}개는 할당량에 충당되고, ${fmt(over)}개가 초과됩니다.</p></div></div><div class="choice-grid"><button id="chooseCarry" class="choice"><span class="choice-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12h12M12 7l5 5-5 5M20 5v14"/></svg></span><strong>다음 날로 이월</strong><span>초과 ${fmt(over)}개를 같은 재료의 다음 납품일에 순차 충당합니다.</span></button><button id="chooseDonate" class="choice"><span class="choice-icon gift" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg></span><strong>기부하기</strong><span>초과 ${fmt(over)}개를 기부로 기록하고 다음 날 할당량은 유지합니다.</span></button></div><div class="sheet-actions"><button id="backDelivery" class="ghost">수량 다시 수정</button></div>`,
    () => {
      $("#chooseCarry").onclick = (e) =>
        submitPersonal(entry, "carry", left, e.currentTarget);
      $("#chooseDonate").onclick = (e) =>
        submitPersonal(entry, "donate", left, e.currentTarget);
      $("#backDelivery").onclick = () => {
        $("#modal").close();
        openDelivery(entry);
      };
    },
  );
}
async function submitPersonal(entry, mode, expectedLeft, button) {
  if (me?.role !== "supplier") return;
  const dialog = $("#modal"),
    buttons = [...dialog.querySelectorAll("button")];
  buttons.forEach((b) => (b.disabled = true));
  try {
    if (!DEMO) await load();
    else await load();
    recompute();
    const m = own(),
      model = models[m.name];
    if (!deliveryItems(m, model).includes(entry.item))
      throw Error("현재 납품 가능한 재료가 아닙니다.");
    if (today() < start) throw Error("운영 시작 전입니다.");
    if (isClosed(today()))
      throw Error("오늘은 납품 휴일이에요. 납품을 받지 않아요.");
    const submittedDay = today(),
      left = model.remaining[entry.item] || 0;
    if (left !== expectedLeft) {
      dialog.close();
      if (entry.quantity > left) overDialog(entry, left, entry.quantity - left);
      else openDelivery(entry);
      notify("할당량이 변경되었습니다. 수량을 다시 확인해 주세요.");
      return;
    }
    let newId = null;
    if (DEMO) {
      newId = uid();
      events.push({
        id: newId,
        member: me.name,
        ...entry,
        mode,
        submitted_at: timestamp(),
        confirmed_at: null,
      });
      save();
    } else {
      newId = unwrap(
        await db.rpc("hwari_submit", {
          p_item: entry.item,
          p_quantity: entry.quantity,
          p_mode: mode,
          p_expected_left: expectedLeft,
          p_expected_day: submittedDay,
        }),
      );
      await load();
    }
    const dueBefore = feeRows([me.name])
      .filter((x) => x.state === "due")
      .map((x) => x.r.day);
    dialog.close();
    render();
    showReceipt({ ...entry, id: newId }, mode, expectedLeft);
    // 이번 납품으로 지각한 날을 다 채웠으면 영수증을 닫을 때 청구서를 띄워요
    const bill = feeRows([me.name])
      .reverse()
      .find((x) => x.state === "due" && !dueBefore.includes(x.r.day));
    if (bill)
      $("#rcOk")?.addEventListener("click", () =>
        openFeeBill(bill.name, bill.r.day),
      );
  } catch (e) {
    showError(e);
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}
// 영수증 손글씨 문구. 손글씨 글꼴에는 영어 대소문자, 띄어쓰기, ! ' , . 만 들어 있어요.
// 숫자, ?, 하트 같은 기호는 다른 글꼴로 바뀌어 보이니 쓰지 말고, "have a nice day!"보다 길지 않게 써 주세요.
// 그래도 좁은 화면에서 넘치면 글씨가 자동으로 작아져요(fitReceiptScript).
const RC_MSGS = [
  "have a nice day!",
  "cheer up!",
  "cheers!",
  "stay happy!",
  "be happy!",
  "keep smiling!",
  "smile today!",
  "hope you smile!",
  "good luck today!",
  "lots of luck!",
  "you got this!",
  "good vibes!",
  "happy vibes!",
  "best wishes!",
  "wishing you joy!",
  "brighter days!",
  "much love!",
  "thank you!",
  "thanks a lot!",
  "enjoy your day!",
  "have fun today!",
  "good day to you!",
  "take it easy!",
  "take care!",
  "stay well!",
  "be well!",
  "stay warm!",
  "stay cozy!",
  "rest well!",
  "sweet dreams!",
  "sleep tight!",
];
// 사람별로 더 나오는 문구. 해당하는 사람은 절반 확률로 이 중에서 나와요.
const FISHING_TEAM = ["김수민", "루미티", "바엘리사", "제이케이"];
const GATHER_TEAM = ["서월", "이장", "허브링", "로로"];
const RC_MSGS_FOR = {
  ...Object.fromEntries(
    FISHING_TEAM.map((n) => [n, ["mansaegi!", "ssogari!", "dageumbari!"]]),
  ),
  ...Object.fromEntries(
    GATHER_TEAM.map((n) => [n, ["mint!", "chaejip!", "haecho!", "saeal!"]]),
  ),
  아고: [
    "i love you",
    "cheese",
    "cheese!",
    "with love",
    "love, always",
    "dear, my Ago",
    "my dear Ago",
    "lovely Ago",
    "cute",
    "so cute!",
    "beautiful",
    "wonderful",
    "cat goya",
    "goya the cat",
    "meow, goya!",
  ],
};
// 아고 님 영수증에만 펜으로 그린 하트. 한 번에 그린 선 + 살짝 어긋난 두 번째 선
const RC_HEART =
  '<svg class="rc-heart" viewBox="0 0 40 36" aria-hidden="true"><path pathLength="1" d="M20.5 33.5C13 27.5 3.5 20 3.2 11.8C3 5.6 8 2.3 12.6 3.1C16.4 3.8 19 7 20.3 10.6C21.8 6.4 25 2.8 29.6 2.6C34.8 2.4 38 6.6 36.9 12.4C35.6 19.6 27.4 26.6 19.4 34.2C18.6 35 17.6 33.7 21.6 31.4"/><path class="h2" pathLength="1" d="M8 7.6C10.6 5.4 15.2 5.8 18.6 10.6M23.5 7C26.6 4.2 31.6 4.6 33.8 8.4"/></svg>';
// 손글씨가 영수증 종이 폭을 넘으면 글씨 크기를 줄여요. 하트가 붙으면 그만큼 더 비워 둬요
function fitReceiptScript(d) {
  const sc = d.querySelector(".rc-script"),
    rc = d.querySelector(".rc");
  if (!sc || !rc) return;
  const fit = () => {
    sc.style.fontSize = "";
    const fs = parseFloat(getComputedStyle(sc).fontSize) || 46,
      room =
        rc.clientWidth - 24 - (sc.querySelector(".rc-heart") ? fs * 1.3 : 0),
      w = sc.offsetWidth;
    if (w > room && room > 0)
      sc.style.fontSize = Math.floor((fs * room) / w) + "px";
  };
  fit();
  document.fonts?.load?.('700 46px "HwariScript"').then(fit, () => {});
}
// 손글씨 색: 채집 팀은 초록, 낚시 팀은 하늘색, 나머지(일반, 아고)는 분홍 그대로
function receiptInk(name) {
  return GATHER_TEAM.includes(name)
    ? "ink-gather"
    : FISHING_TEAM.includes(name)
      ? "ink-fish"
      : "";
}
// 납품 기록 id로 문구를 정해요. 같은 납품은 언제 다시 열어도 같은 문구가 나와요
const hashStr = (s) => {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
};
function receiptMsg(name, id) {
  const own = RC_MSGS_FOR[name];
  if (id == null) {
    const pool = own && Math.random() < 0.5 ? own : RC_MSGS;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const h = hashStr(id),
    pool = own && h % 2 ? own : RC_MSGS;
  return pool[Math.floor(h / 2) % pool.length];
}
// 도감: 이 계정은 영수증 문구를 모으는 도감 페이지가 있어요
const DEX_USERS = ["아고"];
const dexPool = (name) => [
  ...new Set([...(RC_MSGS_FOR[name] || []), ...RC_MSGS]),
];
// 문구별로 처음 받은 납품 기록
function dexFound(name) {
  const found = new Map();
  events
    .filter((e) => e.member === name && !e.voided_at && e.id != null)
    .sort((x, y) => Date.parse(x.submitted_at) - Date.parse(y.submitted_at))
    .forEach((e) => {
      const msg = receiptMsg(name, e.id);
      if (!found.has(msg)) found.set(msg, e);
    });
  return found;
}
function dexView() {
  const name = me.name,
    pool = dexPool(name),
    found = dexFound(name),
    got = pool.filter((m) => found.has(m)).length;
  return `<section class="panel dex"><div class="dex-head"><div><h2>영수증 도감</h2><p class="muted">납품할 때 받은 영수증 문구가 하나씩 열려요. 열린 영수증을 누르면 그때 모습 그대로 다시 볼 수 있어요.</p></div><div class="dex-count"><b>${got}</b><span>/ ${pool.length}</span></div></div><div class="dex-bar" aria-hidden="true"><i style="width:${(got / pool.length) * 100}%"></i></div><ol class="dex-grid">${pool
    .map((msg, i) => {
      const e = found.get(msg),
        no = String(i + 1).padStart(2, "0");
      return e
        ? `<li><button type="button" class="dex-card open" data-dex="${esc(e.id)}" aria-label="${no}번 영수증 다시 보기"><span class="dex-no">№ ${no}</span><span class="dex-msg">${esc(msg)}</span><span class="dex-date">${esc(kdate(e.submitted_at).slice(5).replace("-", "."))} · ${esc(lbl(e.item))}</span></button></li>`
        : `<li><div class="dex-card locked" aria-label="${no}번 미공개"><span class="dex-no">№ ${no}</span><span class="dex-q" aria-hidden="true">?</span><span class="dex-date">미공개</span></div></li>`;
    })
    .join("")}</ol></section>`;
}
let rcCancelBound = false;
function showReceipt(entry, mode, expectedLeft, past) {
  const m = own(),
    model = m && models[m.name];
  if (!model) {
    notify("납품이 등록되었습니다.");
    return;
  }
  // past: 도감에서 다시 여는 지난 납품 기록. 그날의 숫자로 영수증을 다시 그려요
  const pr = past && model.rows[kdate(past.submitted_at)],
    pd = past && model.details[past.id],
    n = past
      ? {
          goal: pr?.required[entry.item] || 0,
          filled: pr?.filled[entry.item] || 0,
          left: pr?.remaining[entry.item] || 0,
        }
      : deliveryNumbers(m, model, entry.item),
    over = past ? pd?.surplus || 0 : Math.max(0, entry.quantity - expectedLeft),
    applied = past
      ? (pd?.applied || []).reduce((v, x) => v + x.qty, 0)
      : Math.min(entry.quantity, expectedLeft),
    ts = past ? Date.parse(past.submitted_at) : Date.parse(timestamp()),
    f = (o) =>
      new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", ...o }).format(
        ts,
      ),
    day = f({
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
    }),
    hm = f({ hour: "2-digit", minute: "2-digit", hour12: false }),
    no = String(ts).slice(-7, -3),
    code = String(ts)
      .padStart(13, "0")
      .replace(/^(\d{2})(\d{4})(\d{4})(\d{3})$/, "$1 $2 $3 $4"),
    msg = receiptMsg(m.name, entry.id),
    dexNew =
      !past &&
      DEX_USERS.includes(m.name) &&
      entry.id != null &&
      dexFound(m.name).get(msg)?.id === entry.id,
    row = (k, v) =>
      `<li><span>${k}</span><i aria-hidden="true"></i><b>${v}</b></li>`;
  modal(
    "납품 명세서",
    `<div class="rc-slot"><div class="rc"><div class="rc-head"><strong class="rc-logo">HWALI<i>.</i></strong><span class="rc-tag"><span>daily</span><span>delivery</span><span>studio</span></span></div><p class="rc-addr">매일의 납품을 한 곳에서</p><div class="rc-meta"><span>RECEIPT № ${no}</span><span>${day} ${hm}</span><span>${esc(m.name)} · 납품 완료</span></div><p class="rc-sec">DELIVERY BREAKDOWN</p><ul class="rc-rows">${row("재료", esc(lbl(entry.item, past && kdate(past.submitted_at))))}${row("납품 수량", fmt(entry.quantity) + "개")}${row("할당량 충당", fmt(applied) + "개")}${over ? row(mode === "donate" ? "초과 · 기부" : "초과 · 다음 날로 이월", "+" + fmt(over) + "개") : ""}</ul><div class="rc-total"><span>TOTAL · 오늘 충당</span><b>${fmt(n.filled)} / ${fmt(n.goal)}개</b></div><p class="rc-left">${n.left ? `남은 수량 ${fmt(n.left)}개` : isHoliday(kdate(ts)) ? "낸 만큼 다음 납품일로 이월돼요" : "오늘 할당량을 다 채웠어요"}</p><p class="rc-bye">Delivered with care.</p><div class="rc-sig"><div class="sheet-barcode" aria-hidden="true"></div><p class="rc-code">${code}</p><span class="rc-script ${receiptInk(m.name)}" aria-hidden="true">${esc(msg)}${m.name === "아고" ? RC_HEART : ""}</span></div></div></div><div class="rc-actions">${dexNew ? '<p class="rc-dex-new">도감에 새 영수증이 열렸어요</p>' : ""}<button type="button" class="primary" id="rcOk">확인</button></div>`,
    (d) => {
      d.querySelector(".modal-heading")?.remove();
      d.setAttribute("aria-label", "납품 명세서");
      d.classList.add("receipt-dialog", "printing");
      if (!rcCancelBound) {
        rcCancelBound = true;
        d.addEventListener("cancel", (e) => {
          if (d.classList.contains("receipt-dialog")) e.preventDefault();
        });
      }
      fitReceiptScript(d);
      $("#rcOk").onclick = () => d.close();
      $("#rcOk").focus({ preventScroll: true });
    },
  );
}
function donationChart(model) {
  const ds = Array.from({ length: 7 }, (_, i) => shift(today(), i - 6)),
    byDay = ds.map((d) =>
      model.all
        .filter((r) => r.day === d)
        .reduce((o, r) => {
          for (const [k, v] of Object.entries(r.donated || {}))
            if (v) o[k] = (o[k] || 0) + v;
          return o;
        }, {}),
    ),
    vs = byDay.map(total),
    max = Math.max(1, ...vs);
  return `<div class="chart gift-chart" role="img" aria-label="최근 7일 기부량 ${ds
    .map(
      (d, i) =>
        d.slice(5) +
        " " +
        (vs[i]
          ? Object.entries(byDay[i])
              .map(([k, v]) => lbl(k, d) + " " + fmt(v) + "개")
              .join(" ")
          : "0개"),
    )
    .join(", ")}">${ds
    .map((d, i) => {
      const tip = vs[i]
        ? Object.entries(byDay[i])
            .map(([k, v]) => lbl(k, d) + " " + fmt(v) + "개")
            .join(" · ")
        : "기부 없음";
      return `<div class="col" tabindex="0" data-tip="${esc(d.slice(5) + " · " + tip)}"><strong>${fmt(vs[i])}</strong><div class="bararea"><div class="bar" style="height:${(vs[i] / max) * 100}%"></div></div>${d.slice(5)}</div>`;
    })
    .join("")}</div>`;
}
function chart(m) {
  const ds = Array.from({ length: 7 }, (_, i) => shift(today(), i - 6)),
    vs = ds.map((d) =>
      active()
        .filter(
          (e) =>
            !e.legacy_credit &&
            e.member === m.name &&
            kdate(e.submitted_at) === d,
        )
        .reduce((a, e) => a + Number(e.quantity), 0),
    ),
    max = Math.max(1, ...vs);
  return `<div class="chart">${ds.map((d, i) => `<div class="col"><strong>${fmt(vs[i])}</strong><div class="bararea"><div class="bar" style="height:${(vs[i] / max) * 100}%"></div></div>${d.slice(5)}</div>`).join("")}</div>`;
}
function recordTable(rows) {
  const bar =
    canConfirm() && rows.some(pending)
      ? `<div class="confirm-save"><span class="confirm-save-note" data-save-note>확인할 기록을 체크한 뒤 저장하기를 눌러 주세요. 저장한 기록은 바꿀 수 없어요.</span><button type="button" class="primary small" data-save-confirm disabled>저장하기</button></div>`
      : "";
  return (
    '<div class="record-block">' +
    table(
      [
        "납품자",
        "등록 시간 (KST)",
        "재료",
        "수량",
        "초과분",
        "실물 확인",
        ...(editor() ? ["관리"] : []),
      ],
      rows
        .slice()
        .sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at))
        .map((e) => {
          const d = models[e.member]?.details[e.id];
          return [
            esc(e.member),
            e.legacy_credit
              ? kdate(e.submitted_at) + " · 기존 표 (시각 미상)"
              : dt(e.submitted_at),
            esc(lbl(e.item, kdate(e.submitted_at))),
            fmt(e.quantity) + "개" + (e.legacy_credit ? " (할당 환산)" : ""),
            d?.surplus
              ? badge(
                  (e.mode === "carry" ? "이월 " : "기부 ") +
                    fmt(d.surplus) +
                    "개",
                )
              : "–",
            e.legacy_credit || e.confirmed_at
              ? `<span class="verified" aria-label="실물 확인 완료" title="실물 확인 완료">✓</span>`
              : canConfirm()
                ? `<label class="check-action"><input type="checkbox" data-confirm="${esc(e.id)}" ${stagedConfirm.has(e.id) ? "checked" : ""}> 확인</label>`
                : badge("확인 대기"),
            ...(editor()
              ? [
                  `<button class="small" data-edit="${esc(e.id)}">정정</button> <button class="small danger" data-void="${esc(e.id)}">취소</button>`,
                ]
              : []),
          ];
        }),
    ) +
    bar +
    "</div>"
  );
}

function ledgerMetrics(t, prefix = "", balance = t.income - t.expense) {
  return `<div class="metrics ledger-metrics">${metric(prefix + "추가수익", `<span class="lg-theme">${money(t.extra)}</span>`, "")}${metric(prefix + "전체수익", `<span class="lg-theme">${money(t.income)}</span>`, "")}${metric(prefix + "총 지출", `<span class="lg-theme">${money(t.expense)}</span>`, "")}${metric("현재 잔액", `<span class="${balance < 0 ? "lg-theme" : "lg-theme"}">${money(balance)}</span>`, "")}</div>`;
}
function ledgerView() {
  const all = validLedger();
  if (!admin()) return ledgerCalendar();
  return (
    ledgerMetrics(ledgerTotals(all)) +
    panel(
      "공용 가계부 · 거래 내역",
      "모든 계정 조회 가능 · 관리자 1, 2만 등록 및 정정",
      '<span id="pg-ledger" class="pg-anchor"></span>' +
        ((lp) =>
          table(
            [
              "날짜",
              "구분",
              "항목",
              "금액",
              "메모",
              ...(editor() ? ["관리"] : []),
            ],
            lp.rows.map((x) => [
              x.entry_date,
              { income: "판매 수익", extra: "추가 수익", expense: "지출" }[
                x.kind
              ],
              esc(x.category),
              `<strong class="${{ income: "lg-income", extra: "lg-extra", expense: "lg-expense" }[x.kind] || "lg-income"}">${x.kind === "expense" ? "−" : "+"}${money(x.amount)}</strong>`,
              esc(x.note || "–"),
              ...(editor()
                ? [
                    `<button class="small" data-ledgeredit="${esc(x.id)}">정정</button> <button class="small danger" data-ledgervoid="${esc(x.id)}">취소</button>`,
                  ]
                : []),
            ]),
          ) + lp.bar)(paged("ledger", ledgerRows(all))),
      editor()
        ? '<button class="primary" id="openLedger">+ 등록하기</button>'
        : "",
    )
  );
}

function ledgerTotals(rows) {
  return rows.reduce(
    (s, x) => {
      const a = Number(x.amount);
      if (x.kind === "expense") s.expense += a;
      else if (x.kind === "income" || x.kind === "extra") {
        s.income += a;
        if (x.kind === "extra") s.extra += a;
      }
      return s;
    },
    { income: 0, expense: 0, extra: 0 },
  );
}
function ledgerRows(rows) {
  return rows
    .slice()
    .sort(
      (a, b) =>
        b.entry_date.localeCompare(a.entry_date) ||
        Date.parse(b.created_at) - Date.parse(a.created_at),
    );
}
function ledgerCalendar() {
  const first = ledgerMonth || today().slice(0, 7) + "-01",
    last = shift(monthShift(first, 1), -1),
    offset = new Date(first + "T00:00Z").getUTCDay(),
    count = Number(last.slice(8));
  const rows = validLedger().filter(
      (x) => x.entry_date >= first && x.entry_date <= last,
    ),
    byDay = new Map();
  for (const x of rows) {
    if (!byDay.has(x.entry_date)) byDay.set(x.entry_date, []);
    byDay.get(x.entry_date).push(x);
  }
  const t = ledgerTotals(rows),
    net = t.income - t.expense;
  const controls = `<div class="actions month-controls"><button data-ledger-month="-1" aria-label="가계부 이전 달">‹</button><strong>${first.slice(0, 4)}년 ${Number(first.slice(5, 7))}월</strong><button data-ledger-month="1" aria-label="가계부 다음 달">›</button><button class="small" data-ledger-month="today">이번 달</button></div>`;
  const overall = ledgerTotals(validLedger());
  const summary = ledgerMetrics(
    t,
    "이번 달 ",
    overall.income - overall.expense,
  );
  const grid = `<div class="ledger-cal-scroll" tabindex="0" aria-label="월간 거래 달력"><div class="month-grid ledger-cal-grid">${["일", "월", "화", "수", "목", "금", "토"].map((w, i) => `<div class="weekday ${i === 0 || i === 6 ? "weekend" : ""}">${w}</div>`).join("")}${Array.from(
    { length: Math.ceil((offset + count) / 7) * 7 },
    (_, i) => {
      const d = shift(first, i - offset);
      if (d < first || d > last)
        return '<div class="month-blank" aria-hidden="true"></div>';
      const rs = byDay.get(d) || [],
        v = ledgerTotals(rs),
        isToday = d === today();
      return `<button type="button" class="month-day ledger-day ${isToday ? "is-today" : ""} ${rs.length ? "has-transactions" : "no-transactions"}" data-ledger-day="${d}" aria-label="${d} 거래 ${rs.length}건, 수익 ${money(v.income)}, 지출 ${money(v.expense)}"><span class="day-top"><strong>${Number(d.slice(8))}</strong>${isToday ? '<span class="today-label">오늘</span>' : ""}</span>${rs.length ? `<span class="ledger-day-short" aria-hidden="true">${v.income ? `<i class="lg-income">+${shortWon(v.income)}</i>` : ""}${v.expense ? `<i class="lg-expense">−${shortWon(v.expense)}</i>` : ""}</span><span class="ledger-day-line lg-income"><span>수익</span><b>+${money(v.income)}</b></span>${v.extra ? `<span class="ledger-extra lg-extra">추가 +${money(v.extra)}</span>` : ""}<span class="ledger-day-line lg-expense"><span>지출</span><b>−${money(v.expense)}</b></span><span class="ledger-day-count">${rs.length}건</span>` : '<span class="ledger-day-empty" aria-hidden="true">–</span>'}</button>`;
    },
  ).join(
    "",
  )}</div></div><div class="legend"><span class="lg-income">+ 수익</span><span class="lg-extra">+ 추가</span><span class="lg-expense">− 지출</span><span>날짜 클릭 → 거래 상세</span></div><p class="ledger-mobile-hint subtle">달력을 좌우로 밀어 전체 금액을 확인할 수 있습니다.</p>`;
  return (
    summary +
    panel(
      "공용 가계부 · 월간 거래 내역",
      "날짜를 선택하면 해당 일자의 거래 내역과 메모를 확인할 수 있습니다.",
      grid,
      controls,
    )
  );
}
function calToToday() {
  try {
    const w = document.querySelector(".cal-wrap"),
      h = w && w.querySelector("th.tcol-h");
    if (!w || !h || !(w.scrollWidth > w.clientWidth)) return;
    const stick =
      (w.querySelector("thead th:nth-child(1)")?.offsetWidth || 0) +
      (window.innerWidth <= 720
        ? w.querySelector("thead th:nth-child(2)")?.offsetWidth || 0
        : ["2", "3", "4"].reduce(
            (a, k) =>
              a +
              (w.querySelector("thead th:nth-child(" + k + ")")?.offsetWidth ||
                0),
            0,
          ));
    const want = h.offsetLeft - stick - h.offsetWidth * 2;
    if (want > 0 && h.offsetLeft + h.offsetWidth > w.clientWidth)
      w.scrollLeft = want;
  } catch (e) {}
}
function shortWon(n) {
  n = Math.abs(Number(n) || 0);
  if (n >= 100000000) return +(n / 100000000).toFixed(1) + "억";
  if (n >= 10000) return +(n / 10000).toFixed(n >= 1000000 ? 0 : 1) + "만";
  return fmt(n);
}
function ledgerDay(d) {
  if (!me || admin() || !["supplier", "cook"].includes(me.role)) return;
  const rows = ledgerRows(validLedger().filter((x) => x.entry_date === d)),
    t = ledgerTotals(rows),
    net = t.income - t.expense;
  modal(
    "거래 내역 · " + d + " " + wdK(d),
    `<div class="ledger-month-summary ledger-detail-summary"><div><span>수익</span><strong class="lg-income">${money(t.income)}</strong><small>추가 수익 <b class="lg-extra">${money(t.extra)}</b> 포함</small></div><div><span>지출</span><strong class="lg-expense">${money(t.expense)}</strong></div><div><span>순수익</span><strong class="${net < 0 ? "lg-expense" : "lg-income"}">${net < 0 ? "−" : ""}${money(Math.abs(net))}</strong></div></div><h3 class="ledger-detail-title">상세 거래 ${rows.length}건</h3>${table(
      ["구분", "항목", "금액", "메모"],
      rows.map((x) => [
        { income: "판매 수익", extra: "추가 수익", expense: "지출" }[x.kind],
        esc(x.category),
        `<strong class="${{ income: "lg-income", extra: "lg-extra", expense: "lg-expense" }[x.kind] || "lg-income"}">${x.kind === "expense" ? "−" : "+"}${money(x.amount)}</strong>`,
        `<span class="wrap-note">${esc(x.note || "–")}</span>`,
      ]),
    )}`,
  );
}
function bindLedgerCalendar() {
  document.querySelectorAll("[data-ledger-month]").forEach(
    (b) =>
      (b.onclick = () => {
        const first = ledgerMonth || today().slice(0, 7) + "-01";
        ledgerMonth =
          b.dataset.ledgerMonth === "today"
            ? today().slice(0, 7) + "-01"
            : monthShift(first, Number(b.dataset.ledgerMonth));
        render();
      }),
  );
  document
    .querySelectorAll("[data-ledger-day]")
    .forEach((b) => (b.onclick = () => ledgerDay(b.dataset.ledgerDay)));
}

const cookReceived = (x) => !!(x.received_at || x.legacy_import);
// 요리한 날짜. 예전 기록처럼 비어 있으면 납품한 날로 봅니다.
const cookDay = (x) => x.cook_date || kdate(x.created_at);
const cookingPending = () => cooking.filter((x) => !cookReceived(x));
const sortCooking = (rows) =>
  rows
    .slice()
    .sort(
      (a, b) =>
        cookDay(b).localeCompare(cookDay(a)) ||
        Date.parse(b.created_at) - Date.parse(a.created_at),
    );
let cookingFilters = { from: "", to: "", dish: "", status: "" };
function cookingTable(rows = cooking) {
  return table(
    [
      "요리 날짜",
      "납품 시각",
      "요리 종류",
      "수량",
      "메모 / 상세 요리",
      "수령 확인",
    ],
    sortCooking(rows).map((x) => [
      `<strong>${cookDay(x)} ${wdK(cookDay(x))}</strong>`,
      x.legacy_import ? kdate(x.created_at) + " · 기존 기록" : dt(x.created_at),
      esc(x.dish),
      fmt(x.quantity) + "개",
      `<span class="wrap-note">${esc(x.note || "–")}</span>`,
      cookReceived(x)
        ? '<span class="verified" aria-label="수령 확인 완료" title="수령 확인 완료">✓</span>'
        : editor()
          ? `<label class="check-action"><input type="checkbox" data-receive="${esc(x.id)}"> 수령 확인</label>`
          : badge("수령 대기"),
    ]),
  );
}
function filteredCooking() {
  const f = cookingFilters;
  return cooking.filter((x) => {
    const d = cookDay(x);
    return (
      (!f.from || d >= f.from) &&
      (!f.to || d <= f.to) &&
      (!f.dish || x.dish === f.dish) &&
      (!f.status ||
        (f.status === "received" ? cookReceived(x) : !cookReceived(x)))
    );
  });
}
function cookingLogsView() {
  const f = cookingFilters;
  return panel(
    "요리 납품 로그",
    "수령 완료 기록을 포함한 전체 요리 납품 내역",
    `<div class="log-filters cooking-filters"><div class="field"><label for="cookFrom">요리 날짜 (부터)</label><input id="cookFrom" type="date" value="${esc(f.from)}"></div><div class="field"><label for="cookTo">요리 날짜 (까지)</label><input id="cookTo" type="date" value="${esc(f.to)}"></div><div class="field"><label for="cookDish">요리 종류</label><select id="cookDish"><option value="">전체</option>${DISHES.map((d) => `<option ${f.dish === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></div><div class="field"><label for="cookStatus">수령 여부</label><select id="cookStatus"><option value="">전체</option><option value="pending" ${f.status === "pending" ? "selected" : ""}>미확인</option><option value="received" ${f.status === "received" ? "selected" : ""}>수령 완료</option></select></div><button id="resetCookingLogs">초기화</button></div><div id="filteredCooking"><span id="pg-cook" class="pg-anchor"></span>${cookingPaged()}</div>`,
  );
}
function cookingPaged() {
  const pg = paged("cook", sortCooking(filteredCooking()));
  return cookingTable(pg.rows) + pg.bar;
}
function bindCookingReceive() {
  document.querySelectorAll("[data-receive]").forEach(
    (b) =>
      (b.onchange = () => {
        if (!b.checked) return;
        b.checked = false;
        if (!editor()) return;
        const x = cooking.find((v) => v.id === b.dataset.receive);
        if (!x || x.received_at) return notify("이미 처리된 기록입니다.");
        openReceive(x);
      }),
  );
}
function openReceive(x) {
  if (!editor() || x.received_at) return;
  modal(
    "완성 요리 수령 확인",
    `<p class="muted">${esc(x.dish)} · ${fmt(x.quantity)}개 · ${cookDay(x)} 요리 · ${kdate(x.created_at)} 납품</p><form id="receiveForm" class="formgrid"><div class="field wide"><label>가계부 항목</label><div class="delivery-need"><strong>판매수익</strong></div></div>${x.legacy_import ? '<div class="field wide"><label>기존 판매액 처리</label><select id="receiveMode"><option value="existing">기존 가계부에 이미 반영됨 (추가 등록 없음)</option><option value="new">아직 등록하지 않은 판매수익 추가</option></select></div>' : ""}<div id="receiveDateField" class="field wide"><label for="receiveDate">판매 날짜</label><input id="receiveDate" type="date" value="${x.legacy_import ? kdate(x.created_at) : cookDay(x)}" required></div><div id="receiveAmountField" class="field wide"><label for="receiveAmount">실제 판매 금액 (원)</label><input id="receiveAmount" type="number" min="1" max="1000000000000" step="1" required placeholder="실제 판매액 입력"><small class="muted">수령 확인과 동시에 판매수익으로 한 번만 등록됩니다.</small></div><div class="modal-actions wide"><button type="button" id="cancelReceive">취소</button><button type="submit" class="primary">수령 확인</button></div></form>`,
    () => {
      const sync = () => {
        const skip = $("#receiveMode")?.value === "existing";
        for (const [field, input] of [
          ["#receiveAmountField", "#receiveAmount"],
          ["#receiveDateField", "#receiveDate"],
        ]) {
          $(field).hidden = !!skip;
          $(input).disabled = !!skip;
          $(input).required = !skip;
        }
      };
      if ($("#receiveMode")) $("#receiveMode").onchange = sync;
      sync();
      $("#cancelReceive").onclick = () => $("#modal").close();
      $("#receiveForm").onsubmit = (e) => {
        e.preventDefault();
        const skip = $("#receiveMode")?.value === "existing",
          amount = skip ? null : Number($("#receiveAmount").value),
          date = skip ? null : $("#receiveDate").value;
        if (
          !skip &&
          (!Number.isSafeInteger(amount) ||
            amount < 1 ||
            amount > 1e12 ||
            !date)
        )
          return notify("실제 판매 금액과 날짜를 확인하세요.");
        const b = e.submitter;
        b.disabled = true;
        perform(async () => {
          requireEditor();
          unwrap(
            await db.rpc("hwari_receive_cooking_sale", {
              p_id: x.id,
              p_amount: amount,
              p_date: date,
            }),
          );
        }).finally(() => {
          b.disabled = false;
        });
      };
    },
  );
}

function cookingCalendar() {
  const first = personalMonth,
    last = shift(monthShift(first, 1), -1),
    offset = new Date(first + "T00:00Z").getUTCDay(),
    count = Number(last.slice(8)),
    monthRows = cooking.filter(
      (x) => cookDay(x) >= first && cookDay(x) <= last,
    ),
    days = new Set([
      ...monthRows.map((x) => cookDay(x)),
      ...history
        .filter(
          (h) =>
            h.member === "일리아나" &&
            h.checked &&
            h.day >= first &&
            h.day <= last,
        )
        .map((h) => h.day),
    ]);
  return `<div class="month-summary"><strong>${Number(first.slice(5, 7))}월 납품 ${days.size}일 · 총 납품 ${fmt(monthRows.reduce((s, x) => s + Number(x.quantity), 0))}개</strong><span class="muted">요리한 날짜 기준으로 표시돼요 · 마감 및 지각 기준은 없습니다.</span></div><div class="month-grid">${["일", "월", "화", "수", "목", "금", "토"].map((w) => `<div class="weekday">${w}</div>`).join("")}${Array.from(
    { length: Math.ceil((offset + count) / 7) * 7 },
    (_, i) => {
      const d = shift(first, i - offset);
      if (d < first || d > last) return '<div class="month-blank"></div>';
      const rs = monthRows.filter((x) => cookDay(x) === d),
        old = historical("일리아나", d)?.checked,
        status = rs.length
          ? rs.every(cookReceived)
            ? "ok"
            : "wait"
          : old
            ? "ok"
            : "future";
      return `<button class="month-day ${status} ${d === today() ? "is-today" : ""}" data-cook-day="${d}"><span class="day-top"><strong>${Number(d.slice(8))}</strong>${d === today() ? '<span class="today-label">오늘</span>' : ""}</span>${rs.length ? `<span class="day-state">${status === "ok" ? "✓ 수령 완료" : "✓ 납품 완료"}</span><span class="day-amount">${fmt(rs.reduce((s, x) => s + Number(x.quantity), 0))}개 · ${rs.length}건</span>` : old ? '<span class="day-state">✓ 수령 완료</span><span class="day-amount">기존 납품</span>' : '<span class="day-state">–</span>'}</button>`;
    },
  ).join(
    "",
  )}</div><div class="legend"><span class="cal-key ok">수령 완료</span><span class="cal-key wait">납품 완료 · 수령 대기</span><span>– 기록 없음</span></div>`;
}
function cookingDay(d) {
  if (!cook()) return;
  const rs = cooking.filter((x) => cookDay(x) === d);
  modal(
    "요리 납품 내역 · " + d + " " + wdK(d),
    `${historical("일리아나", d)?.checked ? '<p class="notice">✓ 기존 출석표 납품 완료 · 수령 확인 처리됨 · 상세 수량은 아래 표 참고</p>' : ""}<div class="donation-summary"><div><span class="muted">총 납품량</span><strong>${fmt(rs.reduce((s, x) => s + Number(x.quantity), 0))}개</strong></div><div><span class="muted">납품 건수</span><strong>${rs.length}건</strong></div></div>${cookingTable(rs)}`,
  );
}
function cookingView() {
  return (
    `<div class="metrics">${metric("재료 확인 대기", active().filter(pending).length + "건", "실물 확인 필요")}${metric("오늘 요리 납품량", fmt(cooking.filter((x) => kdate(x.created_at) === today()).reduce((a, x) => a + Number(x.quantity), 0)) + "개", "등록 수량 합계")}${metric("요리 수령 대기", cookingPending().length + "건", "관리자 수령 확인 필요")}${metric("오늘 재료 완료", MEMBERS.filter((m) => models[m.name].rows[today()]?.onTime).length + " / 11명", "오늘 할당량 충족")}</div>` +
    panel(
      "최종 요리 납품",
      "수령 확인 전인 기록만 표시합니다.",
      cookingTable(cookingPending()),
      '<div class="actions"><button class="primary" id="openCooking">+ 요리 납품하기</button></div>',
    ) +
    panel(
      "나의 요리 납품 달력",
      "날짜별 요리 납품 및 수령 현황 · 기존 상세 수량 포함",
      cookingCalendar(),
      monthControl(),
    ) +
    panel(
      "재료 납품 확인",
      "날짜별 납품 기록 · 체크한 뒤 저장하면 실물 확인 처리됩니다.",
      recordTable(active().filter((e) => kdate(e.submitted_at) === selected)),
      `<input id="selected" type="date" value="${selected}" aria-label="납품 날짜">`,
    ) +
    panel(
      "다른 날짜 미확인 재료",
      "선택한 날짜를 제외한 모든 미확인 기록입니다.",
      recordTable(
        active().filter(
          (e) => pending(e) && kdate(e.submitted_at) !== selected,
        ),
      ),
    ) +
    panel(
      "일일 납품 완료 체크리스트",
      period + " ~ " + shift(period, 27),
      calendar(),
      periodControl(),
    )
  );
}

const icons = {
  cookingLogs:
    '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
  overview: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  records:
    '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4m8-4v4M4 9h16m-12 5h8m-8 3h6"/>',
  logs: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  ledger:
    '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-13 5h4"/>',
  cooking:
    '<path d="M3 13h18c0 5-4 8-9 8s-9-3-9-8ZM7 4c-2 2 2 3 0 5m5-6c-2 2 2 3 0 5m5-4c-2 2 2 3 0 5"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h1m3 0h1m3 0h0M8 16h1m3 0h1m3 0h0"/>',
  profit:
    '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2M9 11h4m-2-2v4"/>',
  rules: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  dex: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5ZM5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M12 7.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3Z"/>',
};
const dateLabel = (d) =>
  `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 ${["일", "월", "화", "수", "목", "금", "토"][new Date(d + "T00:00Z").getUTCDay()]}요일`;
function render() {
  document.body.dataset.palette = ["바엘리사", "관리자 4"].includes(me?.name)
    ? "cb"
    : USER_PALETTE[me?.name] || "base";
  document.body.dataset.mode = darkOn() ? "dark" : "light";
  if (!me) return login();
  recompute();
  const nav = admin()
    ? [
        ["overview", "납품 대시보드"],
        ["cookingLogs", "요리 납품 로그"],
        ["logs", "활동 로그"],
        ["ledger", "공용 가계부"],
      ]
    : cook()
      ? [
          ["cooking", "최종 요리 납품"],
          ["cookingLogs", "요리 납품 로그"],
          ["logs", "활동 로그"],
          ["ledger", "공용 가계부"],
        ]
      : [
          ["overview", "나의 납품"],
          ["records", "나의 납품 기록"],
          ["ledger", "공용 가계부"],
        ];
  if (PROFIT_USERS.includes(me?.name)) nav.push(["profit", "요리 수익 검색"]);
  if (CALC_USERS.includes(me?.name)) nav.push(["calc", "계산기"]);
  if (DEX_USERS.includes(me?.name)) nav.push(["dex", "도감"]);
  if (!nav.some((n) => n[0] === page)) page = nav[0][0];
  const title = nav.find((n) => n[0] === page)[1],
    content = {
      overview: () => (admin() ? overview() : personal()),
      logs: logsView,
      ledger: ledgerView,
      cooking: cookingView,
      cookingLogs: cookingLogsView,
      records: recordsView,
      profit: profitView,
      calc: calcView,
      dex: dexView,
    }[page]();
  const roleText = editor()
      ? "편집 권한"
      : admin()
        ? "읽기 전용"
        : cook()
          ? "요리 및 재료 확인"
          : "개인 작업 공간",
    heading =
      page === "overview" && !admin()
        ? esc(me.name) + "님의 오늘 할당량"
        : title;
  $("#app").innerHTML =
    `<div class="shell"><aside class="side"><div class="brand"><b>HWALI<i>.</i></b><small>DELIVERY STUDIO</small></div><nav class="nav" aria-label="메뉴"><span class="nav-ind" aria-hidden="true"></span>${nav.map(([p, n]) => `<button class="${page === p ? "active" : ""}" data-nav="${p}" ${page === p ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${icons[p]}</svg><span>${n}</span></button>`).join("")}</nav><div class="sidefoot">${DARK_USERS.includes(me.name) ? `<button type="button" id="modeToggle" class="mode-switch" role="switch" aria-checked="${darkOn()}"><span class="ms-label"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>다크 모드</span><span class="ms-track" aria-hidden="true"><span class="ms-knob"></span></span></button>` : ""}<div class="who"><strong>${esc(me.name)}</strong><small>${editor() ? "편집 관리자" : admin() ? "조회 전용 관리자" : cook() ? "요리 담당자" : "일반 납품자"}</small></div>${DEMO ? `<select id="switch" aria-label="체험 계정 전환">${ACCOUNTS.map((a) => `<option ${a.name === me.name ? "selected" : ""}>${a.name}</option>`).join("")}</select><button id="demoSettings">체험 설정</button>` : '<button id="logout" class="ghost"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5H6a1.5 1.5 0 0 0-1.5 1.5v11A1.5 1.5 0 0 0 6 19h4M14 8l4 4-4 4M18 12H9"/></svg>로그아웃</button>'}</div></aside><main class="main"><header class="top"><div><div class="eyebrow">${dateLabel(today())} · ${roleText}</div><h1>${heading}</h1></div><div class="actions">${DEMO ? badge("DEMO · 예시 데이터") : ""}<button id="refresh" class="ghost"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4.5V9h-4.5"/></svg>새로고침</button></div></header>${DEMO ? '<div class="notice">체험 모드 · 브라우저에만 저장됩니다. 기존 엑셀 기록은 이전되지 않았습니다.</div>' : ""}${content}</main></div>`;
  bind();
  countdown();
  armStamp();
  moveNavInd();
  calToToday();
}
function countdown() {
  const now = Date.parse(timestamp()),
    day = kdate(now),
    next = Date.parse(shift(day, 1) + "T00:00:00+09:00"),
    s = Math.max(0, Math.floor((next - now) / 1000)),
    p = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) =>
      String(n).padStart(2, "0"),
    );
  if (hgPrevDay && hgPrevDay !== day) hgFlipUntil = Date.now() + 1200;
  hgPrevDay = day;
  if (!hgIntro && document.querySelector(".hourglass")) {
    hgIntro = true;
    hgFlipUntil = Date.now() + 1150;
  }
  document
    .querySelectorAll("[data-cd]")
    .forEach((el) => (el.textContent = p[el.dataset.cd]));
  const el = $("#countdown");
  if (el)
    el.setAttribute(
      "aria-label",
      `자정까지 ${Number(p[0])}시간 ${Number(p[1])}분 남음`,
    );
  document.querySelectorAll(".hourglass").forEach((svg) => {
    sand(svg, s / 86400);
    svg.classList.toggle("is-flipping", Date.now() < hgFlipUntil);
  });
}
let modalOutsideBound = false;
const wdK = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(String(d))
    ? "(" +
      ["일", "월", "화", "수", "목", "금", "토"][
        new Date(d + "T00:00Z").getUTCDay()
      ] +
      ")"
    : "";
let modalLockBound = false;
function pinStatementHead(d, keepY) {
  const head = d?.querySelector?.(".receipt-head");
  if (!head || !document.createElement) return;
  const top = document.createElement("div");
  top.className = "stmt-top";
  const body = document.createElement("div");
  body.className = "stmt-body";
  const rest = [...d.children].filter(
    (x) => !x.classList.contains("modal-heading"),
  );
  rest.forEach((x) => body.appendChild(x));
  top.appendChild(head);
  d.appendChild(top);
  d.appendChild(body);
  d.classList.add("stmt-dialog");
  body.scrollTop = keepY || 0;
}
function modal(title, html, callback) {
  const d = $("#modal");
  if (d.contains($("#toast"))) document.body.appendChild($("#toast"));
  d.classList.remove("receipt-dialog", "printing", "stmt-dialog");
  d.innerHTML = `<div class="modal-heading"><h2>${esc(title)}</h2><button class="close" id="closeModal" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>${html}`;
  if (!modalOutsideBound && d.addEventListener) {
    modalOutsideBound = true;
    const out = (e) => {
      const r = d.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let downOut = false;
    d.addEventListener("pointerdown", (e) => {
      downOut = e.target === d && out(e);
    });
    d.addEventListener("click", (e) => {
      if (
        downOut &&
        e.target === d &&
        out(e) &&
        !d.classList.contains("receipt-dialog")
      )
        d.close();
      downOut = false;
    });
  }
  if (!d.open) {
    const de = document.documentElement;
    if (de) {
      de.style?.setProperty?.(
        "--sbw",
        Math.max(0, (window.innerWidth || 0) - (de.clientWidth || 0)) + "px",
      );
      de.classList?.add("modal-lock");
    }
    if (!modalLockBound && d.addEventListener) {
      modalLockBound = true;
      d.addEventListener("close", () => {
        document.documentElement?.classList?.remove("modal-lock");
      });
    }
    d.showModal();
    d.scrollTop = 0;
    d.querySelectorAll?.(".tablewrap,.ledger-cal-scroll").forEach((x) => {
      x.scrollTop = 0;
    });
  }
  $("#closeModal").onclick = () => d.close();
  if (callback) callback(d);
}
let receiptTarget = null;
function detail(name, day) {
  if (!models[name]) return;
  receiptTarget = { name, day };
  const model = models[name],
    r = model.rows[day],
    f = model.future?.find((x) => x.day === day),
    rows = active().filter(
      (e) => e.member === name && kdate(e.submitted_at) === day,
    );
  let content;
  const h = historical(name, day);
  if (h) {
    content = `<article class="receipt"><h3>기존 출석표 기록</h3><p>${esc(name)} · ${day}</p>${badge(h.checked ? "✓ 완료" : "기존 미체크", h.checked ? "ok" : "")}<p class="muted">기존 출석표의 완료 기록입니다. 실제 수량과 시각은 이전되지 않았습니다.</p></article>`;
  } else if (isHoliday(day) && !rows.length) {
    content = `<article class="receipt"><h3>납품 휴일</h3><p>${esc(name)} · ${day}</p>${badge("휴일")}<p class="muted">납품을 받지 않는 날이에요. 할당량과 이자가 붙지 않고, 이전에 밀린 수량은 그대로 남아 있어요.</p></article>`;
  } else if (r) {
    const materialKeys = ITEMS.filter(
      (k) => r.required[k] || r.submitted[k] || r.donated[k] || r.carried[k],
    );
    const cell = (n) => fmt(n || 0);
    const done = !total(r.remaining),
      st = state(
        MEMBERS.find((m) => m.name === name),
        day,
      );
    const sources = active().filter(
      (e) =>
        e.member === name &&
        model.details[e.id]?.applied.some((a) => a.day === day) &&
        kdate(e.submitted_at) !== day,
    );
    content = `<article class="receipt"><div class="receipt-head"><div><div class="eyebrow">HWALI / DAILY STATEMENT</div><h3>하루 납품 내역서</h3><p>${esc(name)} · ${day}</p></div><div class="receipt-status">${badge(st[2].split(" · ")[0], done && st[0] !== "carry" ? "ok" : st[0] === "late" ? "late" : "warn")}${canConfirm() && rows.some(pending) ? '<button class="small" id="confirmAll">미확인 모두 체크</button>' : ""}</div></div><div class="receipt-stats"><div><span>총 필요량</span><strong>${fmt(total(r.required))}개</strong></div><div><span>충당 수량</span><strong>${fmt(total(r.filled))}개</strong></div><div><span>남은 수량</span><strong class="${done ? "moneyplus" : "moneyminus"}">${fmt(total(r.remaining))}개</strong></div></div><div class="receipt-progress">${progress(total(r.required) ? (total(r.filled) / total(r.required)) * 100 : 100)}</div><h4>01. 재료별 할당 및 충당 내역</h4>${table(
      ["재료", "기본", "이자", "필요", "납품 충당", "이월 충당", "잔여"],
      materialKeys.map((k) => [
        lbl(k, day),
        cell(r.base[k]),
        cell(r.penalty[k]),
        `<strong>${cell(r.required[k])}</strong>`,
        cell((r.filled[k] || 0) - (r.prepaid[k] || 0)),
        cell(r.prepaid[k]),
        `<strong class="${r.remaining[k] ? "moneyminus" : ""}">${cell(r.remaining[k])}</strong>`,
      ]),
    )}<div class="receipt-pairs"><div><span>기한 내 완료</span><strong>${r.onTime ? "완료" : day === today() ? "진행 중" : "미완료"}</strong></div><div><span>최종 충족일</span><strong>${r.completed || "–"}</strong></div></div><h4>02. 당일 납품 및 초과분</h4>${rows.some((e) => e.legacy_credit) ? '<p class="muted">기존 표 체크를 기본 할당량으로 환산한 크레딧을 포함합니다. 실제 납품량과 시각은 이전되지 않았습니다.</p>' : ""}${table(
      ["재료", "등록·환산 수량", "★ 기부", "다음 날 이월"],
      materialKeys.map((k) => [
        lbl(k, day),
        cell(r.submitted[k]),
        cell(r.donated[k]),
        cell(r.carried[k]),
      ]),
    )}<div class="receipt-foot"><span>납품 충당은 해당 날짜의 할당에 사용된 양입니다. 실제 납품량은 이전 미납분 충당을 포함할 수 있습니다.</span></div></article>${carryBlock(name, day, r)}<div class="receipt-log-head"><h3>당일 등록 및 실물 확인</h3></div>${recordTable(rows)}${sources.length ? '<h3 class="receipt-log-head">다른 날짜의 충당 기록</h3>' + recordTable(sources) : ""}`;
  } else if (f) {
    content = `<article class="receipt"><h3>예정 납품 내역서</h3><p class="muted">미래 예상치이며 추가 미납이나 납품에 따라 변경됩니다.</p>${table(
      ["재료", "예상 할당량", "이월 예정", "남은 수량"],
      Object.entries(f.required).map(([k, v]) => [
        lbl(k, day),
        fmt(v),
        fmt(f.covered[k]),
        fmt(v - (f.covered[k] || 0)),
      ]),
    )}</article>`;
    // 이 날을 미리 채우는 이월 기록. 관리자는 여기서 바로 정정·취소할 수 있어요
    const carrySources = active().filter(
      (e) =>
        e.member === name &&
        e.mode === "carry" &&
        !e.legacy_credit &&
        model.details[e.id]?.surplus > 0,
    );
    if (total(f.covered) > 0 && carrySources.length)
      content += `<div class="receipt-log-head"><h3>이월 기록</h3></div><p class="muted" style="margin:-4px 0 10px">이 날은 아래 기록의 초과분으로 미리 채워져 있어요.${editor() ? " 잘못 들어간 날이 있으면 정정으로 수량을 줄이거나 취소하세요. 줄인 만큼 뒤쪽 날짜부터 빠져요." : ""}</p>${recordTable(carrySources)}`;
  } else content = '<p class="empty">운영 시작 전 또는 예측 범위 밖입니다.</p>';
  const keepY = $("#modal").open
    ? $("#modal").querySelector(".stmt-body")?.scrollTop || 0
    : 0;
  modal(`${name} · ${day} ${wdK(day)}`, content, (d) => {
    pinStatementHead(d, keepY);
    bindRecords();
    bindCarryCheck(name, day);
    if ($("#confirmAll"))
      $("#confirmAll").onclick = () => {
        d.querySelectorAll("[data-confirm]").forEach((x) => {
          x.checked = true;
          stagedConfirm.add(x.dataset.confirm);
        });
        syncConfirmBars();
      };
  });
}
function log(action, detail, member = null) {
  audit.push({
    id: uid(),
    actor: me.name,
    action,
    detail,
    member,
    created_at: timestamp(),
  });
}
async function perform(fn) {
  try {
    await fn();
    if (DEMO) save();
    else await load();
    if ($("#modal").open) $("#modal").close();
    render();
    notify("저장되었습니다.");
  } catch (e) {
    showError(e);
  }
}
function requireEditor() {
  if (!editor()) throw Error("편집 관리자만 수정할 수 있습니다.");
}
function syncConfirmBars() {
  document.querySelectorAll("[data-save-confirm]").forEach((btn) => {
    const box = btn.closest(".record-block") || document,
      n = [...box.querySelectorAll("[data-confirm]")].filter(
        (x) => x.checked,
      ).length;
    btn.disabled = !n;
    btn.textContent = n ? `저장하기 (${n}건)` : "저장하기";
  });
}
function bindRecords() {
  document.querySelectorAll("[data-confirm]").forEach(
    (b) =>
      (b.onchange = () => {
        if (b.checked) stagedConfirm.add(b.dataset.confirm);
        else stagedConfirm.delete(b.dataset.confirm);
        syncConfirmBars();
      }),
  );
  document.querySelectorAll("[data-save-confirm]").forEach(
    (btn) =>
      (btn.onclick = () => {
        const box = btn.closest(".record-block") || document,
          ids = [...box.querySelectorAll("[data-confirm]")]
            .filter((x) => x.checked)
            .map((x) => x.dataset.confirm);
        if (!ids.length) return;
        ids.forEach((id) => stagedConfirm.delete(id));
        confirmRecords(ids, btn);
      }),
  );
  syncConfirmBars();
  document.querySelectorAll("[data-edit]").forEach(
    (b) =>
      (b.onclick = () => {
        const e = events.find((x) => x.id === b.dataset.edit);
        if ($("#modal").open) $("#modal").close();
        modal(
          "납품 기록 정정",
          `<p class="muted" style="margin:-6px 0 14px">${esc(e.member)} · ${esc(lbl(e.item, kdate(e.submitted_at)))} ${fmt(e.quantity)}개 · ${kdate(e.submitted_at)} 등록. 수량을 줄이면 이월된 날짜가 뒤에서부터 빠지고, 실물 확인은 다시 해야 해요.</p><form id="editForm" class="formgrid"><div class="field"><label>수량</label><input id="eqty" type="number" min="1" max="100000000" required value="${e.quantity}"></div><div class="field"><label>초과분</label><select id="emode"><option value="carry" ${e.mode === "carry" ? "selected" : ""}>이월</option><option value="donate" ${e.mode === "donate" ? "selected" : ""}>기부</option></select></div><div class="field wide"><label>정정 사유 (필수)</label><input id="reason" required maxlength="300"></div><button class="primary">정정 저장</button></form>`,
          () =>
            ($("#editForm").onsubmit = (ev) => {
              ev.preventDefault();
              perform(async () => {
                requireEditor();
                const q = Number($("#eqty").value),
                  mode = $("#emode").value,
                  reason = $("#reason").value.trim();
                if (!reason) throw Error("사유를 입력하세요.");
                if (DEMO) {
                  log(
                    "납품 정정",
                    `${e.member} ${e.item} ${e.quantity} → ${q}개 / ${e.mode} → ${mode} / ${reason}`,
                    e.member,
                  );
                  e.quantity = q;
                  e.mode = mode;
                  e.confirmed_at = null;
                  e.confirmed_by = null;
                } else
                  unwrap(
                    await db.rpc("hwari_correct", {
                      p_id: e.id,
                      p_quantity: q,
                      p_mode: mode,
                      p_reason: reason,
                    }),
                  );
              });
            }),
        );
      }),
  );
  document.querySelectorAll("[data-void]").forEach(
    (b) =>
      (b.onclick = () => {
        const e = events.find((x) => x.id === b.dataset.void);
        const reason = prompt("납품 취소 사유를 입력하세요.");
        if (!reason?.trim()) return;
        perform(async () => {
          requireEditor();
          if (DEMO) {
            e.voided_at = timestamp();
            log(
              "납품 취소",
              `${e.member} ${e.item} ${e.quantity}개 / ${reason}`,
              e.member,
            );
          } else
            unwrap(
              await db.rpc("hwari_void", { p_id: e.id, p_reason: reason }),
            );
        });
      }),
  );
}
function bind() {
  bindProfit();
  bindCalc();
  document.querySelectorAll("[data-dex]").forEach(
    (b) =>
      (b.onclick = () => {
        const e = events.find((x) => String(x.id) === b.dataset.dex);
        if (e) showReceipt(e, e.mode, 0, e);
      }),
  );
  document.querySelectorAll("[data-nav]").forEach(
    (b) =>
      (b.onclick = () => {
        page = b.dataset.nav;
        render();
        scrollTo(0, 0);
      }),
  );
  document.querySelectorAll("[data-period]").forEach(
    (b) =>
      (b.onclick = () => {
        period = shift(period, Number(b.dataset.period));
        render();
      }),
  );
  if ($("#period"))
    $("#period").onchange = (e) => {
      if (e.target.value) {
        period = e.target.value;
        render();
      }
    };
  if ($("#selected"))
    $("#selected").onchange = (e) => {
      selected = e.target.value;
      render();
    };
  document
    .querySelectorAll("[data-detail]")
    .forEach((b) => (b.onclick = () => detail(...b.dataset.detail.split("|"))));
  $("#refresh").onclick = async () => {
    try {
      await load();
      render();
      notify("최신 기록을 불러왔습니다.");
    } catch (e) {
      showError(e);
    }
  };
  if ($("#switch"))
    $("#switch").onchange = (e) => {
      me = ACCOUNTS.find((a) => a.name === e.target.value);
      sessionStorage.setItem("hwari-v2-user", me.name);
      page = "overview";
      personalMonth = today().slice(0, 7) + "-01";
      render();
    };
  if ($("#modeToggle"))
    $("#modeToggle").onclick = (ev) => {
      // 화면을 다시 그리지 않고 색만 바꿔서, 스위치와 화면 색이 부드럽게 넘어가요
      const on = !darkOn(),
        b = document.body;
      localStorage.setItem(MODE_KEY, on ? "dark" : "light");
      ev.currentTarget.setAttribute("aria-checked", String(on));
      b.classList.add("mode-anim");
      b.dataset.mode = on ? "dark" : "light";
      clearTimeout(b._modeT);
      b._modeT = setTimeout(() => b.classList.remove("mode-anim"), 700);
    };
  if ($("#logout"))
    $("#logout").onclick = async () => {
      try {
        unwrap(await db.auth.signOut({ scope: "local" }));
        me = null;
        events = [];
        ledger = [];
        audit = [];
        cooking = [];
        models = {};
        ledgerMonth = null;
        cookingFilters = { from: "", to: "", dish: "", status: "" };
        page = "overview";
        render();
      } catch (e) {
        showError(e);
      }
    };
  if ($("#demoSettings"))
    $("#demoSettings").onclick = () =>
      modal(
        "체험 설정",
        `<p class="muted">실제 운영에는 없는 테스트 전용 시간 변경입니다.</p><form id="demoForm" class="formgrid" style="margin-top:15px"><div class="field wide"><label>가상 한국 시간 (비우면 현재 시간)</label><input id="sim" type="datetime-local" value="${sim}"></div><button class="primary">시간 적용</button></form><hr><button id="resetClean">빈 데이터로 초기화</button> <button id="resetSeed">예시 데이터 복원</button>`,
        () => {
          $("#demoForm").onsubmit = (e) => {
            e.preventDefault();
            sim = $("#sim").value;
            selected = today();
            personalMonth = today().slice(0, 7) + "-01";
            save();
            $("#modal").close();
            render();
          };
          $("#resetClean").onclick = () => {
            if (confirm("이 브라우저의 체험 기록을 초기화할까요?")) {
              seed(true);
              $("#modal").close();
              render();
            }
          };
          $("#resetSeed").onclick = () => {
            if (confirm("예시 데이터를 복원할까요?")) {
              seed();
              $("#modal").close();
              render();
            }
          };
        },
      );
  if ($("#openDelivery")) $("#openDelivery").onclick = () => openDelivery();
  bindRecordsPage();
  document.querySelectorAll("[data-month]").forEach(
    (b) =>
      (b.onclick = () => {
        personalMonth =
          b.dataset.month === "today"
            ? today().slice(0, 7) + "-01"
            : monthShift(personalMonth, Number(b.dataset.month));
        render();
      }),
  );
  bindRecords();
  document.querySelectorAll("[data-ledgervoid]").forEach(
    (b) =>
      (b.onclick = () => {
        const x = ledger.find((v) => v.id === b.dataset.ledgervoid),
          reason = prompt("취소 사유");
        if (!reason?.trim()) return;
        perform(async () => {
          requireEditor();
          if (DEMO) {
            x.voided_at = timestamp();
            log("가계부 취소", `${x.category} ${x.amount}원 / ${reason}`);
          } else
            unwrap(
              await db.rpc("hwari_ledger_void", {
                p_id: x.id,
                p_reason: reason,
              }),
            );
        });
      }),
  );
  document.querySelectorAll("[data-ledgeredit]").forEach(
    (b) =>
      (b.onclick = () => {
        const x = ledger.find((v) => v.id === b.dataset.ledgeredit);
        modal(
          "가계부 정정",
          `<form id="ledgerEdit" class="formgrid"><div class="field"><label>날짜</label><input id="edate" type="date" required value="${x.entry_date}"></div><div class="field"><label>구분</label><select id="ekind">${["income", "extra", "expense"].map((k) => `<option value="${k}" ${x.kind === k ? "selected" : ""}>${{ income: "수익", extra: "추가 수익", expense: "지출" }[k]}</option>`).join("")}</select></div><div class="field"><label>항목</label><input id="ecat" required maxlength="100" value="${esc(x.category)}"></div><div class="field"><label>금액</label><input id="eamount" type="number" min="1" max="1000000000000" required value="${x.amount}"></div><div class="field wide"><label>메모</label><input id="enote" maxlength="500" value="${esc(x.note)}"></div><div class="field wide"><label>정정 사유</label><input id="ereason" required maxlength="300"></div><button class="primary">저장</button></form>`,
          () =>
            ($("#ledgerEdit").onsubmit = (e) => {
              e.preventDefault();
              const v = {
                entry_date: $("#edate").value,
                kind: $("#ekind").value,
                category: $("#ecat").value.trim(),
                amount: Number($("#eamount").value),
                note: $("#enote").value,
                reason: $("#ereason").value.trim(),
              };
              perform(async () => {
                requireEditor();
                if (!v.reason || !v.category)
                  throw Error("항목과 사유를 입력하세요.");
                if (DEMO) {
                  log(
                    "가계부 정정",
                    `${x.category} ${x.amount}원 → ${v.category} ${v.amount}원 / ${v.reason}`,
                  );
                  Object.assign(x, v);
                } else
                  unwrap(
                    await db.rpc("hwari_ledger_correct", {
                      p_id: x.id,
                      p_date: v.entry_date,
                      p_kind: v.kind,
                      p_category: v.category,
                      p_amount: v.amount,
                      p_note: v.note,
                      p_reason: v.reason,
                    }),
                  );
              });
            }),
        );
      }),
  );
  bindV4();
  bindLedgerCalendar();
}
function login() {
  $("#app").innerHTML =
    `<div class="login-stage"><main class="login-layout"><section class="login-brand"><div class="login-hero"><h1>HWALI<i>.</i></h1><p>매일의 납품을<br>한 곳에서 관리합니다.</p></div><small class="login-help">계정 등록 및 비밀번호 재설정은 관리자에게 문의하세요.</small></section><section class="login-content"><div class="eyebrow no-dot">MEMBER ACCESS</div><h1>로그인</h1><p class="muted">관리자가 등록한 계정으로 접속해 주세요.</p><form id="login"><div class="field"><label for="email">이메일</label><input id="email" type="email" autocomplete="username" placeholder="이메일 주소" required></div><div class="field"><label for="password">비밀번호</label><div class="password-wrap"><input id="password" type="password" autocomplete="current-password" placeholder="비밀번호" required><button type="button" id="showPassword" aria-label="비밀번호 표시">보기</button></div></div><div id="loginError" role="alert" class="login-error" hidden></div><button class="primary" type="submit">로그인</button></form></section></main></div>`;
  if (sessionExpiredNote) {
    $("#loginError").hidden = false;
    $("#loginError").textContent = sessionExpiredNote;
    sessionExpiredNote = "";
  }
  $("#showPassword").onclick = () => {
    const p = $("#password");
    p.type = p.type === "password" ? "text" : "password";
    $("#showPassword").textContent = p.type === "password" ? "보기" : "숨기기";
  };
  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    const b = e.submitter;
    b.disabled = true;
    b.textContent = "로그인 중…";
    $("#loginError").hidden = true;
    try {
      unwrap(
        await db.auth.signInWithPassword({
          email: $("#email").value.trim(),
          password: $("#password").value,
        }),
      );
      await realProfile();
      await load();
      selected = today();
      period = defaultPeriod();
      personalMonth = today().slice(0, 7) + "-01";
      render();
    } catch (err) {
      me = null;
      await db.auth.signOut({ scope: "local" });
      const el = $("#loginError");
      if (el) {
        el.hidden = false;
        el.textContent =
          err.message === "Invalid login credentials"
            ? "이메일 또는 비밀번호가 일치하지 않습니다."
            : err.message || "로그인에 실패했습니다.";
      }
    } finally {
      b.disabled = false;
      b.textContent = "로그인";
    }
  };
}
async function realProfile() {
  const u = unwrap(await db.auth.getUser()).user;
  if (!u) {
    me = null;
    return;
  }
  const p = unwrap(
    await db
      .from("hwari_profiles")
      .select("name,role")
      .eq("id", u.id)
      .maybeSingle(),
  );
  if (!p) {
    await db.auth.signOut({ scope: "local" });
    throw Error("등록된 계정이 아닙니다.");
  }
  me = p;
}
async function unconfirmRecord(id, input) {
  if (!canConfirm()) return;
  const inReceipt = $("#modal").open && receiptTarget && $("#modal .receipt");
  const target = inReceipt ? { ...receiptTarget } : null;
  if (input) input.disabled = true;
  try {
    const e = active().find((x) => x.id === id);
    if (!e || e.legacy_credit || !e.confirmed_at)
      throw Error("취소할 확인 기록이 없습니다.");
    if (DEMO) {
      e.confirmed_at = null;
      e.confirmed_by = null;
      log("실물 확인 취소", `${e.member} ${e.item} ${e.quantity}개`, e.member);
      save();
    } else {
      unwrap(await db.rpc("hwari_unconfirm", { p_id: id }));
      await load();
    }
    render();
    if (target) detail(target.name, target.day);
    notify("실물 확인을 취소했어요");
  } catch (e) {
    if (input) {
      input.checked = true;
      input.disabled = false;
    }
    notify(
      /hwari_unconfirm|function|schema cache/i.test(e.message || "")
        ? "확인 취소 기능이 아직 데이터베이스에 없어요."
        : e.message || String(e),
    );
  }
}
// 이월로 채워진 날의 확인 상태와 확인/취소 버튼
function carryBlock(name, day, r) {
  if (!r || day < CARRY_CHECK_FROM || total(r.prepaid) <= 0) return "";
  const c = carryCheck(name, day),
    future = day > today();
  const btn =
    !canConfirm() || future
      ? ""
      : c
        ? '<button type="button" class="small ghost" id="carryUncheck">확인 취소</button>'
        : '<button type="button" class="small primary" id="carryCheck">이월분 확인</button>';
  const msg = c
    ? `${esc(c.confirmed_by || "")} · ${new Date(c.confirmed_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} 확인`
    : "이월분 " + list(r.prepaid, day) + " · 확인 대기";
  return `<div class="carry-check ${c ? "is-done" : ""}"><span class="carry-dot" aria-hidden="true">✓</span><div><strong>${c ? "이월 충당 확인 완료" : "이월 충당 확인 대기"}</strong><p>${msg}</p></div>${btn}</div>`;
}
function bindCarryCheck(name, day) {
  const run = async (btn, on) => {
    if (!canConfirm()) return;
    btn.disabled = true;
    try {
      if (DEMO) {
        if (on)
          carryChecks.push({
            id: uid(),
            member: name,
            day,
            confirmed_at: timestamp(),
            confirmed_by: me.name,
          });
        else
          carryChecks = carryChecks.filter(
            (c) => !(c.member === name && c.day === day),
          );
        save();
      } else
        unwrap(
          await db.rpc(on ? "hwari_carry_confirm" : "hwari_carry_unconfirm", {
            p_member: name,
            p_day: day,
          }),
        );
      if (!DEMO) await load();
      render();
      detail(name, day);
      notify(on ? "이월분 확인 완료" : "이월분 확인 취소");
    } catch (e) {
      btn.disabled = false;
      if (/hwari_carry|schema cache|function/i.test(e?.message || ""))
        notify(
          "이월 확인 기능이 아직 데이터베이스에 없어요. SQL을 먼저 실행해 주세요.",
        );
      else showError(e);
    }
  };
  if ($("#carryCheck"))
    $("#carryCheck").onclick = (e) => run(e.currentTarget, true);
  if ($("#carryUncheck"))
    $("#carryUncheck").onclick = (e) => run(e.currentTarget, false);
}
// 지각비: 지각한 날의 재료를 다 내면 청구서가 열리고, 납품자가 "청구 완료!"를 누르면
// 편집 관리자(관리자 1, 2)가 승인해요. 하루에 한 건씩이에요.
const feeRecord = (name, day) =>
  lateFees.find((f) => f.member === name && f.day === day);
function feeRows(names) {
  return names
    .flatMap((name) =>
      lateDays(models[name], today()).map((r) => {
        const f = feeRecord(name, r.day);
        return {
          name,
          r,
          f,
          state: f?.approved_at
            ? "done"
            : f
              ? "claimed"
              : r.completed
                ? "due"
                : "open",
        };
      }),
    )
    .sort(
      (a, b) =>
        (a.state === "done") - (b.state === "done") ||
        b.r.day.localeCompare(a.r.day) ||
        a.name.localeCompare(b.name),
    );
}
const FEE_STATE = {
  open: ["납품 전", "late"],
  due: ["청구서 발행", "late"],
  claimed: ["승인 대기", "warn"],
  done: ["승인 완료", "ok"],
};
function feePanelOwn(m) {
  const rows = feeRows([m.name]);
  if (!rows.length) return "";
  const due = rows.filter((x) => x.state === "due" || x.state === "open"),
    pg = paged("fee", rows);
  return panel(
    "지각비 청구서",
    due.length
      ? `지각비 ${money(due.length * LATE_FEE)}을 내야 합니다. 하루에 ${money(LATE_FEE)}이에요.`
      : "내야 할 지각비가 없어요.",
    '<span id="pg-fee" class="pg-anchor"></span>' +
      table(
        ["지각한 날", "상태", "지각비", "안내"],
        pg.rows.map(({ name, r, state }) => [
          r.day,
          badge(...FEE_STATE[state]),
          `<strong>${money(LATE_FEE)}</strong>`,
          state === "open"
            ? `남은 재료를 다 내면 청구서가 나와요 · ${list(r.remaining, r.day)}`
            : state === "due"
              ? `<button type="button" class="primary small" data-fee-open="${name}|${r.day}">청구서 보기</button>`
              : state === "claimed"
                ? "관리자가 확인하고 있어요"
                : "처리가 끝났어요",
        ]),
      ) +
      pg.bar,
  );
}
function feePanelAdmin() {
  const rows = feeRows(MEMBERS.map((m) => m.name)),
    wait = rows.filter((x) => x.state === "claimed").length,
    pg = paged("fee", rows);
  return panel(
    "지각비 청구",
    `하루 ${money(LATE_FEE)} · 납품자가 "청구 완료!"를 누르면 관리자 1, 2가 승인합니다.`,
    '<span id="pg-fee" class="pg-anchor"></span>' +
      table(
        ["납품자", "지각한 날", "납품 완료", "지각비", "상태", "승인"],
        pg.rows.map(({ name, r, f, state }) => [
          esc(name),
          r.day,
          r.completed || `미완료 · ${list(r.remaining, r.day)}`,
          money(f?.amount ?? LATE_FEE),
          badge(...FEE_STATE[state]),
          state === "done"
            ? `${esc(f.approved_by || "")} · ${dt(f.approved_at)}`
            : state === "claimed" && editor()
              ? `<div class="actions"><button type="button" class="primary small" data-fee-approve="${name}|${r.day}">승인</button><button type="button" class="ghost small" data-fee-reject="${name}|${r.day}">되돌리기</button></div>`
              : "–",
        ]),
      ) +
      pg.bar,
    badge(wait + "건 승인 대기", wait ? "warn" : ""),
  );
}
function openFeeBill(name, day) {
  const x = feeRows([name]).find((v) => v.r.day === day);
  if (me?.name !== name || x?.state !== "due") return;
  const row = (k, v) =>
    `<li><span>${k}</span><i aria-hidden="true"></i><b>${v}</b></li>`;
  modal(
    "지각비 청구서",
    `<div class="rc-slot"><div class="rc"><div class="rc-head"><strong class="rc-logo">HWALI<i>.</i></strong><span class="rc-tag"><span>late</span><span>fee</span><span>bill</span></span></div><p class="rc-addr">지각비 청구서</p><div class="rc-meta"><span>${esc(name)}</span></div><p class="rc-sec">LATE FEE</p><ul class="rc-rows">${row("지각한 날", day)}${row("납품 완료", x.r.completed)}${row("하루 지각비", money(LATE_FEE))}</ul><div class="rc-total"><span>TOTAL</span><b>${money(LATE_FEE)}</b></div><p class="rc-left">지각비 ${money(LATE_FEE)}을 내야 합니다.</p><p class="rc-bye">돈을 낸 뒤 청구 완료!를 눌러 주세요.</p></div></div><div class="rc-actions"><button type="button" class="primary" id="feeClaim">청구 완료!</button><button type="button" class="ghost" id="feeLater" style="width:100%;margin-top:8px">나중에 내기</button></div>`,
    (d) => {
      d.querySelector(".modal-heading")?.remove();
      d.setAttribute("aria-label", "지각비 청구서");
      d.classList.add("receipt-dialog");
      $("#feeLater").onclick = () => d.close();
      $("#feeClaim").onclick = (e) =>
        runFee("claim", name, day, e.currentTarget);
      $("#feeClaim").focus({ preventScroll: true });
    },
  );
}
async function runFee(action, name, day, btn) {
  btn.disabled = true;
  try {
    if (action !== "claim") requireEditor();
    if (DEMO) {
      if (action === "claim")
        lateFees.push({
          id: uid(),
          member: name,
          day,
          amount: LATE_FEE,
          claimed_at: timestamp(),
          approved_at: null,
        });
      else if (action === "approve")
        Object.assign(feeRecord(name, day), {
          approved_at: timestamp(),
          approved_by: me.name,
        });
      else lateFees = lateFees.filter((f) => f !== feeRecord(name, day));
      save();
    } else {
      unwrap(
        await (action === "claim"
          ? db.rpc("hwari_fee_claim", { p_day: day })
          : db.rpc("hwari_fee_" + action, { p_member: name, p_day: day })),
      );
      await load();
    }
    if ($("#modal").open) $("#modal").close();
    render();
    notify(
      {
        claim: "청구 완료! 관리자 승인을 기다려 주세요.",
        approve: "지각비 청구 완료를 승인했어요.",
        reject: "청구 완료를 되돌렸어요.",
      }[action],
    );
  } catch (e) {
    btn.disabled = false;
    showError(e);
  }
}
function bindFees() {
  const on = (key, fn) =>
    document
      .querySelectorAll(`[data-fee-${key}]`)
      .forEach(
        (b) =>
          (b.onclick = () =>
            fn(...b.getAttribute("data-fee-" + key).split("|"), b)),
      );
  on("open", openFeeBill);
  on("approve", (n, d, b) => runFee("approve", n, d, b));
  on("reject", (n, d, b) => runFee("reject", n, d, b));
}
async function confirmRecords(ids, input) {
  if (!canConfirm()) return;
  const inReceipt = $("#modal").open && receiptTarget && $("#modal .receipt");
  const target = inReceipt ? { ...receiptTarget } : null;
  if (input) input.disabled = true;
  if ($("#confirmAll")) $("#confirmAll").disabled = true;
  try {
    for (const id of ids) {
      const e = active().find((x) => x.id === id);
      if (!e || !pending(e)) continue;
      if (DEMO) {
        e.confirmed_at = timestamp();
        e.confirmed_by = me.name;
      } else unwrap(await db.rpc("hwari_confirm", { p_id: id }));
    }
    if (DEMO) save();
    else await load();
    render();
    if (target) detail(target.name, target.day);
    notify("실물 확인 완료");
  } catch (e) {
    if (input) {
      input.checked = false;
      input.disabled = false;
    }
    if ($("#confirmAll")) $("#confirmAll").disabled = false;
    showError(e);
  }
}
function openLedger() {
  if (!editor()) return;
  modal(
    "수익 및 지출 등록",
    `<form id="ledgerForm" class="formgrid"><div class="field"><label>날짜</label><input id="ldate" type="date" required value="${today()}"></div><div class="field"><label>거래 구분</label><select id="kind"><option value="income">판매 수익</option><option value="extra">추가 수익</option><option value="expense">지출 / 출금</option></select></div><div class="field wide"><label>항목</label><select id="category"></select></div><div class="field wide" id="otherCategory" hidden><label>기타 항목명</label><input id="otherName" maxlength="100" placeholder="항목명 입력"></div><div class="field wide"><label id="amountLabel">판매 금액 (원)</label><input id="amount" required type="number" min="1" max="1000000000000" step="1" placeholder="금액을 입력하세요"></div><div class="field wide"><label>메모</label><textarea id="note" maxlength="500" rows="3" placeholder="필요한 경우 입력"></textarea></div><div class="modal-actions wide"><button type="button" id="cancelLedger">취소</button><button class="primary" type="submit">등록하기</button></div></form>`,
    () => {
      const categories = {
        income: ["전체 요리 판매", "기타"],
        extra: ["추가 요리 판매", "기타"],
        expense: ["재료 구매", "출금", "기타"],
      };
      const other = () => {
        const yes = $("#category").value === "기타";
        $("#otherCategory").hidden = !yes;
        $("#otherName").required = yes;
        $("#amountLabel").textContent =
          $("#kind").value === "expense"
            ? $("#category").value === "출금"
              ? "출금 금액 (원)"
              : "지출 금액 (원)"
            : "판매 금액 (원)";
      };
      const update = () => {
        $("#category").innerHTML = categories[$("#kind").value]
          .map((k) => `<option>${k}</option>`)
          .join("");
        other();
      };
      $("#kind").onchange = update;
      $("#category").onchange = other;
      $("#cancelLedger").onclick = () => $("#modal").close();
      update();
      $("#ledgerForm").onsubmit = (e) => {
        e.preventDefault();
        const x = {
          entry_date: $("#ldate").value,
          kind: $("#kind").value,
          category:
            $("#category").value === "기타"
              ? $("#otherName").value.trim()
              : $("#category").value,
          amount: Number($("#amount").value),
          note: $("#note").value.trim(),
        };
        if (
          !x.category ||
          !Number.isSafeInteger(x.amount) ||
          x.amount < 1 ||
          x.amount > 1e12
        )
          return notify("항목과 금액을 확인하세요.");
        e.submitter.disabled = true;
        perform(async () => {
          requireEditor();
          if (DEMO)
            ledger.push({
              ...x,
              id: uid(),
              created_at: timestamp(),
              actor: me.name,
            });
          else
            unwrap(
              await db.rpc("hwari_add_ledger", {
                p_date: x.entry_date,
                p_kind: x.kind,
                p_category: x.category,
                p_amount: x.amount,
                p_note: x.note,
              }),
            );
        }).finally(() => (e.submitter.disabled = false));
      };
    },
  );
}
const DISHES = [
  "만새기 민트 스테이크",
  "새알피자",
  "다금바리 해초 피시 버거",
  "철갑상어 버섯 수프",
  "선인장 열매 잣 별튀김",
  "짬",
];
function openCooking() {
  if (!cook()) return;
  modal(
    "최종 요리 납품 등록",
    `<form id="cookingForm" class="formgrid"><div class="field wide"><label for="cookDate">요리한 날짜</label><input id="cookDate" type="date" required value="${today()}" max="${today()}"><small class="muted">오늘 납품해도 실제로 요리한 날을 골라 주세요. 기록과 달력에 이 날짜로 표시돼요.</small></div><div class="field wide"><label>요리 종류</label><select id="dish">${DISHES.map((d) => `<option>${d}</option>`).join("")}</select></div><div class="field wide" id="normalDish"><label>납품 수량 (개)</label><input id="dishqty" type="number" min="1" max="100000000" step="1" required></div><div class="field wide" id="miscDish" hidden><label>상세 요리 및 수량</label><div id="miscRows"></div><button type="button" id="addMisc" class="small">+ 요리 추가</button><div class="delivery-need"><span>총 납품 수량</span> <strong id="miscTotal">0개</strong></div></div><div class="field wide"><label>메모</label><textarea id="dishnote" maxlength="500" rows="3" placeholder="필요한 경우 입력"></textarea></div><div class="modal-actions wide"><button type="button" id="cancelCook">취소</button><button type="submit" class="primary">납품하기</button></div></form>`,
    () => {
      const getRows = () =>
        [...document.querySelectorAll(".misc-row")].map((r) => ({
          name: r.querySelector(".misc-name").value.trim(),
          qty: Number(r.querySelector(".misc-qty").value),
        }));
      const updateSum = () => {
        $("#miscTotal").textContent =
          fmt(getRows().reduce((a, x) => a + (x.qty > 0 ? x.qty : 0), 0)) +
          "개";
      };
      const addRow = () => {
        const div = document.createElement("div");
        div.className = "misc-row";
        div.innerHTML =
          '<input class="misc-name" aria-label="상세 요리명" placeholder="요리명" maxlength="100"><input class="misc-qty" aria-label="상세 요리 수량" type="number" min="1" max="100000000" step="1" placeholder="수량"><button type="button" class="small" aria-label="행 삭제">×</button>';
        $("#miscRows").append(div);
        div.querySelector(".misc-qty").oninput = updateSum;
        div.querySelector("button").onclick = () => {
          if ($("#miscRows").children.length === 1) {
            div.querySelectorAll("input").forEach((i) => (i.value = ""));
          } else div.remove();
          updateSum();
        };
        div.querySelectorAll("input").forEach((i) => (i.required = true));
      };
      const update = () => {
        const misc = $("#dish").value === "짬";
        $("#normalDish").hidden = misc;
        $("#miscDish").hidden = !misc;
        $("#dishqty").disabled = misc;
        $("#dishqty").required = !misc;
        document.querySelectorAll(".misc-row input").forEach((i) => {
          i.disabled = !misc;
          i.required = misc;
        });
      };
      addRow();
      $("#dish").onchange = update;
      $("#addMisc").onclick = addRow;
      $("#cancelCook").onclick = () => $("#modal").close();
      update();
      $("#cookingForm").onsubmit = (e) => {
        e.preventDefault();
        const cookDate = $("#cookDate").value,
          dish = $("#dish").value,
          rows = dish === "짬" ? getRows() : [],
          quantity =
            dish === "짬"
              ? rows.reduce((a, x) => a + x.qty, 0)
              : Number($("#dishqty").value),
          note = [
            ...rows.map((x) => `${x.name} ${fmt(x.qty)}개`),
            $("#dishnote").value.trim(),
          ]
            .filter(Boolean)
            .join("\n");
        if (!/^\d{4}-\d\d-\d\d$/.test(cookDate) || cookDate > today())
          return notify(
            "요리한 날짜를 확인하세요. 미래 날짜는 고를 수 없어요.",
          );
        if (
          !DISHES.includes(dish) ||
          !Number.isSafeInteger(quantity) ||
          quantity < 1 ||
          quantity > 1e8 ||
          rows.some(
            (x) => !x.name || !Number.isSafeInteger(x.qty) || x.qty < 1,
          ) ||
          note.length > 500
        )
          return notify("요리명, 수량 또는 메모 길이(500자)를 확인하세요.");
        e.submitter.disabled = true;
        perform(async () => {
          if (!cook()) throw Error("일리아나만 등록할 수 있습니다.");
          if (DEMO)
            cooking.push({
              id: uid(),
              dish,
              quantity,
              note,
              cook_date: cookDate,
              actor: me.name,
              created_at: timestamp(),
              received_at: null,
            });
          else
            unwrap(
              await db.rpc("hwari_add_cooking", {
                p_dish: dish,
                p_quantity: quantity,
                p_note: note,
                p_cook_date: cookDate,
              }),
            );
        }).finally(() => (e.submitter.disabled = false));
      };
    },
  );
}
function bindV4() {
  document
    .querySelectorAll("[data-cook-day]")
    .forEach((b) => (b.onclick = () => cookingDay(b.dataset.cookDay)));
  bindFees();
  if ($("#openLedger")) $("#openLedger").onclick = openLedger;
  if ($("#openCooking")) $("#openCooking").onclick = openCooking;
  bindCookingReceive();
  if ($("#filteredCooking")) {
    const refresh = () => {
      cookingFilters = {
        from: $("#cookFrom").value,
        to: $("#cookTo").value,
        dish: $("#cookDish").value,
        status: $("#cookStatus").value,
      };
      pages.cook = 1;
      $("#filteredCooking").innerHTML =
        '<span id="pg-cook" class="pg-anchor"></span>' + cookingPaged();
      bindCookingReceive();
    };
    ["#cookFrom", "#cookTo", "#cookDish", "#cookStatus"].forEach(
      (id) => ($(id).onchange = refresh),
    );
    $("#resetCookingLogs").onclick = () => {
      cookingFilters = { from: "", to: "", dish: "", status: "" };
      render();
    };
  }
  if ($("#filteredLogs")) {
    const refresh = () => {
      logFilters = {
        person: $("#logPerson").value,
        from: $("#logFrom").value,
        to: $("#logTo").value,
        type: $("#logType").value,
      };
      pages.logs = 1;
      $("#filteredLogs").innerHTML =
        '<span id="pg-logs" class="pg-anchor"></span>' +
        logs(active(), Infinity, logFilters, "logs");
    };
    ["#logPerson", "#logFrom", "#logTo", "#logType"].forEach(
      (id) => ($(id).onchange = refresh),
    );
    $("#resetLogs").onclick = () => {
      logFilters = { person: "", from: "", to: "", type: "" };
      render();
    };
  }
}

(async () => {
  try {
    if (DEMO) {
      await load();
      me =
        ACCOUNTS.find(
          (a) => a.name === sessionStorage.getItem("hwari-v2-user"),
        ) || ACCOUNTS[0];
    } else {
      if (
        !CONFIG.url ||
        !CONFIG.key ||
        !CONFIG.url.startsWith("https://") ||
        CONFIG.url.includes("YOUR_") ||
        CONFIG.key.includes("YOUR_")
      ) {
        $("#app").innerHTML =
          '<section class="panel login"><div class="eyebrow">HWALI / SETUP</div><h1>연결 설정 필요</h1><p>config.js에 Supabase 프로젝트 URL과 publishable key를 입력한 후 새로고침하세요.</p></section>';
        return;
      }
      const { createClient } =
        await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
      db = createClient(CONFIG.url, CONFIG.key);
      me = null;
      const s = unwrap(await db.auth.getSession());
      if (s.session) {
        await realProfile();
        await load();
      }
    }
    selected = today();
    personalMonth = today().slice(0, 7) + "-01";
    period = defaultPeriod();
    render();
    let prev = today();
    setInterval(() => {
      if (me) {
        countdown();
        if (today() !== prev) {
          prev = today();
          selected = prev;
          render();
        }
      }
    }, 1000);
    if (!DEMO) {
      db.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT" && me) {
          me = null;
          if ($("#modal").open) $("#modal").close();
          sessionExpiredNote = "로그인이 만료됐어요. 다시 로그인해 주세요.";
          render();
        }
      });
      document.addEventListener("visibilitychange", async () => {
        if (document.hidden || !me) return;
        try {
          const { data } = await db.auth.getSession();
          if (!data?.session) showError(Error("Auth session missing"));
        } catch {}
      });
    }
    if (!DEMO)
      setInterval(async () => {
        if (
          me &&
          !document.hidden &&
          !$("#modal").open &&
          !document.querySelector("input:focus,select:focus,textarea:focus")
        ) {
          try {
            const sig0 = dataSig();
            await load();
            if (dataSig() !== sig0) render();
          } catch {}
        }
      }, 30000);
  } catch (e) {
    $("#app").innerHTML =
      `<section class="panel login"><h2>연결 오류</h2><p>${esc(e.message)}</p><button onclick="location.reload()">다시 시도</button></section>`;
  }
})();
