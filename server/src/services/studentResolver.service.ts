import { Student, IStudent } from '../models/Student.js';
import { isValidLogicalDate } from '../utils/date.js';
import { AppError, ConflictError, NotFoundError } from '../utils/errors.js';

export function isStudentEligibleOn(
  student: Pick<IStudent, 'status' | 'mealEligibilityFrom' | 'mealEligibilityUntil'>,
  date: string
): boolean {
  return (
    student.status === 'ACTIVE' &&
    student.mealEligibilityFrom !== null &&
    student.mealEligibilityFrom <= date &&
    (student.mealEligibilityUntil === null || date <= student.mealEligibilityUntil)
  );
}

export const studentResolver = {
  async listCurrent() {
    return Student.find({ status: 'ACTIVE' })
      .sort({ rosterOrder: 1, studentId: 1 })
      .lean();
  },

  async listAll() {
    return Student.find({})
      .sort({ rosterOrder: 1, studentId: 1 })
      .lean();
  },

  async listEligibleOn(date: string) {
    if (!isValidLogicalDate(date)) {
      throw new AppError('Date must be a valid calendar date in YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
    }
    const students = await Student.find({ status: 'ACTIVE' })
      .sort({ rosterOrder: 1, studentId: 1 })
      .lean();
    return students.filter((s) => isStudentEligibleOn(s, date));
  },

  async listEligibleOnDates(dates: string[]) {
    dates.forEach((d) => {
      if (!isValidLogicalDate(d)) {
        throw new AppError(`Invalid calendar date: ${d}`, 400, 'VALIDATION_ERROR');
      }
    });
    if (dates.length === 0) return new Map<string, ReturnType<typeof Array.prototype.filter>>();
    const students = await Student.find({ status: 'ACTIVE' })
      .sort({ rosterOrder: 1, studentId: 1 })
      .lean();
    return new Map(
      dates.map((date) => [date, students.filter((s) => isStudentEligibleOn(s, date))])
    );
  },

  async assertKnown(studentId: string) {
    const student = await Student.findOne({ studentId }).lean();
    if (!student) {
      throw new NotFoundError(`Student '${studentId}' was not found.`);
    }
    return student;
  },

  async assertEligible(studentId: string, date: string) {
    if (!isValidLogicalDate(date)) {
      throw new AppError('Date must be a valid calendar date in YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
    }
    const student = await Student.findOne({ studentId }).lean();
    if (!student) {
      throw new NotFoundError(`Student '${studentId}' was not found.`);
    }
    if (!isStudentEligibleOn(student, date)) {
      throw new ConflictError(`Student '${student.displayName}' is not eligible for meals on ${date}.`);
    }
    return student;
  },
};
