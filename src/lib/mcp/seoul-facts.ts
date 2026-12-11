import type {
  AlternativePlace,
  ItineraryPlan,
  ItineraryProposal,
  ItineraryStop,
  McpSource,
  PlaceVerificationResult,
  QueryConversationItem,
  TransitSegment,
  VerificationStatus,
} from "@/lib/types";

export interface SeoulPlaceRecord {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  district: string;
  address: string;
  /** 0 = Sun, 1 = Mon, ..., 6 = Sat */
  closedWeekdays: number[];
  closedDaysText: string;
  openHour: number; // decimal hour, e.g. 9.0
  closeHour: number; // decimal hour, e.g. 17.0 (winter)
  operatingHoursText: string;
  breakStart?: number; // decimal hour, e.g. 14.5 for 14:30
  breakEnd?: number; // decimal hour, e.g. 17.5 for 17:30
  breakTimeText?: string;
  lastOrderText?: string;
  openOnPublicHoliday: boolean;
  nightOpeningNote?: string;
  verificationNotes: string[];
  lat: number;
  lng: number;
  similarIds: string[];
}

export const KOREAN_WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

/** KASI 2026 공휴일 마스터 (결정론적 기준) */
export const KASI_PUBLIC_HOLIDAYS_2026: Record<string, string> = {
  "2026-01-01": "신정",
  "2026-02-16": "설날 연휴",
  "2026-02-17": "설날",
  "2026-02-18": "설날 연휴",
  "2026-03-01": "삼일절",
  "2026-03-02": "삼일절 대체공휴일",
  "2026-05-05": "어린이날",
  "2026-05-24": "부처님오신날",
  "2026-05-25": "부처님오신날 대체공휴일",
  "2026-06-06": "현충일",
  "2026-08-15": "광복절",
  "2026-08-17": "광복절 대체공휴일",
  "2026-09-24": "추석 연휴",
  "2026-09-25": "추석",
  "2026-09-26": "추석 연휴",
  "2026-10-03": "개천절",
  "2026-10-05": "개천절 대체공휴일",
  "2026-10-09": "한글날",
  "2026-12-25": "성탄절",
};

export const SEOUL_PLACES: SeoulPlaceRecord[] = [
  {
    id: "gyeongbokgung",
    name: "경복궁",
    aliases: ["경복궁", "광화문 경복궁", "경복궁 야간개장", "gyeongbokgung", "gyeongbokgung palace"],
    category: "고궁 · 문화유산",
    district: "종로구",
    address: "서울특별시 종로구 사직로 161",
    closedWeekdays: [2], // 매주 화요일 휴무
    closedDaysText: "매주 화요일 정기휴무",
    openHour: 9.0,
    closeHour: 17.0,
    operatingHoursText: "09:00 - 17:00 (동절기 11~2월 기준, 입장마감 16:00)",
    lastOrderText: "입장 마감 16:00",
    openOnPublicHoliday: true,
    nightOpeningNote: "동절기(12월) 야간 특별관람 미운영 (춘·추계 기간 한정 사전예매제 운영)",
    verificationNotes: [
      "정기휴무는 매주 화요일이며, 월요일은 정상 개방합니다.",
      "동절기(11월~2월) 관람 마감은 17:00, 최종 입장은 16:00입니다.",
    ],
    lat: 37.5796,
    lng: 126.977,
    similarIds: ["jongmyo", "national-palace-museum", "deoksugung"],
  },
  {
    id: "changdeokgung",
    name: "창덕궁 및 후원",
    aliases: ["창덕궁", "창덕궁 후원", "비원", "changdeokgung", "changdeokgung palace"],
    category: "고궁 · 세계유산",
    district: "종로구",
    address: "서울특별시 종로구 율곡로 99",
    closedWeekdays: [1], // 매주 월요일 휴무
    closedDaysText: "매주 월요일 정기휴무",
    openHour: 9.0,
    closeHour: 17.5,
    operatingHoursText: "09:00 - 17:30 (동절기 기준, 입장마감 16:30)",
    lastOrderText: "입장 마감 16:30",
    openOnPublicHoliday: true,
    nightOpeningNote: "달빛기행 야간개장은 4~6월, 9~10월 사전 추첨 예매 기간만 운영",
    verificationNotes: [
      "매주 월요일은 창덕궁 및 후원 전체 정기휴무일입니다.",
      "후원 관람은 별도 시간제 사전 예매가 필요합니다.",
    ],
    lat: 37.5794,
    lng: 126.991,
    similarIds: ["jongmyo", "national-palace-museum", "bukchon-hanok"],
  },
  {
    id: "deoksugung",
    name: "덕수궁",
    aliases: ["덕수궁", "덕수궁 돌담길", "덕수궁 야간개장", "deoksugung", "deoksugung palace"],
    category: "고궁 · 문화유산",
    district: "중구",
    address: "서울특별시 중구 세종대로 99",
    closedWeekdays: [1], // 매주 월요일 휴무
    closedDaysText: "매주 월요일 정기휴무",
    openHour: 9.0,
    closeHour: 21.0,
    operatingHoursText: "09:00 - 21:00 (상시 야간개장, 입장마감 20:00)",
    lastOrderText: "입장 마감 20:00",
    openOnPublicHoliday: true,
    nightOpeningNote: "화~일요일 상시 야간개장 운영 (21:00까지, 월요일 휴무)",
    verificationNotes: [
      "매주 월요일 정기휴무이며, 화~일요일은 21:00까지 상시 야간 관람이 가능합니다.",
      "석조전 내부 관람은 사전 예약제로 운영됩니다.",
    ],
    lat: 37.5658,
    lng: 126.9751,
    similarIds: ["gyeongbokgung", "jongmyo", "cheonggyecheon"],
  },
  {
    id: "changgyeonggung",
    name: "창경궁",
    aliases: ["창경궁", "창경궁 대온실", "창경궁 야간개장", "changgyeonggung", "changgyeonggung palace"],
    category: "고궁 · 문화유산",
    district: "종로구",
    address: "서울특별시 종로구 창경궁로 185",
    closedWeekdays: [1],
    closedDaysText: "매주 월요일 정기휴무",
    openHour: 9.0,
    closeHour: 21.0,
    operatingHoursText: "09:00 - 21:00 (상시 야간개장, 입장마감 20:00)",
    lastOrderText: "입장 마감 20:00",
    openOnPublicHoliday: true,
    nightOpeningNote: "화~일요일 상시 야간개장 운영 (21:00까지, 월요일 휴무)",
    verificationNotes: [
      "매주 월요일 정기휴무입니다.",
      "화~일요일 21:00까지 상시 야간 개방됩니다.",
    ],
    lat: 37.5788,
    lng: 126.9949,
    similarIds: ["jongmyo", "gyeongbokgung", "national-palace-museum"],
  },
  {
    id: "jongmyo",
    name: "종묘",
    aliases: ["종묘", "종묘 사당", "jongmyo", "jongmyo shrine"],
    category: "유네스코 세계유산 · 고궁권",
    district: "종로구",
    address: "서울특별시 종로구 종로 157",
    closedWeekdays: [2], // 매주 화요일 휴무 (월요일 정상 운영!)
    closedDaysText: "매주 화요일 정기휴무",
    openHour: 9.0,
    closeHour: 17.5,
    operatingHoursText: "09:00 - 17:30 (동절기 기준, 입장마감 16:30)",
    lastOrderText: "입장 마감 16:30",
    openOnPublicHoliday: true,
    nightOpeningNote: "야간개장 미운영",
    verificationNotes: [
      "매주 화요일 정기휴무로, 월요일에 정상 관람 가능한 유네스코 세계유산입니다.",
      "평일(월·수·목·금) 시간제 해설 관람 및 토·일 자유관람으로 운영됩니다.",
    ],
    lat: 37.5741,
    lng: 126.9941,
    similarIds: ["gyeongbokgung", "national-palace-museum", "bukchon-hanok"],
  },
  {
    id: "national-palace-museum",
    name: "국립고궁박물관",
    aliases: ["국립고궁박물관", "고궁박물관", "경복궁 박물관", "national palace museum"],
    category: "박물관 · 조선왕실 유물",
    district: "종로구",
    address: "서울특별시 종로구 효자로 12",
    closedWeekdays: [], // 연중무휴 (1/1, 설/추석 당일만 휴관)
    closedDaysText: "연중무휴 (1월 1일, 설·추석 당일 휴관)",
    openHour: 10.0,
    closeHour: 18.0,
    operatingHoursText: "10:00 - 18:00 (수·토 21:00 연장개관, 입장마감 30분 전)",
    lastOrderText: "입장 마감 17:30",
    openOnPublicHoliday: true,
    nightOpeningNote: "수요일·토요일 21:00까지 야간 연장개관",
    verificationNotes: [
      "월요일에도 정상 개관하며 경복궁 서측 도보 4분 거리에 위치합니다.",
      "관람료 무료, 실내 전시관으로 동절기 대체 코스로 적합합니다.",
    ],
    lat: 37.5759,
    lng: 126.9749,
    similarIds: ["gyeongbokgung", "jongmyo", "bukchon-hanok"],
  },
  {
    id: "gwanghwamun-gukbap",
    name: "광화문 국밥",
    aliases: ["광화문 국밥", "광화문국밥", "광화문 식당", "국밥"],
    category: "한식 · 미쉐린 빕구르망",
    district: "중구",
    address: "서울특별시 중구 세종대로21길 53",
    closedWeekdays: [0], // 매주 일요일 휴무
    closedDaysText: "매주 일요일 정기휴무",
    openHour: 11.5,
    closeHour: 21.5,
    operatingHoursText: "11:30 - 21:30 (브레이크타임 14:30 - 17:30)",
    breakStart: 14.5,
    breakEnd: 17.5,
    breakTimeText: "14:30 - 17:30 (평일·토 브레이크타임)",
    lastOrderText: "점심 라스트오더 14:00 / 저녁 20:50",
    openOnPublicHoliday: false,
    verificationNotes: [
      "평일 14:30~17:30 브레이크타임 및 14:00 점심 라스트오더가 적용됩니다.",
      "14:00 이후 도착 시 입장 불가하므로 11:30~13:30 방문을 권장합니다.",
    ],
    lat: 37.5692,
    lng: 126.9756,
    similarIds: ["tosokchon", "gwanghwamun-mijin"],
  },
  {
    id: "gwanghwamun-mijin",
    name: "광화문 미진 본점",
    aliases: ["광화문 미진", "미진", "미진 본점", "메밀국수"],
    category: "한식 · 노포 맛집",
    district: "종로구",
    address: "서울특별시 종로구 종로 19 르메이에르종로타운",
    closedWeekdays: [],
    closedDaysText: "연중무휴 (명절 당일 제외)",
    openHour: 10.5,
    closeHour: 21.0,
    operatingHoursText: "10:30 - 21:00 (브레이크타임 없음)",
    lastOrderText: "라스트오더 20:30",
    openOnPublicHoliday: true,
    verificationNotes: [
      "브레이크타임 없이 10:30~21:00 상시 운영되어 오후 시간대 방문이 안정적입니다.",
      "광화문광장에서 도보 6분 거리입니다.",
    ],
    lat: 37.5707,
    lng: 126.9799,
    similarIds: ["gwanghwamun-gukbap", "tosokchon"],
  },
  {
    id: "tosokchon",
    name: "토속촌 삼계탕",
    aliases: ["토속촌", "토속촌 삼계탕", "서촌 삼계탕"],
    category: "한식 · 서촌 대표 식당",
    district: "종로구",
    address: "서울특별시 종로구 자하문로5길 5",
    closedWeekdays: [],
    closedDaysText: "연중무휴",
    openHour: 10.0,
    closeHour: 22.0,
    operatingHoursText: "10:00 - 22:00 (브레이크타임 없음)",
    lastOrderText: "라스트오더 21:00",
    openOnPublicHoliday: true,
    verificationNotes: [
      "경복궁 서측 도보 7분 거리이며 브레이크타임 없이 연중무휴 운영합니다.",
    ],
    lat: 37.5777,
    lng: 126.9715,
    similarIds: ["gwanghwamun-mijin", "gwanghwamun-gukbap"],
  },
  {
    id: "bukchon-hanok",
    name: "북촌 한옥마을",
    aliases: ["북촌", "북촌 한옥마을", "북촌한옥마을", "삼청동", "bukchon", "bukchon hanok village"],
    category: "역사마을 · 도보 코스",
    district: "종로구",
    address: "서울특별시 종로구 계동길 37 일대",
    closedWeekdays: [],
    closedDaysText: "상시 개방 (특별관리지역 방문 허용시간 준수)",
    openHour: 10.0,
    closeHour: 17.0,
    operatingHoursText: "10:00 - 17:00 (북촌 특별관리지역 레드존 관광객 방문 허용시간)",
    openOnPublicHoliday: true,
    verificationNotes: [
      "종로구 특별관리지역 지정에 따라 10:00~17:00 외 시간대에는 관광객 출입이 제한됩니다.",
      "월요일 정상 방문 가능하며 경복궁 동측에서 도보 12분 거리입니다.",
    ],
    lat: 37.5826,
    lng: 126.983,
    similarIds: ["insadong-ssamziegil", "jongmyo", "national-palace-museum"],
  },
  {
    id: "insadong-ssamziegil",
    name: "인사동 문화의 거리 · 쌈지길",
    aliases: ["인사동", "쌈지길", "인사동 쌈지길", "insadong", "ssamziegil"],
    category: "복합문화공간 · 전통거리",
    district: "종로구",
    address: "서울특별시 종로구 인사동길 44",
    closedWeekdays: [],
    closedDaysText: "연중무휴 (설·추석 당일 제외)",
    openHour: 10.5,
    closeHour: 20.5,
    operatingHoursText: "10:30 - 20:30",
    openOnPublicHoliday: true,
    verificationNotes: [
      "월요일 정상 운영하며 종묘·청계천·광화문과 도보 동선 연결이 우수합니다.",
    ],
    lat: 37.5743,
    lng: 126.9849,
    similarIds: ["bukchon-hanok", "cheonggyecheon"],
  },
  {
    id: "cheonggyecheon",
    name: "청계천 광장 · 광화문광장",
    aliases: ["청계천", "청계광장", "광화문광장", "광화문 광장", "서울빛초롱축제", "cheonggyecheon", "gwanghwamun square"],
    category: "도심 광장 · 야간 산책",
    district: "중구 · 종로구",
    address: "서울특별시 종로구 세종대로 175 ~ 청계천로 1",
    closedWeekdays: [],
    closedDaysText: "연중무휴 상시 개방",
    openHour: 0,
    closeHour: 24,
    operatingHoursText: "상시 개방 (동절기 경관 조명 17:30 - 22:00 점등)",
    openOnPublicHoliday: true,
    nightOpeningNote: "동절기 17:30 이후 야간 경관 조명 및 광화문 미디어파사드 운영",
    verificationNotes: [
      "기상 특보(호우·결빙 통제) 외 연중무휴 상시 개방됩니다.",
      "12월 동절기 기준 17:30부터 야간 조명이 점등됩니다.",
    ],
    lat: 37.5691,
    lng: 126.9779,
    similarIds: ["insadong-ssamziegil", "n-seoul-tower"],
  },
  {
    id: "seoul-museum-of-history",
    name: "서울역사박물관",
    aliases: ["서울역사박물관", "역사박물관"],
    category: "박물관 · 시립문화시설",
    district: "종로구",
    address: "서울특별시 종로구 새문안로 55",
    closedWeekdays: [1],
    closedDaysText: "매주 월요일 정기휴관",
    openHour: 9.0,
    closeHour: 18.0,
    operatingHoursText: "09:00 - 18:00 (금요일 21:00 연장개관)",
    openOnPublicHoliday: true,
    verificationNotes: [
      "매주 월요일 정기휴관입니다. 월요일 대체 방문지로 국립고궁박물관을 권장합니다.",
    ],
    lat: 37.5705,
    lng: 126.9705,
    similarIds: ["national-palace-museum", "gyeongbokgung"],
  },
  {
    id: "n-seoul-tower",
    name: "N서울타워 전망대",
    aliases: ["남산타워", "N서울타워", "엔서울타워", "남산", "n seoul tower", "namsan tower"],
    category: "전망대 · 야경 명소",
    district: "용산구",
    address: "서울특별시 용산구 남산공원길 105",
    closedWeekdays: [],
    closedDaysText: "연중무휴",
    openHour: 10.0,
    closeHour: 22.5,
    operatingHoursText: "10:00 - 22:30 (금·토 23:00까지, 입장마감 30분 전)",
    lastOrderText: "전망대 입장 마감 22:00",
    openOnPublicHoliday: true,
    nightOpeningNote: "매일 야간 전망대 상시 운영 (22:30 마감)",
    verificationNotes: [
      "연중무휴 야간 운영으로 저녁 일정에 적합합니다.",
    ],
    lat: 37.5512,
    lng: 126.9882,
    similarIds: ["cheonggyecheon", "deoksugung"],
  },
  {
    id: "kkangtong-mandu",
    name: "안국 깡통만두",
    aliases: ["깡통만두", "안국 깡통만두", "북촌 깡통만두"],
    category: "한식 · 미쉐린 빕구르망",
    district: "종로구",
    address: "서울특별시 종로구 북촌로2길 5-6",
    closedWeekdays: [0],
    closedDaysText: "매주 일요일 정기휴무",
    openHour: 11.5,
    closeHour: 21.0,
    operatingHoursText: "11:30 - 21:00 (브레이크타임 15:30 - 17:00)",
    breakStart: 15.5,
    breakEnd: 17.0,
    breakTimeText: "15:30 - 17:00 (평일 브레이크타임)",
    lastOrderText: "점심 15:00 / 저녁 20:20",
    openOnPublicHoliday: false,
    verificationNotes: [
      "평일 15:30~17:00 브레이크타임이 적용됩니다.",
      "안국역 2번 출구 도보 3분 거리입니다.",
    ],
    lat: 37.5782,
    lng: 126.9854,
    similarIds: ["gwanghwamun-mijin", "tosokchon"],
  },
];

export function parseDateInfo(dateStr?: string): {
  date: string;
  weekday: number;
  dayOfWeekLabel: string;
  holidayName?: string;
} {
  const safeDate =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : "2026-12-14";
  const [y, m, d] = safeDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = dt.getUTCDay();
  const dayOfWeekLabel = KOREAN_WEEKDAYS[weekday];
  const holidayName = KASI_PUBLIC_HOLIDAYS_2026[safeDate];
  return { date: safeDate, weekday, dayOfWeekLabel, holidayName };
}

export function parseTimeToDecimal(timeStr?: string): number | undefined {
  if (!timeStr) return undefined;
  const match = timeStr.match(/(\d{1,2}):(\d{2})/);
  if (!match) return undefined;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m)) return undefined;
  return h + m / 60;
}

export function estimateOdsayTransit(
  from: SeoulPlaceRecord | undefined,
  to: SeoulPlaceRecord | undefined
): TransitSegment | undefined {
  if (!from || !to || from.id === to.id) return undefined;
  const R = 6371;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((from.lat * Math.PI) / 180) *
      Math.cos((to.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const km = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const walkKm = km * 1.28; // urban street factor
  if (walkKm <= 1.4) {
    const minutes = Math.max(4, Math.round((walkKm / 4.2) * 60));
    const meters = Math.round(walkKm * 1000);
    return {
      mode: "도보",
      durationMinutes: minutes,
      distanceLabel: meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`,
      routeSummary: `${from.name} -> ${to.name} 도보 ${minutes}분`,
      source: "ODsay 경로",
    };
  }
  const minutes = Math.max(12, Math.round(walkKm * 5.2 + 6));
  return {
    mode: walkKm > 2.5 ? "지하철" : "버스",
    durationMinutes: minutes,
    distanceLabel: `${walkKm.toFixed(1)}km`,
    routeSummary:
      walkKm > 2.5
        ? `지하철 3호선·5호선 연계 약 ${minutes}분`
        : `종로 도심 간선버스 연계 약 ${minutes}분`,
    source: "ODsay 경로",
  };
}

export function findPlaceByText(text: string): SeoulPlaceRecord | undefined {
  const normalized = text.toLowerCase().replace(/\s+/g, "");
  for (const place of SEOUL_PLACES) {
    if (
      place.aliases.some((alias) =>
        normalized.includes(alias.toLowerCase().replace(/\s+/g, ""))
      )
    ) {
      return place;
    }
  }
  return undefined;
}

export function findAllMatchingPlaces(text: string): SeoulPlaceRecord[] {
  const normalized = text.toLowerCase().replace(/\s+/g, "");
  const matched: SeoulPlaceRecord[] = [];
  for (const place of SEOUL_PLACES) {
    const hit = place.aliases.some((alias) =>
      normalized.includes(alias.toLowerCase().replace(/\s+/g, ""))
    );
    if (hit && !matched.some((m) => m.id === place.id)) {
      matched.push(place);
    }
  }
  return matched;
}

export function evaluatePlaceDeterministic(
  place: SeoulPlaceRecord,
  dateStr: string,
  timeStr?: string,
  options?: { isNightQuery?: boolean; isBreakTimeQuery?: boolean }
): PlaceVerificationResult {
  const { date, weekday, dayOfWeekLabel, holidayName } = parseDateInfo(dateStr);
  const timeVal = parseTimeToDecimal(timeStr);
  const sources: McpSource[] = ["Visit Seoul", "KASI 공휴일"];

  let status: VerificationStatus = "OPEN";
  let statusLabel = "정상 운영";
  let reason = `${date} (${dayOfWeekLabel}) 기준 정상 운영이 확인되었습니다. (${place.operatingHoursText})`;

  // 1. Check regular closed weekday
  if (place.closedWeekdays.includes(weekday)) {
    status = "CLOSED";
    statusLabel = `${dayOfWeekLabel}요일 휴무`;
    reason = `${place.closedDaysText}에 해당하여 ${date} (${dayOfWeekLabel})에는 방문이 불가합니다.`;
  } else if (holidayName && !place.openOnPublicHoliday) {
    status = "CLOSED";
    statusLabel = "휴무일 충돌";
    reason = `KASI 공휴일(${holidayName}) 기준 휴무 대상 매장입니다.`;
  } else if (options?.isNightQuery) {
    if (place.closeHour >= 21) {
      status = "OPEN";
      statusLabel = "정상 운영";
      reason = place.nightOpeningNote
        ? `${place.nightOpeningNote} — ${date} (${dayOfWeekLabel}) 야간 방문 가능합니다.`
        : `${place.operatingHoursText} 기준 야간 이용이 가능합니다.`;
    } else {
      status = "CAUTION";
      statusLabel = "동선·시간 주의";
      reason =
        place.nightOpeningNote ??
        `동절기 운영 마감(${place.operatingHoursText})으로 야간 관람이 불가합니다.`;
    }
  } else if (timeVal !== undefined) {
    // 2. Check break time
    if (
      place.breakStart !== undefined &&
      place.breakEnd !== undefined &&
      timeVal >= place.breakStart - 0.35 &&
      timeVal < place.breakEnd
    ) {
      status = "CAUTION";
      statusLabel = "브레이크타임 주의";
      reason = `요청 시각(${timeStr})이 브레이크타임(${place.breakTimeText}) 또는 라스트오더 마감 구간과 겹칩니다.`;
    } else if (timeVal < place.openHour || timeVal >= place.closeHour - 0.5) {
      status = "CAUTION";
      statusLabel = "동선·시간 주의";
      reason = `요청 시각(${timeStr})이 운영 시간(${place.operatingHoursText}) 외이거나 입장 마감 직전입니다.`;
    }
  } else if (options?.isBreakTimeQuery && place.breakTimeText) {
    status = "CAUTION";
    statusLabel = "브레이크타임 주의";
    reason = `평일 브레이크타임(${place.breakTimeText})이 있어 점심 14:00 이전 또는 저녁 17:30 이후 방문이 필요합니다.`;
  }

  const alternatives: AlternativePlace[] = place.similarIds
    .map((id) => SEOUL_PLACES.find((p) => p.id === id))
    .filter((p): p is SeoulPlaceRecord => Boolean(p))
    .filter((alt) => !alt.closedWeekdays.includes(weekday))
    .slice(0, 2)
    .map((alt) => {
      const seg = estimateOdsayTransit(place, alt);
      return {
        id: alt.id,
        name: alt.name,
        category: alt.category,
        operatingHours: alt.operatingHoursText,
        closedDays: alt.closedDaysText,
        distanceNote: seg ? `${seg.mode} ${seg.durationMinutes}분 (${seg.distanceLabel})` : `${alt.district} 인접`,
        reason: `${date} (${dayOfWeekLabel}) 정상 운영 확인 · ${alt.closedDaysText}`,
        status: "OPEN",
      };
    });

  return {
    id: `${place.id}-${date}-${timeStr ?? "any"}`,
    placeName: place.name,
    category: place.category,
    district: place.district,
    address: place.address,
    queryDate: date,
    dayOfWeekLabel,
    queryTime: timeStr,
    status,
    statusLabel,
    operatingHours: place.operatingHoursText,
    breakTime: place.breakTimeText,
    lastOrder: place.lastOrderText,
    closedDays: place.closedDaysText,
    nightOpeningNote: place.nightOpeningNote,
    isPublicHoliday: Boolean(holidayName),
    publicHolidayName: holidayName,
    reason,
    verificationNotes: place.verificationNotes,
    sources,
    alternatives,
  };
}

export function buildDefaultJongnoItinerary(): ItineraryPlan {
  const date = "2026-12-14";
  const gbg = SEOUL_PLACES.find((p) => p.id === "gyeongbokgung")!;
  const cdg = SEOUL_PLACES.find((p) => p.id === "changdeokgung")!;
  const gkb = SEOUL_PLACES.find((p) => p.id === "gwanghwamun-gukbap")!;
  const cgc = SEOUL_PLACES.find((p) => p.id === "cheonggyecheon")!;
  const npm = SEOUL_PLACES.find((p) => p.id === "national-palace-museum")!;
  const jmy = SEOUL_PLACES.find((p) => p.id === "jongmyo")!;
  const bch = SEOUL_PLACES.find((p) => p.id === "bukchon-hanok")!;

  const stops: ItineraryStop[] = [
    {
      id: "stop-1",
      order: 1,
      startTime: "09:30",
      endTime: "11:30",
      placeName: gbg.name,
      category: gbg.category,
      district: gbg.district,
      status: "OPEN",
      statusLabel: "정상 운영",
      operatingHours: gbg.operatingHoursText,
      closedDays: gbg.closedDaysText,
      reason: "정기휴무(화요일) 비중복 · 월요일 09:00 정상 개장 확인",
      detailNote: "동절기 최종 입장 16:00, 오전 관람 동선 안정적",
      sources: ["Visit Seoul", "KASI 공휴일"],
      alternatives: [],
    },
    {
      id: "stop-2",
      order: 2,
      startTime: "12:00",
      endTime: "14:00",
      placeName: cdg.name,
      category: cdg.category,
      district: cdg.district,
      status: "CLOSED",
      statusLabel: "휴무일 충돌",
      operatingHours: cdg.operatingHoursText,
      closedDays: cdg.closedDaysText,
      reason: "2026.12.14 (월) 매주 월요일 정기휴무일로 입장 불가",
      detailNote: "Visit Seoul 공식 운영표 기준 창덕궁·후원 전체 휴관",
      transitFromPrev: estimateOdsayTransit(gbg, cdg),
      sources: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
      alternatives: evaluatePlaceDeterministic(cdg, date, "12:00").alternatives,
    },
    {
      id: "stop-3",
      order: 3,
      startTime: "14:40",
      endTime: "16:00",
      placeName: gkb.name,
      category: gkb.category,
      district: gkb.district,
      status: "CAUTION",
      statusLabel: "브레이크타임 주의",
      operatingHours: gkb.operatingHoursText,
      breakTime: gkb.breakTimeText,
      closedDays: gkb.closedDaysText,
      reason: "평일 브레이크타임(14:30 - 17:30) 및 라스트오더(14:00) 경과",
      detailNote: "14:40 도착 시 식사 불가 · 11:45~13:30 시간대 이동 또는 대체 식당 권장",
      transitFromPrev: estimateOdsayTransit(cdg, gkb),
      sources: ["Visit Seoul", "ODsay 경로"],
      alternatives: evaluatePlaceDeterministic(gkb, date, "14:40").alternatives,
    },
    {
      id: "stop-4",
      order: 4,
      startTime: "17:00",
      endTime: "19:00",
      placeName: cgc.name,
      category: cgc.category,
      district: cgc.district,
      status: "OPEN",
      statusLabel: "정상 운영",
      operatingHours: cgc.operatingHoursText,
      closedDays: cgc.closedDaysText,
      reason: "연중무휴 상시 개방 · 17:30 동절기 야간 조명 점등 확인",
      detailNote: "광화문 권역 도보 연계로 저녁 산책 일정 적합",
      transitFromPrev: estimateOdsayTransit(gkb, cgc),
      sources: ["Visit Seoul", "ODsay 경로"],
      alternatives: [],
    },
  ];

  // Proposal 1: 동선 최적화 (점심 앞당겨 브레이크타임 회피 + 도보 4분 국립고궁박물관 + 북촌 한옥마을)
  const proposal1Stops: ItineraryStop[] = [
    {
      ...stops[0],
      statusLabel: "검증 완료",
    },
    {
      id: "p1-stop-2",
      order: 2,
      startTime: "11:50",
      endTime: "13:10",
      placeName: gkb.name,
      category: gkb.category,
      district: gkb.district,
      status: "OPEN",
      statusLabel: "검증 완료",
      operatingHours: gkb.operatingHoursText,
      breakTime: gkb.breakTimeText,
      closedDays: gkb.closedDaysText,
      reason: "점심 영업 시간(11:30 - 14:00 라스트오더) 내 정상 식사 가능",
      detailNote: "브레이크타임(14:30) 전 여유 있게 식사 완료",
      transitFromPrev: estimateOdsayTransit(gbg, gkb),
      sources: ["Visit Seoul", "ODsay 경로"],
      alternatives: [],
    },
    {
      id: "p1-stop-3",
      order: 3,
      startTime: "13:30",
      endTime: "16:10",
      placeName: `${npm.name} · ${bch.name}`,
      category: "박물관 · 한옥 도보 연계",
      district: "종로구",
      status: "OPEN",
      statusLabel: "검증 완료",
      operatingHours: "10:00 - 18:00 (북촌 허용시간 10:00 - 17:00)",
      closedDays: "월요일 정상 운영",
      reason: "월요일 정상 개관 확인 · 창덕궁 휴무 대체 및 동선 18분 단축",
      detailNote: "실내 왕실 유물 전시(국립고궁박물관) + 북촌 허용시간 내 관람",
      transitFromPrev: estimateOdsayTransit(gkb, npm),
      sources: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
      alternatives: [],
    },
    {
      ...stops[3],
      id: "p1-stop-4",
      statusLabel: "검증 완료",
      transitFromPrev: estimateOdsayTransit(bch, cgc),
    },
  ];

  // Proposal 2: 유사 고궁 대체 (유네스코 세계유산 종묘로 창덕궁 대체 + 점심 시간 조정)
  const proposal2Stops: ItineraryStop[] = [
    {
      ...stops[0],
      statusLabel: "검증 완료",
    },
    {
      id: "p2-stop-2",
      order: 2,
      startTime: "11:50",
      endTime: "13:10",
      placeName: gkb.name,
      category: gkb.category,
      district: gkb.district,
      status: "OPEN",
      statusLabel: "검증 완료",
      operatingHours: gkb.operatingHoursText,
      breakTime: gkb.breakTimeText,
      closedDays: gkb.closedDaysText,
      reason: "브레이크타임 전 점심 시간대(11:50) 재배치로 정상 이용 가능",
      detailNote: "광화문 도보권 내 식사 후 종묘 이동",
      transitFromPrev: estimateOdsayTransit(gbg, gkb),
      sources: ["Visit Seoul", "ODsay 경로"],
      alternatives: [],
    },
    {
      id: "p2-stop-3",
      order: 3,
      startTime: "13:45",
      endTime: "15:45",
      placeName: jmy.name,
      category: jmy.category,
      district: jmy.district,
      status: "OPEN",
      statusLabel: "검증 완료",
      operatingHours: jmy.operatingHoursText,
      closedDays: jmy.closedDaysText,
      reason: "화요일 정기휴무로 월요일 정상 개방 · 창덕궁과 동일한 유네스코 세계유산",
      detailNote: "동절기 입장마감 16:30 전 여유 관람 가능",
      transitFromPrev: estimateOdsayTransit(gkb, jmy),
      sources: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
      alternatives: [],
    },
    {
      ...stops[3],
      id: "p2-stop-4",
      statusLabel: "검증 완료",
      transitFromPrev: estimateOdsayTransit(jmy, cgc),
    },
  ];

  const alternatives: ItineraryProposal[] = [
    {
      id: "proposal-route-opt",
      code: "추천 1",
      badgeLabel: "추천 1 · 동선 최적화",
      title: "브레이크타임 회피 + 광화문·북촌 도보 최단 동선",
      strategyTag: "동선 최적화",
      summary:
        "광화문 국밥을 11:50으로 앞당겨 브레이크타임을 해소하고, 월요일 휴무인 창덕궁 대신 월요일 정상 개방하는 국립고궁박물관·북촌 코스로 재구성했습니다.",
      totalTransitMinutes: 27,
      transitDeltaMinutes: -18,
      conflictsResolved: 2,
      changes: [
        {
          stopOrder: 2,
          originalLabel: "12:00 창덕궁 및 후원 (월요일 휴무)",
          updatedLabel: "11:50 광화문 국밥 (점심 정상 운영)",
          changeReason: "14:30 브레이크타임 충돌 해소를 위해 점심 일정 선배치",
        },
        {
          stopOrder: 3,
          originalLabel: "14:40 광화문 국밥 (브레이크타임)",
          updatedLabel: "13:30 국립고궁박물관 · 북촌 한옥마을",
          changeReason: "월요일 정상 운영지 대체 및 ODsay 기준 도보 이동 18분 단축",
        },
      ],
      stops: proposal1Stops,
    },
    {
      id: "proposal-palace-alt",
      code: "추천 2",
      badgeLabel: "추천 2 · 유사 고궁 대체",
      title: "유네스코 세계유산 종묘 대체 + 점심 시간 재배치",
      strategyTag: "유사 고궁 대체",
      summary:
        "조선 왕실 문화유산 테마를 유지하면서 월요일에 정상 개방하는 종묘(화요일 휴무)로 창덕궁을 대체하고, 점심 브레이크타임 충돌을 함께 해결했습니다.",
      totalTransitMinutes: 34,
      transitDeltaMinutes: -11,
      conflictsResolved: 2,
      changes: [
        {
          stopOrder: 2,
          originalLabel: "12:00 창덕궁 및 후원 (월요일 휴무)",
          updatedLabel: "11:50 광화문 국밥 (브레이크타임 회피)",
          changeReason: "라스트오더(14:00) 이전 정상 식사 보장",
        },
        {
          stopOrder: 3,
          originalLabel: "14:40 광화문 국밥 (브레이크타임)",
          updatedLabel: "13:45 종묘 (월요일 정상 개방)",
          changeReason: "창덕궁과 동일한 유네스코 세계유산으로 고궁 테마 유지",
        },
      ],
      stops: proposal2Stops,
    },
  ];

  return {
    id: "itin-jongno-20261214",
    title: "2026.12.14 (월) 서울 종로·광화문 코스",
    date,
    dayOfWeekLabel: "월",
    region: "종로 · 광화문",
    sourceLabel: "기본 코스",
    verifiedAt: "2026.12.12 05:10",
    conflictCount: 2,
    cautionCount: 1,
    closedCount: 1,
    stops,
    alternatives,
    appliedProposalId: null,
    originalStopsSnapshot: stops,
  };
}

export function buildSavedItineraries(): ItineraryPlan[] {
  const primary = buildDefaultJongnoItinerary();

  const dsg = SEOUL_PLACES.find((p) => p.id === "deoksugung")!;
  const mjn = SEOUL_PLACES.find((p) => p.id === "gwanghwamun-mijin")!;
  const ins = SEOUL_PLACES.find((p) => p.id === "insadong-ssamziegil")!;
  const nst = SEOUL_PLACES.find((p) => p.id === "n-seoul-tower")!;

  const tuesdayCourse: ItineraryPlan = {
    id: "itin-myeongdong-namsan-20261215",
    title: "2026.12.15 (화) 덕수궁·인사동·남산 야경 코스",
    date: "2026-12-15",
    dayOfWeekLabel: "화",
    region: "중구 · 용산",
    sourceLabel: "저장된 일정",
    verifiedAt: "2026.12.12 04:45",
    conflictCount: 0,
    cautionCount: 0,
    closedCount: 0,
    stops: [
      {
        id: "tue-1",
        order: 1,
        startTime: "10:30",
        endTime: "12:00",
        placeName: dsg.name,
        category: dsg.category,
        district: dsg.district,
        status: "OPEN",
        statusLabel: "검증 완료",
        operatingHours: dsg.operatingHoursText,
        closedDays: dsg.closedDaysText,
        reason: "화요일 정상 개방 (매주 월요일 휴무 비중복)",
        sources: ["Visit Seoul", "KASI 공휴일"],
        alternatives: [],
      },
      {
        id: "tue-2",
        order: 2,
        startTime: "12:20",
        endTime: "13:30",
        placeName: mjn.name,
        category: mjn.category,
        district: mjn.district,
        status: "OPEN",
        statusLabel: "검증 완료",
        operatingHours: mjn.operatingHoursText,
        closedDays: mjn.closedDaysText,
        reason: "브레이크타임 없음 · 상시 운영 확인",
        transitFromPrev: estimateOdsayTransit(dsg, mjn),
        sources: ["Visit Seoul", "ODsay 경로"],
        alternatives: [],
      },
      {
        id: "tue-3",
        order: 3,
        startTime: "14:00",
        endTime: "16:30",
        placeName: ins.name,
        category: ins.category,
        district: ins.district,
        status: "OPEN",
        statusLabel: "검증 완료",
        operatingHours: ins.operatingHoursText,
        closedDays: ins.closedDaysText,
        reason: "연중무휴 정상 운영 확인",
        transitFromPrev: estimateOdsayTransit(mjn, ins),
        sources: ["Visit Seoul", "ODsay 경로"],
        alternatives: [],
      },
      {
        id: "tue-4",
        order: 4,
        startTime: "18:00",
        endTime: "20:30",
        placeName: nst.name,
        category: nst.category,
        district: nst.district,
        status: "OPEN",
        statusLabel: "검증 완료",
        operatingHours: nst.operatingHoursText,
        closedDays: nst.closedDaysText,
        reason: "매일 22:30까지 전망대 야간 운영 확인",
        transitFromPrev: estimateOdsayTransit(ins, nst),
        sources: ["Visit Seoul", "ODsay 경로"],
        alternatives: [],
      },
    ],
    alternatives: [],
    appliedProposalId: null,
  };

  const gbg = SEOUL_PLACES.find((p) => p.id === "gyeongbokgung")!;
  const smh = SEOUL_PLACES.find((p) => p.id === "seoul-museum-of-history")!;
  const kkm = SEOUL_PLACES.find((p) => p.id === "kkangtong-mandu")!;
  const npm = SEOUL_PLACES.find((p) => p.id === "national-palace-museum")!;

  const wednesdayAltStops: ItineraryStop[] = [
    {
      id: "mon2-p1-1",
      order: 1,
      startTime: "10:00",
      endTime: "11:40",
      placeName: npm.name,
      category: npm.category,
      district: npm.district,
      status: "OPEN",
      statusLabel: "검증 완료",
      operatingHours: npm.operatingHoursText,
      closedDays: npm.closedDaysText,
      reason: "월요일 정상 개관 확인 · 서울역사박물관 휴관 대체",
      sources: ["Visit Seoul", "KASI 공휴일"],
      alternatives: [],
    },
    {
      id: "mon2-p1-2",
      order: 2,
      startTime: "12:00",
      endTime: "13:20",
      placeName: kkm.name,
      category: kkm.category,
      district: kkm.district,
      status: "OPEN",
      statusLabel: "검증 완료",
      operatingHours: kkm.operatingHoursText,
      breakTime: kkm.breakTimeText,
      closedDays: kkm.closedDaysText,
      reason: "브레이크타임(15:30) 이전 정상 식사 가능",
      transitFromPrev: estimateOdsayTransit(npm, kkm),
      sources: ["Visit Seoul", "ODsay 경로"],
      alternatives: [],
    },
    {
      id: "mon2-p1-3",
      order: 3,
      startTime: "13:50",
      endTime: "16:00",
      placeName: gbg.name,
      category: gbg.category,
      district: gbg.district,
      status: "OPEN",
      statusLabel: "검증 완료",
      operatingHours: gbg.operatingHoursText,
      closedDays: gbg.closedDaysText,
      reason: "월요일 정상 운영 확인 (입장마감 16:00 전 입장)",
      transitFromPrev: estimateOdsayTransit(kkm, gbg),
      sources: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
      alternatives: [],
    },
  ];

  const museumCourse: ItineraryPlan = {
    id: "itin-seochon-20261221",
    title: "2026.12.21 (월) 서촌·박물관 실내 투어",
    date: "2026-12-21",
    dayOfWeekLabel: "월",
    region: "서촌 · 안국",
    sourceLabel: "저장된 일정",
    verifiedAt: "2026.12.11 22:15",
    conflictCount: 1,
    cautionCount: 0,
    closedCount: 1,
    stops: [
      {
        id: "mon2-1",
        order: 1,
        startTime: "10:00",
        endTime: "11:40",
        placeName: smh.name,
        category: smh.category,
        district: smh.district,
        status: "CLOSED",
        statusLabel: "월요일 휴무",
        operatingHours: smh.operatingHoursText,
        closedDays: smh.closedDaysText,
        reason: "매주 월요일 정기휴관으로 입장 불가",
        sources: ["Visit Seoul", "KASI 공휴일"],
        alternatives: evaluatePlaceDeterministic(smh, "2026-12-21", "10:00").alternatives,
      },
      {
        id: "mon2-2",
        order: 2,
        startTime: "12:00",
        endTime: "13:20",
        placeName: kkm.name,
        category: kkm.category,
        district: kkm.district,
        status: "OPEN",
        statusLabel: "정상 운영",
        operatingHours: kkm.operatingHoursText,
        breakTime: kkm.breakTimeText,
        closedDays: kkm.closedDaysText,
        reason: "점심 정상 영업 시간 내 방문 가능",
        transitFromPrev: estimateOdsayTransit(smh, kkm),
        sources: ["Visit Seoul", "ODsay 경로"],
        alternatives: [],
      },
      {
        id: "mon2-3",
        order: 3,
        startTime: "13:50",
        endTime: "16:00",
        placeName: gbg.name,
        category: gbg.category,
        district: gbg.district,
        status: "OPEN",
        statusLabel: "정상 운영",
        operatingHours: gbg.operatingHoursText,
        closedDays: gbg.closedDaysText,
        reason: "화요일 휴무 비중복 · 월요일 정상 개방",
        transitFromPrev: estimateOdsayTransit(kkm, gbg),
        sources: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
        alternatives: [],
      },
    ],
    alternatives: [
      {
        id: "proposal-museum-replace",
        code: "추천 1",
        badgeLabel: "추천 1 · 동선 최적화",
        title: "국립고궁박물관(월요일 정상 개관) 대체 코스",
        strategyTag: "동선 최적화",
        summary:
          "월요일 정기휴관인 서울역사박물관을 연중무휴 국립고궁박물관으로 대체하여 동일 실내 전시 테마와 서촌 도보 동선을 유지했습니다.",
        totalTransitMinutes: 19,
        transitDeltaMinutes: -7,
        conflictsResolved: 1,
        changes: [
          {
            stopOrder: 1,
            originalLabel: "10:00 서울역사박물관 (월요일 휴관)",
            updatedLabel: "10:00 국립고궁박물관 (정상 개관)",
            changeReason: "월요일 정상 운영 실내 박물관 대체 및 경복궁 이동 단축",
          },
        ],
        stops: wednesdayAltStops,
      },
    ],
    appliedProposalId: null,
  };

  return [primary, tuesdayCourse, museumCourse];
}

export function buildInitialQueryHistory(): QueryConversationItem[] {
  const gbg = SEOUL_PLACES.find((p) => p.id === "gyeongbokgung")!;
  const cdg = SEOUL_PLACES.find((p) => p.id === "changdeokgung")!;
  const gkb = SEOUL_PLACES.find((p) => p.id === "gwanghwamun-gukbap")!;

  return [
    {
      id: "qh-1",
      createdAt: "05:08",
      query: "12월 14일 월요일 경복궁이랑 창덕궁 둘 다 열려 있나요?",
      targetDate: "2026-12-14",
      results: [
        evaluatePlaceDeterministic(gbg, "2026-12-14"),
        evaluatePlaceDeterministic(cdg, "2026-12-14"),
      ],
    },
    {
      id: "qh-2",
      createdAt: "04:55",
      query: "광화문 국밥 오후 2시 40분에 가면 식사할 수 있나요?",
      targetDate: "2026-12-14",
      targetTime: "14:40",
      results: [evaluatePlaceDeterministic(gkb, "2026-12-14", "14:40")],
    },
  ];
}
