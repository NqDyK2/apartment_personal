export interface FloorWaterRoomTarget {
  roomId: number;
  roomCode: string;
  prevWaterIndex: number;
  alreadyAssigned?: boolean;
}

export interface FloorWaterMatchInput {
  fileName: string;
  recognizedIndex: number | null;
  rooms: FloorWaterRoomTarget[];
  maxReasonableUsage?: number;
}

export type FloorWaterMatchResult =
  | { status: 'MATCHED'; roomId: number; reason: 'FILENAME' | 'INDEX_PROXIMITY' }
  | { status: 'AMBIGUOUS'; candidateRoomIds: number[]; reason: 'MULTIPLE_ROOMS_IN_RANGE' }
  | { status: 'UNMATCHED'; candidateRoomIds: number[]; reason: 'NO_OCR_OR_OUT_OF_RANGE' };

function normalizeCodeForMatch(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Pure helper that safely matches a water meter photo to one of the rooms on the same floor.
 * 1. Exact room-code match in filename (e.g. "P301.jpg", "302_nuoc.jpg", "702be.jpg").
 * 2. Unique reasonable usage match against prevWaterIndex (0 <= reading - prev <= maxReasonableUsage).
 * 3. If >= 2 rooms fall in range, returns AMBIGUOUS so the landlord must pick manually (zero silent misassignment).
 */
export function matchWaterPhotoToFloorRoom(input: FloorWaterMatchInput): FloorWaterMatchResult {
  const maxUsage = input.maxReasonableUsage ?? 45;
  const available = input.rooms.filter((r) => !r.alreadyAssigned);
  if (available.length === 0) {
    return { status: 'UNMATCHED', candidateRoomIds: [], reason: 'NO_OCR_OR_OUT_OF_RANGE' };
  }

  // 1. Check filename for room code (e.g. "P301", "301", "P702BE", "702BE")
  const normFile = normalizeCodeForMatch(input.fileName.replace(/\.[^.]+$/, ''));
  if (normFile) {
    const filenameMatches = available.filter((room) => {
      const fullCode = normalizeCodeForMatch(room.roomCode);
      const shortCode = fullCode.replace(/^P/, '');
      return (
        normFile.includes(fullCode) ||
        (shortCode.length >= 3 && normFile.includes(shortCode))
      );
    });
    if (filenameMatches.length === 1) {
      return { status: 'MATCHED', roomId: filenameMatches[0]!.roomId, reason: 'FILENAME' };
    }
  }

  // 2. If OCR couldn't read an integer index, never guess
  if (
    input.recognizedIndex === null ||
    !Number.isInteger(input.recognizedIndex) ||
    input.recognizedIndex < 0
  ) {
    return {
      status: 'UNMATCHED',
      candidateRoomIds: available.map((r) => r.roomId),
      reason: 'NO_OCR_OR_OUT_OF_RANGE',
    };
  }

  // 3. Find all unassigned rooms on this floor where 0 <= delta <= maxUsage
  const inRange = available.filter((room) => {
    const delta = input.recognizedIndex! - room.prevWaterIndex;
    return delta >= 0 && delta <= maxUsage;
  });

  if (inRange.length === 1) {
    return { status: 'MATCHED', roomId: inRange[0]!.roomId, reason: 'INDEX_PROXIMITY' };
  }

  if (inRange.length > 1) {
    return {
      status: 'AMBIGUOUS',
      candidateRoomIds: inRange.map((r) => r.roomId),
      reason: 'MULTIPLE_ROOMS_IN_RANGE',
    };
  }

  return {
    status: 'UNMATCHED',
    candidateRoomIds: available.map((r) => r.roomId),
    reason: 'NO_OCR_OR_OUT_OF_RANGE',
  };
}
