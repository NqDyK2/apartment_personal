export type MeterKind = 'ELECTRIC' | 'WATER';

export interface OcrTextToken {
  text: string;
  confidence: number;
  /** Optional normalized vertical center [0..1] (0 = top, 1 = bottom) */
  yRatio?: number;
  /** Optional normalized box height [0..1] relative to image height */
  heightRatio?: number;
}

export interface MeterReadingParseOptions {
  meterType: MeterKind;
  previousIndex?: number | null;
}

export interface MeterReadingParseResult {
  recognizedIndex: number | null;
  confidence: number;
  rawText: string;
  candidates: number[];
}

const NOISE_KEYWORDS_RE =
  /(PDM|IEC|HM-|NO\.|NO:|PT\d|QN|PN:|BAR|CL:|IMP|KWH|HZ|220V|50HZ|40A|NAM|NĂM|SX|X0\.0001|0\.0001|°C|CÔNG TƠ|HONG|MINH|ZHEJIANG|TEPSUNG|TRUNG|QUỐC|M3|M³)/i;

const HYPHENATED_CODE_RE = /\d+\s*-\s*\d+/;
const YEARS_NOISE = new Set([2012, 2015, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);

interface ScoredCandidate {
  value: number;
  score: number;
  tokenConfidence: number;
}

function normalizeDigitLikeText(raw: string): string {
  const trimmed = raw.trim();
  const compact = trimmed.replace(/\s+/g, '');
  if (!compact) return '';

  const digitAndSepCount = (compact.match(/[0-9.,]/g) ?? []).length;
  if (digitAndSepCount / compact.length < 0.7) {
    return '';
  }

  return compact
    .replace(/[Oo]/g, '0')
    .replace(/[Il|]/g, '1')
    .replace(/S/g, '5')
    .replace(/B/g, '8');
}

function scorePositionAndSize(token: OcrTextToken): number {
  let bonus = 0;
  if (typeof token.yRatio === 'number' && token.yRatio >= 0.05 && token.yRatio <= 0.58) {
    bonus += 0.14;
  }
  if (typeof token.heightRatio === 'number' && token.heightRatio >= 0.04) {
    bonus += 0.16;
  }
  return bonus;
}

function scorePreviousIndexProximity(
  candidate: number,
  meterType: MeterKind,
  previousIndex?: number | null
): number {
  if (previousIndex === null || previousIndex === undefined || !Number.isInteger(previousIndex)) {
    return 0;
  }
  const diff = candidate - previousIndex;
  const typicalMaxJump = meterType === 'WATER' ? 120 : 1800;
  const extremeMaxJump = meterType === 'WATER' ? 600 : 12000;

  if (diff >= 0 && diff <= typicalMaxJump) {
    return 0.45;
  }
  if (diff < 0) {
    return -0.35;
  }
  if (diff > extremeMaxJump) {
    return -0.25;
  }
  return 0.05;
}

function extractCandidatesFromToken(
  token: OcrTextToken,
  options: MeterReadingParseOptions
): ScoredCandidate[] {
  const raw = token.text.trim();
  if (!raw || NOISE_KEYWORDS_RE.test(raw) || HYPHENATED_CODE_RE.test(raw)) {
    return [];
  }

  const normalized = normalizeDigitLikeText(raw);
  if (!normalized) {
    return [];
  }

  // Reject serial numbers with 9+ total digits even if punctuated (e.g. "0.2502011240.")
  const digitsOnly = normalized.replace(/[^0-9]/g, '');
  if (digitsOnly.length >= 9) {
    return [];
  }

  const baseScore = Math.max(0, Math.min(1, token.confidence)) + scorePositionAndSize(token);
  const results: ScoredCandidate[] = [];

  const pushCandidate = (value: number, extraBonus: number) => {
    if (!Number.isInteger(value) || value < 0 || value > 999_999) return;
    if (
      YEARS_NOISE.has(value) &&
      !normalized.startsWith('0') &&
      (options.previousIndex === null || options.previousIndex === undefined)
    ) {
      extraBonus -= 0.35;
    }
    const proximityBonus = scorePreviousIndexProximity(
      value,
      options.meterType,
      options.previousIndex
    );
    results.push({
      value,
      score: baseScore + extraBonus + proximityBonus,
      tokenConfidence: Math.max(0, Math.min(1, token.confidence)),
    });
  };

  // Case 1: Explicit decimal meter reading, e.g. "002901.6" (electric LCD) or "00118,120" (water)
  const decimalMatch = normalized.match(/^(\d{3,6})[.,](\d{1,3})$/);
  if (decimalMatch) {
    const intPart = decimalMatch[1]!;
    const hasLeadingZero = intPart.startsWith('0');
    pushCandidate(Number.parseInt(intPart, 10), 0.35 + (hasLeadingZero ? 0.15 : 0));
    return results;
  }

  // Case 2: Pure digit sequence
  if (!/^\d+$/.test(normalized)) {
    return [];
  }

  // Reject 9+ digit serial numbers (e.g. "2502011240")
  if (normalized.length >= 9) {
    return [];
  }

  const hasLeadingZero = normalized.startsWith('0');

  if (options.meterType === 'WATER') {
    // Vietnamese water meters (e.g. PDM 054-2012 / PT315): 5 black integer digits + 2..3 red decimal digits
    if (normalized.length === 7 || normalized.length === 8) {
      pushCandidate(Number.parseInt(normalized.slice(0, 5), 10), 0.34 + (hasLeadingZero ? 0.16 : 0));
      pushCandidate(Number.parseInt(normalized.slice(0, 4), 10), 0.08);
      return results;
    }
    if (normalized.length === 6 && hasLeadingZero) {
      pushCandidate(Number.parseInt(normalized.slice(0, 5), 10), 0.28);
      pushCandidate(Number.parseInt(normalized, 10), 0.12);
      return results;
    }
    // Mechanical water meters display 4-5 digits with leading zeros (e.g. "00072", "00118").
    // Never accept bare 1-3 digit tokens (e.g. "65" from the circular X0.0001 dial or "315" from PT315).
    if (normalized.length >= 4 && normalized.length <= 5) {
      pushCandidate(Number.parseInt(normalized, 10), hasLeadingZero ? 0.28 : 0.02);
    }
    return results;
  }

  // Electric 7-segment LCD (e.g. HM-666 "002901.6" or "001337.2" when OCR misses the decimal dot)
  if (normalized.length === 7) {
    if (hasLeadingZero) {
      pushCandidate(Number.parseInt(normalized.slice(0, 6), 10), 0.28);
      pushCandidate(Number.parseInt(normalized.slice(0, 5), 10), 0.12);
      return results;
    }
    // Handle 7-segment LCD shadow where leftmost "0" is read as "8" (e.g. "8013372" -> "001337")
    if (normalized.startsWith('80')) {
      const corrected = Number.parseInt(`0${normalized.slice(1, 6)}`, 10);
      pushCandidate(corrected, 0.28);
      pushCandidate(Number.parseInt(normalized.slice(0, 6), 10), 0.05);
      return results;
    }
  }

  // Standard 3..6 digit integer register (e.g. "01458", "002901")
  if (normalized.length >= 3 && normalized.length <= 6) {
    if (normalized.length === 6 && normalized.startsWith('80')) {
      pushCandidate(Number.parseInt(`0${normalized.slice(1)}`, 10), 0.24);
    }
    pushCandidate(Number.parseInt(normalized, 10), hasLeadingZero ? 0.24 : 0.05);
  }

  return results;
}

/**
 * Pure domain parser that filters meter-face noise (model codes, serial numbers, units)
 * and extracts the most likely integer meter reading from PaddleOCR text tokens.
 */
export function extractMeterReadingFromOcrTokens(
  tokens: OcrTextToken[],
  options: MeterReadingParseOptions
): MeterReadingParseResult {
  const rawText = tokens
    .map((t) => t.text.trim())
    .filter(Boolean)
    .join(' | ');

  if (tokens.length === 0) {
    return { recognizedIndex: null, confidence: 0, rawText: '', candidates: [] };
  }

  const bestByValue = new Map<number, ScoredCandidate>();
  for (const token of tokens) {
    for (const candidate of extractCandidatesFromToken(token, options)) {
      const existing = bestByValue.get(candidate.value);
      if (!existing || candidate.score > existing.score) {
        bestByValue.set(candidate.value, candidate);
      }
    }
  }

  const ranked = [...bestByValue.values()].sort((a, b) => b.score - a.score);
  const top = ranked[0];

  if (!top || top.score < 0.35) {
    return {
      recognizedIndex: null,
      confidence: 0,
      rawText,
      candidates: ranked.slice(0, 5).map((item) => item.value),
    };
  }

  return {
    recognizedIndex: top.value,
    confidence: Number(top.tokenConfidence.toFixed(3)),
    rawText,
    candidates: ranked.slice(0, 5).map((item) => item.value),
  };
}

/**
 * Extracts floor number (1..7) from a multi-meter panel header token (e.g. "T3", "Tầng 3", "F3").
 */
export function extractFloorNumberFromOcrTokens(tokens: OcrTextToken[]): number | null {
  for (const token of tokens) {
    const cleaned = token.text.trim();
    const match = cleaned.match(/^(?:T(?:ẦNG|ANG|ầng|ang)?|F)\s*([1-9])$/i);
    if (match) {
      const floor = Number.parseInt(match[1]!, 10);
      if (floor >= 1 && floor <= 9) {
        return floor;
      }
    }
  }
  return null;
}
