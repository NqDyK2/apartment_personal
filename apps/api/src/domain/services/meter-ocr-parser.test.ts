import { describe, expect, it } from 'vitest';
import {
  extractFloorNumberFromOcrTokens,
  extractMeterReadingFromOcrTokens,
} from './meter-ocr-parser';

describe('extractMeterReadingFromOcrTokens', () => {
  it('extracts 2901 from real Hong Minh HM-666 electric meter OCR tokens', () => {
    const result = extractMeterReadingFromOcrTokens(
      [
        { text: 'IEC62053-21', confidence: 0.96, yRatio: 0.28, heightRatio: 0.02 },
        { text: '002901.6', confidence: 0.94, yRatio: 0.34, heightRatio: 0.07 },
        { text: 'PDM 1105-2022', confidence: 0.95, yRatio: 0.42, heightRatio: 0.02 },
        { text: 'HONG MINH', confidence: 0.92, yRatio: 0.42, heightRatio: 0.025 },
        { text: 'HM-666', confidence: 0.93, yRatio: 0.47, heightRatio: 0.02 },
        { text: '220V 5(40)A 50Hz 3200imp/kWh', confidence: 0.9, yRatio: 0.54, heightRatio: 0.018 },
        { text: 'NO.2502011240', confidence: 0.97, yRatio: 0.62, heightRatio: 0.022 },
        { text: 'Năm sx: 2025', confidence: 0.95, yRatio: 0.69, heightRatio: 0.02 },
        { text: '3', confidence: 0.85, yRatio: 0.77, heightRatio: 0.05 },
      ],
      { meterType: 'ELECTRIC' }
    );

    expect(result.recognizedIndex).toBe(2901);
    expect(result.candidates[0]).toBe(2901);
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it('extracts 2901 when OCR misses the decimal dot on 7-digit electric LCD (0029016)', () => {
    const result = extractMeterReadingFromOcrTokens(
      [
        { text: '0029016', confidence: 0.91, yRatio: 0.34, heightRatio: 0.07 },
        { text: 'NO.2502011240', confidence: 0.98, yRatio: 0.62, heightRatio: 0.02 },
        { text: '2025', confidence: 0.95, yRatio: 0.69, heightRatio: 0.02 },
      ],
      { meterType: 'ELECTRIC', previousIndex: 2810 }
    );

    expect(result.recognizedIndex).toBe(2901);
  });

  it('extracts 118 from real PDM 054-2012 water meter when OCR merges black and red digits (00118120)', () => {
    const result = extractMeterReadingFromOcrTokens(
      [
        { text: 'PDM 054-2012', confidence: 0.97, yRatio: 0.29, heightRatio: 0.022 },
        { text: '00118120', confidence: 0.92, yRatio: 0.34, heightRatio: 0.055 },
        { text: 'Qn:1.5m3/h', confidence: 0.9, yRatio: 0.38, heightRatio: 0.018 },
        { text: 'PN:16 bar', confidence: 0.91, yRatio: 0.4, heightRatio: 0.018 },
        { text: 'PT315', confidence: 0.93, yRatio: 0.43, heightRatio: 0.02 },
        { text: 'X0.0001', confidence: 0.88, yRatio: 0.49, heightRatio: 0.016 },
      ],
      { meterType: 'WATER' }
    );

    expect(result.recognizedIndex).toBe(118);
    expect(result.candidates).toContain(118);
  });

  it('extracts 118 from water meter when black and red digits are separated by comma or space', () => {
    const result = extractMeterReadingFromOcrTokens(
      [
        { text: 'PDM 054-2012', confidence: 0.96 },
        { text: '00118,120', confidence: 0.89 },
        { text: 'PT315', confidence: 0.94 },
      ],
      { meterType: 'WATER', previousIndex: 112 }
    );

    expect(result.recognizedIndex).toBe(118);
  });

  it('uses previousIndex proximity to pick the true reading among multiple numeric candidates', () => {
    const result = extractMeterReadingFromOcrTokens(
      [
        { text: '01458', confidence: 0.86 },
        { text: '09980', confidence: 0.95 },
      ],
      { meterType: 'ELECTRIC', previousIndex: 1390 }
    );

    expect(result.recognizedIndex).toBe(1458);
  });

  it('returns null recognizedIndex when image has only noise or no readable tokens', () => {
    const result = extractMeterReadingFromOcrTokens(
      [
        { text: 'HONG MINH', confidence: 0.95 },
        { text: 'NO.2502011240', confidence: 0.96 },
        { text: 'PDM 1105-2022', confidence: 0.95 },
      ],
      { meterType: 'ELECTRIC' }
    );

    expect(result.recognizedIndex).toBeNull();
    expect(result.candidates).toEqual([]);
  });

  it('rejects bare 2-digit water dial noise like 65 even when previousIndex < 100', () => {
    const result = extractMeterReadingFromOcrTokens(
      [
        { text: 'PDM 054-2012', confidence: 0.96 },
        { text: '65', confidence: 0.92 },
        { text: '16', confidence: 0.9 },
        { text: 'PT315', confidence: 0.93 },
      ],
      { meterType: 'WATER', previousIndex: 60 }
    );

    expect(result.recognizedIndex).toBeNull();
  });

  it('extracts 72 from 00072150 water meter register and ignores 65 dial noise', () => {
    const result = extractMeterReadingFromOcrTokens(
      [
        { text: '65', confidence: 0.95 },
        { text: '00072150', confidence: 0.84 },
        { text: 'PT315', confidence: 0.94 },
      ],
      { meterType: 'WATER', previousIndex: 66 }
    );

    expect(result.recognizedIndex).toBe(72);
  });

  it('corrects 7-segment LCD leading 8-to-0 misread (8013372 -> 1337) on electric meters', () => {
    const result = extractMeterReadingFromOcrTokens(
      [
        { text: 'TE042063-21', confidence: 0.75 },
        { text: '8013372', confidence: 0.88, yRatio: 0.25, heightRatio: 0.08 },
        { text: 'HM-666', confidence: 0.84 },
        { text: 'Nam ax: 2025', confidence: 0.78 },
      ],
      { meterType: 'ELECTRIC' }
    );

    expect(result.recognizedIndex).toBe(1337);
    expect(result.candidates).toContain(1337);
  });

  it('detects floor number from panel header tokens like T3 or Tầng 5', () => {
    expect(extractFloorNumberFromOcrTokens([{ text: 'T3', confidence: 0.99 }])).toBe(3);
    expect(extractFloorNumberFromOcrTokens([{ text: 'Tầng 5', confidence: 0.92 }])).toBe(5);
    expect(extractFloorNumberFromOcrTokens([{ text: 'HONG MINH', confidence: 0.9 }])).toBeNull();
  });
});
