const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toKstShiftedDate(date: Date = new Date()): Date {
  return new Date(date.getTime() + KST_OFFSET_MS);
}

export interface KstDateParts {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  weekday: number; // 0 = Sun ... 6 = Sat
}

/**
 * 실행 환경(Cloudflare Workers UTC, 브라우저 로컬 타임존 등)과 무관하게
 * 항상 한국 표준시(KST, UTC+9) 기준의 날짜·시각 요소를 반환합니다.
 */
export function getKstDateParts(date: Date = new Date()): KstDateParts {
  const kst = toKstShiftedDate(date);
  return {
    year: kst.getUTCFullYear(),
    month: kst.getUTCMonth() + 1,
    day: kst.getUTCDate(),
    hours: kst.getUTCHours(),
    minutes: kst.getUTCMinutes(),
    weekday: kst.getUTCDay(),
  };
}

/** KST 기준 현재 연도 (예: 2026) */
export function getKstCurrentYear(date: Date = new Date()): number {
  return getKstDateParts(date).year;
}

/** KST 기준 오늘 날짜 문자열 (YYYY-MM-DD) */
export function getKstTodayDateString(date: Date = new Date()): string {
  const { year, month, day } = getKstDateParts(date);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** KST 기준 오늘로부터 daysOffset일 뒤(또는 앞) 날짜 문자열 (YYYY-MM-DD) */
export function getKstDateOffsetString(
  daysOffset: number,
  date: Date = new Date()
): string {
  const shifted = new Date(
    date.getTime() + KST_OFFSET_MS + daysOffset * 24 * 60 * 60 * 1000
  );
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(
    shifted.getUTCDate()
  )}`;
}

/**
 * KST 기준 오늘 또는 가장 가까운 다가오는 특정 요일의 날짜(YYYY-MM-DD)를 반환합니다.
 * @param targetWeekday 0 = 일, 1 = 월, ..., 6 = 토
 */
export function getKstWeekdayDateString(
  targetWeekday: number,
  date: Date = new Date()
): string {
  const { weekday } = getKstDateParts(date);
  const diff = (targetWeekday - weekday + 7) % 7;
  return getKstDateOffsetString(diff, date);
}

/** KST 기준 짧은 일시 문자열 (예: "2026.12.12 07:15 KST") */
export function formatKstNowShort(date: Date = new Date()): string {
  const { year, month, day, hours, minutes } = getKstDateParts(date);
  return `${year}.${pad2(month)}.${pad2(day)} ${pad2(hours)}:${pad2(minutes)} KST`;
}

/** KST 기준 시각 문자열 (예: "07:15 KST") */
export function formatKstTimeShort(date: Date = new Date()): string {
  const { hours, minutes } = getKstDateParts(date);
  return `${pad2(hours)}:${pad2(minutes)} KST`;
}
