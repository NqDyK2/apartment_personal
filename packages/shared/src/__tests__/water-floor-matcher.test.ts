import { describe, expect, it } from 'vitest';
import { matchWaterPhotoToFloorRoom, type FloorWaterRoomTarget } from '../water-floor-matcher';

const FLOOR_3_ROOMS: FloorWaterRoomTarget[] = [
  { roomId: 1, roomCode: 'P301', prevWaterIndex: 60 },
  { roomId: 2, roomCode: 'P302', prevWaterIndex: 127 },
  { roomId: 3, roomCode: 'P303', prevWaterIndex: 108 },
];

describe('matchWaterPhotoToFloorRoom', () => {
  it('matches by filename room code even when OCR index is null', () => {
    const res = matchWaterPhotoToFloorRoom({
      fileName: 'nuoc_302_thang12.jpg',
      recognizedIndex: null,
      rooms: FLOOR_3_ROOMS,
    });
    expect(res).toEqual({ status: 'MATCHED', roomId: 2, reason: 'FILENAME' });
  });

  it('matches uniquely by previous water index proximity on the floor', () => {
    const res = matchWaterPhotoToFloorRoom({
      fileName: 'z6123456_random.jpg',
      recognizedIndex: 68,
      rooms: FLOOR_3_ROOMS,
    });
    expect(res).toEqual({ status: 'MATCHED', roomId: 1, reason: 'INDEX_PROXIMITY' });
  });

  it('returns AMBIGUOUS instead of guessing when 2+ rooms on the same floor are in range', () => {
    const closeRooms: FloorWaterRoomTarget[] = [
      { roomId: 10, roomCode: 'P401', prevWaterIndex: 24 },
      { roomId: 11, roomCode: 'P402', prevWaterIndex: 28 },
      { roomId: 12, roomCode: 'P403', prevWaterIndex: 90 },
    ];
    const res = matchWaterPhotoToFloorRoom({
      fileName: 'z6123456_random.jpg',
      recognizedIndex: 36,
      rooms: closeRooms,
    });
    expect(res.status).toBe('AMBIGUOUS');
    if (res.status === 'AMBIGUOUS') {
      expect(res.candidateRoomIds).toEqual([10, 11]);
    }
  });

  it('returns UNMATCHED when OCR fails and filename has no room code', () => {
    const res = matchWaterPhotoToFloorRoom({
      fileName: 'z6123456_random.jpg',
      recognizedIndex: null,
      rooms: FLOOR_3_ROOMS,
    });
    expect(res.status).toBe('UNMATCHED');
  });
});
