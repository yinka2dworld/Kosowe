import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countMissingResultPairs } from './result-completeness.js';

test('counts each student-subject result that has not been saved', () => {
  const missing = countMissingResultPairs(
    ['student-1', 'student-2'],
    ['math', 'english'],
    [
      { student: 'student-1', subject: 'math', status: 'published' },
      { student: 'student-1', subject: 'english', status: 'draft' },
      { student: 'student-2', subject: 'math', status: 'published' },
    ]
  );

  assert.equal(missing, 1);
});

test('requires teacher report results to be published', () => {
  const missing = countMissingResultPairs(
    ['student-1'],
    ['math'],
    [{ student: 'student-1', subject: 'math', status: 'draft' }],
    { publishedOnly: true }
  );

  assert.equal(missing, 1);
});

test('accepts a complete set of published student-subject results', () => {
  const missing = countMissingResultPairs(
    ['student-1', 'student-2'],
    ['math'],
    [
      { student: 'student-1', subject: 'math', status: 'published' },
      { student: 'student-2', subject: 'math', status: 'published' },
    ],
    { publishedOnly: true }
  );

  assert.equal(missing, 0);
});
