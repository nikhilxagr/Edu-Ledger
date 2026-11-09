import { SystemSettings, ISystemSettings } from '../models/SystemSettings.js';
import { APP_TIMEZONE, isValidLogicalDate, isValidLogicalMonth, firstDateOfMonth, lastDateOfMonth, getPreviousLogicalDate } from '../utils/date.js';
import { AppError, ConflictError } from '../utils/errors.js';

export const getSystemSettings = async (): Promise<ISystemSettings> => {
  let doc = await SystemSettings.findOne({ key: 'singleton' });
  if (!doc) {
    doc = await SystemSettings.create({ key: 'singleton', timezone: APP_TIMEZONE });
  }
  return doc;
};

export const updateSystemSettings = async (input: {
  financialStartDate?: string | null;
  institutionName?: string;
  hostelName?: string;
  academicTerm?: string;
  defaultHostelFeePaise?: number;
  defaultMealRatesPaise?: Partial<ISystemSettings['defaultMealRatesPaise']>;
  expectedRevision?: number;
  actorEmail?: string;
}): Promise<ISystemSettings> => {
  const doc = await getSystemSettings();

  if (
    input.expectedRevision !== undefined &&
    input.expectedRevision !== doc.revision
  ) {
    throw new ConflictError('System settings were updated concurrently. Reload and retry.');
  }

  if (input.financialStartDate !== undefined) {
    if (input.financialStartDate !== null && !isValidLogicalDate(input.financialStartDate)) {
      throw new AppError('financialStartDate must be null or a valid YYYY-MM-DD date.', 400, 'VALIDATION_ERROR');
    }
    doc.financialStartDate = input.financialStartDate;
    doc.configuredAt = new Date();
    doc.configuredBy = input.actorEmail || 'super_admin';
  }

  if (input.institutionName !== undefined) doc.institutionName = input.institutionName.trim();
  if (input.hostelName !== undefined) doc.hostelName = input.hostelName.trim();
  if (input.academicTerm !== undefined) doc.academicTerm = input.academicTerm.trim();
  if (input.defaultHostelFeePaise !== undefined) doc.defaultHostelFeePaise = input.defaultHostelFeePaise;
  if (input.defaultMealRatesPaise) {
    doc.defaultMealRatesPaise = {
      ...doc.defaultMealRatesPaise,
      ...input.defaultMealRatesPaise,
    };
  }

  doc.revision += 1;
  await doc.save();
  return doc;
};

export const getMonthScope = async (month: string) => {
  if (!isValidLogicalMonth(month)) {
    throw new AppError('Month must use YYYY-MM format.', 400, 'VALIDATION_ERROR');
  }
  const settings = await SystemSettings.findOne({ key: 'singleton' }).lean();
  const financialStartDate = settings?.financialStartDate ?? null;
  const first = firstDateOfMonth(month);
  const last = lastDateOfMonth(month);

  if (!financialStartDate) {
    return {
      month,
      financialStartDate: null,
      kind: 'operational' as const,
      historicalEndDate: null,
      operationalStartDate: first,
      operationalEndDate: last,
    };
  }

  if (last < financialStartDate) {
    return {
      month,
      financialStartDate,
      kind: 'historical' as const,
      historicalEndDate: last,
      operationalStartDate: null,
      operationalEndDate: null,
    };
  }

  if (first >= financialStartDate) {
    return {
      month,
      financialStartDate,
      kind: 'operational' as const,
      historicalEndDate: null,
      operationalStartDate: first,
      operationalEndDate: last,
    };
  }

  return {
    month,
    financialStartDate,
    kind: 'partial' as const,
    historicalEndDate: getPreviousLogicalDate(financialStartDate),
    operationalStartDate: financialStartDate,
    operationalEndDate: last,
  };
};

export const assertOperationalFinancialDate = async (date: string): Promise<void> => {
  if (!isValidLogicalDate(date)) {
    throw new AppError('Date must use YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
  }
  const settings = await SystemSettings.findOne({ key: 'singleton' }).lean();
  const financialStartDate = settings?.financialStartDate ?? null;
  if (financialStartDate && date < financialStartDate) {
    throw new ConflictError(
      `Date ${date} is prior to financialStartDate (${financialStartDate}) and is locked as historical.`
    );
  }
};
