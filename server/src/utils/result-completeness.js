function idOf(value) {
  return String(value?._id || value);
}

export function countMissingResultPairs(studentIds, subjectIds, results, { publishedOnly = false } = {}) {
  const completed = new Set(
    results
      .filter((result) => !publishedOnly || result.status === 'published')
      .map((result) => `${idOf(result.student)}:${idOf(result.subject)}`)
  );
  let missing = 0;

  for (const studentId of studentIds) {
    for (const subjectId of subjectIds) {
      if (!completed.has(`${idOf(studentId)}:${idOf(subjectId)}`)) missing += 1;
    }
  }

  return missing;
}
