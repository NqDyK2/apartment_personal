import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PaddleOcrAdapter } from './paddle-ocr-adapter';

const FIXTURES_DIR = path.resolve(__dirname, '__fixtures__');
const ELECTRIC_FIXTURE = path.join(FIXTURES_DIR, 'electric-meter-002901.jpg');
const PANEL_T3_FIXTURE = path.join(FIXTURES_DIR, 'electric-panel-t3-3meters.jpg');
const ONNX_CACHE_DIR = path.join(os.homedir(), '.cache', 'ppu-paddle-ocr');
const hasCachedModels = fs.existsSync(ONNX_CACHE_DIR);

describe('PaddleOcrAdapter', () => {
  it('falls back safely to manual confirmation when OCR_ENGINE=manual', async () => {
    const prev = process.env.OCR_ENGINE;
    process.env.OCR_ENGINE = 'manual';
    try {
      const adapter = new PaddleOcrAdapter();
      const result = await adapter.scanMeterImage(ELECTRIC_FIXTURE, { meterType: 'ELECTRIC' });
      expect(result.recognizedIndex).toBeNull();
      expect(result.engine).toBe('paddleocr-manual-confirm');
    } finally {
      if (prev === undefined) {
        delete process.env.OCR_ENGINE;
      } else {
        process.env.OCR_ENGINE = prev;
      }
    }
  });

  it.skipIf(!hasCachedModels)(
    'recognizes 2901 kWh from real Hong Minh HM-666 electric meter photo',
    async () => {
      const adapter = new PaddleOcrAdapter();
      const result = await adapter.scanMeterImage(ELECTRIC_FIXTURE, {
        meterType: 'ELECTRIC',
        previousIndex: 2800,
      });

      expect(result.recognizedIndex).toBe(2901);
      expect(result.engine).toBe('paddleocr-onnx-v6-tiny');
      expect(result.confidence).toBeGreaterThan(0.7);
      expect(result.candidates).toContain(2901);
    },
    15_000
  );

  it.skipIf(!hasCachedModels)(
    'recognizes all 6 real tilted/upright PDM 054-2012 water meter photos accurately',
    async () => {
      const adapter = new PaddleOcrAdapter();
      const cases = [
        { file: 'water-meter-00118.jpg', expected: 118, prev: 110 },
        { file: 'water-meter-00068.jpg', expected: 68, prev: 60 },
        { file: 'water-meter-00056.jpg', expected: 56, prev: 50 },
        { file: 'water-meter-00013.jpg', expected: 13, prev: 8 },
        { file: 'water-meter-00072.jpg', expected: 72, prev: 65 },
        { file: 'water-meter-00036.jpg', expected: 36, prev: 30 },
      ];

      for (const tc of cases) {
        const result = await adapter.scanMeterImage(path.join(FIXTURES_DIR, tc.file), {
          meterType: 'WATER',
          previousIndex: tc.prev,
        });
        expect(result.recognizedIndex, `Expected ${tc.expected} for ${tc.file}`).toBe(tc.expected);
      }
    },
    30_000
  );

  it.skipIf(!hasCachedModels)(
    'detects floor T3 and all 3 electric meters (1337, 1895, 2901) from 1 panel photo',
    async () => {
      const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'motel-panel-test-'));
      try {
        const adapter = new PaddleOcrAdapter();
        const result = await adapter.scanElectricPanelImage({
          filePath: PANEL_T3_FIXTURE,
          outputDir: tmpOut,
          relMonth: '2026-12',
          slotCount: 3,
        });

        expect(result.detectedFloor).toBe(3);
        expect(result.slots).toHaveLength(3);
        expect(result.slots[0]?.ocr.recognizedIndex).toBe(1337);
        expect(result.slots[1]?.ocr.recognizedIndex).toBe(1895);
        expect(result.slots[2]?.ocr.recognizedIndex).toBe(2901);
        expect(fs.existsSync(path.join(tmpOut, path.basename(result.slots[0]!.croppedPhotoPath)))).toBe(true);
      } finally {
        fs.rmSync(tmpOut, { recursive: true, force: true });
      }
    },
    20_000
  );
});
