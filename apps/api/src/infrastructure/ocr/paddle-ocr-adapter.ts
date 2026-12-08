import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import type { MeterKind, OcrScanResult } from '@motel/shared';
import type {
  ElectricPanelRawScanResult,
  ElectricPanelRawSlot,
  ElectricPanelScanInput,
  MeterOcrPort,
  MeterOcrScanOptions,
} from '../../application/ports/billing-ports';
import {
  extractFloorNumberFromOcrTokens,
  extractMeterReadingFromOcrTokens,
  type OcrTextToken,
} from '../../domain/services/meter-ocr-parser';
import {
  scanWaterMeterViaAnchor,
  type PaddleRecognitionItem,
  type PaddleServiceInstance,
} from './water-meter-anchor-ocr';

const electricServicePromiseRef: { current: Promise<PaddleServiceInstance> | null } = {
  current: null,
};
const waterServicePromiseRef: { current: Promise<PaddleServiceInstance> | null } = {
  current: null,
};

async function getOcrService(meterType: MeterKind): Promise<PaddleServiceInstance> {
  const ref = meterType === 'WATER' ? waterServicePromiseRef : electricServicePromiseRef;
  if (!ref.current) {
    ref.current = (async () => {
      const mod = await import('ppu-paddle-ocr');
      const service =
        meterType === 'WATER'
          ? new mod.PaddleOcrService({ model: mod.V5_MOBILE_MODEL })
          : new mod.PaddleOcrService();
      await service.initialize();
      return service as unknown as PaddleServiceInstance;
    })().catch((err) => {
      ref.current = null;
      throw err;
    });
  }
  return ref.current;
}

function bufferToArrayBuffer(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

function toOcrTokens(items: PaddleRecognitionItem[], imageHeight: number): OcrTextToken[] {
  return items.map((item) => ({
    text: item.text,
    confidence: item.confidence,
    yRatio:
      item.box && imageHeight > 0 ? (item.box.y + item.box.height / 2) / imageHeight : undefined,
    heightRatio: item.box && imageHeight > 0 ? item.box.height / imageHeight : undefined,
  }));
}

async function preprocessMeterImage(
  filePath: string,
  angle: number,
  isWater: boolean
): Promise<{ arrayBuffer: ArrayBuffer; width: number; height: number }> {
  let pipeline = sharp(filePath).rotate();
  if (angle !== 0) {
    pipeline = pipeline.rotate(angle, { background: { r: 255, g: 255, b: 255, alpha: 1 } });
  }
  pipeline = pipeline.resize({
    width: 1280,
    height: 1280,
    fit: 'inside',
    withoutEnlargement: true,
  });
  if (isWater) {
    pipeline = pipeline.normalize().sharpen();
  }
  const { data, info } = await pipeline.jpeg({ quality: 92 }).toBuffer({ resolveWithObject: true });
  return { arrayBuffer: bufferToArrayBuffer(data), width: info.width, height: info.height };
}

/**
 * Production PaddleOCR ONNX Adapter behind MeterOcrPort.
 * - Uses PP-OCRv6_tiny for 7-segment electric LCDs and PP-OCRv5_mobile + wide tilt sweep
 *   for tilted mechanical water meters.
 * - Supports 3-meter floor electric panel batch scanning (auto-detecting floor header T1..T7
 *   and cropping each individual meter photo for clean OCR & tenant privacy).
 */
export class PaddleOcrAdapter implements MeterOcrPort {
  async scanMeterImage(
    filePath: string,
    options?: MeterOcrScanOptions
  ): Promise<OcrScanResult> {
    const startedAt = Date.now();
    const meterType: MeterKind = options?.meterType ?? 'ELECTRIC';

    if (process.env.OCR_ENGINE === 'manual' || !fs.existsSync(filePath)) {
      return {
        recognizedIndex: null,
        rawText: '',
        confidence: 0,
        engine: 'paddleocr-manual-confirm',
        candidates: [],
        processingMs: Date.now() - startedAt,
        note: 'Ảnh đồng hồ đã lưu thành công. Vui lòng đối chiếu ảnh và nhập/xác nhận chỉ số mới.',
      };
    }

    try {
      const service = await getOcrService(meterType);

      // For mechanical water meters, first try PDM 054-2012 anchor-guided tilt correction & tight crop
      if (meterType === 'WATER') {
        const fastDetector = await getOcrService('ELECTRIC');
        const anchorParsed = await scanWaterMeterViaAnchor(
          filePath,
          fastDetector,
          service,
          options?.previousIndex
        );
        if (anchorParsed && anchorParsed.recognizedIndex !== null) {
          return {
            recognizedIndex: anchorParsed.recognizedIndex,
            rawText: anchorParsed.rawText,
            confidence: anchorParsed.confidence,
            engine: 'paddleocr-onnx-v5-anchor',
            candidates: anchorParsed.candidates,
            processingMs: Date.now() - startedAt,
          };
        }
      }

      // Fallback full-frame scan (for electric meters or non-PDM water meter models)
      const anglesToTry =
        meterType === 'WATER' ? [0, -20, 20, -40, 40] : [0, -15, 15];

      let bestParsed = {
        recognizedIndex: null as number | null,
        confidence: 0,
        rawText: '',
        candidates: [] as number[],
      };

      for (const angle of anglesToTry) {
        const { arrayBuffer, height } = await preprocessMeterImage(
          filePath,
          angle,
          meterType === 'WATER'
        );
        const ocrOut = await service.recognize(arrayBuffer, { flatten: true });
        const tokens = toOcrTokens(ocrOut.results, height);

        const parsed = extractMeterReadingFromOcrTokens(tokens, {
          meterType,
          previousIndex: options?.previousIndex,
        });

        if (parsed.recognizedIndex !== null) {
          if (bestParsed.recognizedIndex === null || parsed.confidence > bestParsed.confidence) {
            bestParsed = parsed;
          }
          // Fast early-exit once we have a confident reading
          if (parsed.confidence >= 0.72) {
            break;
          }
        } else if (bestParsed.recognizedIndex === null && parsed.rawText.length > bestParsed.rawText.length) {
          bestParsed = parsed;
        }
      }

      const processingMs = Date.now() - startedAt;
      const engineName =
        meterType === 'WATER' ? 'paddleocr-onnx-v5-mobile' : 'paddleocr-onnx-v6-tiny';

      if (bestParsed.recognizedIndex === null) {
        return {
          recognizedIndex: null,
          rawText: bestParsed.rawText,
          confidence: 0,
          engine: engineName,
          candidates: bestParsed.candidates,
          processingMs,
          note: 'Ảnh hơi mờ hoặc nghiêng nhiều nên chưa nhận diện chắc chắn. Vui lòng xem ảnh và nhập tay chỉ số.',
        };
      }

      return {
        recognizedIndex: bestParsed.recognizedIndex,
        rawText: bestParsed.rawText,
        confidence: bestParsed.confidence,
        engine: engineName,
        candidates: bestParsed.candidates,
        processingMs,
      };
    } catch {
      return {
        recognizedIndex: null,
        rawText: '',
        confidence: 0,
        engine: 'paddleocr-manual-confirm',
        candidates: [],
        processingMs: Date.now() - startedAt,
        note: 'Ảnh đồng hồ đã lưu thành công. Không thể chạy OCR lúc này, vui lòng nhập tay chỉ số từ ảnh.',
      };
    }
  }

  async scanElectricPanelImage(input: ElectricPanelScanInput): Promise<ElectricPanelRawScanResult> {
    const slotCount = input.slotCount ?? 3;
    const baseName = path.basename(input.filePath, path.extname(input.filePath));
    const rotated = await sharp(input.filePath).rotate().toBuffer({ resolveWithObject: true });
    const imgWidth = rotated.info.width;
    const imgHeight = rotated.info.height;

    const slots: ElectricPanelRawSlot[] = [];
    let detectedFloor: number | null = null;

    const isManual = process.env.OCR_ENGINE === 'manual';
    const service = isManual ? null : await getOcrService('ELECTRIC');

    // 1. Detect floor label (e.g. "T3") in top 28% header band only when floor wasn't pre-selected
    if (service && !input.skipFloorDetection) {
      try {
        const topBand = await sharp(rotated.data)
          .extract({ left: 0, top: 0, width: imgWidth, height: Math.max(1, Math.round(imgHeight * 0.28)) })
          .jpeg({ quality: 92 })
          .toBuffer();
        const topOut = await service.recognize(bufferToArrayBuffer(topBand), { flatten: true });
        detectedFloor = extractFloorNumberFromOcrTokens(
          topOut.results.map((r) => ({ text: r.text, confidence: r.confidence }))
        );
      } catch {
        detectedFloor = null;
      }
    }

    // 2. Crop 3 vertical columns (left-to-right) and scan each meter independently
    const colWidth = Math.floor(imgWidth / slotCount);
    const padX = Math.round(imgWidth * 0.015);
    const cropTop = Math.round(imgHeight * 0.16);
    const cropHeight = Math.max(1, Math.round(imgHeight * 0.76));

    for (let i = 0; i < slotCount; i++) {
      const startedAt = Date.now();
      const left = Math.max(0, i * colWidth - padX);
      const right = Math.min(imgWidth, (i + 1) * colWidth + padX);
      const cropWidth = Math.max(1, right - left);

      const cropFilename = `${baseName}-slot${i + 1}.jpg`;
      const cropFullPath = path.join(input.outputDir, cropFilename);
      const croppedPhotoPath = `${input.relMonth}/${cropFilename}`;

      const { data, info } = await sharp(rotated.data)
        .extract({ left, top: cropTop, width: cropWidth, height: Math.min(cropHeight, imgHeight - cropTop) })
        .jpeg({ quality: 92 })
        .toBuffer({ resolveWithObject: true });

      fs.writeFileSync(cropFullPath, data);

      if (!service) {
        slots.push({
          slotIndex: i + 1,
          croppedPhotoPath,
          ocr: {
            recognizedIndex: null,
            rawText: '',
            confidence: 0,
            engine: 'paddleocr-manual-confirm',
            candidates: [],
            processingMs: Date.now() - startedAt,
          },
        });
        continue;
      }

      try {
        const ocrOut = await service.recognize(bufferToArrayBuffer(data), { flatten: true });
        const parsed = extractMeterReadingFromOcrTokens(toOcrTokens(ocrOut.results, info.height), {
          meterType: 'ELECTRIC',
        });
        slots.push({
          slotIndex: i + 1,
          croppedPhotoPath,
          ocr: {
            recognizedIndex: parsed.recognizedIndex,
            rawText: parsed.rawText,
            confidence: parsed.confidence,
            engine: 'paddleocr-onnx-v6-tiny',
            candidates: parsed.candidates,
            processingMs: Date.now() - startedAt,
            note:
              parsed.recognizedIndex === null
                ? 'Không đọc rõ số trên đồng hồ này. Vui lòng xem ảnh và nhập tay.'
                : undefined,
          },
        });
      } catch {
        slots.push({
          slotIndex: i + 1,
          croppedPhotoPath,
          ocr: {
            recognizedIndex: null,
            rawText: '',
            confidence: 0,
            engine: 'paddleocr-manual-confirm',
            candidates: [],
            processingMs: Date.now() - startedAt,
          },
        });
      }
    }

    return { detectedFloor, slots };
  }
}
