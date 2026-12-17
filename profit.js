// 요리 수익 검색 (리코타치즈 계정 전용 메뉴)
// 가격: 게임 화면 기준 빈 별 가격. 등급 배수 별 없음 0.3, 빈 별 1, 은별 2, 금별 6, 이리듐 40.
// 수익 공식과 스킬 값은 12/13 만새기 소진 조리 테스트로 맞춘 계산기와 같아요.
const RAW = `갈치 태양초 구이|1650|10|갈치,태양초,설탕8|팬|낚시 추가드롭 +2%, 치명 +8%|30
고등어 코코넛 팬구이|1650|10|고등어,코코넛,당근16|팬|낚시 보물 +16%|20
꽁치 데리야키|1650|12|꽁치,설탕8,민트잎|팬|낚시 보물 +16%|20
꿀 체리 팬케이크|1850|12|밀8,벌꿀,체리|팬|농사 추가드롭 +3%, 농사 경험치 +4.5%|15
대구 버터 뫼니에르|1700|16|대구,우유,민트잎|팬|낚시 등급 +2.5%|20
도토리묵 닭고기볶음|1350|10|도토리,생닭고기,당근16|팬|채집 등급 +1%, 공격·치명 +4.5%|15
돼지고기 사과볶음|1300|8|생돼지고기,사과8,민트잎|팬|채집 공격 +6%|10
레드베리 달걀말이|600|14|달걀,우유,레드베리|팬|채집 추가드롭 +1%|10
블랙베리 프렌치토스트|550|10|빵8,달걀,블랙베리|팬|채집 추가드롭 +1%|10
블루길 감자전|1200|12|블루길,감자16,달걀|팬|낚시 입질시간 -8%|20
산딸기 팬케이크|1300|12|밀8,우유,산딸기|팬|농사 추가드롭 +3.5%|10
새알 잣 스크램블|1950|8|새알,호박8,솔방울|팬|농사 등급 +2%, 농사 추가드롭 +3%|15
쏘가리 온천죽순 팬구이|1800|14|쏘가리,감자16,온천 대나무|팬|낚시 추가드롭 +2%, 낚시 경험치 +6%|30
양고기 민트 스테이크|1250|12|생양고기,민트잎,당근16|팬|채집 치명 +6%|10
정어리 태양초 토스트|1750|8|정어리,빵8,태양초|팬|낚시 등급 +2.5%|20
체리 소스 닭고기볶음|1250|10|생닭고기,체리,당근16|팬|채집 콤보 더블 +1%|10
캐러멜 코코넛 팬구이|1200|14|코코넛,설탕8,달걀|팬|채집 추가드롭 +1%|10
코코넛 멸치볶음|1650|8|멸치,코코넛,설탕8|팬|낚시 추가드롭 +2.5%|20
태양초 달걀볶음|1700|6|태양초,달걀,민트잎|팬|채집 등급 +1.5%|10
표고 버터구이|1850|8|표고버섯,우유,마른 소금 결정|팬|채집 추가드롭 +1%, 퍼펙트 히트 +55%|15
꿀 코코아 푸딩|1450|16|벌꿀,코코아 콩16,우유|냄비|농사 추가드롭 +2.5%, 요리 실패 감소 +8%|15
단호박 크림수프|1300|10|호박8,우유,민트잎|냄비|농사 추가드롭 +3.5%|10
라벤더 밀크티|2000|8|라벤더 꽃잎,우유,벌꿀|냄비|채집 등급 +1%, 채집 경험치 +5%|15
붕어 코코넛 커리|1650|14|붕어,코코넛,당근16|냄비|낚시 추가드롭 +2.5%|20
블랙베리 잼|500|6|블랙베리,설탕8|냄비|요리 실패 감소 +8%|10
블랙베리 콩포트|450|6|블랙베리,달콤한 열매16,설탕8|냄비|요리 실패 감소 +8%|10
비트 보르시|450|12|비트8,생소고기,감자16|냄비|농사 추가드롭 +2.5%|10
사과 당근 펀치|550|6|사과8,당근16,레드베리|냄비|농사 경험치 +3.5%|10
산딸기 빙수|1750|6|만년 얼음,산딸기,우유|냄비|채집 경험치 +4.5%|10
산딸기 잼|1200|6|산딸기,설탕8|냄비|채집 추가드롭 +1%|10
산삼 삼계탕|2700|12|산삼,생닭고기,솔방울|냄비|채집 추가드롭 +1%, 에너지 절약 +4%|15
선인장 열매 셔벗|1800|8|붉은 선인장 열매,만년 얼음,설탕8|냄비|채집 추가드롭 +1%, 채집 경험치 +4.5%|15
소고기 태양초 스튜|1300|10|생소고기,태양초,호박8|냄비|채집 공격 +8%|10
수박 민트 화채|1200|6|수박 조각16,민트잎,설탕8|냄비|채집 추가드롭 +1%|10
잉어 팽이 해초탕|1700|12|잉어,팽이버섯,켈프24|냄비|낚시 등급 +2%, 즉시 낚기 +5%|30
정어리 다시마말이|1150|14|정어리,켈프24|냄비|낚시 전설 확률 +12%|20
철갑상어 단호박 수프|1350|12|철갑상어,호박8,감자16|냄비|낚시 등급 +1.5%, 입질시간 -9%|30
추어 죽순탕|1650|14|미꾸라지,대나무24,민트잎|냄비|즉시 낚기 +4%|20
틸라피아 죽순찜|1700|12|틸라피아,대나무24,마른 소금 결정|냄비|낚시 등급 +2%, 낚시 공격 +13%|30
해파리 수박화채|1200|10|달빛 해파리,수박 조각16,설탕8|냄비|낚시 추가드롭 +1.5%, 낚시 경험치 +3.5%|30
고등어 태양초 꼬치|1650|8|고등어,태양초|그릴|낚시 전설 확률 +15%|20
다금바리 잣구이|1900|12|다금바리,솔방울,대나무24|그릴|낚시 등급 +2%, 공격·치명 +7%|30
도토리 브레드푸딩|1400|12|도토리,빵8,설탕8|그릴|채집 추가드롭 +1%, 요리 실패 감소 +8%|15
만새기 민트 스테이크|1850|12|만새기,민트잎,사과8|그릴|낚시 추가드롭 +2%, 보물 +18%|30
발광 버섯 꼬치|1850|8|발광 버섯,표고버섯,생돼지고기|그릴|채집 등급 +1%, 퍼펙트 히트 +55%|15
블랙베리 머핀|450|14|밀8,달걀,블랙베리|그릴|퍼펙트 히트 +40%|10
비트 양고기 피자|450|14|비트8,밀8,생양고기|그릴|농사 등급 +1.5%|10
산딸기 베리 구운사과|1250|8|사과8,산딸기,달콤한 열매16|그릴|채집 추가드롭 +1%|10
새알 표고 피자|1950|14|새알,빵8,표고버섯|그릴|채집 등급 +1%, 즉시 채집 +4%|15
송로 양갈비 비트구이|2400|12|생양고기,송로버섯,비트8|그릴|채집 등급 +1%, 공격·치명 +7%|15
송이구이|3050|8|송이버섯,마른 소금 결정|그릴|채집 등급 +1.5%, 콤보 더블 +2%|15
쏠배감펭 아가베 꼬치|1850|16|쏠배감펭,아가베 줄기|그릴|낚시 추가드롭 +1.5%, 치명 +9%|30
아가베 호박 찜케이크|1350|16|아가베 줄기,달걀,호박8|그릴|농사 추가드롭 +2.5%, 농사 등급 +1.5%|15
은어 민트구이|1600|10|은어,민트잎|그릴|낚시 등급 +2.5%|20
참돔 체리 소스구이|1650|14|참돔,체리,설탕8|그릴|낚시 추가드롭 +2%, 보물 +19%|30
체리 밀크 피자|1300|14|밀8,체리,우유|그릴|농사 등급 +2.5%|10
체리 초코 타르트|1850|18|체리,솔방울,코코아 콩16|그릴|채집 추가드롭 +1%, 요리 실패 감소 +8%|15
코코넛 농어 타코|1650|12|농어,밀8,코코넛|그릴|낚시 추가드롭 +2.5%|20
코코넛 체리 케이크|1700|16|체리,코코넛,달걀|그릴|채집 등급 +1.5%|10
황금송어 소금구이|1800|10|황금송어,마른 소금 결정|그릴|낚시 등급 +2%, 전설 확률 +17%|30
금태 베리소스 가라아게|1800|16|금태,태양초,달콤한 열매16|튀김기|낚시 추가드롭 +1.5%, 전설 확률 +17%|30
꿀 도토리 츄러스|1900|16|벌꿀,도토리,밀8|튀김기|농사 추가드롭 +3%, 농사 등급 +2%|15
다금바리 해초 피시버거|1950|18|다금바리,빵8,마른 해초|튀김기|낚시 추가드롭 +2%, 보물 +18%|30
달빛 해파리 칩|1700|20|달빛 해파리,감자16,마른 소금 결정|튀김기|낚시 등급 +1.5%, 전설 확률 +16%|30
당근 피라미 튀김|1200|10|당근16,피라미,달걀|튀김기|즉시 낚기 +3%|20
도토리 도넛|1300|14|도토리,밀8,설탕8|튀김기|채집 에너지 절약 +2%|10
라벤더 도넛|1350|14|라벤더 꽃잎,밀8,설탕8|튀김기|채집 등급 +1%, 에너지 절약 +2%|15
메기 표고 튀김컵|1700|12|메기,표고버섯,켈프24|튀김기|낚시 등급 +1.5%, 즉시 낚기 +4%|30
빙어 다시마 튀김컵|1150|10|빙어,켈프24|튀김기|낚시 공격·치명 +4.5%|20
사과소스 돈가스 버거|500|16|생돼지고기,밀8,사과8|튀김기|채집 공격·치명 +4%|10
새알 스카치 에그|1450|20|새알,생돼지고기,빵8|튀김기|채집 등급 +1%, 공격·치명 +5%|15
선인장 심장 튀김|2400|10|선인장의 심장,대나무24,달걀|튀김기|채집 등급 +1%, 즉시 채집 +4.5%|15
숭어 감자 크로켓|1300|16|숭어,감자16,빵8|튀김기|낚시 등급 +2%|20
쏘가리 튀김 정식|1850|14|쏘가리,감자16,마른 소금 결정|튀김기|낚시 추가드롭 +1.5%, 입질시간 -11%|30
잣 초코 별튀김|1350|18|솔방울,코코아 콩16,달콤한 열매16|튀김기|농사 추가드롭 +2.5%, 농사 경험치 +3.5%|15
전갱이 감자튀김 정식|1150|10|전갱이,감자16|튀김기|입질시간 -8%|20
큰입배스 아가베 호박튀김|1800|12|큰입배스,아가베 줄기,호박8|튀김기|낚시 등급 +1.5%, 입질시간 -11%|30
태양초 꿀양념 치킨|1850|14|생닭고기,태양초,벌꿀|튀김기|채집 등급 +1%, 치명 +8%|15
팽이 당근 소금튀김|1750|10|팽이버섯,당근16,마른 소금 결정|튀김기|채집 등급 +1%, 퍼펙트 히트 +50%|15
해초 부각|1250|14|마른 해초,설탕8|튀김기|채집 추가드롭 +0.5%, 콤보 더블 +1%|15`;
const I = {};
const add = (ns, p, t, g) => ns.split(",").forEach((n) => (I[n] = { p, t, g }));
[
  ["레드베리,블랙베리", 200],
  ["산딸기,코코넛,민트잎", 470],
  ["체리,태양초,온천 대나무", 490],
  ["팽이버섯", 520],
  ["마른 해초", 540],
  ["표고버섯", 550],
  ["발광 버섯,도토리,붉은 선인장 열매", 570],
  ["아가베 줄기,라벤더 꽃잎", 590],
  ["벌꿀,솔방울", 610],
  ["새알", 620],
  ["산삼", 1340],
  ["송로버섯", 1610],
  ["선인장의 심장", 1670],
  ["송이버섯", 1820],
].forEach(([n, p]) => add(n, p, "buy", "채집물"));
add("만년 얼음", 490, "buy", "광물");
add("마른 소금 결정", 530, "buy", "광물");
add(
  "갈치,고등어,꽁치,대구,블루길,정어리,멸치,붕어,잉어,미꾸라지,틸라피아,달빛 해파리,은어,참돔,농어,피라미,메기,빙어,숭어,전갱이,큰입배스",
  460,
  "buy",
  "일반 생선",
);
add(
  "쏘가리,철갑상어,다금바리,만새기,쏠배감펭,황금송어,금태",
  590,
  "buy",
  "고급 생선",
);
[
  ["밀,비트", 4.7],
  ["호박", 6.7],
  ["수박 조각,달콤한 열매", 1.2],
  ["당근,감자", 1.1],
  ["코코아 콩", 2.2],
  ["대나무", 0.6],
  ["켈프", 1],
  ["설탕", 3.2],
  ["빵", 14.2],
  ["사과", 3.8],
].forEach(([n, p]) => add(n, p, "crop", "작물"));
add("달걀", 30, "shop", "상점");
add("우유", 100, "shop", "상점");
add("생소고기,생돼지고기,생닭고기,생양고기", 50, "shop", "상점");
const LOC = {
  레드베리: "마을 덤불",
  블랙베리: "마을 덤불",
  산딸기: "시작의 숲",
  코코넛: "모래알 해변",
  민트잎: "소원의 나무",
  체리: "벚꽃 핀 결혼식장",
  태양초: "가을이 머무는 숲길",
  산삼: "가을이 머무는 숲길 · 희귀",
  "만년 얼음": "얼어붙은 동굴 채광",
  "온천 대나무": "온천",
  팽이버섯: "맹그로브 습지",
  "마른 소금 결정": "유황 지대 채광",
  "마른 해초": "바위아랫 하구",
  "발광 버섯": "바위산 버섯 군락",
  표고버섯: "바위산 버섯 군락",
  송로버섯: "바위산 버섯 군락 · 희귀",
  도토리: "짙은 참나무 숲길",
  "붉은 선인장 열매": "아슬아슬 절벽",
  "아가베 줄기": "아슬아슬 절벽",
  "선인장의 심장": "아슬아슬 절벽 · 희귀",
  "라벤더 꽃잎": "꽃이 만개한 산",
  벌꿀: "꽃이 만개한 산",
  솔방울: "늘푸른 솔숲 · 레시피의 잣",
  송이버섯: "늘푸른 솔숲 · 희귀",
  새알: "구름위 산마루",
  설탕: "사탕수수로 직접 제작",
  빵: "밀로 직접 제작",
  사과: "판매가 3.8 (미확인)",
  달걀: "토찌 가게 30",
  우유: "토찌 가게 100",
};
const TOOL = {
  팬: "프라이팬 · 레벨 제한 없음",
  냄비: "냄비 · 요리 Lv10+",
  그릴: "그릴 · 요리 Lv20+",
  튀김기: "튀김기 · 요리 Lv25+",
};
export const RECIPES = RAW.trim()
  .split("\n")
  .map((l) => {
    const [n, P, f, ing, tool, eff, dur] = l.split("|");
    return {
      n,
      P: +P,
      f: +f / 100,
      tool,
      eff,
      dur: +dur,
      ing: ing.split(",").map((x) => {
        const m = x.match(/^(.*?)(\d+)?$/);
        return [m[1], +(m[2] || 1)];
      }),
    };
  });
export const GS = [0.3, 1, 2, 6, 40];
export const GN = {
  0.3: "별 없음",
  1: "빈 별",
  2: "은별",
  6: "금별",
  40: "이리듐",
};
// 내 스킬: 재료 세이버·재료 마스터·체인 쿠킹(재료 안 씀), 프렙 마스터, 보너스 디쉬·빅 팟(추가 접시), 퍼펙트 쿠킹(실패 없음)
const PF = 1 - (1 - 0.0525) * (1 - 0.06),
  PP = 0.1 * (1 - PF),
  EX = 0.09,
  NOSANJI = new Set(["설탕", "빵"]);
const bought = (r) => r.ing.filter(([it]) => I[it].t === "buy");
// grades: 구매 재료 이름 → 등급 배수. 반환 BE는 구매 재료 한 세트에 낼 수 있는 최대 금액(본전).
export function calc(r, grades, energy, cal = 0.05) {
  let A = 0,
    B = 0,
    side = 0,
    gather = false;
  const sanji = [];
  for (const [it, q] of r.ing) {
    const d = I[it],
      base = d.p * q;
    if (d.t === "buy") {
      const g = grades[it] ?? 1,
        v = base * g;
      A += v;
      B += base;
      sanji.push(["b", v]);
      if (d.g === "채집물") gather = true;
    } else {
      A += base;
      B += base;
      side += base;
      if (d.t === "crop" && !NOSANJI.has(it)) sanji.push(["c", base]);
    }
  }
  const b = cal + 0.13 + (gather ? 0.03 : 0) + (r.ing.length === 3 ? 0.01 : 0);
  const k = energy ? 1 : 0.21,
    cap = energy ? 40 : 6,
    P = r.P;
  const t = ((A + k * Math.max(0, P - B)) / P / (1 - r.f)) * (1 + b);
  const tc = Math.min(Math.max(t, 0.3), cap);
  const rev = tc * P * (1 + EX),
    n = sanji.length;
  const cons = 1 - PF - PP / n;
  const sc =
    side * (1 - PF) -
    (PP * sanji.filter((s) => s[0] === "c").reduce((a, s) => a + s[1], 0)) / n;
  let lo = 0.3,
    hi = 0.3;
  for (let i = 0; i < GS.length; i++)
    if (tc >= GS[i]) {
      lo = GS[i];
      hi = GS[i + 1] ?? GS[i];
    }
  if (tc >= cap) lo = hi = cap;
  const npc = bought(r).reduce(
    (s, [it, q]) => s + I[it].p * q * (grades[it] ?? 1),
    0,
  );
  return {
    BE: (rev - sc) / cons,
    cons,
    npc,
    lo,
    hi,
    pHi: hi === lo ? 1 : (tc - lo) / (hi - lo),
    capped: t > cap,
    rev,
    side,
  };
}
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const fmt = (n) => Math.round(n).toLocaleString("ko-KR");
const sgn = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n));
const KEY = "hwari-profit-v1";
let st = { q: "", sel: "새알 표고 피자", mode: "auto", p: {} };
try {
  Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}"));
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(st));
  } catch (e) {}
};
const rs = (n) => (st.p[n] = st.p[n] || { g: {}, price: {} });
const isEnergy = (grades) =>
  st.mode === "on" ||
  (st.mode === "auto" && Object.values(grades).some((g) => g >= 6));
function match(r, q) {
  if (!q) return true;
  const hay = [
    r.n,
    r.eff,
    TOOL[r.tool],
    r.ing.map((x) => x[0]).join(" "),
    r.ing.some((x) => x[0] === "솔방울") ? "잣" : "",
  ].join(" ");
  return q
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}
function gradesOf(r) {
  const s = rs(r.n);
  const o = {};
  bought(r).forEach(([it]) => (o[it] = +(s.g[it] ?? 1)));
  return o;
}
function result(r) {
  const s = rs(r.n),
    grades = gradesOf(r),
    energy = isEnergy(grades),
    c = calc(r, grades, energy);
  const prices = bought(r).map(([it]) => s.price[it]);
  const filled = prices.every((v) => v !== undefined && v !== ""),
    paid = prices.reduce((a, v) => a + (+v || 0), 0);
  return {
    grades,
    energy,
    c,
    filled,
    paid,
    profit: filled ? c.BE - paid : null,
  };
}
function listHTML() {
  const xs = RECIPES.filter((r) => match(r, st.q)).map((r) => ({
    r,
    x: result(r),
  }));
  xs.sort(
    (a, b) =>
      (b.x.profit ?? b.x.c.BE - b.x.c.npc) -
      (a.x.profit ?? a.x.c.BE - a.x.c.npc),
  );
  return (
    xs
      .map(({ r, x }) => {
        const v = x.profit ?? x.c.BE - x.c.npc;
        return `<button class="pf-item${r.n === st.sel ? " on" : ""}" data-pfsel="${esc(r.n)}"><span class="pf-name">${esc(r.n)}</span><b class="${v < 0 ? "moneyminus" : "moneyplus"}">${sgn(v)}</b><small>${esc(r.ing.map(([i, q]) => i + (q > 1 ? "×" + q : "")).join(", "))}</small><small class="pf-tag">${x.profit == null ? "NPC 판매 대비" : "내 구매가 기준"}</small></button>`;
      })
      .join("") ||
    '<p class="empty">검색 결과가 없어요. 요리, 재료, 효과(예: 낚시 등급)로 찾아보세요.</p>'
  );
}
function resultHTML(r) {
  const x = result(r),
    c = x.c;
  const dist =
    c.lo === c.hi
      ? `${GN[c.lo]} 100%`
      : `${GN[c.hi]} ${Math.round(c.pHi * 100)}% · ${GN[c.lo]} ${100 - Math.round(c.pHi * 100)}%`;
  const roi =
    x.filled && x.paid > 0 ? Math.round((x.profit / x.paid) * 100) : null;
  return `<div class="metrics pf-metrics">
   <div class="metric"><div class="label">세트 본전</div><div class="num">${fmt(c.BE)}</div><small>구매 재료 한 세트에 낼 수 있는 최대</small></div>
   <div class="metric"><div class="label">세트당 수익</div><div class="num ${x.filled ? (x.profit < 0 ? "moneyminus" : "moneyplus") : "muted"}">${x.filled ? sgn(x.profit) : "가격 입력"}</div><small>${x.filled ? "내가 낸 " + fmt(x.paid) + " 기준" : "구매가를 넣으면 계산돼요"}</small></div>
   <div class="metric"><div class="label">수익률</div><div class="num">${roi == null ? "–" : roi + "%"}</div><small>수익 ÷ 내가 낸 값</small></div>
   <div class="metric"><div class="label">NPC에 팔 때보다</div><div class="num moneyplus">${sgn(c.BE - c.npc)}</div><small>재료를 그냥 팔면 ${fmt(c.npc)}</small></div>
  </div>
  <p class="subtle pf-note">${x.energy ? "에너지 사용" : "소진 조리"} · 예상 결과 ${dist}${c.capped ? " · 등급 상한에 걸림" : ""} · 요리 1번에 구매 재료 ${c.cons.toFixed(2)}세트 사용</p>`;
}
function detailHTML() {
  const r = RECIPES.find((x) => x.n === st.sel) || RECIPES[0];
  const s = rs(r.n),
    x = result(r),
    c = x.c,
    bs = bought(r);
  const irid = !x.energy && Object.values(x.grades).some((g) => g >= 40);
  const dist =
    c.lo === c.hi
      ? `${GN[c.lo]} 100%`
      : `${GN[c.hi]} ${Math.round(c.pHi * 100)}% · ${GN[c.lo]} ${100 - Math.round(c.pHi * 100)}%`;
  const inputs = bs
    .map(
      ([it, q]) =>
        `<div class="pf-in"><div class="pf-in-name"><strong>${esc(it)}${q > 1 ? " ×" + q : ""}</strong><small>${esc(I[it].g)} · ${esc(LOC[it] || "")} · NPC ${fmt(I[it].p * q * x.grades[it])}</small></div><select data-pfg="${esc(it)}" aria-label="${esc(it)} 등급">${GS.map((g) => `<option value="${g}" ${x.grades[it] === g ? "selected" : ""}>${GN[g]}</option>`).join("")}</select><input type="number" inputmode="numeric" min="0" step="10" placeholder="구매가 입력" data-pfp="${esc(it)}" value="${esc(s.price[it] ?? "")}" aria-label="${esc(it)} 구매가"></div>`,
    )
    .join("");
  const side =
    r.ing
      .filter(([it]) => I[it].t !== "buy")
      .map(
        ([it, q]) =>
          `<span class="chip">${esc(it)}${q > 1 ? " ×" + q : ""} <small class="muted">${I[it].t === "shop" ? "구매 " + fmt(I[it].p * q) : fmt(I[it].p * q)}</small></span>`,
      )
      .join("") || '<span class="muted">없음</span>';
  const roi =
    x.filled && x.paid > 0 ? Math.round((x.profit / x.paid) * 100) : null;
  const rows = GS.map((g) => {
    const gr = {};
    bs.forEach(([it]) => (gr[it] = g));
    const off = calc(r, gr, false),
      on = calc(r, gr, true);
    return [
      GN[g],
      fmt(off.npc),
      g >= 40
        ? '<span class="moneyminus">금별 상한 · 손해</span>'
        : fmt(off.BE),
      fmt(on.BE),
      `<span class="moneyplus">${sgn((g >= 40 ? on.BE : off.BE) - off.npc)}</span>`,
    ];
  });
  return `<div class="pf-head"><div><div class="eyebrow">${esc(TOOL[r.tool])}</div><h2 class="pf-title">${esc(r.n)}</h2></div><div class="pf-badges"><span class="badge">판매가 ${fmt(r.P)}</span><span class="badge">기본 실패율 ${Math.round(r.f * 100)}%</span></div></div>
  <p class="pf-eff"><strong>${esc(r.eff)}</strong> <span class="muted">${r.dur}분 · 결과 등급에 따라 효과 0.75~2배</span></p>
  <div class="pf-inputs">${inputs}</div>
  <div class="pf-side"><span class="muted">함께 쓰는 재료</span>${side}</div>
  <div class="field pf-mode"><label for="pfMode">조리 방식</label><select id="pfMode"><option value="auto" ${st.mode === "auto" ? "selected" : ""}>자동 (금별 이상은 에너지)</option><option value="off" ${st.mode === "off" ? "selected" : ""}>소진 조리 (에너지 0)</option><option value="on" ${st.mode === "on" ? "selected" : ""}>에너지 사용</option></select></div>
  ${irid ? '<div class="notice">이리듐 재료를 소진 조리하면 결과가 금별에서 잘려서 크게 손해예요. 에너지로 요리하세요.</div>' : ""}
  <div id="pfRes">${resultHTML(r)}</div>
  <h3 class="pf-sub">등급별 세트 본전</h3>
  <div class="tablewrap"><table><thead><tr><th>재료 등급</th><th>NPC 판매가</th><th>소진 조리 본전</th><th>에너지 본전</th><th>NPC 대비</th></tr></thead><tbody>${rows.map((rw) => `<tr>${rw.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
  <p class="subtle pf-note">본전보다 싸게 사면 이익이에요. 스킬(프리미엄 쿠킹·터치, 퍼펙트 쿠킹, 재료 절약, 추가 접시)과 12/13 테스트 보정 5%를 넣었어요. 작물과 상점 재료는 빈 별, 설탕과 빵은 직접 만든 값으로 계산했어요.</p>`;
}
export function profitView() {
  return `<section class="panel pf"><div class="panelhead"><div><h2>요리 찾기</h2><p>요리를 찾아 재료 등급과 구매가를 넣으면 세트당 수익이 바로 나와요</p></div></div>
  <input id="pfQ" class="pf-q" type="search" placeholder="요리, 재료, 효과로 검색 (예: 다금바리, 잣, 낚시 등급, 그릴)" value="${esc(st.q)}" aria-label="요리 검색" autocomplete="off">
  <div class="pf-grid"><div class="pf-list" id="pfList">${listHTML()}</div><div class="pf-detail" id="pfDetail">${detailHTML()}</div></div></section>`;
}
export function bindProfit(root = document) {
  const q = root.querySelector("#pfQ");
  if (!q) return;
  const redraw = (both) => {
    save();
    root.querySelector("#pfList").innerHTML = listHTML();
    if (both) root.querySelector("#pfDetail").innerHTML = detailHTML();
  };
  q.oninput = () => {
    st.q = q.value;
    redraw(false);
  };
  root.querySelector("#pfList").onclick = (e) => {
    const b = e.target.closest("[data-pfsel]");
    if (!b) return;
    st.sel = b.dataset.pfsel;
    redraw(true);
    if (innerWidth < 900)
      root
        .querySelector("#pfDetail")
        .scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const det = root.querySelector("#pfDetail");
  det.onchange = (e) => {
    const t = e.target,
      s = rs(st.sel);
    if (t.dataset.pfg) s.g[t.dataset.pfg] = +t.value;
    else if (t.id === "pfMode") st.mode = t.value;
    else return;
    redraw(true);
  };
  det.oninput = (e) => {
    const t = e.target;
    if (!t.dataset.pfp) return;
    rs(st.sel).price[t.dataset.pfp] = t.value;
    // 입력칸은 다시 그리지 않고 결과만 바꿔요 (커서가 앞으로 튀지 않게)
    save();
    root.querySelector("#pfList").innerHTML = listHTML();
    const r = RECIPES.find((x) => x.n === st.sel) || RECIPES[0];
    det.querySelector("#pfRes").innerHTML = resultHTML(r);
  };
}
