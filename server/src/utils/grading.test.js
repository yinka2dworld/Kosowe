import assert from 'node:assert/strict';
import test from 'node:test';
import { averageOf, descriptorFor, findGradeRow, gradeResult } from './grading.js';
import { DEFAULT_GRADING_SCALE } from '../models/common.js';

test('averageOf counts zero scores instead of dropping them', () => {
  assert.equal(averageOf([100, 0]), 50);
  assert.equal(averageOf([0, 0, 0]), 0);
  assert.equal(averageOf([]), 0);
  assert.equal(averageOf([50, null, undefined, '', Number.NaN]), 50);
  assert.equal(averageOf([80, 40, 60]), 60);
});

test('findGradeRow matches fractional scores against the grading scale', () => {
  assert.equal(findGradeRow(DEFAULT_GRADING_SCALE, 74.5).grade, 'B2');
  assert.equal(findGradeRow(DEFAULT_GRADING_SCALE, 39.9).grade, 'F9');
  assert.equal(findGradeRow([], 50), null);
});

test('gradeResult validates score bounds and grades the total', () => {
  const result = gradeResult({
    scores: { ca1: 20, ca2: 20, exam: 60 },
    settings: { ca1Max: 20, ca2Max: 20, examMax: 60 },
    scale: DEFAULT_GRADING_SCALE,
  });
  assert.deepEqual(result, { total: 100, grade: 'A1', remark: 'Excellent' });
  assert.throws(
    () => gradeResult({ scores: { ca1: 25 }, settings: { ca1Max: 20 } }),
    /CA1 cannot exceed 20/
  );
  assert.throws(() => gradeResult({ scores: { exam: -1 } }), /cannot be negative/);
});

test('descriptorFor returns an encouraging remark for each band', () => {
  assert.match(descriptorFor(80), /outstanding/i);
  assert.match(descriptorFor(10), /improvement/i);
});
