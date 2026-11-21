import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { SharedExpense, ExpenseReimbursement } from '../models/SharedExpense.js';
import { RoomCharge, RoomPayment } from '../models/RoomRegistry.js';
import { MessPayment } from '../models/MessPayment.js';
import { HostelDepositTransaction } from '../models/HostelStay.js';

async function main() {
  await connectDatabase(env.MONGODB_URI);
  let failures = 0;

  // Invariant 1: Every shared expense allocation sum equals amountPaise
  const expenses = await SharedExpense.find({}).lean();
  for (const exp of expenses) {
    const sum = (exp.allocations ?? []).reduce((s, a) => s + a.amountPaise, 0);
    if (sum !== exp.amountPaise) {
      console.error(`❌ Expense ${exp.expenseId} allocation sum ${sum} !== ${exp.amountPaise}`);
      failures += 1;
    }
  }

  // Invariant 2: No self-reimbursements
  const reimbs = await ExpenseReimbursement.find({}).lean();
  for (const r of reimbs) {
    if (r.fromMemberId === r.toMemberId) {
      console.error(`❌ Reimbursement ${r.reimbursementId} has fromMemberId === toMemberId`);
      failures += 1;
    }
  }

  // Invariant 3: All payments/deposits have positive integer paise
  const [roomPays, messPays, depTxs, charges] = await Promise.all([
    RoomPayment.find({}).lean(),
    MessPayment.find({}).lean(),
    HostelDepositTransaction.find({}).lean(),
    RoomCharge.find({}).lean(),
  ]);

  for (const p of [...roomPays, ...messPays, ...depTxs]) {
    if (!Number.isSafeInteger(p.amountPaise) || p.amountPaise <= 0) {
      console.error('❌ Non-positive or non-integer paise payment detected');
      failures += 1;
    }
  }

  for (const c of charges) {
    if (!Number.isSafeInteger(c.baseAmountPaise) || c.baseAmountPaise < 0) {
      console.error(`❌ Invalid RoomCharge amount on ${c.chargeId}`);
      failures += 1;
    }
  }

  if (failures > 0) {
    console.error(`❌ Data verification failed with ${failures} invariant violations.`);
    await disconnectDatabase();
    process.exit(1);
  }

  console.log(
    `✅ Verified ${expenses.length} shared expenses, ${reimbs.length} reimbursements, ${charges.length} room charges, ${roomPays.length + messPays.length} payments.`
  );
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('❌ Data verification failed:', err);
  process.exit(1);
});
