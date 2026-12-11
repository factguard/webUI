import type { ParsedStopInput } from "@/lib/types";
import { findPlaceByText } from "@/lib/mcp/seoul-facts";
import {
  getKstCurrentYear,
  getKstDateOffsetString,
  getKstTodayDateString,
  getKstWeekdayDateString,
} from "@/lib/kst-time";

export interface ParsedItineraryResult {
  title?: string;
  date: string; // YYYY-MM-DD
  stops: ParsedStopInput[];
  parserMode: "ai_llm" | "structured_ai_extractor";
  warnings: string[];
}

const ENGLISH_MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

/**
 * 하위 설명 줄 판별용 접두사 (경유지로 파싱하지 않고 직전 장소의 메모로 병합)
 */
const SUB_ITEM_PREFIX_REGEX =
  /^(activity|activities|tip|tips|focus|note|notes|detail|details|description|memo|highlight|highlights|transport|getting\s*there|how\s*to\s*get\s*there|budget|cost|admission|fee|hours|opening\s*hours|reminder|caution|warning|메모|참고|팁|활동|포인트|이동|주의)\s*[:：\-–—]\s*(.*)$/i;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function to24Hour(hourRaw: number, minuteRaw: number, meridiemRaw?: string): string {
  let hour = hourRaw;
  const minute = Number.isNaN(minuteRaw) ? 0 : minuteRaw;
  const meridiem = meridiemRaw?.toLowerCase().replace(/\./g, "").trim();

  if (meridiem === "pm" || meridiem === "오후") {
    if (hour < 12) hour += 12;
  } else if (meridiem === "am" || meridiem === "오전") {
    if (hour === 12) hour = 0;
  }

  hour = Math.max(0, Math.min(23, hour));
  const safeMin = Math.max(0, Math.min(59, minute));
  return `${pad2(hour)}:${pad2(safeMin)}`;
}

function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  const [h, m] = timeStr.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return "12:00";
  const total = Math.min(23 * 60 + 55, h * 60 + m + minutesToAdd);
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

/**
 * 마크다운 리스트 기호(*, -, •, >), 번호 매기기(1.), 볼드/이탤릭(** / __ / * / `)을 제거합니다.
 */
function stripMarkdownPrefixAndEmphasis(line: string): string {
  return line
    .trim()
    .replace(/^[\s>*•·\-–—]+(?=\s|$|\*\*|__|`|\d)/, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*\*/g, "")
    .replace(/__/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\*+\s*/, "")
    .replace(/\s*\*+$/, "")
    .trim();
}

function extractDateFromText(text: string): string | undefined {
  const kstYear = getKstCurrentYear();

  // 2026-12-14, 2026.12.14, 2026년 12월 14일
  const iso = text.match(/(20\d{2})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})\s*일?/);
  if (iso) {
    return `${iso[1]}-${pad2(Number(iso[2]))}-${pad2(Number(iso[3]))}`;
  }

  // English: December 14, 2026 / Dec 14, 2026 / Dec 14
  const engMonthFirst = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(20\d{2}))?\b/i
  );
  if (engMonthFirst) {
    const month = ENGLISH_MONTHS[engMonthFirst[1].toLowerCase()];
    const day = Number(engMonthFirst[2]);
    const year = engMonthFirst[3] ? Number(engMonthFirst[3]) : kstYear;
    if (month && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // English: 14 Dec 2026
  const engDayFirst = text.match(
    /\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s*(20\d{2})?\b/i
  );
  if (engDayFirst) {
    const day = Number(engDayFirst[1]);
    const month = ENGLISH_MONTHS[engDayFirst[2].toLowerCase()];
    const year = engDayFirst[3] ? Number(engDayFirst[3]) : kstYear;
    if (month && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  const monthDay = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (monthDay) {
    return `${kstYear}-${pad2(Number(monthDay[1]))}-${pad2(Number(monthDay[2]))}`;
  }

  if (/오늘|\btoday\b/i.test(text)) return getKstTodayDateString();
  if (/내일|\btomorrow\b/i.test(text)) return getKstDateOffsetString(1);
  if (/모레/.test(text)) return getKstDateOffsetString(2);
  if (/월요일|\bmonday\b/i.test(text)) return getKstWeekdayDateString(1);
  if (/화요일|\btuesday\b/i.test(text)) return getKstWeekdayDateString(2);
  if (/수요일|\bwednesday\b/i.test(text)) return getKstWeekdayDateString(3);
  if (/목요일|\bthursday\b/i.test(text)) return getKstWeekdayDateString(4);
  if (/금요일|\bfriday\b/i.test(text)) return getKstWeekdayDateString(5);
  if (/토요일|\bsaturday\b/i.test(text)) return getKstWeekdayDateString(6);
  if (/일요일|\bsunday\b/i.test(text)) return getKstWeekdayDateString(0);
  return undefined;
}

/**
 * 줄 선두(또는 마크다운 표 첫 셀)의 시간 토큰만 정확히 분리합니다.
 * 12시간제(AM/PM), 24시간제, 한국어 시간 및 시간 뒤 구분자(-, –, —, :, |)를 모두 제거해
 * 장소명에 시간이나 AM/PM이 절대 남지 않도록 처리합니다.
 */
function extractLeadingTime(cleanedLine: string): {
  startTime?: string;
  endTime?: string;
  rest: string;
} {
  // Handle markdown table row starting with | time | ...
  let work = cleanedLine.replace(/^\|\s*/, "").trim();

  // 1. 12h or 24h time RANGE at start of line:
  // e.g. "09:30 AM - 11:30 AM – Gyeongbokgung Palace", "9:30–11:30 AM: Place", "09:30 - 11:30 경복궁"
  const rangeRegex =
    /^(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)?\s*(?:-|~|–|—|\bto\b)\s*(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)?(?:\s*[-–—:|·~]+\s*|\s+|$)/i;
  const rangeMatch = work.match(rangeRegex);
  if (rangeMatch) {
    const startMeridiem = rangeMatch[3] || rangeMatch[6];
    const endMeridiem = rangeMatch[6] || rangeMatch[3];
    const startTime = to24Hour(
      Number(rangeMatch[1]),
      Number(rangeMatch[2]),
      startMeridiem
    );
    const endTime = to24Hour(
      Number(rangeMatch[4]),
      Number(rangeMatch[5]),
      endMeridiem
    );
    return {
      startTime,
      endTime,
      rest: work.slice(rangeMatch[0].length).trim(),
    };
  }

  // 2. Single 12h/24h HH:mm (with optional AM/PM) at start of line:
  // e.g. "09:30 AM – Gyeongbokgung Palace", "12:00 PM - Bukchon Hanok Village", "14:40 광화문 국밥"
  const singleColonRegex =
    /^(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)?(?:\s*[-–—:|·~]+\s*|\s+|$)/i;
  const singleColonMatch = work.match(singleColonRegex);
  if (singleColonMatch) {
    const startTime = to24Hour(
      Number(singleColonMatch[1]),
      Number(singleColonMatch[2]),
      singleColonMatch[3]
    );
    return {
      startTime,
      endTime: addMinutesToTime(startTime, 90),
      rest: work.slice(singleColonMatch[0].length).trim(),
    };
  }

  // 3. Hour-only AM/PM at start of line: e.g. "9 AM - 11 AM Gyeongbokgung", "12 PM – Lunch"
  const hourAmPmRange = work.match(
    /^(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)?\s*(?:-|~|–|—|\bto\b)\s*(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)(?:\s*[-–—:|·~]+\s*|\s+|$)/i
  );
  if (hourAmPmRange) {
    const startTime = to24Hour(
      Number(hourAmPmRange[1]),
      0,
      hourAmPmRange[2] || hourAmPmRange[4]
    );
    const endTime = to24Hour(Number(hourAmPmRange[3]), 0, hourAmPmRange[4]);
    return {
      startTime,
      endTime,
      rest: work.slice(hourAmPmRange[0].length).trim(),
    };
  }

  const singleHourAmPm = work.match(
    /^(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)(?:\s*[-–—:|·~]+\s*|\s+|$)/i
  );
  if (singleHourAmPm) {
    const startTime = to24Hour(Number(singleHourAmPm[1]), 0, singleHourAmPm[2]);
    return {
      startTime,
      endTime: addMinutesToTime(startTime, 90),
      rest: work.slice(singleHourAmPm[0].length).trim(),
    };
  }

  // 4. Korean time at start of line: e.g. "오전 9시 30분 - 11시 경복궁", "오후 2시 40분 광화문 국밥"
  const krRange = work.match(
    /^(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?\s*(?:-|~|–|—)\s*(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?(?:\s*[-–—:|·~]+\s*|\s+|$)/
  );
  if (krRange) {
    const startTime = to24Hour(
      Number(krRange[2]),
      krRange[3] ? Number(krRange[3]) : 0,
      krRange[1]
    );
    const endTime = to24Hour(
      Number(krRange[5]),
      krRange[6] ? Number(krRange[6]) : 0,
      krRange[4] || krRange[1]
    );
    return {
      startTime,
      endTime,
      rest: work.slice(krRange[0].length).trim(),
    };
  }

  const krSingle = work.match(
    /^(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?(?:\s*[-–—:|·~]+\s*|\s+|$)/
  );
  if (krSingle) {
    const startTime = to24Hour(
      Number(krSingle[2]),
      krSingle[3] ? Number(krSingle[3]) : 0,
      krSingle[1]
    );
    return {
      startTime,
      endTime: addMinutesToTime(startTime, 90),
      rest: work.slice(krSingle[0].length).trim(),
    };
  }

  return { rest: work };
}

function cleanPlaceAndMemo(rawSegment: string): {
  placeName: string;
  memo?: string;
} {
  let cleaned = stripMarkdownPrefixAndEmphasis(rawSegment)
    .replace(/^[-–—:|·~]+\s*/, "")
    .replace(/^(a\.?m\.?|p\.?m\.?)\b[\s\-–—:|·]*/i, "")
    .trim();

  if (!cleaned) return { placeName: "" };

  // Markdown table row split: Place | Memo
  if (cleaned.includes("|")) {
    const cells = cleaned
      .split("|")
      .map((c) => stripMarkdownPrefixAndEmphasis(c))
      .filter((c) => c.length > 0 && !/^-+$/.test(c));
    if (cells.length >= 2) {
      return {
        placeName: cells[0],
        memo: cells.slice(1).join(" · "),
      };
    }
    if (cells.length === 1) {
      cleaned = cells[0];
    }
  }

  // Extract trailing parenthetical memo: "Gyeongbokgung Palace (Morning tour)"
  let memo: string | undefined;
  const parenMatch = cleaned.match(/^(.+?)\s*\(([^)]{2,})\)\s*$/);
  if (parenMatch) {
    cleaned = parenMatch[1].trim();
    memo = parenMatch[2].trim();
  }

  // Extract explicit trailing memo separated by " : " or " — " or " – " or " - "
  // Keep full place names like "Lunch near Tongin Market or Seochon" untouched
  const sepMatch = cleaned.match(/^(.+?)\s+(?:—|–|-|:)\s+(.+)$/);
  if (sepMatch) {
    cleaned = sepMatch[1].trim();
    memo = memo ? `${sepMatch[2].trim()} · ${memo}` : sepMatch[2].trim();
  }

  // Strip trailing Korean helper verbs from single-line natural queries
  cleaned = cleaned
    .replace(
      /\s*(코스|일정|루트|동선)?\s*(검증해\s*줘|검증|확인해\s*줘|확인|부탁해|알려줘).*$/g,
      ""
    )
    .replace(/^[-–—:|·\s]+|[-–—:|·\s]+$/g, "")
    .trim();

  // Guard against bare AM/PM or stray punctuation ever becoming a place name
  if (/^(a\.?m\.?|p\.?m\.?|am|pm|activity|tip|focus|note)$/i.test(cleaned)) {
    return { placeName: "" };
  }

  return { placeName: cleaned, memo };
}

/**
 * 외부 AI API(GEMINI_API_KEY 또는 OPENAI_API_KEY)가 설정된 경우
 * 일정 텍스트에서 구조화된 JSON(date, title, stops[])만 엄격하게 추출합니다.
 */
async function tryExternalLlmItineraryParse(
  text: string,
  fallbackDate?: string
): Promise<ParsedItineraryResult | null> {
  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  if (!geminiKey && !openaiKey) return null;

  const systemPrompt = [
    "You are an itinerary parser for Seoul FactGuard.",
    "Extract ONLY the explicit schedule stops present in the user document into strict JSON.",
    "RULES:",
    "1. Convert 12-hour times (AM/PM) to 24-hour HH:mm. NEVER include AM, PM, or time tokens in placeName.",
    "2. Strip markdown symbols (**, *, -) from placeName.",
    "3. Lines starting with Activity:, Tip:, Focus:, Note:, or sub-descriptions are NOT separate stops; attach them to the previous stop's memo.",
    "4. Preserve the original placeName faithfully (e.g., 'Gyeongbokgung Palace', 'Bukchon Hanok Village', 'Lunch near Tongin Market or Seochon').",
    "5. NEVER invent places or guess opening hours.",
    'Return ONLY valid JSON: {"title": string | null, "date": "YYYY-MM-DD", "stops": [{"date": "YYYY-MM-DD", "startTime": "HH:mm", "endTime": "HH:mm", "placeName": string, "memo": string | null}]}',
    `If no date is mentioned, use "${fallbackDate || getKstTodayDateString()}".`,
  ].join(" ");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    let rawJsonText = "";

    if (openaiKey) {
      const model =
        process.env.OPENAI_PARSER_MODEL ||
        process.env.OPENAI_MODEL ||
        "gpt-6-luna";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: text.slice(0, 12000) },
          ],
        }),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      rawJsonText = data.choices?.[0]?.message?.content ?? "";
    } else if (geminiKey) {
      const model = process.env.GEMINI_PARSER_MODEL || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `${systemPrompt}\n\n[DOCUMENT]\n${text.slice(0, 12000)}`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              responseMimeType: "application/json",
            },
          }),
          signal: controller.signal,
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      rawJsonText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    }

    if (!rawJsonText) return null;
    const parsed = JSON.parse(rawJsonText) as {
      title?: string | null;
      date?: string;
      stops?: {
        date?: string;
        startTime?: string;
        endTime?: string;
        placeName?: string;
        memo?: string | null;
      }[];
    };

    if (!Array.isArray(parsed.stops)) return null;

    const resolvedDate =
      parsed.date && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
        ? parsed.date
        : fallbackDate || getKstTodayDateString();

    const stops: ParsedStopInput[] = parsed.stops
      .filter(
        (s) =>
          typeof s.placeName === "string" &&
          s.placeName.trim().length > 0 &&
          !/^(am|pm|activity|tip|focus|note)$/i.test(s.placeName.trim())
      )
      .map((s, idx) => {
        const defaultStarts = ["09:30", "12:00", "14:40", "17:00", "19:30"];
        const startTime =
          s.startTime && /^\d{1,2}:\d{2}$/.test(s.startTime)
            ? s.startTime
            : defaultStarts[idx] ?? "18:00";
        const endTime =
          s.endTime && /^\d{1,2}:\d{2}$/.test(s.endTime)
            ? s.endTime
            : addMinutesToTime(startTime, 90);
        return {
          date:
            s.date && /^\d{4}-\d{2}-\d{2}$/.test(s.date)
              ? s.date
              : resolvedDate,
          startTime,
          endTime,
          placeName: stripMarkdownPrefixAndEmphasis(s.placeName!),
          memo: s.memo?.trim() || undefined,
        };
      });

    return {
      title: parsed.title?.trim() || undefined,
      date: resolvedDate,
      stops,
      parserMode: "ai_llm",
      warnings: [],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function appendMemoToLastStop(stops: ParsedStopInput[], noteText: string) {
  if (stops.length === 0 || !noteText.trim()) return;
  const last = stops[stops.length - 1];
  last.memo = last.memo ? `${last.memo} · ${noteText.trim()}` : noteText.trim();
}

function parseItineraryStructuredDeterministic(
  text: string,
  fallbackDate?: string
): ParsedItineraryResult {
  const date = fallbackDate || extractDateFromText(text) || getKstTodayDateString();
  const warnings: string[] = [];

  // Extract optional title from top-level Markdown heading
  let title: string | undefined;
  const headingMatch = text.match(/^#{1,3}\s+(.+)$/m);
  if (headingMatch) {
    title = stripMarkdownPrefixAndEmphasis(headingMatch[1]);
  }

  // Split by lines first; only split arrow chains (-> / →) on lines that don't start with sub-item prefixes
  const rawLines = text
    .split(/\r?\n/)
    .flatMap((rawLine) => {
      const stripped = stripMarkdownPrefixAndEmphasis(rawLine);
      if (SUB_ITEM_PREFIX_REGEX.test(stripped)) {
        return [rawLine];
      }
      if (/->|→|▶|⇒/.test(rawLine)) {
        return rawLine.split(/->|→|▶|⇒/);
      }
      return [rawLine];
    })
    .filter((l) => l.trim().length > 0);

  const stops: ParsedStopInput[] = [];
  const defaultSlots: [string, string][] = [
    ["09:30", "11:30"],
    ["12:00", "14:00"],
    ["14:40", "16:00"],
    ["17:00", "19:00"],
    ["19:30", "21:00"],
  ];

  let activeDate = date;

  for (const rawLine of rawLines) {
    const indentLength = rawLine.length - rawLine.trimStart().length;
    const trimmed = rawLine.trim();

    // Skip markdown table divider or pure table header rows
    if (/^\|?[\s\-:|]+\|?$/.test(trimmed)) continue;
    if (
      /^\|?\s*(시간|방문\s*시간|time)\s*\|\s*(장소|방문지|place|location)/i.test(
        trimmed
      )
    ) {
      continue;
    }

    // Track section date changes on headings or explicit date lines
    if (/^#{1,4}\s/.test(trimmed)) {
      const headingDate = extractDateFromText(trimmed);
      if (headingDate) activeDate = headingDate;
      continue;
    }

    const cleanedLine = stripMarkdownPrefixAndEmphasis(trimmed);
    if (!cleanedLine) continue;

    // Explicit date metadata line (e.g. "Date: December 14, 2026" or "날짜: 2026-12-14")
    if (/^(date|day\s*\d+|날짜|일정\s*날짜)\s*[:：]/i.test(cleanedLine)) {
      const metaDate = extractDateFromText(cleanedLine);
      if (metaDate) activeDate = metaDate;
      continue;
    }

    // Rule 2: Filter description sub-items (Activity:, Tip:, Focus:, Note:, etc.)
    // Never create a separate stop — attach to previous stop's memo instead.
    const subItemMatch = cleanedLine.match(SUB_ITEM_PREFIX_REGEX);
    if (subItemMatch) {
      const label = subItemMatch[1];
      const detail = subItemMatch[2]?.trim();
      if (detail) {
        appendMemoToLastStop(stops, `${label}: ${detail}`);
      }
      continue;
    }

    // Rule 1: Extract leading time token (12h AM/PM, 24h, Korean) & dash/colon separator
    const { startTime, endTime, rest } = extractLeadingTime(cleanedLine);

    // If an indented bullet has NO leading timestamp, treat it as a sub-note of the previous stop
    if (!startTime && indentLength >= 2 && stops.length > 0) {
      appendMemoToLastStop(stops, cleanedLine);
      continue;
    }

    const { placeName, memo } = cleanPlaceAndMemo(rest);
    if (!placeName) continue;

    // Skip pure date labels mistakenly parsed as places
    if (/^\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2}/.test(placeName)) continue;

    // Accept the line as a stop if:
    // 1. It had a valid leading timestamp and extracted a clean place name, OR
    // 2. It is a non-indented line matching a known Seoul place (e.g. arrow-separated list without times)
    const knownPlace = findPlaceByText(placeName);
    const shouldInclude =
      (Boolean(startTime) && placeName.length >= 2 && placeName.length <= 80) ||
      (Boolean(knownPlace) && indentLength < 2 && placeName.length <= 50);

    if (!shouldInclude) continue;

    const slot = defaultSlots[stops.length] ?? ["18:00", "19:30"];
    const resolvedStart = startTime ?? slot[0];
    const resolvedEnd = endTime ?? slot[1];
    const lineDate = extractDateFromText(cleanedLine);

    // Rule 3: Preserve the verbatim parsed placeName (do NOT overwrite English original name!)
    stops.push({
      date: lineDate ?? activeDate,
      startTime: resolvedStart,
      endTime: resolvedEnd,
      placeName,
      memo,
    });
  }

  if (stops.length === 0) {
    warnings.push(
      "문서에서 시간 및 장소 정보가 포함된 경유지를 추출하지 못했습니다."
    );
  }

  return {
    title,
    date,
    stops,
    parserMode: "structured_ai_extractor",
    warnings,
  };
}

/**
 * 추출된 텍스트를 구조화된 여행 일정(stops[])으로 AI 파싱합니다.
 */
export async function parseItineraryWithAI(
  text: string,
  options?: { date?: string; title?: string }
): Promise<ParsedItineraryResult> {
  const inferredDate = options?.date || extractDateFromText(text);
  const llmResult = await tryExternalLlmItineraryParse(text, inferredDate);
  if (llmResult && llmResult.stops.length > 0) {
    return {
      ...llmResult,
      title: options?.title || llmResult.title,
      date: options?.date || inferredDate || llmResult.date,
    };
  }

  const structured = parseItineraryStructuredDeterministic(text, inferredDate);
  return {
    ...structured,
    title: options?.title || structured.title,
    date: options?.date || structured.date,
  };
}
