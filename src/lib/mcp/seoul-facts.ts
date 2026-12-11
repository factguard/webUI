import type {
  AlternativePlace,
  McpLang,
  McpSource,
  PlaceVerificationResult,
  TransitSegment,
  VerificationStatus,
} from "@/lib/types";
import { getKstTodayDateString } from "@/lib/kst-time";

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
export const ENGLISH_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export const KASI_PUBLIC_HOLIDAYS_2026_EN: Record<string, string> = {
  "2026-01-01": "New Year's Day",
  "2026-02-16": "Seollal Holiday",
  "2026-02-17": "Seollal (Lunar New Year)",
  "2026-02-18": "Seollal Holiday",
  "2026-03-01": "Independence Movement Day",
  "2026-03-02": "Substitute Holiday (Mar 1)",
  "2026-05-05": "Children's Day",
  "2026-05-24": "Buddha's Birthday",
  "2026-05-25": "Substitute Holiday (Buddha's Birthday)",
  "2026-06-06": "Memorial Day",
  "2026-08-15": "Liberation Day",
  "2026-08-17": "Substitute Holiday (Liberation Day)",
  "2026-09-24": "Chuseok Holiday",
  "2026-09-25": "Chuseok",
  "2026-09-26": "Chuseok Holiday",
  "2026-10-03": "National Foundation Day",
  "2026-10-05": "Substitute Holiday (Oct 3)",
  "2026-10-09": "Hangeul Day",
  "2026-12-25": "Christmas Day",
};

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

interface SeoulPlaceEnglishMeta {
  name: string;
  category: string;
  district: string;
  address: string;
  closedDays: string;
  operatingHours: string;
  breakTime?: string;
  lastOrder?: string;
  nightOpeningNote?: string;
  verificationNotes: string[];
}

const SEOUL_PLACE_EN_META: Record<string, SeoulPlaceEnglishMeta> = {
  gyeongbokgung: {
    name: "Gyeongbokgung Palace",
    category: "Royal Palace · Cultural Heritage",
    district: "Jongno-gu",
    address: "161 Sajik-ro, Jongno-gu, Seoul",
    closedDays: "Closed every Tuesday",
    operatingHours: "09:00 - 17:00 (Winter Nov-Feb, last entry 16:00)",
    lastOrder: "Last entry 16:00",
    nightOpeningNote: "Winter night viewing closed (seasonal spring/autumn reservation only)",
    verificationNotes: [
      "Closed every Tuesday; open on Mondays.",
      "Winter closing at 17:00 with last admission at 16:00.",
    ],
  },
  changdeokgung: {
    name: "Changdeokgung Palace & Secret Garden",
    category: "Royal Palace · UNESCO Heritage",
    district: "Jongno-gu",
    address: "99 Yulgok-ro, Jongno-gu, Seoul",
    closedDays: "Closed every Monday",
    operatingHours: "09:00 - 17:30 (Winter, last entry 16:30)",
    lastOrder: "Last entry 16:30",
    nightOpeningNote: "Moonlight Tour operates only during spring/autumn ticketed seasons",
    verificationNotes: [
      "Closed every Monday (both Palace and Secret Garden).",
      "Secret Garden requires separate timed reservation.",
    ],
  },
  deoksugung: {
    name: "Deoksugung Palace",
    category: "Royal Palace · Cultural Heritage",
    district: "Jung-gu",
    address: "99 Sejong-daero, Jung-gu, Seoul",
    closedDays: "Closed every Monday",
    operatingHours: "09:00 - 21:00 (Night opening Tue-Sun, last entry 20:00)",
    lastOrder: "Last entry 20:00",
    nightOpeningNote: "Open for night viewing until 21:00 (Tue-Sun, closed Mon)",
    verificationNotes: [
      "Closed every Monday; open until 21:00 Tue-Sun.",
    ],
  },
  changgyeonggung: {
    name: "Changgyeonggung Palace",
    category: "Royal Palace · Cultural Heritage",
    district: "Jongno-gu",
    address: "185 Changgyeonggung-ro, Jongno-gu, Seoul",
    closedDays: "Closed every Monday",
    operatingHours: "09:00 - 21:00 (Night opening, last entry 20:00)",
    lastOrder: "Last entry 20:00",
    nightOpeningNote: "Open for night viewing until 21:00 (Tue-Sun, closed Mon)",
    verificationNotes: ["Closed every Monday; open until 21:00 Tue-Sun."],
  },
  jongmyo: {
    name: "Jongmyo Shrine",
    category: "UNESCO Heritage · Royal Shrine",
    district: "Jongno-gu",
    address: "157 Jong-ro, Jongno-gu, Seoul",
    closedDays: "Closed every Tuesday",
    operatingHours: "09:00 - 17:30 (Winter, last entry 16:30)",
    lastOrder: "Last entry 16:30",
    nightOpeningNote: "No night opening",
    verificationNotes: [
      "Closed every Tuesday; open on Mondays (UNESCO World Heritage).",
    ],
  },
  "national-palace-museum": {
    name: "National Palace Museum of Korea",
    category: "Museum · Joseon Royal Heritage",
    district: "Jongno-gu",
    address: "12 Hyoja-ro, Jongno-gu, Seoul",
    closedDays: "Open year-round (closed Jan 1, Seollal, Chuseok)",
    operatingHours: "10:00 - 18:00 (Wed & Sat until 21:00, last entry 30 min prior)",
    lastOrder: "Last entry 17:30",
    nightOpeningNote: "Extended evening hours until 21:00 on Wed & Sat",
    verificationNotes: [
      "Open on Mondays; 4-minute walk west of Gyeongbokgung Palace.",
    ],
  },
  "gwanghwamun-gukbap": {
    name: "Gwanghwamun Gukbap",
    category: "Korean Cuisine · Michelin Bib Gourmand",
    district: "Jung-gu",
    address: "53 Sejong-daero 21-gil, Jung-gu, Seoul",
    closedDays: "Closed every Sunday",
    operatingHours: "11:30 - 21:30 (Break 14:30 - 17:30)",
    breakTime: "14:30 - 17:30 (Mon-Sat break time)",
    lastOrder: "Lunch 14:00 / Dinner 20:50",
    verificationNotes: [
      "Break time 14:30-17:30 with lunch last order at 14:00.",
    ],
  },
  "gwanghwamun-mijin": {
    name: "Gwanghwamun Mijin",
    category: "Korean Cuisine · Heritage Restaurant",
    district: "Jongno-gu",
    address: "19 Jong-ro, Jongno-gu, Seoul",
    closedDays: "Open year-round (except major holiday days)",
    operatingHours: "10:30 - 21:00 (No break time)",
    lastOrder: "Last order 20:30",
    verificationNotes: ["No afternoon break time; reliable for late lunch."],
  },
  tosokchon: {
    name: "Tosokchon Samgyetang",
    category: "Korean Cuisine · Seochon",
    district: "Jongno-gu",
    address: "5 Jahamun-ro 5-gil, Jongno-gu, Seoul",
    closedDays: "Open year-round",
    operatingHours: "10:00 - 22:00 (No break time)",
    lastOrder: "Last order 21:00",
    verificationNotes: ["7-minute walk from Gyeongbokgung; no break time."],
  },
  "bukchon-hanok": {
    name: "Bukchon Hanok Village",
    category: "Historic Village · Walking Course",
    district: "Jongno-gu",
    address: "37 Gyedong-gil area, Jongno-gu, Seoul",
    closedDays: "Open daily (tourist curfew enforced)",
    operatingHours: "10:00 - 17:00 (Red-zone tourist visiting hours)",
    verificationNotes: ["Tourist entry restricted outside 10:00-17:00."],
  },
  "insadong-ssamziegil": {
    name: "Insadong Street · Ssamziegil",
    category: "Cultural Complex · Traditional Street",
    district: "Jongno-gu",
    address: "44 Insadong-gil, Jongno-gu, Seoul",
    closedDays: "Open year-round (except Seollal & Chuseok day)",
    operatingHours: "10:30 - 20:30",
    verificationNotes: ["Open on Mondays; walkable from Jongmyo and Cheonggyecheon."],
  },
  cheonggyecheon: {
    name: "Cheonggyecheon Stream · Gwanghwamun Square",
    category: "Urban Plaza · Night Walk",
    district: "Jung-gu · Jongno-gu",
    address: "175 Sejong-daero to 1 Cheonggyecheon-ro, Seoul",
    closedDays: "Open 24/7 year-round",
    operatingHours: "Open 24 hours (Winter lighting 17:30 - 22:00)",
    nightOpeningNote: "Evening illumination runs from 17:30 in winter",
    verificationNotes: ["Open year-round except during severe weather advisories."],
  },
  "seoul-museum-of-history": {
    name: "Seoul Museum of History",
    category: "Museum · Municipal Cultural Facility",
    district: "Jongno-gu",
    address: "55 Saemunan-ro, Jongno-gu, Seoul",
    closedDays: "Closed every Monday",
    operatingHours: "09:00 - 18:00 (Fri until 21:00)",
    verificationNotes: ["Closed every Monday; National Palace Museum is open on Mondays."],
  },
  "n-seoul-tower": {
    name: "N Seoul Tower Observatory",
    category: "Observatory · Night View",
    district: "Yongsan-gu",
    address: "105 Namsangongwon-gil, Yongsan-gu, Seoul",
    closedDays: "Open year-round",
    operatingHours: "10:00 - 22:30 (Fri-Sat until 23:00, last entry 30 min prior)",
    lastOrder: "Last entry 22:00",
    nightOpeningNote: "Night observatory open daily until 22:30",
    verificationNotes: ["Open daily for evening and night visits."],
  },
  "kkangtong-mandu": {
    name: "Anguk Kkangtong Mandu",
    category: "Korean Cuisine · Michelin Bib Gourmand",
    district: "Jongno-gu",
    address: "5-6 Bukchon-ro 2-gil, Jongno-gu, Seoul",
    closedDays: "Closed every Sunday",
    operatingHours: "11:30 - 21:00 (Break 15:30 - 17:00)",
    breakTime: "15:30 - 17:00 (Weekday break time)",
    lastOrder: "Lunch 15:00 / Dinner 20:20",
    verificationNotes: ["Weekday break time 15:30-17:00; 3-minute walk from Anguk Station Exit 2."],
  },
};

export function getLocalizedPlaceMeta(
  place: SeoulPlaceRecord,
  lang: McpLang = "ko"
) {
  if (lang === "en") {
    const en = SEOUL_PLACE_EN_META[place.id];
    if (en) return en;
  }
  return {
    name: place.name,
    category: place.category,
    district: place.district,
    address: place.address,
    closedDays: place.closedDaysText,
    operatingHours: place.operatingHoursText,
    breakTime: place.breakTimeText,
    lastOrder: place.lastOrderText,
    nightOpeningNote: place.nightOpeningNote,
    verificationNotes: place.verificationNotes,
  };
}

export function parseDateInfo(
  dateStr?: string,
  lang: McpLang = "ko"
): {
  date: string;
  weekday: number;
  dayOfWeekLabel: string;
  holidayName?: string;
} {
  const safeDate =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr
      : getKstTodayDateString();
  const [y, m, d] = safeDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = dt.getUTCDay();
  const dayOfWeekLabel =
    lang === "en" ? ENGLISH_WEEKDAYS[weekday] : KOREAN_WEEKDAYS[weekday];
  const holidayName =
    lang === "en"
      ? KASI_PUBLIC_HOLIDAYS_2026_EN[safeDate]
      : KASI_PUBLIC_HOLIDAYS_2026[safeDate];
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
  to: SeoulPlaceRecord | undefined,
  lang: McpLang = "ko"
): TransitSegment | undefined {
  if (!from || !to || from.id === to.id) return undefined;
  const fromMeta = getLocalizedPlaceMeta(from, lang);
  const toMeta = getLocalizedPlaceMeta(to, lang);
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
      mode: lang === "en" ? "Walk" : "도보",
      durationMinutes: minutes,
      distanceLabel: meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`,
      routeSummary:
        lang === "en"
          ? `${fromMeta.name} -> ${toMeta.name} Walk ${minutes} min`
          : `${fromMeta.name} -> ${toMeta.name} 도보 ${minutes}분`,
      source: "ODsay 경로",
    };
  }
  const minutes = Math.max(12, Math.round(walkKm * 5.2 + 6));
  const isSubway = walkKm > 2.5;
  return {
    mode: lang === "en" ? (isSubway ? "Subway" : "Bus") : isSubway ? "지하철" : "버스",
    durationMinutes: minutes,
    distanceLabel: `${walkKm.toFixed(1)}km`,
    routeSummary:
      lang === "en"
        ? isSubway
          ? `Subway approx. ${minutes} min`
          : `City bus approx. ${minutes} min`
        : isSubway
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
  options?: { isNightQuery?: boolean; isBreakTimeQuery?: boolean; lang?: McpLang }
): PlaceVerificationResult {
  const lang: McpLang = options?.lang ?? "ko";
  const isEn = lang === "en";
  const meta = getLocalizedPlaceMeta(place, lang);
  const { date, weekday, dayOfWeekLabel, holidayName } = parseDateInfo(
    dateStr,
    lang
  );
  const timeVal = parseTimeToDecimal(timeStr);
  const sources: McpSource[] = ["Visit Seoul", "KASI 공휴일"];

  let status: VerificationStatus = "OPEN";
  let statusLabel = isEn ? "Open" : "정상 운영";
  let reason = isEn
    ? `Confirmed open on ${date} (${dayOfWeekLabel}). (${meta.operatingHours})`
    : `${date} (${dayOfWeekLabel}) 기준 정상 운영이 확인되었습니다. (${meta.operatingHours})`;

  // 1. Check regular closed weekday
  if (place.closedWeekdays.includes(weekday)) {
    status = "CLOSED";
    statusLabel = isEn ? `Closed (${dayOfWeekLabel})` : `${dayOfWeekLabel}요일 휴무`;
    reason = isEn
      ? `${meta.closedDays} — closed on ${date} (${dayOfWeekLabel}).`
      : `${meta.closedDays}에 해당하여 ${date} (${dayOfWeekLabel})에는 방문이 불가합니다.`;
  } else if (holidayName && !place.openOnPublicHoliday) {
    status = "CLOSED";
    statusLabel = isEn ? "Holiday Closure" : "휴무일 충돌";
    reason = isEn
      ? `Closed on public holiday (${holidayName}) per KASI calendar.`
      : `KASI 공휴일(${holidayName}) 기준 휴무 대상 매장입니다.`;
  } else if (options?.isNightQuery) {
    if (place.closeHour >= 21) {
      status = "OPEN";
      statusLabel = isEn ? "Open" : "정상 운영";
      reason = meta.nightOpeningNote
        ? isEn
          ? `${meta.nightOpeningNote} — evening visit available on ${date} (${dayOfWeekLabel}).`
          : `${meta.nightOpeningNote} — ${date} (${dayOfWeekLabel}) 야간 방문 가능합니다.`
        : isEn
        ? `Evening visit available (${meta.operatingHours}).`
        : `${meta.operatingHours} 기준 야간 이용이 가능합니다.`;
    } else {
      status = "CAUTION";
      statusLabel = isEn ? "Hours Caution" : "동선·시간 주의";
      reason =
        meta.nightOpeningNote ??
        (isEn
          ? `Night viewing unavailable due to closing hours (${meta.operatingHours}).`
          : `동절기 운영 마감(${meta.operatingHours})으로 야간 관람이 불가합니다.`);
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
      statusLabel = isEn ? "Break Time Caution" : "브레이크타임 주의";
      reason = isEn
        ? `Requested time (${timeStr}) overlaps with break time (${meta.breakTime}) or last order cutoff.`
        : `요청 시각(${timeStr})이 브레이크타임(${meta.breakTime}) 또는 라스트오더 마감 구간과 겹칩니다.`;
    } else if (timeVal < place.openHour || timeVal >= place.closeHour - 0.5) {
      status = "CAUTION";
      statusLabel = isEn ? "Hours Caution" : "동선·시간 주의";
      reason = isEn
        ? `Requested time (${timeStr}) is outside operating hours (${meta.operatingHours}) or close to last admission.`
        : `요청 시각(${timeStr})이 운영 시간(${meta.operatingHours}) 외이거나 입장 마감 직전입니다.`;
    }
  } else if (options?.isBreakTimeQuery && meta.breakTime) {
    status = "CAUTION";
    statusLabel = isEn ? "Break Time Caution" : "브레이크타임 주의";
    reason = isEn
      ? `Break time applies (${meta.breakTime}); plan to visit before lunch last order or after break time.`
      : `평일 브레이크타임(${meta.breakTime})이 있어 점심 14:00 이전 또는 저녁 17:30 이후 방문이 필요합니다.`;
  }

  const alternatives: AlternativePlace[] = place.similarIds
    .map((id) => SEOUL_PLACES.find((p) => p.id === id))
    .filter((p): p is SeoulPlaceRecord => Boolean(p))
    .filter((alt) => !alt.closedWeekdays.includes(weekday))
    .slice(0, 2)
    .map((alt) => {
      const altMeta = getLocalizedPlaceMeta(alt, lang);
      const seg = estimateOdsayTransit(place, alt, lang);
      return {
        id: alt.id,
        name: altMeta.name,
        category: altMeta.category,
        operatingHours: altMeta.operatingHours,
        closedDays: altMeta.closedDays,
        distanceNote: seg
          ? isEn
            ? `${seg.mode} ${seg.durationMinutes} min (${seg.distanceLabel})`
            : `${seg.mode} ${seg.durationMinutes}분 (${seg.distanceLabel})`
          : isEn
          ? `Near ${altMeta.district}`
          : `${altMeta.district} 인접`,
        reason: isEn
          ? `Open on ${date} (${dayOfWeekLabel}) · ${altMeta.closedDays}`
          : `${date} (${dayOfWeekLabel}) 정상 운영 확인 · ${altMeta.closedDays}`,
        status: "OPEN",
      };
    });

  return {
    id: `${place.id}-${date}-${timeStr ?? "any"}`,
    placeName: meta.name,
    category: meta.category,
    district: meta.district,
    address: meta.address,
    queryDate: date,
    dayOfWeekLabel,
    queryTime: timeStr,
    status,
    statusLabel,
    operatingHours: meta.operatingHours,
    breakTime: meta.breakTime,
    lastOrder: meta.lastOrder,
    closedDays: meta.closedDays,
    nightOpeningNote: meta.nightOpeningNote,
    isPublicHoliday: Boolean(holidayName),
    publicHolidayName: holidayName,
    reason,
    verificationNotes: meta.verificationNotes,
    sources,
    alternatives,
    lang,
  };
}
