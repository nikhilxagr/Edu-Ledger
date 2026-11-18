import { messSettlementService } from './messSettlement.service.js';
import { roomRegistryService } from './roomRegistry.service.js';
import { sharedExpenseService } from './sharedExpense.service.js';
import { studentResolver } from './studentResolver.service.js';
import { AppError } from '../utils/errors.js';

export function reconcileMemberFinances(overview: {
  mess: { billPaise: number; remainingPaise: number };
  room: { issuedChargePaise: number; remainingPaise: number };
  expenses: { spendingSharePaise: number; owedToOthersPaise: number; owedToMePaise: number };
  combined: { outstandingPayablePaise: number; receivablePaise: number; personalTrackedCostPaise: number };
}) {
  const expectedPayable =
    overview.mess.remainingPaise + overview.room.remainingPaise + overview.expenses.owedToOthersPaise;
  if (overview.combined.outstandingPayablePaise !== expectedPayable) {
    throw new AppError('Unified member payable reconciliation mismatch.', 500, 'RECONCILIATION_ERROR');
  }
  if (overview.combined.receivablePaise !== overview.expenses.owedToMePaise) {
    throw new AppError('Unified member receivable reconciliation mismatch.', 500, 'RECONCILIATION_ERROR');
  }
  const expectedCost =
    overview.mess.billPaise + overview.room.issuedChargePaise + overview.expenses.spendingSharePaise;
  if (overview.combined.personalTrackedCostPaise !== expectedCost) {
    throw new AppError('Unified member tracked cost reconciliation mismatch.', 500, 'RECONCILIATION_ERROR');
  }
}

export const unifiedFinanceService = {
  async getHouseholdFinancialOverview(month: string) {
    const [mess, room, expenses, students] = await Promise.all([
      messSettlementService.getMessMonthSummary(month),
      roomRegistryService.getMonthlySummary(month),
      sharedExpenseService.getHouseholdSummary(month),
      studentResolver.listAll(),
    ]);

    const nameMap = new Map(students.map((s) => [s.studentId, s.displayName]));
    const allMemberIds = new Set<string>([
      ...Object.keys(mess.members),
      ...room.charges.map((c: any) => c.memberId),
      ...Object.keys(expenses.members),
    ]);

    const memberSummaries: Record<string, any> = {};

    for (const id of [...allMemberIds].sort()) {
      const mMess = mess.members[id] ?? { billAmountPaise: 0, paidAmountPaise: 0, remainingAmountPaise: 0 };
      const rCharge = room.charges.find((c: any) => c.memberId === id && c.status === 'issued');
      const mRoom = {
        issuedChargePaise: rCharge?.netAmountPaise ?? 0,
        paidPaise: rCharge?.paidAmountPaise ?? 0,
        remainingPaise: rCharge?.remainingAmountPaise ?? 0,
      };
      const mExp = expenses.members[id] ?? {
        paidPaise: 0,
        spendingSharePaise: 0,
        owedToOthersPaise: 0,
        owedToMePaise: 0,
      };

      const memberOverview = {
        memberId: id,
        displayName: nameMap.get(id) ?? id,
        mess: {
          billPaise: mMess.billAmountPaise,
          paidPaise: mMess.paidAmountPaise,
          remainingPaise: mMess.remainingAmountPaise,
        },
        room: mRoom,
        expenses: mExp,
        combined: {
          outstandingPayablePaise:
            mMess.remainingAmountPaise + mRoom.remainingPaise + mExp.owedToOthersPaise,
          receivablePaise: mExp.owedToMePaise,
          personalTrackedCostPaise:
            mMess.billAmountPaise + mRoom.issuedChargePaise + mExp.spendingSharePaise,
        },
      };

      reconcileMemberFinances(memberOverview);
      memberSummaries[id] = memberOverview;
    }

    const totalTrackedCostPaise =
      mess.totalBillPaise + room.totalIssuedPaise + expenses.totalExpensesPaise;
    const totalManagedDuesPaise = mess.totalRemainingPaise + room.totalRemainingPaise;

    return {
      month,
      trackedCosts: {
        messCostPaise: mess.totalBillPaise,
        roomFeesCostPaise: room.totalIssuedPaise,
        otherExpensesCostPaise: expenses.totalExpensesPaise,
        totalTrackedCostPaise,
      },
      managedDues: {
        messOutstandingPaise: mess.totalRemainingPaise,
        roomFeesOutstandingPaise: room.totalRemainingPaise,
        totalManagedDuesPaise,
      },
      roommateReimbursements: {
        totalReimbursedPaise: expenses.totalReimbursedPaise,
        pendingReimbursementsPaise: expenses.pendingReimbursementsPaise,
      },
      memberSummaries,
    };
  },

  async getMemberFinancialOverview(memberId: string, month: string) {
    const household = await this.getHouseholdFinancialOverview(month);
    return (
      household.memberSummaries[memberId] ?? {
        memberId,
        displayName: memberId,
        mess: { billPaise: 0, paidPaise: 0, remainingPaise: 0 },
        room: { issuedChargePaise: 0, paidPaise: 0, remainingPaise: 0 },
        expenses: { paidPaise: 0, spendingSharePaise: 0, owedToOthersPaise: 0, owedToMePaise: 0 },
        combined: { outstandingPayablePaise: 0, receivablePaise: 0, personalTrackedCostPaise: 0 },
      }
    );
  },
};
