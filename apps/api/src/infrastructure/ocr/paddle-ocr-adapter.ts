import fs from 'node:fs';
import type { OcrScanResult } from '@motel/shared';
import type { MeterOcrPort } from '../../application/ports/billing-ports';

/**
 * PaddleOCR Adapter behind MeterOcrPort.
 * - If OCR_SERVICE_URL is configured, posts the image to the PaddleOCR worker and extracts digits.
 * - Otherwise returns a safe human-confirmation prompt so image upload & billing never block.
 */
export class PaddleOcrAdapter implements MeterOcrPort {
  async scanMeterImage(filePath: string): Promise<OcrScanResult> {
    const ocrUrl = process.env.OCR_SERVICE_URL;
    if (ocrUrl) {
      try {
        const buffer = fs.readFileSync(filePath);
        const form = new FormData();
        form.append('file', new Blob([buffer]), 'meter.jpg');
        const res = await fetch(`${ocrUrl.replace(/\/$/, '')}/ocr/meter`, {
          method: 'POST',
          body: form,
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            recognizedIndex?: number | null;
            rawText?: string;
            confidence?: number;
          };
          return {
            recognizedIndex:
              typeof data.recognizedIndex === 'number' && Number.isInteger(data.recognizedIndex)
                ? data.recognizedIndex
                : null,
            rawText: data.rawText ?? '',
            confidence: typeof data.confidence === 'number' ? data.confidence : 0,
            engine: 'paddleocr-service',
          };
        }
      } catch {
        // Fall through to safe manual confirmation
      }
    }

    return {
      recognizedIndex: null,
      rawText: '',
      confidence: 0,
      engine: 'paddleocr-manual-confirm',
      note: 'Ảnh đồng hồ đã lưu thành công. Vui lòng đối chiếu ảnh và nhập/xác nhận chỉ số mới.',
    };
  }
}
