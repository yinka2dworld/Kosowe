import { DEFAULT_GRADING_SCALE } from '../models/common.js';
import { ApiError } from './api.js';

/** Find the grading row for a score, gracefully handling fractional scores. */
export function findGradeRow(scale = [], score = 0) {
  if (!scale.length) return null;
  const exact = scale.find((entry) => score >= entry.min && score <= entry.max);
  if (exact) return exact;
  const sorted = [...scale].sort((a, b) => a.min - b.min);
  const below = sorted.filter((entry) => entry.min <= score);
  return below.length ? below[below.length - 1] : sorted[0];
}

/**
 * Compute total + grade for a result.
 * School settings control the maximum obtainable marks per assessment.
 */
export function gradeResult({ scores = {}, settings = {}, scale } = {}) {
  const ca1Max = settings.ca1Max ?? 20;
  const ca2Max = settings.ca2Max ?? 20;
  const examMax = settings.examMax ?? 60;
  const gradingScale = scale || settings.gradingScale || DEFAULT_GRADING_SCALE;

  const ca1 = Number(scores.ca1 || 0);
  const ca2 = Number(scores.ca2 || 0);
  const exam = Number(scores.exam || 0);

  if (ca1 < 0 || ca2 < 0 || exam < 0) {
    throw new ApiError(400, 'Scores cannot be negative.');
  }
  if (ca1 > ca1Max) throw new ApiError(400, `CA1 cannot exceed ${ca1Max}.`);
  if (ca2 > ca2Max) throw new ApiError(400, `CA2 cannot exceed ${ca2Max}.`);
  if (exam > examMax) throw new ApiError(400, `Exam score cannot exceed ${examMax}.`);

  const total = Math.round((ca1 + ca2 + exam) * 100) / 100;
  const row = findGradeRow(gradingScale, total) || {};

  return {
    total,
    grade: row.grade || '',
    remark: row.remark || '',
  };
}

export function averageOf(values = []) {
  // Zero is a valid score and must count towards the average.
  const valid = values.filter(
    (value) =>
      value !== null &&
      value !== undefined &&
      value !== '' &&
      Number.isFinite(Number(value)) &&
      Number(value) >= 0
  );
  if (!valid.length) return 0;
  return (
    Math.round((valid.reduce((sum, value) => sum + Number(value), 0) / valid.length) * 100) / 100
  );
}

export function descriptorFor(average) {
  if (average >= 75) return 'An outstanding performance. Keep it up!';
  if (average >= 65) return 'A very good result. There is room to aim even higher.';
  if (average >= 55) return 'A solid performance with clear progress.';
  if (average >= 45) return 'A fair result. More consistent study will improve it.';
  return 'This result needs improvement. Please work closely with the teacher.';
}
