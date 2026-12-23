// 요리 수익 검색 (일리아나 계정 전용 메뉴)
// 2026-12-23 패치 기준. 레시피·실패 확률·효과는 하이퍼팜 도감(hyperf.kr/dex/cooking),
// 재료와 요리 판매가는 도감 상점 가격(빈 별 기준, 게임 가격 화면과 대조)에서 가져왔어요.
// 등급 배수: 별 없음 0.3, 빈 별 1, 은별 2, 금별 6, 이리듐 40.
const RAW = `갈치 태양초 구이|2200|10|갈치,태양초,설탕8|프라이팬|16|낚시 숙련도 경험치 +6% 15분;낚시 등급 보너스 +2% 15분|15분
고등어 코코넛 팬구이|2150|10|고등어,코코넛,당근16|프라이팬|1|낚시 보물 발견 확률 +16% 10분|10분
꽁치 데리야키|1550|12|꽁치,설탕8,당근16|프라이팬|0|농사 추가드롭 확률 +3% 10분|10분
꿀 송사리 전|2400|10|밀8,벌꿀,송사리|프라이팬|22|농사 추가드롭 확률 +3% 15분;농사 숙련도 경험치 +4.5% 15분|13분
대구 버터 뫼니에르|1650|16|대구,우유 양동이,밀8|프라이팬|5|요리 숙련도 경험치 +4% 10분|10분
도토리묵 닭고기볶음|2350|10|도토리,익히지 않은 닭고기,온천 대나무|프라이팬|15|채집 등급 보너스 +1.5% 15분;채집 공격력과 치명타 확률 +5.5% 15분|15분
돼지고기 사과볶음|1650|8|익히지 않은 돼지고기,사과8,민트잎|프라이팬|0|채집 공격력 +6% 10분|8분
레드베리 달걀말이|750|14|달걀,우유 양동이,레드베리|프라이팬|0|채집 등급 보너스 +1.5% 10분|8분
블랙베리 프렌치토스트|750|10|빵8,달걀,블랙베리|프라이팬|0|채집 치명타 확률 +6.5% 10분|8분
블루길 감자전|1550|12|블루길,감자16,달걀|프라이팬|0|낚시 재생성 확률 +2.5% 10분|10분
비트 농어 꿀조림|2400|10|비트8,농어,벌꿀|프라이팬|24|농사 숙련도 경험치 +4.5% 15분;농사 별 등급 한 단계 올림 확률 +0.5% 15분|15분
산딸기 팬케이크|1600|12|밀8,우유 양동이,산딸기|프라이팬|0|농사 추가드롭 확률 +3.5% 10분|8분
새알 숭어 스크램블|2550|10|새알,호박8,숭어|프라이팬|27|농사 등급 보너스 +2% 20분;제작 숙련도 경험치 +2.5% 20분|13분
쏘가리 온천죽순 팬구이|2400|10|쏘가리,감자16,온천 대나무|프라이팬|15|낚시 추가드롭 확률 +2% 15분;낚시 숙련도 경험치 +6% 15분|15분
양고기 민트 스테이크|1550|12|익히지 않은 양고기,민트잎,당근16|프라이팬|0|채집 재생성 확률 +2% 10분|10분
정어리 태양초 토스트|2300|8|정어리,빵8,태양초|프라이팬|10|낚시 등급 보너스 +2.5% 10분|10분
체리 소스 닭고기볶음|1550|10|익히지 않은 닭고기,체리,당근16|프라이팬|14|채집 콤보 두 배 확률 +1% 10분|10분
캐러멜 코코넛 팬구이|1500|14|코코넛,설탕8,달걀|프라이팬|0|채집 추가드롭 확률 +2% 10분|8분
코코넛 멸치볶음|2200|8|멸치,코코넛,설탕8|프라이팬|0|낚시 추가드롭 확률 +2.5% 10분|10분
태양초 달걀볶음|2200|6|태양초,달걀,피라미|프라이팬|8|채집 등급 보너스 +2% 10분|8분
표고 농어 버터구이|2350|10|표고버섯,우유 양동이,농어|프라이팬|18|채집 숙련도 경험치 +6% 15분;채집 등급 보너스 +1.5% 15분|13분
꿀 발광 버섯 푸딩|2600|10|벌꿀,발광 버섯,코코아 콩16|냄비|24|농사 추가드롭 확률 +3% 15분;요리 실패 확률 보정 +8% 15분|13분
단호박 크림수프|1650|10|호박8,우유 양동이,은어|냄비|0|농사 추가드롭 확률 +3.5% 10분|8분
멸치 다시마 육수|1500|10|멸치,켈프24|냄비|0|요리 추가드롭 확률 +0.5% 10분|6분
붕어 코코넛 커리|2150|14|붕어,코코넛,당근16|냄비|0|농사 숙련도 경험치 +3.5% 10분|10분
블랙베리 잼|650|6|블랙베리,설탕8|냄비|0|요리 실패 확률 보정 +8% 10분|6분
블랙베리 콩포트|650|6|블랙베리,달콤한 열매16,설탕8|냄비|0|요리 숙련도 경험치 +4% 10분|8분
비트 보르시|500|12|비트8,익히지 않은 소고기,감자16|냄비|0|농사 추가드롭 확률 +2.5% 10분|10분
사과 당근 펀치|750|6|사과8,당근16,레드베리|냄비|0|농사 숙련도 경험치 +3.5% 10분|8분
산딸기 빙수|2250|6|만년 얼음,산딸기,우유 양동이|냄비|9|채집 숙련도 경험치 +4.5% 10분|8분
산딸기 잼|1500|6|산딸기,설탕8|냄비|0|채집 추가드롭 확률 +2% 10분|6분
산삼 삼계탕|2750|12|산삼,익히지 않은 닭고기,달콤한 열매16|냄비|15|채집 추가드롭 확률 +5% 30분;채집 에너지 미소비 확률 +6% 30분|15분
선인장 열매 셔벗|2500|10|붉은 선인장 열매,만년 얼음,우유 양동이|냄비|15|채집 추가드롭 확률 +1.5% 15분;채집 에너지 미소비 확률 +3% 15분|13분
소고기 태양초 스튜|1600|10|익히지 않은 소고기,태양초,호박8|냄비|12|채집 공격력 +8% 10분|10분
수박 민트 화채|1500|6|수박 조각16,민트잎,설탕8|냄비|0|낚시 추가드롭 확률 +2% 10분|8분
아이스 라벤더 밀크티|2400|10|라벤더 꽃잎,만년 얼음,우유 양동이|냄비|22|채집 등급 보너스 +1% 15분;채집 숙련도 경험치 +5% 15분|13분
잉어 은어 해초탕|2200|10|잉어,은어,켈프24|냄비|15|낚시 재생성 확률 +4% 15분;낚시 즉시 획득 확률 +5% 15분|15분
정어리 다시마말이|1500|14|정어리,켈프24|냄비|0|낚시 전설의 물고기 확률 +12% 10분|8분
참돔 빙어 차우더|2300|10|참돔,빙어,우유 양동이|냄비|20|요리 숙련도 경험치 +5% 15분;요리 추가드롭 확률 +0.5% 15분|15분
철갑상어 버섯 수프|2950|10|철갑상어,호박8,발광 버섯|냄비|30|제작 숙련도 경험치 +2.5% 20분;요리 실패 확률 보정 +8% 20분|15분
추어 죽순탕|1500|14|미꾸라지,대나무24,감자16|냄비|0|낚시 에너지 미소비 확률 +2% 10분|10분
틸라피아 죽순찜|2200|10|틸라피아,대나무24,붕어|냄비|15|요리 숙련도 경험치 +5% 15분;요리 실패 확률 보정 +8% 15분|15분
해파리 수박 꿀화채|2350|10|달빛 해파리,수박 조각16,벌꿀|냄비|25|낚시 추가드롭 확률 +2% 15분;낚시 입질 시간 단축 +11% 15분|15분
감자 큰입배스 그라탱|1600|12|감자16,큰입배스,우유 양동이|그릴|10|농사 숙련도 경험치 +3.5% 10분|10분
고등어 태양초 꼬치|2200|8|고등어,태양초|그릴|7|낚시 전설의 물고기 확률 +15% 10분|8분
라벤더 체리 타르트|2350|10|체리,라벤더 꽃잎,코코아 콩16|그릴|23|요리 숙련도 경험치 +5% 15분;요리 실패 확률 보정 +8% 15분|13분
만새기 민트 스테이크|2500|10|만새기,민트잎,사과8|그릴|15|낚시 숙련도 경험치 +6% 15분;낚시 입질 시간 단축 +11% 15분|15분
발광 버섯 송어 꼬치|2450|10|발광 버섯,익히지 않은 돼지고기,무지개송어|그릴|18|채집 숙련도 경험치 +6% 15분;채집 추가드롭 확률 +1.5% 15분|15분
붕어 아가베 호박찜|2350|10|아가베 줄기,붕어,호박8|그릴|15|요리 숙련도 경험치 +5% 15분;농사 등급 보너스 +2% 15분|13분
블랙베리 머핀|650|14|밀8,달걀,블랙베리|그릴|3|채집 퍼펙트 히트 가속 지속시간 +40% 10분|8분
비트 양고기 피자|500|14|비트8,밀8,익히지 않은 양고기|그릴|4|농사 등급 보너스 +1.5% 10분|10분
사탕수수 생선꼬치|2200|10|사탕수수8,틸라피아,은어|그릴|15|농사 추가드롭 확률 +3% 15분;농사 별 등급 한 단계 올림 확률 +0.5% 15분|15분
산딸기 베리 구운사과|1600|8|사과8,산딸기,달콤한 열매16|그릴|6|채집 치명타 확률 +6.5% 10분|8분
송로 양갈비 비트구이|3150|12|익히지 않은 양고기,송로버섯,비트8|그릴|23|채집 등급 보너스 +5% 30분;채집 공격력과 치명타 확률 +12% 30분|15분
송이구이|4100|8|송이버섯,마른 소금 결정|그릴|27|채집 공격력 +20% 30분;채집 콤보 두 배 확률 +4% 30분|11분
쏠배감펭 아가베 꼬치|2500|10|쏠배감펭,아가베 줄기|그릴|21|낚시 공격력 +13% 15분;낚시 에너지 미소비 확률 +3% 15분|13분
은어 민트구이|2150|10|은어,민트잎|그릴|2|낚시 등급 보너스 +2.5% 10분|8분
참돔 체리 소스구이|2200|10|참돔,체리,설탕8|그릴|17|낚시 추가드롭 확률 +2% 15분;낚시 보물 발견 확률 +19% 15분|15분
참치 죽순구이|2200|10|참치,온천 대나무,대나무24|그릴|16|낚시 전설의 물고기 확률 +17% 15분;낚시 공격력과 치명타 확률 +7% 15분|15분
체리 도토리 브레드푸딩|2400|10|도토리,빵8,체리|그릴|15|제작 숙련도 경험치 +2.5% 15분;요리 실패 확률 보정 +8% 15분|13분
체리 밀크 피자|1650|14|밀8,체리,우유 양동이|그릴|11|농사 등급 보너스 +2.5% 10분|8분
코코넛 농어 타코|2200|12|농어,밀8,코코넛|그릴|12|농사 등급 보너스 +2% 10분|10분
코코넛 체리 케이크|2200|16|체리,코코넛,달걀|그릴|13|채집 등급 보너스 +2% 10분|8분
표고 멸치 피자|2350|10|멸치,빵8,표고버섯|그릴|19|채집 공격력 +10% 15분;채집 에너지 미소비 확률 +3% 15분|13분
황금송어 소금구이|2650|10|황금송어,마른 소금 결정|그릴|22|낚시 등급 보너스 +2% 15분;낚시 전설의 물고기 확률 +17% 15분|13분
금태 베리소스 가라아게|2450|10|금태,무지개송어,달콤한 열매16|튀김기|17|낚시 치명타 확률 +9% 15분;낚시 전설의 물고기 확률 +17% 15분|15분
꿀 도토리 츄러스|2500|10|벌꿀,도토리,밀8|튀김기|24|농사 추가드롭 확률 +3% 15분;농사 등급 보너스 +2% 15분|13분
다금바리 정어리 피시버거|2500|10|다금바리,빵8,정어리|튀김기|19|낚시 에너지 미소비 확률 +3% 15분;낚시 즉시 획득 확률 +5% 15분|15분
달빛 해파리 칩|2200|10|달빛 해파리,감자16,피라미|튀김기|15|낚시 등급 보너스 +1.5% 15분;낚시 전설의 물고기 확률 +16% 15분|15분
당근 피라미 튀김|1550|10|당근16,피라미,달걀|튀김기|15|낚시 즉시 획득 확률 +3% 10분|10분
도토리 도넛|1650|14|도토리,밀8,설탕8|튀김기|15|채집 에너지 미소비 확률 +2% 10분|8분
메기 표고 튀김컵|2300|10|메기,표고버섯,켈프24|튀김기|15|농사 추가드롭 확률 +3% 15분;농사 등급 보너스 +2% 15분|15분
무지개송어 정어리 튀김 정식|2200|10|무지개송어,감자16,정어리|튀김기|15|농사 숙련도 경험치 +4.5% 15분;농사 등급 보너스 +2% 15분|15분
빙어 다시마 튀김컵|1500|10|빙어,켈프24|튀김기|15|낚시 공격력과 치명타 확률 +4.5% 10분|8분
빙어 해초 부각|2400|10|마른 해초,설탕8,빙어|튀김기|20|채집 퍼펙트 히트 가속 지속시간 +55% 15분;채집 콤보 두 배 확률 +1.5% 15분|11분
사과소스 돈가스 버거|600|16|익히지 않은 돼지고기,밀8,사과8|튀김기|15|채집 공격력과 치명타 확률 +4% 10분|10분
새알 스카치 에그|2600|10|새알,빵8,은어|튀김기|28|채집 공격력과 치명타 확률 +5.5% 20분;채집 에너지 미소비 확률 +3% 20분|15분
선인장 심장 튀김|3200|10|선인장의 심장,대나무24,달걀|튀김기|26|채집 재생성 확률 +8% 30분;채집 즉시 획득 확률 +10% 30분|13분
선인장 열매 잣 별튀김|2750|10|솔방울,코코아 콩16,붉은 선인장 열매|튀김기|30|농사 추가드롭 확률 +3% 20분;농사 숙련도 경험치 +4.5% 20분|13분
솔방울 라벤더 도넛|2650|10|라벤더 꽃잎,솔방울,밀8|튀김기|29|채집 등급 보너스 +1.5% 20분;채집 에너지 미소비 확률 +3% 20분|13분
숭어 감자 크로켓|1600|16|숭어,감자16,빵8|튀김기|15|낚시 에너지 미소비 확률 +2% 10분|10분
전갱이 감자튀김 정식|1500|10|전갱이,감자16|튀김기|15|낚시 입질 시간 단축 +8% 10분|8분
큰입배스 멸치 호박튀김|2250|10|큰입배스,멸치,호박8|튀김기|21|낚시 입질 시간 단축 +11% 15분;낚시 재생성 확률 +4% 15분|15분
태양초 꿀양념 치킨|2400|10|익히지 않은 닭고기,태양초,벌꿀|튀김기|23|채집 콤보 두 배 확률 +1.5% 15분;채집 치명타 확률 +8% 15분|15분
팽이 송사리 당근튀김|2300|10|팽이버섯,당근16,송사리|튀김기|15|채집 퍼펙트 히트 가속 지속시간 +55% 15분;채집 재생성 확률 +3% 15분|13분`;
const I = {};
const add = (ns, p, t, g) => ns.split(",").forEach((n) => (I[n] = { p, t, g }));
[
  ["레드베리,블랙베리", 200],
  ["산딸기,코코넛,민트잎", 660],
  ["체리,태양초,온천 대나무", 690],
  ["표고버섯", 770],
  ["팽이버섯,도토리", 800],
  ["아가베 줄기,라벤더 꽃잎", 830],
  ["벌꿀", 850],
  ["마른 해초", 870],
  ["발광 버섯,붉은 선인장 열매", 920],
  ["솔방울", 980],
  ["새알", 990],
  ["산삼", 1880],
  ["송로버섯", 2250],
  ["선인장의 심장", 2340],
  ["송이버섯", 2550],
].forEach(([n, p]) => add(n, p, "buy", "채집물"));
add("만년 얼음", 690, "buy", "광물");
add("마른 소금 결정", 740, "buy", "광물");
add(
  "갈치,고등어,꽁치,농어,달빛 해파리,대구,메기,멸치,무지개송어,미꾸라지,붕어,블루길,빙어,송사리,숭어,은어,잉어,전갱이,정어리,참돔,참치,큰입배스,틸라피아,피라미",
  690,
  "buy",
  "일반 생선",
);
add("쏠배감펭", 860, "buy", "고급 생선");
add("쏘가리", 890, "buy", "고급 생선");
add("만새기,금태,다금바리", 920, "buy", "고급 생선");
add("황금송어", 1100, "buy", "고급 생선");
add("철갑상어", 1170, "buy", "고급 생선");
[
  ["밀,비트", 4.5],
  ["호박", 6.7],
  ["수박 조각", 1.2],
  ["달콤한 열매", 1.15],
  ["당근,감자", 1.05],
  ["코코아 콩", 2.2],
  ["대나무", 0.6],
  ["켈프", 1],
  ["사탕수수,설탕", 3.2],
  ["빵", 13.6],
  ["사과", 3.8],
].forEach(([n, p]) => add(n, p, "crop", "작물"));
add("달걀", 30, "shop", "상점");
add("우유 양동이", 100, "shop", "상점");
add(
  "익히지 않은 소고기,익히지 않은 돼지고기,익히지 않은 닭고기,익히지 않은 양고기",
  50,
  "shop",
  "상점",
);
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
  사과: "판매가 3.8 · 토찌 구매 15",
  달걀: "토찌 가게 30",
  "우유 양동이": "토찌 가게 100",
};
export const RECIPES = RAW.trim()
  .split("\n")
  .map((l) => {
    const [n, P, f, ing, tool, lv, eff, full] = l.split("|");
    return {
      n,
      P: +P,
      f: +f / 100,
      tool,
      lv: +lv,
      eff: eff.split(";"),
      full,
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
const MODES = {
  hand: "손으로 시작 (에너지, 별 +12%)",
  chain: "연속 요리 (에너지)",
  off: "소진 조리 (에너지 0)",
};
const bought = (r) => r.ing.filter(([it]) => I[it].t === "buy");
// 요리 스킬트리 구성 (도감 dex/skills 12/23 값). 같은 요리를 10번 넘게 이어 만든다고 보고 계산해요.
export const BUILDS = {
  none: { name: "스킬 없음" },
  sh: { name: "산지 20 + 한솥 10 (추천)", sanji: 20, hansot: 10 },
  hs: { name: "한솥 20 + 산지 10", hansot: 20, sanji: 10 },
  hj: { name: "한솥 20 + 정성 10", hansot: 20, jeong: 10 },
  jh: { name: "정성 20 + 한솥 10", jeong: 20, hansot: 10 },
  js: { name: "정성 20 + 산지 10", jeong: 20, sanji: 10 },
};
const actOf = (it) => {
  const d = I[it];
  if (d.t === "buy") return d.g.includes("생선") ? "fish" : "gather";
  if (d.t === "crop" && !["설탕", "빵", "사과"].includes(it)) return "farm";
  return null;
};
function skills(r, bd, mode) {
  const slots = r.ing.filter(([it]) => actOf(it)).length,
    allSan = slots === r.ing.length;
  const acts = new Set(r.ing.map(([it]) => actOf(it)).filter(Boolean)).size;
  let star = 0,
    hand = 0,
    extra = 0,
    fail = 0,
    up = 0;
  const h = bd.hansot || 0,
    j = bd.jeong || 0,
    n = bd.sanji || 0;
  // 한솥: 연속 요리4, 리듬 쿠킹4(+5%), 빅 팟, 퍼펙트 쿠킹4(-64%), 빠른 박자, 나란히 굽기3(조리대 4대), 센 불, 몸에 밴 솜씨
  if (h >= 4) extra += 1.6;
  if (h >= 9) {
    star += 5;
    extra += 1.6;
  }
  if (h >= 10) extra += 2.25;
  if (h >= 14) {
    fail = Math.max(fail, 64);
    extra += 1.6;
  }
  if (h >= 18) extra += 3.15 + 1.2;
  if (h >= 19) extra += 1.5;
  if (h >= 20) extra += 5.5;
  // 정성: 스트롱 버프4, 손맛, 프리미엄 터치4, 흔들림 없는 손, 세이프 쿠킹4(-60%), 장인의 터치3, 세심한 손길, 정성의 극치
  if (j >= 4) star += 0.9;
  if (j >= 5) hand += 3.25;
  if (j >= 9) star += 4;
  if (j >= 10) hand += 1.25;
  if (j >= 14) {
    fail = Math.max(fail, 60);
    star += 0.9;
  }
  if (j >= 18) star += 4.5;
  if (j >= 19) star += 2.75;
  if (j >= 20) {
    star += 4.25;
    hand += 6;
  }
  // 산지: 산지 한 상4, 산지 표시, 스타 업그레이드4, 제철 한 상, 산지 손질4, 가득 찬 산지, 산과 바다3, 올라운더, 산지의 정점
  if (slots && n) {
    const pts =
      Math.min(n, 4) +
      Math.max(0, Math.min(n, 9) - 5) +
      Math.max(0, Math.min(n, 14) - 10) +
      Math.max(0, Math.min(n, 18) - 15);
    star += pts * (0.25 + 0.09 * slots);
    if (n >= 4) extra += slots;
    if (n >= 9) up += slots;
    if (n >= 10) extra += 0.95 * slots;
    if (n >= 14)
      fail = Math.max(fail, 17.6 * (slots + (n >= 15 && allSan ? 1 : 0)));
    if (n >= 18) extra += acts >= 3 ? 4.2 : acts === 2 ? 3 : 0;
    if (n >= 19) star += Math.min(2.8, Math.floor((+bd.lv || 0) / 15) * 0.7);
    if (n >= 20) star += allSan ? 5.75 : 2.75;
  }
  const handB =
    mode === "hand" ? 12 + hand : mode === "chain" && j >= 10 ? hand / 2 : 0;
  return { bonus: star + handB, extra, fail: Math.min(fail, 100), up };
}
// 반환 BE는 구매 재료(채집물·생선) 한 세트에 낼 수 있는 최대 금액(본전)이에요.
export function calc(r, grades, mode, bd = {}) {
  let A = 0,
    B = 0,
    side = 0,
    nostar = 0;
  for (const [it, q] of r.ing) {
    const d = I[it],
      base = d.p * q;
    if (d.t === "buy") {
      const g = grades[it] ?? 1;
      A += base * g;
      B += base;
      if (g < 1) nostar++;
    } else {
      A += base;
      B += base;
      side += base;
    }
  }
  const sk = skills(r, bd, mode);
  const P = r.P,
    k = mode === "off" ? 0.21 : 1,
    cap = mode === "off" ? 6 : 40;
  const T0 = (A + k * Math.max(0, P - B)) / P / (1 - r.f);
  const Te = (B + k * Math.max(0, P - B)) / P / (1 - r.f);
  // 손으로 시작 12%와 스킬트리 보너스는 빈 별 재료로 만든 같은 요리 값의 1.5배까지에만 붙어요
  const t = T0 + (sk.bonus / 100) * Math.min(T0, 1.5 * Te);
  const tc = Math.min(Math.max(t, 0.3), cap);
  let lo = 0.3,
    hi = 0.3;
  for (let i = 0; i < GS.length; i++)
    if (tc >= GS[i]) {
      lo = GS[i];
      hi = GS[i + 1] ?? GS[i];
    }
  if (tc >= cap) lo = hi = cap;
  const pHi = hi === lo ? 1 : (tc - lo) / (hi - lo);
  // 스타 업그레이드: 빈 별 접시가 확률로 은별이 돼요
  const u = Math.min(1, sk.up / 100);
  const ev =
    tc +
    (lo === 1 && hi === 2
      ? (1 - pHi) * u
      : lo === 0.3 && hi === 1
        ? pHi * u
        : 0);
  const succ =
    (1 - r.f * (1 - sk.fail / 100)) * (1 - (0.15 * nostar) / r.ing.length);
  const rev = succ * ev * P * (1 + sk.extra / 100) + (1 - succ) * 50;
  const npc = bought(r).reduce(
    (s, [it, q]) => s + I[it].p * q * (grades[it] ?? 1),
    0,
  );
  return {
    BE: rev - side,
    npc,
    lo,
    hi,
    pHi,
    capped: t > cap,
    succ,
    rev,
    side,
    sk,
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
const KEY = "hwari-profit-v2";
let st = {
  q: "",
  sel: "철갑상어 버섯 수프",
  mode: "off",
  build: "sh",
  lv: "",
  p: {},
};
try {
  Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}"));
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(st));
  } catch (e) {}
};
const rs = (n) => (st.p[n] = st.p[n] || { g: {}, price: {} });
const SK = () => ({ ...(BUILDS[st.build] || BUILDS.none), lv: st.lv });
const modeOf = (grades) =>
  st.mode === "off" && Object.values(grades).some((g) => g >= 40)
    ? "off"
    : st.mode;
function match(r, q) {
  if (!q) return true;
  const hay = [
    r.n,
    r.eff.join(" "),
    r.tool,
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
    mode = modeOf(grades),
    c = calc(r, grades, mode, SK());
  const prices = bought(r).map(([it]) => s.price[it]);
  const filled = prices.every((v) => v !== undefined && v !== ""),
    paid = prices.reduce((a, v) => a + (+v || 0), 0);
  return { grades, mode, c, filled, paid, profit: filled ? c.BE - paid : null };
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
        return `<button class="pf-item${r.n === st.sel ? " on" : ""}" data-pfsel="${esc(r.n)}"><span class="pf-name">${esc(r.n)}</span><b class="${v < 0 ? "moneyminus" : "moneyplus"}">${sgn(v)}</b><small>${esc(r.ing.map(([i, q]) => i + (q > 1 ? "×" + q : "")).join(", "))}</small><small class="pf-tag">${esc(r.tool)} Lv${r.lv} · ${x.profit == null ? "NPC 판매 대비" : "내 구매가 기준"}</small></button>`;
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
  <p class="subtle pf-note">${esc(MODES[x.mode])} · 예상 결과 ${dist}${c.capped ? " · 등급 상한에 걸림" : ""} · 성공 ${Math.round(c.succ * 100)}% · 스킬 별 +${c.sk.bonus.toFixed(1)}%, 한 접시 더 +${c.sk.extra.toFixed(1)}%${c.sk.up ? ", 은별 업 " + c.sk.up.toFixed(1) + "%p" : ""}</p>`;
}
function detailHTML() {
  const r = RECIPES.find((x) => x.n === st.sel) || RECIPES[0];
  const s = rs(r.n),
    x = result(r),
    bs = bought(r);
  const irid = x.mode === "off" && Object.values(x.grades).some((g) => g >= 40);
  const inputs = bs
    .map(
      ([it, q]) =>
        `<div class="pf-in"><div class="pf-in-name"><strong>${esc(it)}${q > 1 ? " ×" + q : ""}</strong><small>${esc([I[it].g, LOC[it], "NPC " + fmt(I[it].p * q * x.grades[it])].filter(Boolean).join(" · "))}</small></div><select data-pfg="${esc(it)}" aria-label="${esc(it)} 등급">${GS.map((g) => `<option value="${g}" ${x.grades[it] === g ? "selected" : ""}>${GN[g]}</option>`).join("")}</select><input type="number" inputmode="numeric" min="0" step="10" placeholder="구매가 입력" data-pfp="${esc(it)}" value="${esc(s.price[it] ?? "")}" aria-label="${esc(it)} 구매가"></div>`,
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
  const rows = GS.map((g) => {
    const gr = {};
    bs.forEach(([it]) => (gr[it] = g));
    const hand = calc(r, gr, "hand", SK()),
      chain = calc(r, gr, "chain", SK()),
      off = calc(r, gr, "off", SK());
    return [
      GN[g],
      fmt(hand.npc),
      fmt(hand.BE),
      fmt(chain.BE),
      g >= 40
        ? '<span class="moneyminus">금별 상한 · 손해</span>'
        : fmt(off.BE),
    ];
  });
  return `<div class="pf-head"><div><div class="eyebrow">${esc(r.tool)} · 요리 Lv${r.lv}부터</div><h2 class="pf-title">${esc(r.n)}</h2></div><div class="pf-badges"><span class="badge">판매가 ${fmt(r.P)}</span><span class="badge">기본 실패율 ${Math.round(r.f * 100)}%</span><span class="badge">포만 ${esc(r.full)}</span></div></div>
  <div class="pf-eff">${r.eff.map((e) => `<div><strong>${esc(e)}</strong></div>`).join("")}<span class="muted">결과 등급에 따라 수치와 시간 0.75~2배</span></div>
  <div class="pf-inputs">${inputs}</div>
  <div class="pf-side"><span class="muted">함께 쓰는 재료</span>${side}</div>
  ${irid ? '<div class="notice">이리듐 재료를 소진 조리하면 결과가 금별에서 잘려서 크게 손해예요. 에너지로 요리하세요.</div>' : ""}
  <div id="pfRes">${resultHTML(r)}</div>
  <h3 class="pf-sub">등급별 세트 본전</h3>
  <div class="tablewrap"><table><thead><tr><th>재료 등급</th><th>NPC 판매가</th><th>손으로 시작</th><th>연속 요리</th><th>소진 조리</th></tr></thead><tbody>${rows.map((rw) => `<tr>${rw.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
  <p class="subtle pf-note">본전보다 싸게 사면 이익이에요. 12/23 패치 공식으로 계산했어요: 손으로 시작하면 별 +12%, 손 보너스와 스킬 보너스는 빈 별 재료 값의 1.5배까지만 붙고, 소진 조리는 요리 몫 0.21배·금별 상한이에요. 스킬은 같은 요리를 10번 넘게 이어 만들고 조리대 4대를 돌린다고 봤어요. 올라운더는 적어 둔 레벨 합으로 계산해요(15마다 +0.7%, 최대 +2.8%). 사과는 산지 재료로 세지 않았어요. 작물과 상점 재료는 빈 별, 설탕과 빵은 직접 만든 값으로 계산했어요.</p>`;
}
function settingsHTML() {
  return `<div class="pf-settings"><div class="field"><label for="pfMode">조리 방식</label><select id="pfMode">${Object.entries(
    MODES,
  )
    .map(
      ([k, v]) =>
        `<option value="${k}" ${st.mode === k ? "selected" : ""}>${v}</option>`,
    )
    .join(
      "",
    )}</select></div><div class="field"><label for="pfBuild">요리 스킬 구성</label><select id="pfBuild">${Object.entries(
    BUILDS,
  )
    .map(
      ([k, v]) =>
        `<option value="${k}" ${st.build === k ? "selected" : ""}>${v.name}</option>`,
    )
    .join(
      "",
    )}</select></div><div class="field"><label for="pfLv">다른 숙련도 레벨 합 (올라운더)</label><input id="pfLv" type="number" inputmode="numeric" min="0" max="120" placeholder="농사+채집+낚시+제작" value="${esc(st.lv)}"></div></div>`;
}
export function profitView() {
  return `<section class="panel pf"><div class="panelhead"><div><h2>요리 찾기</h2><p>요리를 찾아 재료 등급과 구매가를 넣으면 세트당 수익이 바로 나와요 · 12/23 패치 반영</p></div></div>
  <input id="pfQ" class="pf-q" type="search" placeholder="요리, 재료, 효과로 검색 (예: 만새기, 잣, 낚시 등급, 그릴)" value="${esc(st.q)}" aria-label="요리 검색" autocomplete="off">
  <div id="pfSet">${settingsHTML()}</div>
  <div class="pf-grid"><div class="pf-list" id="pfList">${listHTML()}</div><div class="pf-detail" id="pfDetail">${detailHTML()}</div></div></section>`;
}
export function bindProfit(root = document) {
  const q = root.querySelector("#pfQ");
  if (!q) return;
  const list = root.querySelector("#pfList"),
    det = root.querySelector("#pfDetail"),
    set = root.querySelector("#pfSet");
  const redraw = (both) => {
    save();
    list.innerHTML = listHTML();
    if (both) det.innerHTML = detailHTML();
  };
  q.oninput = () => {
    st.q = q.value;
    redraw(false);
  };
  list.onclick = (e) => {
    const b = e.target.closest("[data-pfsel]");
    if (!b) return;
    st.sel = b.dataset.pfsel;
    redraw(true);
    if (innerWidth < 900)
      det.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  set.onchange = (e) => {
    const t = e.target;
    if (t.id === "pfBuild") st.build = t.value;
    else if (t.id === "pfMode") st.mode = t.value;
    else if (t.id === "pfLv") st.lv = t.value;
    else return;
    redraw(true);
  };
  det.onchange = (e) => {
    const t = e.target;
    if (!t.dataset.pfg) return;
    rs(st.sel).g[t.dataset.pfg] = +t.value;
    redraw(true);
  };
  // 입력칸은 다시 그리지 않고 결과만 바꿔요 (커서가 앞으로 튀지 않게)
  det.oninput = (e) => {
    const t = e.target;
    if (!t.dataset.pfp) return;
    rs(st.sel).price[t.dataset.pfp] = t.value;
    save();
    list.innerHTML = listHTML();
    const r = RECIPES.find((x) => x.n === st.sel) || RECIPES[0];
    det.querySelector("#pfRes").innerHTML = resultHTML(r);
  };
}
