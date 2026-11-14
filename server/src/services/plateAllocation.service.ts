import { MealType } from '../types/index.js';
import { DEFAULT_MEAL_RATES_PAISE } from '../utils/money.js';
import { assertSafeStudentId } from '../utils/studentId.js';
import { AppError } from '../utils/errors.js';

export const SHARE_UNITS_PER_PLATE = 6;
export const MAX_MEMBER_SHARE_UNITS = 6;
export const DEFAULT_MAX_PHYSICAL_PLATES = 3;

export const PRESET_NAMES = Object.freeze({
  INDIVIDUAL: 'individual',
  ONE_PLATE_TWO_SHARED: 'one_plate_two_shared',
  ONE_PLATE_THREE_SHARED: 'one_plate_three_shared',
  TWO_PLATES_THREE_EQUAL: 'two_plates_three_equal',
  TWO_PLATES_ONE_FULL_TWO_HALF: 'two_plates_one_full_two_half',
  THREE_PLATES_THREE_FULL: 'three_plates_three_full',
  CUSTOM: 'custom',
} as const);

export interface NormalizedPlate {
  shares: Record<string, number>;
}

export interface NormalizedAllocation {
  mode: 'default' | 'custom';
  plates: NormalizedPlate[];
}

export function resolvePhysicalPlateLimit(
  participantCount: number,
  configuredLimit: number | undefined = undefined
): number {
  if (configuredLimit !== undefined) {
    if (!Number.isSafeInteger(configuredLimit) || configuredLimit < 1 || configuredLimit > 100) {
      throw new AppError('Physical plate limit must be an integer from 1 to 100.', 400, 'VALIDATION_ERROR');
    }
    return configuredLimit;
  }
  return Math.min(100, Math.max(DEFAULT_MAX_PHYSICAL_PLATES, participantCount));
}

export function normalizeParticipantIds(participants: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of participants) {
    const safe = assertSafeStudentId(id);
    if (!seen.has(safe)) {
      seen.add(safe);
      out.push(safe);
    }
  }
  return out;
}

export function validatePlateAllocation(
  allocation: { mode?: 'default' | 'custom'; plates?: Array<{ shares?: Record<string, number> | Map<string, number> }> } | Array<{ shares?: Record<string, number> | Map<string, number> }>,
  options: { participants: string[]; maxPhysicalPlates?: number }
): NormalizedAllocation {
  const participantIds = normalizeParticipantIds(options.participants);
  const maxPlates =
    options.maxPhysicalPlates ?? resolvePhysicalPlateLimit(participantIds.length);

  if (!allocation || typeof allocation !== 'object') {
    throw new AppError('Allocation must be an object or array of plates.', 400, 'VALIDATION_ERROR');
  }

  const plates = Array.isArray(allocation) ? allocation : allocation.plates;
  const mode: 'default' | 'custom' = Array.isArray(allocation)
    ? 'custom'
    : allocation.mode === 'default'
    ? 'default'
    : 'custom';

  if (!Array.isArray(plates)) {
    throw new AppError('Allocation plates must be an array.', 400, 'VALIDATION_ERROR');
  }
  if (plates.length > maxPlates) {
    throw new AppError(`Cannot allocate more than ${maxPlates} physical plates per meal.`, 400, 'VALIDATION_ERROR');
  }

  const participantSet = new Set(participantIds);
  const memberTotals: Record<string, number> = Object.fromEntries(participantIds.map((id) => [id, 0]));
  const normalizedPlates: NormalizedPlate[] = [];

  for (let i = 0; i < plates.length; i += 1) {
    const plate = plates[i];
    if (!plate || typeof plate !== 'object' || !plate.shares) {
      throw new AppError(`Plate #${i + 1} must contain a valid shares map.`, 400, 'VALIDATION_ERROR');
    }

    const rawShares: Record<string, number> =
      plate.shares instanceof Map
        ? Object.fromEntries(plate.shares.entries())
        : (plate.shares as Record<string, number>);

    for (const key of Object.keys(rawShares)) {
      if (!participantSet.has(key)) {
        throw new AppError(`Unknown participant '${key}' on plate #${i + 1}.`, 400, 'VALIDATION_ERROR');
      }
    }

    let plateTotal = 0;
    const cleanShares: Record<string, number> = {};
    for (const memberId of participantIds) {
      const units = rawShares[memberId] ?? 0;
      if (!Number.isInteger(units) || units < 0 || units > SHARE_UNITS_PER_PLATE) {
        throw new AppError(
          `Plate #${i + 1} share for ${memberId} must be an integer between 0 and ${SHARE_UNITS_PER_PLATE}.`,
          400,
          'VALIDATION_ERROR'
        );
      }
      plateTotal += units;
      memberTotals[memberId] += units;
      cleanShares[memberId] = units;
    }

    if (plateTotal !== SHARE_UNITS_PER_PLATE) {
      throw new AppError(
        `Plate #${i + 1} must sum to exactly ${SHARE_UNITS_PER_PLATE} share units (received ${plateTotal}).`,
        400,
        'VALIDATION_ERROR'
      );
    }

    normalizedPlates.push({ shares: cleanShares });
  }

  for (const memberId of participantIds) {
    if (memberTotals[memberId] > MAX_MEMBER_SHARE_UNITS) {
      throw new AppError(
        `Member '${memberId}' cannot exceed 1 full plate equivalent (${MAX_MEMBER_SHARE_UNITS} units).`,
        400,
        'VALIDATION_ERROR'
      );
    }
  }

  return { mode, plates: normalizedPlates };
}

export function calculateMemberShareUnits(
  allocation: { plates?: NormalizedPlate[] } | null,
  participants: string[]
): Record<string, number> & { totalUnits: number } {
  const participantIds = normalizeParticipantIds(participants);
  const units: Record<string, number> = Object.fromEntries(participantIds.map((id) => [id, 0]));

  for (const plate of allocation?.plates ?? []) {
    for (const memberId of participantIds) {
      units[memberId] += plate.shares?.[memberId] ?? 0;
    }
  }

  const totalUnits = Object.values(units).reduce((sum, u) => sum + u, 0);
  return { ...units, totalUnits } as Record<string, number> & { totalUnits: number };
}

export function getEffectiveMealAllocation(params: {
  statuses: Record<string, string>;
  customAllocation?: NormalizedAllocation | null;
  participants: string[];
}) {
  const participantIds = normalizeParticipantIds(params.participants);

  if (
    params.customAllocation &&
    params.customAllocation.mode === 'custom' &&
    Array.isArray(params.customAllocation.plates)
  ) {
    const validated = validatePlateAllocation(params.customAllocation, { participants: participantIds });
    return {
      ...validated,
      source: 'custom' as const,
      shareUnits: calculateMemberShareUnits(validated, participantIds),
    };
  }

  const plates: NormalizedPlate[] = [];
  for (const memberId of participantIds) {
    if (params.statuses[memberId] === 'taking') {
      const shares = Object.fromEntries(participantIds.map((id) => [id, 0]));
      shares[memberId] = SHARE_UNITS_PER_PLATE;
      plates.push({ shares });
    }
  }

  const allocation: NormalizedAllocation = { mode: 'default', plates };
  return {
    ...allocation,
    source: 'default' as const,
    shareUnits: calculateMemberShareUnits(allocation, participantIds),
  };
}

export function deriveParticipationStatuses(
  allocation: { plates?: NormalizedPlate[] },
  participants: string[]
): Record<string, 'taking' | 'skip'> {
  const participantIds = normalizeParticipantIds(participants);
  const units = calculateMemberShareUnits(allocation, participantIds);
  return Object.fromEntries(
    participantIds.map((id) => [id, units[id] > 0 ? 'taking' : 'skip'])
  );
}

function getDeterministicRotation(date: string, mealType: MealType, participantIds: string[]): string[] {
  if (!date || participantIds.length === 0) return [...participantIds];
  const numericSum = date
    .split('-')
    .map((p) => Number.parseInt(p, 10))
    .reduce((acc, n) => acc + (Number.isNaN(n) ? 0 : n), 0);
  const mealOffset = mealType === 'breakfast' ? 0 : mealType === 'lunch' ? 1 : mealType === 'snacks' ? 2 : 3;
  const offset = (numericSum + mealOffset) % participantIds.length;
  return [...participantIds.slice(offset), ...participantIds.slice(0, offset)];
}

export function splitMealCost(params: {
  date: string;
  mealType: MealType;
  effectiveAllocation: { plates?: NormalizedPlate[] };
  pricePaise?: number;
  participants: string[];
}) {
  const participantIds = normalizeParticipantIds(params.participants);
  const pricePaise = params.pricePaise ?? DEFAULT_MEAL_RATES_PAISE[params.mealType];
  const plates = params.effectiveAllocation?.plates ?? [];
  const physicalPlates = plates.length;
  const totalCostPaise = physicalPlates * pricePaise;

  if (!Number.isSafeInteger(pricePaise) || pricePaise < 0 || !Number.isSafeInteger(totalCostPaise)) {
    throw new AppError('Meal price and total cost must be safe non-negative integer paise.', 400, 'VALIDATION_ERROR');
  }

  if (physicalPlates === 0) {
    return {
      physicalPlates: 0,
      pricePaise,
      totalCostPaise: 0,
      members: Object.fromEntries(
        participantIds.map((id) => [id, { shareUnits: 0, amountPaise: 0, plateEquivalent: 0 }])
      ),
      memberAmountsPaise: Object.fromEntries(participantIds.map((id) => [id, 0])),
    };
  }

  const memberUnits = calculateMemberShareUnits({ plates }, participantIds);
  const totalWeight = physicalPlates * SHARE_UNITS_PER_PLATE;

  const baseAmounts: Record<string, number> = {};
  const remainders: Record<string, number> = {};
  let allocatedBaseSum = 0;

  for (const memberId of participantIds) {
    const units = memberUnits[memberId] ?? 0;
    const numerator = totalCostPaise * units;
    const base = Math.floor(numerator / totalWeight);
    const remainder = numerator % totalWeight;
    baseAmounts[memberId] = base;
    remainders[memberId] = remainder;
    allocatedBaseSum += base;
  }

  const leftoverPaise = totalCostPaise - allocatedBaseSum;
  const priorityOrder = getDeterministicRotation(params.date, params.mealType, participantIds);
  const priorityRank = new Map(priorityOrder.map((id, idx) => [id, idx]));

  const sortedMembers = [...participantIds].sort((a, b) => {
    const remDiff = remainders[b] - remainders[a];
    if (remDiff !== 0) return remDiff;
    return (priorityRank.get(a) ?? 0) - (priorityRank.get(b) ?? 0);
  });

  const finalAmounts = { ...baseAmounts };
  for (let i = 0; i < leftoverPaise; i += 1) {
    const memberId = sortedMembers[i % sortedMembers.length];
    finalAmounts[memberId] += 1;
  }

  const members = Object.fromEntries(
    participantIds.map((id) => {
      const units = memberUnits[id] ?? 0;
      return [
        id,
        {
          shareUnits: units,
          amountPaise: finalAmounts[id],
          plateEquivalent: units / SHARE_UNITS_PER_PLATE,
        },
      ];
    })
  );

  return {
    physicalPlates,
    pricePaise,
    totalCostPaise,
    members,
    memberAmountsPaise: finalAmounts,
  };
}

export function createPresetAllocation(
  presetName: string,
  options: { participants: string[]; members?: string[]; fullMemberId?: string | null }
): NormalizedAllocation {
  const participantIds = normalizeParticipantIds(options.participants);
  const selected = normalizeParticipantIds(options.members ?? participantIds);
  if (selected.some((id) => !participantIds.includes(id))) {
    throw new AppError('Preset contains an ineligible student.', 400, 'VALIDATION_ERROR');
  }

  switch (presetName) {
    case PRESET_NAMES.INDIVIDUAL: {
      const plates = selected.map((m) => {
        const shares = Object.fromEntries(participantIds.map((id) => [id, 0]));
        shares[m] = SHARE_UNITS_PER_PLATE;
        return { shares };
      });
      return { mode: 'default', plates };
    }
    case PRESET_NAMES.ONE_PLATE_TWO_SHARED: {
      if (selected.length !== 2) throw new AppError('1 Plate / 2 People preset requires 2 members.', 400, 'VALIDATION_ERROR');
      const shares = Object.fromEntries(participantIds.map((id) => [id, 0]));
      shares[selected[0]] = 3;
      shares[selected[1]] = 3;
      return { mode: 'custom', plates: [{ shares }] };
    }
    case PRESET_NAMES.ONE_PLATE_THREE_SHARED: {
      if (selected.length !== 3) throw new AppError('1 Plate / 3 People preset requires 3 members.', 400, 'VALIDATION_ERROR');
      const shares = Object.fromEntries(participantIds.map((id) => [id, selected.includes(id) ? 2 : 0]));
      return { mode: 'custom', plates: [{ shares }] };
    }
    case PRESET_NAMES.TWO_PLATES_THREE_EQUAL: {
      if (selected.length !== 3) throw new AppError('2 Plates / 3 People preset requires 3 members.', 400, 'VALIDATION_ERROR');
      const plate = () => ({
        shares: Object.fromEntries(participantIds.map((id) => [id, selected.includes(id) ? 2 : 0])),
      });
      return { mode: 'custom', plates: [plate(), plate()] };
    }
    case PRESET_NAMES.TWO_PLATES_ONE_FULL_TWO_HALF: {
      if (selected.length !== 3) throw new AppError('2 Plates / 3 People preset requires 3 members.', 400, 'VALIDATION_ERROR');
      const targetFull =
        options.fullMemberId && selected.includes(options.fullMemberId)
          ? options.fullMemberId
          : selected[0];
      const otherTwo = selected.filter((id) => id !== targetFull);
      const plate1 = Object.fromEntries(participantIds.map((id) => [id, 0]));
      plate1[targetFull] = SHARE_UNITS_PER_PLATE;
      const plate2 = Object.fromEntries(participantIds.map((id) => [id, 0]));
      plate2[otherTwo[0]] = 3;
      plate2[otherTwo[1]] = 3;
      return { mode: 'custom', plates: [{ shares: plate1 }, { shares: plate2 }] };
    }
    case PRESET_NAMES.THREE_PLATES_THREE_FULL: {
      if (selected.length !== 3) throw new AppError('3 Plates / 3 People preset requires 3 members.', 400, 'VALIDATION_ERROR');
      const plates = selected.map((m) => {
        const shares = Object.fromEntries(participantIds.map((id) => [id, 0]));
        shares[m] = SHARE_UNITS_PER_PLATE;
        return { shares };
      });
      return { mode: 'custom', plates };
    }
    default:
      throw new AppError(`Unsupported preset: ${presetName}`, 400, 'VALIDATION_ERROR');
  }
}
