import { useQuery } from '@tanstack/react-query';
import { GraduationCap, Printer } from 'lucide-react';
import api, { getErrorMessage } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDate, termLabel } from '../lib/utils.js';
import { Button, ErrorPanel, Modal, Spinner } from './ui.jsx';

const gradeTone = {
  A1: 'text-brand-700',
  B2: 'text-brand-700',
  B3: 'text-brand-700',
  C4: 'text-sky-700',
  C5: 'text-sky-700',
  C6: 'text-sky-700',
  D7: 'text-amber-700',
  E8: 'text-amber-700',
  F9: 'text-rose-700',
};

function ReportBody({ report, printArea = true }) {
  const { school } = useAuth();
  const summary = report.summary;
  const attendance = summary.attendance || {};

  return (
    <div className={printArea ? 'print-area' : undefined}>
      <div className="border-b-2 border-brand-800 pb-4 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-800 text-white">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-xl font-display font-bold uppercase tracking-tight text-brand-900">
              {school?.name || 'Kosowe School'}
            </h2>
            {school?.address ? (
              <p className="text-[10px] text-slate-500">{school.address}</p>
            ) : null}
          </div>
        </div>
        <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
          Terminal Report Card
        </p>
        <p className="mt-0.5 text-xs font-semibold text-brand-800">{termLabel(report.term)}</p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 text-[11px] sm:grid-cols-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Student</p>
          <p className="mt-0.5 font-bold text-slate-800">{report.student.fullName}</p>
        </div>
        <div>
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Admission no</p>
          <p className="mt-0.5 font-semibold text-slate-700">{report.student.admissionNo}</p>
        </div>
        <div>
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Class</p>
          <p className="mt-0.5 font-semibold text-slate-700">{report.student.class?.name || '—'}</p>
        </div>
        <div>
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Position</p>
          <p className="mt-0.5 font-semibold text-slate-700">
            {summary.position ? `${summary.position} of ${summary.outOf}` : '—'}
          </p>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-brand-800 text-left text-white">
              <th className="px-2.5 py-2 font-semibold">Subject</th>
              <th className="px-2 py-2 text-center font-semibold">CA1</th>
              <th className="px-2 py-2 text-center font-semibold">CA2</th>
              <th className="px-2 py-2 text-center font-semibold">Exam</th>
              <th className="px-2 py-2 text-center font-semibold">Total</th>
              <th className="px-2 py-2 text-center font-semibold">Grade</th>
              <th className="px-2.5 py-2 font-semibold">Remark</th>
            </tr>
          </thead>
          <tbody>
            {report.results.map((result) => (
              <tr key={result.id} className="border-t border-slate-100">
                <td className="px-2.5 py-1.5 font-semibold text-slate-800">
                  {result.subject?.name || 'Subject'}
                </td>
                <td className="px-2 py-1.5 text-center text-slate-600">{result.scores?.ca1 ?? 0}</td>
                <td className="px-2 py-1.5 text-center text-slate-600">{result.scores?.ca2 ?? 0}</td>
                <td className="px-2 py-1.5 text-center text-slate-600">{result.scores?.exam ?? 0}</td>
                <td className="px-2 py-1.5 text-center font-bold text-slate-800">{result.total}</td>
                <td
                  className={`px-2 py-1.5 text-center font-display font-bold ${
                    gradeTone[result.grade] || 'text-slate-700'
                  }`}
                >
                  {result.grade}
                </td>
                <td className="px-2.5 py-1.5 text-slate-500">{result.remark || '—'}</td>
              </tr>
            ))}
            {!report.results.length ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                  No results have been published for this term.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div className="rounded-lg bg-slate-50 px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Subjects</p>
          <p className="mt-0.5 text-base font-display font-bold text-slate-800">{summary.subjects}</p>
        </div>
        <div className="rounded-lg bg-slate-50 px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Average</p>
          <p className="mt-0.5 text-base font-display font-bold text-slate-800">
            {summary.average}% {summary.grade ? `· ${summary.grade}` : ''}
          </p>
        </div>
        <div className="rounded-lg bg-slate-50 px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Attendance</p>
          <p className="mt-0.5 text-base font-display font-bold text-slate-800">
            {attendance.rate || 0}%{' '}
            <span className="text-[10px] font-semibold text-slate-400">
              ({attendance.present || 0} present, {attendance.absent || 0} absent)
            </span>
          </p>
        </div>
        <div className="rounded-lg bg-slate-50 px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Descriptor</p>
          <p className="mt-0.5 text-sm font-bold text-slate-800">{summary.descriptor || '—'}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-8 sm:grid-cols-2">
        <div>
          <div className="border-b border-slate-300 pb-1" />
          <p className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
            Form teacher's remark
          </p>
        </div>
        <div>
          <div className="border-b border-slate-300 pb-1" />
          <p className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
            Principal's signature
          </p>
        </div>
      </div>

      <p className="mt-5 text-center text-[9px] text-slate-400">
        Generated by Kosowe by RainIO Technologies Limited on {formatDate(new Date())} · This report
        is invalid without the school stamp.
      </p>
    </div>
  );
}

export function ReportCardModal({ open, onClose, studentId, termId, studentName }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['report', studentId, termId || 'current'],
    queryFn: () =>
      api
        .get(`/results/report/${studentId}`, { params: termId ? { termId } : {} })
        .then((response) => response.data),
    enabled: open && Boolean(studentId),
  });

  function handlePrint() {
    window.print();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={studentName ? `Report card — ${studentName}` : 'Report card'}
      description="Published scores only. Class position is calculated automatically."
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button onClick={handlePrint} disabled={!data}>
            <Printer className="h-4 w-4" /> Print / Save PDF
          </Button>
        </>
      }
    >
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Spinner className="h-7 w-7" />
          <p className="mt-3 text-sm text-slate-500">Preparing report card…</p>
        </div>
      ) : isError ? (
        <ErrorPanel message={getErrorMessage(error)} onRetry={refetch} />
      ) : data ? (
        <ReportBody report={data} />
      ) : null}
    </Modal>
  );
}

export function ClassReportModal({ open, onClose, classId, termId, className }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['class-report', classId, termId],
    queryFn: () =>
      api
        .get('/results/class-report', { params: { classId, termId: termId || undefined } })
        .then((response) => response.data),
    enabled: open && Boolean(classId),
  });

  function handlePrint() {
    window.print();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Class reports${className ? ` — ${className}` : ''}`}
      description="One report card per student. Teachers can print once every subject result is published."
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button onClick={handlePrint} disabled={!data?.reports?.length}>
            <Printer className="h-4 w-4" /> Print / Save class PDF
          </Button>
        </>
      }
    >
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Spinner className="h-7 w-7" />
          <p className="mt-3 text-sm text-slate-500">Preparing class reports…</p>
        </div>
      ) : isError ? (
        <ErrorPanel message={getErrorMessage(error)} onRetry={refetch} />
      ) : data?.reports?.length ? (
        <div className="class-report-print space-y-8">
          {data.reports.map((report) => (
            <div key={report.student.id} className="class-report-page">
              <ReportBody report={report} printArea={false} />
            </div>
          ))}
        </div>
      ) : null}
    </Modal>
  );
}

export default ReportCardModal;
