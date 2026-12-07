import { HostelFeeRecord, IHostelFeeRecord } from '../models/HostelFeeRecord.js';
import { AuditLog } from '../models/AuditLog.js';
import { IUser } from '../models/User.js';
import { NotFoundError, ConflictError } from '../utils/errors.js';
import { DEFAULT_HOSTEL_FEE_PAISE } from '../utils/money.js';
import { invalidateLedgerPeriodCaches } from '../utils/memoryCache.js';

export interface HostelFeeFilter {
  year?: string;
  status?: string;
}

export const getHostelFees = async (filter: HostelFeeFilter = {}): Promise<IHostelFeeRecord[]> => {
  const query: Record<string, unknown> = {};

  if (filter.year) {
    query.billingPeriod = { $regex: `^${filter.year}-` };
  }
  if (filter.status && ['pending', 'paid', 'waived'].includes(filter.status)) {
    query.status = filter.status;
  }

  return HostelFeeRecord.find(query).sort({ billingPeriod: -1 });
};

export const getHostelFeeById = async (id: string): Promise<IHostelFeeRecord> => {
  const record = await HostelFeeRecord.findById(id);
  if (!record) {
    throw new NotFoundError(`Hostel fee record with ID '${id}' was not found`);
  }
  return record;
};

export const getHostelFeeByPeriod = async (period: string): Promise<IHostelFeeRecord | null> => {
  return HostelFeeRecord.findOne({ billingPeriod: period });
};

export const createHostelFee = async (
  data: Partial<IHostelFeeRecord>,
  adminUser: IUser
): Promise<IHostelFeeRecord> => {
  const existing = await HostelFeeRecord.findOne({ billingPeriod: data.billingPeriod });
  if (existing) {
    throw new ConflictError(
      `A hostel fee record for billing period '${data.billingPeriod}' already exists.`
    );
  }

  const record = await HostelFeeRecord.create({
    billingPeriod: data.billingPeriod,
    amountPaise: data.amountPaise !== undefined ? data.amountPaise : DEFAULT_HOSTEL_FEE_PAISE,
    status: data.status || 'pending',
    effectiveDate: data.effectiveDate || new Date(),
    paidDate: data.paidDate,
    receiptReference: data.receiptReference,
    remarks: data.remarks,
    isOverridden: data.amountPaise !== undefined && data.amountPaise !== DEFAULT_HOSTEL_FEE_PAISE,
  });

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'CREATE',
    entityType: 'hostel_fee',
    entityId: record._id.toString(),
    changesSummary: `Created hostel fee for ${record.billingPeriod}: ${record.amountPaise} paise (₹${record.amountPaise / 100}), status: ${record.status}`,
  });

  invalidateLedgerPeriodCaches(record.billingPeriod);
  return record;
};

export const updateHostelFee = async (
  id: string,
  data: Partial<IHostelFeeRecord>,
  adminUser: IUser
): Promise<IHostelFeeRecord> => {
  const record = await HostelFeeRecord.findById(id);
  if (!record) {
    throw new NotFoundError(`Hostel fee record with ID '${id}' was not found`);
  }

  const prevAmount = record.amountPaise;
  const prevStatus = record.status;

  if (data.amountPaise !== undefined && data.amountPaise !== record.amountPaise) {
    record.amountPaise = data.amountPaise;
    record.isOverridden = true;
  }
  if (data.status !== undefined) record.status = data.status;
  if (data.effectiveDate !== undefined) record.effectiveDate = data.effectiveDate;
  if (data.paidDate !== undefined) record.paidDate = data.paidDate;
  if (data.receiptReference !== undefined) record.receiptReference = data.receiptReference;
  if (data.remarks !== undefined) record.remarks = data.remarks;

  await record.save();

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'UPDATE',
    entityType: 'hostel_fee',
    entityId: record._id.toString(),
    changesSummary: `Updated hostel fee ${record.billingPeriod}: Amount ${prevAmount}->${record.amountPaise} paise, Status ${prevStatus}->${record.status}`,
  });

  invalidateLedgerPeriodCaches(record.billingPeriod);
  return record;
};

export const deleteHostelFee = async (id: string, adminUser: IUser): Promise<boolean> => {
  const record = await HostelFeeRecord.findById(id);
  if (!record) {
    throw new NotFoundError(`Hostel fee record with ID '${id}' was not found`);
  }

  await HostelFeeRecord.findByIdAndDelete(id);

  invalidateLedgerPeriodCaches(record.billingPeriod);

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'DELETE',
    entityType: 'hostel_fee',
    entityId: id,
    changesSummary: `Deleted hostel fee record for period ${record.billingPeriod} (${record.amountPaise} paise)`,
  });

  return true;
};
