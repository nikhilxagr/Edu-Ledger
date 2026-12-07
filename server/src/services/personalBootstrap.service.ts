import { SystemSettings } from '../models/SystemSettings.js';
import { Student } from '../models/Student.js';
import { Room, RoomAssignment, RoomFeePlan } from '../models/RoomRegistry.js';
import { HostelDepositAccount, HostelStay } from '../models/HostelStay.js';
import { HostelFeeRecord } from '../models/HostelFeeRecord.js';
import { getLogicalMonthInTimeZone } from '../utils/date.js';
import { logger } from '../utils/logger.js';

export const PERSONAL_PROFILE = {
  studentId: 'nikhil_agrahari',
  displayName: 'Nikhil Agrahari',
  hostelName: 'Ahilya Sadan, Dayal Residency, Lucknow',
  roomId: 'room_ahilya_payable',
  roomNumber: 'Payable Room',
  monthlyFeePaise: 260000, // ₹2,600 / month
  joinedOn: '2026-12-01',
  joinedMonth: '2026-12',
} as const;

const LEGACY_PLACEHOLDERS = new Set([
  'Main Student Residence',
  'Hostel & Mess Residence',
  'Hostel Block',
  'Student Living & Hostel Management',
]);

/**
 * Idempotently provisions personal residence, room, fee schedule, and active stay
 * for Nikhil Agrahari at Ahilya Sadan, Dayal Residency, Lucknow (₹2,600/mo payable room).
 */
export async function ensurePersonalHostelDefaults(): Promise<void> {
  let settings = await SystemSettings.findOne({ key: 'singleton' });
  if (!settings) {
    settings = await SystemSettings.create({
      key: 'singleton',
      institutionName: PERSONAL_PROFILE.hostelName,
      hostelName: PERSONAL_PROFILE.hostelName,
      defaultHostelFeePaise: PERSONAL_PROFILE.monthlyFeePaise,
    });
  } else {
    let dirty = false;
    if (!settings.hostelName || LEGACY_PLACEHOLDERS.has(settings.hostelName)) {
      settings.hostelName = PERSONAL_PROFILE.hostelName;
      dirty = true;
    }
    if (!settings.institutionName || LEGACY_PLACEHOLDERS.has(settings.institutionName)) {
      settings.institutionName = PERSONAL_PROFILE.hostelName;
      dirty = true;
    }
    if (!settings.defaultHostelFeePaise) {
      settings.defaultHostelFeePaise = PERSONAL_PROFILE.monthlyFeePaise;
      dirty = true;
    }
    if (dirty) {
      await settings.save();
    }
  }

  const studentCount = await Student.countDocuments();
  if (studentCount === 0) {
    await Student.create({
      studentId: PERSONAL_PROFILE.studentId,
      displayName: PERSONAL_PROFILE.displayName,
      status: 'ACTIVE',
      mealEligibilityFrom: PERSONAL_PROFILE.joinedOn,
      mealEligibilityUntil: null,
      rosterOrder: 1,
    });
  }

  const roomCount = await Room.countDocuments();
  if (roomCount === 0) {
    await Room.create({
      roomId: PERSONAL_PROFILE.roomId,
      roomNumber: PERSONAL_PROFILE.roomNumber,
      roomLabel: PERSONAL_PROFILE.hostelName,
      capacity: 1,
      active: true,
    });
  }

  const assignmentCount = await RoomAssignment.countDocuments();
  if (assignmentCount === 0) {
    await RoomAssignment.create({
      assignmentId: 'assign_nikhil_ahilya',
      memberId: PERSONAL_PROFILE.studentId,
      roomId: PERSONAL_PROFILE.roomId,
      effectiveFromMonth: PERSONAL_PROFILE.joinedMonth,
      effectiveUntilMonth: null,
      effectiveFromDate: PERSONAL_PROFILE.joinedOn,
      effectiveUntilDate: null,
      createdByRole: 'super_admin',
    });
  }

  const planCount = await RoomFeePlan.countDocuments();
  if (planCount === 0) {
    await RoomFeePlan.create({
      feePlanId: 'plan_nikhil_ahilya',
      memberId: PERSONAL_PROFILE.studentId,
      amountPaise: PERSONAL_PROFILE.monthlyFeePaise,
      effectiveFromMonth: PERSONAL_PROFILE.joinedMonth,
      effectiveUntilMonth: null,
      dueDay: 5,
      reason: `Monthly payable room rent — ${PERSONAL_PROFILE.hostelName}`,
      createdByRole: 'super_admin',
    });
  }

  const stayCount = await HostelStay.countDocuments();
  if (stayCount === 0) {
    const stayId = 'stay_nikhil_ahilya';
    await HostelStay.create({
      stayId,
      memberId: PERSONAL_PROFILE.studentId,
      joinedOn: PERSONAL_PROFILE.joinedOn,
      expectedLeaveOn: null,
      actualLeftOn: null,
      status: 'ACTIVE',
      initialRoomId: PERSONAL_PROFILE.roomId,
      currentRoomId: PERSONAL_PROFILE.roomId,
      auditTrail: [
        {
          event: 'ADMITTED',
          timestamp: new Date(),
          actorRole: 'super_admin',
          note: `${PERSONAL_PROFILE.hostelName} · ${PERSONAL_PROFILE.roomNumber} (₹2,600/mo)`,
        },
      ],
    });

    await HostelDepositAccount.findOneAndUpdate(
      { stayId },
      {
        $setOnInsert: {
          stayId,
          memberId: PERSONAL_PROFILE.studentId,
          required: false,
          expectedDepositPaise: 0,
          status: 'NOT_REQUIRED',
        },
      },
      { upsert: true }
    );
  }

  const feeCount = await HostelFeeRecord.countDocuments();
  if (feeCount === 0) {
    const currentMonth = getLogicalMonthInTimeZone();
    await HostelFeeRecord.create({
      billingPeriod: currentMonth >= PERSONAL_PROFILE.joinedMonth ? currentMonth : PERSONAL_PROFILE.joinedMonth,
      amountPaise: PERSONAL_PROFILE.monthlyFeePaise,
      status: 'pending',
      remarks: `${PERSONAL_PROFILE.roomNumber} · ${PERSONAL_PROFILE.hostelName} (${PERSONAL_PROFILE.displayName})`,
      isOverridden: false,
    });
  }

  logger.info('Personal hostel defaults verified', {
    resident: PERSONAL_PROFILE.displayName,
    hostel: PERSONAL_PROFILE.hostelName,
    monthlyFeePaise: PERSONAL_PROFILE.monthlyFeePaise,
  });
}
