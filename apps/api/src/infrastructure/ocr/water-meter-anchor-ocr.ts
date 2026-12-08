import sharp from 'sharp';
import {
  extractMeterReadingFromOcrTokens,
  type MeterReadingParseResult,
  type OcrTextToken,
} from '../../domain/services/meter-ocr-parser';

export interface PaddleRecognitionItem {
  text: string;
  confidence: number;
  box?: { x: number; y: number; width: number; height: number };
}

export interface PaddleServiceInstance {
  initialize(): Promise<void>;
  recognize(
    image: ArrayBuffer,
    options: { flatten: true }
  ): Promise<{ results: PaddleRecognitionItem[]; text: string; confidence: number }>;
  destroy(): Promise<void>;
}

const ANCHOR_TEXT_RE = /(PDM|054|2012)/i;
const COARSE_ANGLES = [0, -10, 10, -20, 20, -30, 30, -45, 45, -60, 60, 90, -90];

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

interface AnchorMatch {
  angle: number;
  box: { x: number; y: number; width: number; height: number };
  imgW: number;
  imgH: number;
  data: Buffer;
  aspect: number;
  score: number;
}

async function findAnchorAtAngle(
  filePath: string,
  angle: number,
  fastDetector: PaddleServiceInstance
): Promise<AnchorMatch | null> {
  let pipe = sharp(filePath).rotate();
  if (angle !== 0) {
    pipe = pipe.rotate(angle, { background: { r: 255, g: 255, b: 255, alpha: 1 } });
  }
  const { data, info } = await pipe
    .resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 92 })
    .toBuffer({ resolveWithObject: true });

  const out = await fastDetector.recognize(toArrayBuffer(data), { flatten: true });
  let best: AnchorMatch | null = null;
  for (const item of out.results) {
    if (
      ANCHOR_TEXT_RE.test(item.text) &&
      item.box &&
      item.box.width > item.box.height * 2.0
    ) {
      const aspect = item.box.width / item.box.height;
      const score = aspect * item.confidence;
      if (!best || score > best.score) {
        best = {
          angle,
          box: item.box,
          imgW: info.width,
          imgH: info.height,
          data,
          aspect,
          score,
        };
      }
    }
  }
  return best;
}

async function readRegisterBelowAnchor(
  anchor: AnchorMatch,
  waterRecognizer: PaddleServiceInstance,
  previousIndex?: number | null
): Promise<MeterReadingParseResult | null> {
  const { box, imgW, imgH, data } = anchor;
  const w = box.width;
  const cropLeft = Math.max(0, Math.round(box.x - w * 0.24));
  const cropTop = Math.max(0, Math.round(box.y + w * 0.14));
  const cropWidth = Math.min(imgW - cropLeft, Math.round(w * 1.48));
  const cropHeight = Math.min(imgH - cropTop, Math.round(w * 0.36));

  if (cropWidth < 20 || cropHeight < 10) return null;

  const cropBuf = await sharp(data)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .resize({ height: 120 })
    .normalize()
    .sharpen()
    .extend({
      top: 24,
      bottom: 24,
      left: 24,
      right: 24,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .jpeg({ quality: 95 })
    .toBuffer();

  const out = await waterRecognizer.recognize(toArrayBuffer(cropBuf), { flatten: true });
  const tokens: OcrTextToken[] = out.results.map((r) => ({
    text: r.text,
    confidence: r.confidence,
  }));
  const parsed = extractMeterReadingFromOcrTokens(tokens, {
    meterType: 'WATER',
    previousIndex,
  });
  return parsed.recognizedIndex !== null ? parsed : null;
}

/**
 * Specialized water-meter OCR pipeline for Vietnamese mechanical water meters (PDM 054-2012 / PT315).
 * 1. Uses fast V6_TINY across rotation angles to locate the printed "PDM 054-2012" anchor and
 *    find the exact horizontal tilt angle (maximizing anchor box width/height aspect ratio).
 * 2. Crops the exact rolling-drum digit strip directly below the anchor using invariant width ratios.
 * 3. Runs V5_MOBILE on the zoomed, sharpened register strip for high accuracy at any tilt angle.
 */
export async function scanWaterMeterViaAnchor(
  filePath: string,
  fastDetector: PaddleServiceInstance,
  waterRecognizer: PaddleServiceInstance,
  previousIndex?: number | null
): Promise<MeterReadingParseResult | null> {
  let bestAnchor: AnchorMatch | null = null;

  for (const angle of COARSE_ANGLES) {
    const match = await findAnchorAtAngle(filePath, angle, fastDetector);
    if (match && (!bestAnchor || match.score > bestAnchor.score)) {
      bestAnchor = match;
    }
    if (bestAnchor && bestAnchor.aspect >= 4.8) {
      break;
    }
  }

  if (!bestAnchor) {
    return null;
  }

  const fineAngles = [bestAnchor.angle, bestAnchor.angle - 5, bestAnchor.angle + 5];
  for (const ang of fineAngles) {
    const anchor =
      ang === bestAnchor.angle
        ? bestAnchor
        : await findAnchorAtAngle(filePath, ang, fastDetector);
    if (!anchor) continue;
    const parsed = await readRegisterBelowAnchor(anchor, waterRecognizer, previousIndex);
    if (parsed) {
      return parsed;
    }
  }

  return null;
}
