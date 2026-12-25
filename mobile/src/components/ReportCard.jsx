import { ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatDate, termLabel } from '../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../theme';

function InfoItem({ label, value }) {
  return (
    <View style={{ width: '48%' }}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || '—'}</Text>
    </View>
  );
}

function SummaryCell({ label, value, hint }) {
  return (
    <View style={styles.summaryCell}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
      {hint ? <Text style={styles.summaryHint}>{hint}</Text> : null}
    </View>
  );
}

export function ReportCardView({ report }) {
  const { school } = useAuth();
  const { colors: themeColors } = useTheme();
  const summary = report.summary || {};
  const attendance = summary.attendance || {};
  const gradeColors = {
    A1: themeColors.success,
    B2: themeColors.success,
    B3: themeColors.success,
    C4: themeColors.info,
    C5: themeColors.info,
    C6: themeColors.info,
    D7: themeColors.warning,
    E8: themeColors.warning,
    F9: themeColors.danger,
  };

  return (
    <View>
      <View style={styles.header}>
        <View style={styles.schoolMark}>
          <Ionicons name="school" size={20} color={colors.white} />
        </View>
        <Text style={styles.schoolName}>{school?.name || 'Kosowe School'}</Text>
        {school?.address ? <Text style={styles.schoolAddress}>{school.address}</Text> : null}
        <Text style={styles.reportTitle}>TERMINAL REPORT CARD</Text>
        <Text style={styles.term}>{termLabel(report.term)}</Text>
      </View>

      <View style={styles.infoGrid}>
        <InfoItem label="Student" value={report.student?.fullName} />
        <InfoItem label="Admission no" value={report.student?.admissionNo} />
        <InfoItem label="Class" value={report.student?.class?.name} />
        <InfoItem
          label="Position"
          value={summary.position ? `${summary.position} of ${summary.outOf}` : '—'}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tableScroll}>
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHead]}>
            <Text style={[styles.th, styles.subjectCol]}>Subject</Text>
            <Text style={[styles.th, styles.numCol]}>CA1</Text>
            <Text style={[styles.th, styles.numCol]}>CA2</Text>
            <Text style={[styles.th, styles.scoreCol]}>Exam</Text>
            <Text style={[styles.th, styles.scoreCol]}>Total</Text>
            <Text style={[styles.th, styles.gradeCol]}>Grade</Text>
            <Text style={[styles.th, styles.remarkCol]}>Remark</Text>
          </View>
          {report.results?.length ? (
            report.results.map((result) => (
              <View key={result.id} style={styles.tableRow}>
                <Text style={[styles.td, styles.subjectCol, styles.subjectName]} numberOfLines={2}>
                  {result.subject?.name || 'Subject'}
                </Text>
                <Text style={[styles.td, styles.numCol]}>{result.scores?.ca1 ?? 0}</Text>
                <Text style={[styles.td, styles.numCol]}>{result.scores?.ca2 ?? 0}</Text>
                <Text style={[styles.td, styles.scoreCol]}>{result.scores?.exam ?? 0}</Text>
                <Text style={[styles.td, styles.scoreCol, styles.total]}>{result.total}</Text>
                <Text
                  style={[
                    styles.td,
                    styles.gradeCol,
                    styles.grade,
                    { color: gradeColors[result.grade] || themeColors.muted },
                  ]}
                >
                  {result.grade}
                </Text>
                <Text style={[styles.td, styles.remarkCol]} numberOfLines={2}>
                  {result.remark || '—'}
                </Text>
              </View>
            ))
          ) : (
            <View style={styles.emptyRow}>
              <Text style={styles.emptyRowText}>No published results for this term.</Text>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={styles.summaryGrid}>
        <SummaryCell label="Subjects" value={summary.subjects || 0} />
        <SummaryCell
          label="Average"
          value={`${summary.average || 0}%`}
          hint={summary.grade ? `Grade ${summary.grade}` : undefined}
        />
        <SummaryCell
          label="Attendance"
          value={`${attendance.rate || 0}%`}
          hint={`${attendance.present || 0} present · ${attendance.absent || 0} absent`}
        />
        <SummaryCell label="Descriptor" value={summary.descriptor || '—'} />
      </View>

      <View style={styles.signatures}>
        <View style={styles.signature}>
          <View style={styles.signatureLine} />
          <Text style={styles.signatureLabel}>Form teacher’s remark</Text>
        </View>
        <View style={styles.signature}>
          <View style={styles.signatureLine} />
          <Text style={styles.signatureLabel}>Principal’s signature</Text>
        </View>
      </View>

      <Text style={styles.footer}>
        Generated by Kosowe by RainIO Technologies Limited on {formatDate(new Date())} · This report
        is invalid without the school stamp.
      </Text>
    </View>
  );
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[character];
  });
}

export function buildReportHtml(report, school) {
  const summary = report.summary || {};
  const attendance = summary.attendance || {};
  const rows = (report.results || [])
    .map(
      (result) => `<tr>
        <td><strong>${escapeHtml(result.subject?.name || 'Subject')}</strong></td>
        <td class="center">${escapeHtml(result.scores?.ca1 ?? 0)}</td>
        <td class="center">${escapeHtml(result.scores?.ca2 ?? 0)}</td>
        <td class="center">${escapeHtml(result.scores?.exam ?? 0)}</td>
        <td class="center total">${escapeHtml(result.total)}</td>
        <td class="center grade">${escapeHtml(result.grade)}</td>
        <td>${escapeHtml(result.remark || '—')}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8" />
  <style>
    @page { size: A4; margin: 28px; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1c261f; font-size: 11px; }
    .head { text-align: center; border-bottom: 3px solid #22503c; padding-bottom: 14px; }
    .school { font-family: Georgia, 'Times New Roman', serif; font-size: 22px; font-weight: 800; color: #0d211a; text-transform: uppercase; letter-spacing: -0.4px; }
    .address { color: #5d665e; font-size: 10px; margin-top: 3px; }
    .title { margin-top: 12px; font-size: 10px; font-weight: 800; letter-spacing: 3px; color: #8b9187; }
    .term { margin-top: 3px; color: #22503c; font-weight: 700; }
    .grid { display: flex; flex-wrap: wrap; margin-top: 16px; gap: 8px 24px; }
    .item { width: 22%; }
    .label { font-size: 8px; font-weight: 800; letter-spacing: 0.8px; text-transform: uppercase; color: #8b9187; }
    .value { margin-top: 2px; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 10px; }
    th { background: #163429; color: #fff; text-align: left; padding: 6px 5px; font-weight: 600; }
    td { border-top: 1px solid #e5dece; padding: 5px; color: #1c261f; }
    .center { text-align: center; }
    .total { font-weight: 800; }
    .grade { font-weight: 800; color: #b45309; }
    .summary { display: flex; gap: 8px; margin-top: 14px; }
    .summary div { flex: 1; background: #f7f3e8; border-radius: 6px; padding: 8px; }
    .summary strong { display: block; font-size: 14px; margin-top: 2px; }
    .sign { display: flex; gap: 60px; margin-top: 40px; }
    .sign div { flex: 1; border-top: 1px solid #8b9187; padding-top: 4px; color: #8b9187; font-size: 8px; text-transform: uppercase; letter-spacing: 0.6px; }
    .footer { margin-top: 26px; text-align: center; color: #8b9187; font-size: 8px; }
  </style></head>
  <body>
    <div class="head">
      <div class="school">${escapeHtml(school?.name || 'Kosowe School')}</div>
      ${school?.address ? `<div class="address">${escapeHtml(school.address)}</div>` : ''}
      <div class="title">TERMINAL REPORT CARD</div>
      <div class="term">${escapeHtml(termLabel(report.term))}</div>
    </div>
    <div class="grid">
      <div class="item"><div class="label">Student</div><div class="value">${escapeHtml(report.student?.fullName)}</div></div>
      <div class="item"><div class="label">Admission no</div><div class="value">${escapeHtml(report.student?.admissionNo)}</div></div>
      <div class="item"><div class="label">Class</div><div class="value">${escapeHtml(report.student?.class?.name || '—')}</div></div>
      <div class="item"><div class="label">Position</div><div class="value">${summary.position ? `${summary.position} of ${summary.outOf}` : '—'}</div></div>
    </div>
    <table>
      <thead><tr><th>Subject</th><th class="center">CA1</th><th class="center">CA2</th><th class="center">Exam</th><th class="center">Total</th><th class="center">Grade</th><th>Remark</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="7" class="center" style="padding:18px;color:#8b9187">No published results for this term.</td></tr>'}</tbody>
    </table>
    <div class="summary">
      <div><div class="label">Subjects</div><strong>${summary.subjects || 0}</strong></div>
      <div><div class="label">Average</div><strong>${summary.average || 0}% ${summary.grade ? `· ${escapeHtml(summary.grade)}` : ''}</strong></div>
      <div><div class="label">Attendance</div><strong>${attendance.rate || 0}%</strong></div>
      <div><div class="label">Descriptor</div><strong>${escapeHtml(summary.descriptor || '—')}</strong></div>
    </div>
    <div class="sign"><div>Form teacher's remark</div><div>Principal's signature</div></div>
    <div class="footer">Generated by Kosowe by RainIO Technologies Limited on ${escapeHtml(formatDate(new Date()))} · This report is invalid without the school stamp.</div>
  </body></html>`;
}

export function buildClassReportHtml(reports, school) {
  const pages = reports
    .map((report, index) => {
      const summary = report.summary || {};
      const attendance = summary.attendance || {};
      const rows = (report.results || [])
        .map(
          (result) => `<tr>
            <td><strong>${escapeHtml(result.subject?.name || 'Subject')}</strong></td>
            <td class="center">${escapeHtml(result.scores?.ca1 ?? 0)}</td>
            <td class="center">${escapeHtml(result.scores?.ca2 ?? 0)}</td>
            <td class="center">${escapeHtml(result.scores?.exam ?? 0)}</td>
            <td class="center total">${escapeHtml(result.total)}</td>
            <td class="center grade">${escapeHtml(result.grade)}</td>
            <td>${escapeHtml(result.remark || '—')}</td>
          </tr>`
        )
        .join('');
      return `<section class="page${index === reports.length - 1 ? ' last-page' : ''}">
        <header>
          <h1>${escapeHtml(school?.name || 'Kosowe School')}</h1>
          ${school?.address ? `<p>${escapeHtml(school.address)}</p>` : ''}
          <h2>TERMINAL REPORT CARD</h2>
          <strong>${escapeHtml(termLabel(report.term))}</strong>
        </header>
        <div class="student">
          <div><small>Student</small><strong>${escapeHtml(report.student?.fullName)}</strong></div>
          <div><small>Admission no</small><strong>${escapeHtml(report.student?.admissionNo)}</strong></div>
          <div><small>Class</small><strong>${escapeHtml(report.student?.class?.name || '—')}</strong></div>
          <div><small>Position</small><strong>${summary.position ? `${summary.position} of ${summary.outOf}` : '—'}</strong></div>
        </div>
        <table>
          <thead><tr><th>Subject</th><th>CA1</th><th>CA2</th><th>Exam</th><th>Total</th><th>Grade</th><th>Remark</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="7" class="empty">No results for this term.</td></tr>'}</tbody>
        </table>
        <div class="summary">
          <div><small>Subjects</small><strong>${summary.subjects || 0}</strong></div>
          <div><small>Average</small><strong>${summary.average || 0}% ${summary.grade ? `· ${escapeHtml(summary.grade)}` : ''}</strong></div>
          <div><small>Attendance</small><strong>${attendance.rate || 0}%</strong><span>${attendance.present || 0} present · ${attendance.absent || 0} absent</span></div>
          <div><small>Descriptor</small><strong>${escapeHtml(summary.descriptor || '—')}</strong></div>
        </div>
        <div class="signatures"><span>Form teacher's remark</span><span>Principal's signature</span></div>
        <footer>Generated by Kosowe by RainIO Technologies Limited on ${escapeHtml(formatDate(new Date()))} · This report is invalid without the school stamp.</footer>
      </section>`;
    })
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
    @page { size: A4; margin: 28px; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1c261f; font-size: 11px; }
    .page { break-after: page; page-break-after: always; }
    .last-page { break-after: auto; page-break-after: auto; }
    header { text-align: center; border-bottom: 3px solid #22503c; padding-bottom: 14px; }
    h1 { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #0d211a; font-size: 22px; text-transform: uppercase; }
    header p { margin: 3px 0 0; color: #5d665e; font-size: 10px; }
    h2 { margin: 12px 0 3px; color: #8b9187; font-size: 10px; letter-spacing: 3px; }
    header strong { color: #22503c; }
    .student { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 16px; }
    small { display: block; color: #8b9187; font-size: 8px; font-weight: 800; letter-spacing: .8px; text-transform: uppercase; }
    .student strong { display: block; margin-top: 3px; }
    table { width: 100%; margin-top: 16px; border-collapse: collapse; font-size: 10px; }
    th { padding: 6px 5px; background: #163429; color: #fff; text-align: left; }
    td { padding: 5px; border-top: 1px solid #e5dece; }
    .center { text-align: center; }
    .total, .grade { font-weight: 800; }
    .empty { padding: 18px; color: #8b9187; text-align: center; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 14px; }
    .summary div { padding: 8px; border-radius: 6px; background: #f7f3e8; }
    .summary strong, .summary span { display: block; margin-top: 3px; }
    .summary strong { font-size: 14px; }
    .summary span { color: #5d665e; font-size: 8px; }
    .signatures { display: flex; gap: 60px; margin-top: 40px; }
    .signatures span { flex: 1; border-top: 1px solid #8b9187; padding-top: 4px; color: #8b9187; font-size: 8px; text-transform: uppercase; }
    footer { margin-top: 26px; color: #8b9187; font-size: 8px; text-align: center; }
  </style></head><body>${pages}</body></html>`;
}

const styles = createThemedStyles(() => ({
  header: { alignItems: 'center', borderBottomWidth: 2, borderBottomColor: colors.chalkLight, paddingBottom: 14 },
  schoolMark: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.chalkLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  schoolName: {
    fontFamily: fonts.display,
    fontWeight: '700',
    fontSize: 18,
    letterSpacing: -0.2,
    color: colors.text,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  schoolAddress: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 9,
    color: colors.muted,
    textAlign: 'center',
  },
  reportTitle: {
    marginTop: 11,
    fontFamily: fonts.bold,
    fontSize: 8.5,
    letterSpacing: 2.4,
    color: colors.muted,
  },
  term: { marginTop: 2, fontFamily: fonts.bold, fontSize: 11, color: colors.brand700 },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
    rowGap: 9,
  },
  infoLabel: {
    fontFamily: fonts.bold,
    fontSize: 7.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: colors.subtle,
  },
  infoValue: { marginTop: 2, fontFamily: fonts.bold, fontSize: 11, color: colors.text },

  tableScroll: { marginTop: 14 },
  table: {
    minWidth: 500,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    minHeight: 32,
  },
  tableHead: {
    backgroundColor: colors.chalkLight,
    borderTopWidth: 0,
    minHeight: 30,
  },
  th: { fontFamily: fonts.bold, fontSize: 8.5, color: colors.white, paddingHorizontal: 5 },
  td: { fontFamily: fonts.regular, fontSize: 9.5, color: colors.text, paddingHorizontal: 5, paddingVertical: 6 },
  subjectCol: { width: 126 },
  numCol: { width: 38, textAlign: 'center' },
  scoreCol: { width: 44, textAlign: 'center' },
  gradeCol: { width: 42, textAlign: 'center' },
  remarkCol: { width: 120 },
  subjectName: { fontFamily: fonts.semibold },
  total: { fontFamily: fonts.bold },
  grade: { fontFamily: fonts.display, fontWeight: '700' },
  emptyRow: { padding: 16, alignItems: 'center' },
  emptyRowText: { fontFamily: fonts.regular, fontSize: 10, color: colors.subtle },

  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  summaryCell: {
    width: '48.5%',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 9,
  },
  summaryLabel: {
    fontFamily: fonts.bold,
    fontSize: 7.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: colors.subtle,
  },
  summaryValue: { marginTop: 2, fontFamily: fonts.display, fontWeight: '700', fontSize: 14, color: colors.text },
  summaryHint: { marginTop: 1, fontFamily: fonts.regular, fontSize: 8.5, color: colors.muted },

  signatures: { flexDirection: 'row', gap: 24, marginTop: 30 },
  signature: { flex: 1 },
  signatureLine: { borderBottomWidth: 1, borderBottomColor: colors.borderStrong, height: 14 },
  signatureLabel: {
    marginTop: 4,
    fontFamily: fonts.semibold,
    fontSize: 7.5,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.subtle,
  },
  footer: {
    marginTop: 20,
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 8,
    color: colors.subtle,
  },
}));
