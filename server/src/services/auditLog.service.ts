import { AuditLog } from '../models/AuditLog.js';
import { NotFoundError } from '../utils/errors.js';
import { ListAuditLogsQuery } from '../validators/auditLog.validators.js';

function escapeRegex(text: string): string {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}

export const listAuditLogs = async (query: ListAuditLogsQuery) => {
  const { page, limit, search, action, entityType, startDate, endDate, sortBy, sortOrder } = query;

  const filter: Record<string, any> = {};

  if (action && action !== 'all') {
    filter.action = action;
  }

  if (entityType && entityType !== 'all') {
    filter.entityType = entityType;
  }

  if (startDate || endDate) {
    filter.timestamp = {};
    if (startDate) {
      filter.timestamp.$gte = new Date(
        startDate.includes('T') ? startDate : `${startDate}T00:00:00.000Z`
      );
    }
    if (endDate) {
      filter.timestamp.$lte = new Date(
        endDate.includes('T') ? endDate : `${endDate}T23:59:59.999Z`
      );
    }
  }

  if (search && search.trim()) {
    const escaped = escapeRegex(search.trim());
    filter.$or = [
      { changesSummary: { $regex: escaped, $options: 'i' } },
      { performerEmail: { $regex: escaped, $options: 'i' } },
      { entityId: { $regex: escaped, $options: 'i' } },
      { ipAddress: { $regex: escaped, $options: 'i' } },
    ];
  }

  const [total, logs, totalEvents, createCount, updateCount, deleteCount, loginCount] =
    await Promise.all([
      AuditLog.countDocuments(filter),
      AuditLog.find(filter)
        .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments({}),
      AuditLog.countDocuments({ action: 'CREATE' }),
      AuditLog.countDocuments({ action: 'UPDATE' }),
      AuditLog.countDocuments({ action: 'DELETE' }),
      AuditLog.countDocuments({ action: 'LOGIN' }),
    ]);

  return {
    logs,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
    stats: {
      totalEvents,
      createEvents: createCount,
      updateEvents: updateCount,
      deleteEvents: deleteCount,
      loginEvents: loginCount,
    },
  };
};

export const getAuditLogById = async (logId: string) => {
  const log = await AuditLog.findById(logId).lean();
  if (!log) {
    throw new NotFoundError(`Audit log with identifier '${logId}' was not found.`);
  }

  return log;
};

export const getAuditStats = async () => {
  const [byAction, byEntity, total] = await Promise.all([
    AuditLog.aggregate([
      { $group: { _id: '$action', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    AuditLog.aggregate([
      { $group: { _id: '$entityType', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    AuditLog.countDocuments({}),
  ]);

  return {
    total,
    byAction: byAction.reduce((acc, curr) => ({ ...acc, [curr._id]: curr.count }), {}),
    byEntity: byEntity.reduce((acc, curr) => ({ ...acc, [curr._id]: curr.count }), {}),
  };
};
