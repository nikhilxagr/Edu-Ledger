import { SplitType } from '../models/SharedExpense.js';
import { isValidPaise } from '../utils/money.js';
import { assertSafeStudentId } from '../utils/studentId.js';
import { AppError } from '../utils/errors.js';

export interface SplitAllocation {
  memberId: string;
  amountPaise: number;
}

export interface ReimbursementObligation {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
}

export function calculateExpenseSplit(params: {
  amountPaise: number;
  paidByMemberId: string;
  splitType: SplitType;
  participants?: string[];
  customAllocations?: SplitAllocation[];
}) {
  const { amountPaise, paidByMemberId, splitType, participants = [], customAllocations = [] } = params;

  if (!isValidPaise(amountPaise) || amountPaise <= 0) {
    throw new AppError('Expense amountPaise must be a positive integer.', 400, 'VALIDATION_ERROR');
  }
  assertSafeStudentId(paidByMemberId);

  let allocations: SplitAllocation[] = [];

  if (splitType === 'personal') {
    if (!Array.isArray(participants) || participants.length !== 1) {
      throw new AppError('Personal expense requires exactly one beneficiary.', 400, 'VALIDATION_ERROR');
    }
    const beneficiary = assertSafeStudentId(participants[0]);
    allocations = [{ memberId: beneficiary, amountPaise }];
  } else if (splitType === 'equal') {
    if (!Array.isArray(participants) || participants.length === 0) {
      throw new AppError('Equal split requires at least one participant.', 400, 'VALIDATION_ERROR');
    }
    if (new Set(participants).size !== participants.length) {
      throw new AppError('Duplicate participants are not allowed.', 400, 'VALIDATION_ERROR');
    }
    const sorted = [...participants].map(assertSafeStudentId).sort();
    const base = Math.floor(amountPaise / sorted.length);
    const remainder = amountPaise % sorted.length;
    allocations = sorted
      .map((memberId, idx) => ({
        memberId,
        amountPaise: base + (idx < remainder ? 1 : 0),
      }))
      .filter((a) => a.amountPaise > 0);
  } else if (splitType === 'custom') {
    if (!Array.isArray(customAllocations) || customAllocations.length === 0) {
      throw new AppError('Custom split requires non-empty allocations.', 400, 'VALIDATION_ERROR');
    }
    const seen = new Set<string>();
    let sum = 0;
    for (const item of customAllocations) {
      const id = assertSafeStudentId(item.memberId);
      if (seen.has(id)) throw new AppError(`Duplicate member '${id}' in custom allocation.`, 400, 'VALIDATION_ERROR');
      seen.add(id);
      if (!isValidPaise(item.amountPaise) || item.amountPaise <= 0) {
        throw new AppError(`Allocation for '${id}' must be positive integer paise.`, 400, 'VALIDATION_ERROR');
      }
      sum += item.amountPaise;
    }
    if (sum !== amountPaise) {
      throw new AppError(
        `Allocated sum (${sum} paise) must exactly equal expense total (${amountPaise} paise).`,
        400,
        'VALIDATION_ERROR'
      );
    }
    allocations = [...customAllocations].sort((a, b) => a.memberId.localeCompare(b.memberId));
  } else {
    throw new AppError(`Unsupported splitType '${splitType}'.`, 400, 'VALIDATION_ERROR');
  }

  const reimbursementObligations: ReimbursementObligation[] = [];
  let totalInitialReceivablePaise = 0;

  for (const alloc of allocations) {
    if (alloc.memberId !== paidByMemberId && alloc.amountPaise > 0) {
      totalInitialReceivablePaise += alloc.amountPaise;
      reimbursementObligations.push({
        fromMemberId: alloc.memberId,
        toMemberId: paidByMemberId,
        amountPaise: alloc.amountPaise,
      });
    }
  }

  return {
    amountPaise,
    splitType,
    allocations,
    reimbursementObligations,
    totalInitialReceivablePaise,
  };
}
