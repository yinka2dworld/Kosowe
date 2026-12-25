import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Eye,
  Printer,
  Save,
  Send,
  Undo2,
  Users,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorPanel,
  Input,
  PageHeader,
  Select,
  StatCard,
} from '../components/ui.jsx';
import { ClassReportModal, ReportCardModal } from '../components/ReportCard.jsx';
import {
  cn,
  formatNumber,
  gradeForTotal,
  percent,
  termLabel,
} from '../lib/utils.js';

const gradeTones = {
  A1: 'bg-violet-50 text-violet-700',
  B2: 'bg-violet-50 text-violet-700',
  B3: 'bg-violet-50 text-violet-700',
  C4: 'bg-sky-50 text-sky-700',
  C5: 'bg-sky-50 text-sky-700',
  C6: 'bg-sky-50 text-sky-700',
  D7: 'bg-amber-50 text-amber-700',
  E8: 'bg-amber-50 text-amber-800',
  F9: 'bg-rose-50 text-rose-700',
};

function ScoreInput({ value, max, onChange, disabled }) {
  return (
    <Input
      type="number"
      min={0}
      max={max}
      step="0.5"
      inputMode="decimal"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className="h-9 w-[68px] px-1.5 text-center text-[12px] font-semibold"
    />
  );
}

export default function Results() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [termId, setTermId] = useState('');
  const [rows, setRows] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [classReportOpen, setClassReportOpen] = useState(false);

  const bootstrapQuery = useQuery({
    queryKey: ['academics'],
    queryFn: () => api.get('/academics/bootstrap').then((response) => response.data),
    staleTime: 60_000,
  });

  const overviewQuery = useQuery({
    queryKey: ['overview'],
    queryFn: () => api.get('/school/overview').then((response) => response.data),
    enabled: !isAdmin,
  });

  const classes = isAdmin
    ? bootstrapQuery.data?.classes || []
    : overviewQuery.data?.classes || [];
  const subjects = isAdmin
    ? bootstrapQuery.data?.subjects || []
    : overviewQuery.data?.staff?.subjects || [];
  const sessions = bootstrapQuery.data?.sessions || [];
  const terms = bootstrapQuery.data?.terms || [];
  const currentTermId = bootstrapQuery.data?.current?.term?.id;

  const sessionNames = useMemo(() => {
    const map = {};
    for (const session of sessions) map[session.id] = session.name;
    return map;
  }, [sessions]);

  const sortedTerms = useMemo(
    () => [...terms].sort((a, b) => new Date(a.startDate) - new Date(b.startDate)),
    [terms]
  );

  useEffect(() => {
    if (!classId && classes.length) setClassId(classes[0].id);
  }, [classes, classId]);

  useEffect(() => {
    if (!subjectId && subjects.length) setSubjectId(subjects[0].id);
  }, [subjects, subjectId]);

  useEffect(() => {
    if (!termId) setTermId(currentTermId || sortedTerms[0]?.id || '');
  }, [termId, currentTermId, sortedTerms]);

  const sheetQuery = useQuery({
    queryKey: ['result-sheet', classId, subjectId, termId],
    queryFn: () =>
      api
        .get('/results/sheet', { params: { classId, subjectId, termId: termId || undefined } })
        .then((response) => response.data),
    enabled: Boolean(classId && subjectId && termId),
  });

  const sheet = sheetQuery.data;
  const settings = sheet?.settings;

  useEffect(() => {
    if (!sheet) {
      setRows([]);
      setDirty(false);
      return;
    }
    const next = (sheet.rows || []).map((row) => ({
      student: row.student,
      resultId: row.resultId,
      status: row.status,
      ca1: String(row.scores?.ca1 ?? 0),
      ca2: String(row.scores?.ca2 ?? 0),
      exam: String(row.scores?.exam ?? 0),
      remark: row.remark || '',
    }));
    setRows(next);
    setDirty(false);
  }, [sheet]);

  const computedRows = useMemo(
    () =>
      rows.map((row) => {
        const ca1 = Number(row.ca1) || 0;
        const ca2 = Number(row.ca2) || 0;
        const exam = Number(row.exam) || 0;
        const total = Math.round((ca1 + ca2 + exam) * 100) / 100;
        const gradeRow = settings ? gradeForTotal(total, settings.gradingScale) : null;
        return { ...row, numeric: { ca1, ca2, exam, total }, grade: gradeRow?.grade || '' };
      }),
    [rows, settings]
  );

  const stats = useMemo(() => {
    const entered = computedRows.filter(
      (row) => row.numeric.ca1 > 0 || row.numeric.ca2 > 0 || row.numeric.exam > 0 || row.resultId
    );
    const average = entered.length
      ? Math.round(
          (entered.reduce((sum, row) => sum + row.numeric.total, 0) / entered.length) * 10
        ) / 10
      : 0;
    return {
      students: computedRows.length,
      entered: entered.length,
      average,
      published: sheet?.publishedCount || 0,
    };
  }, [computedRows, sheet]);

  function updateRow(studentId, field, value) {
    let next = value;
    if (['ca1', 'ca2', 'exam'].includes(field) && value !== '') {
      const max =
        field === 'ca1' ? settings.ca1Max : field === 'ca2' ? settings.ca2Max : settings.examMax;
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) next = '';
      else next = String(Math.max(0, Math.min(max, numeric)));
    }
    setRows((previous) =>
      previous.map((row) => (row.student.id === studentId ? { ...row, [field]: next } : row))
    );
    setDirty(true);
  }

  async function saveScores() {
    setSaving(true);
    try {
      const records = rows.map((row) => ({
        studentId: row.student.id,
        ca1: Number(row.ca1) || 0,
        ca2: Number(row.ca2) || 0,
        exam: Number(row.exam) || 0,
        remark: row.remark || '',
      }));
      const { data } = await api.post('/results/save', {
        classId,
        subjectId,
        termId,
        records,
      });
      toast.success(data.message || 'Results saved.');
      setDirty(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['result-sheet', classId, subjectId, termId] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function runPublishAction() {
    if (!confirmAction) return;
    setConfirming(true);
    try {
      const endpoint = confirmAction === 'publish' ? '/results/publish' : '/results/unpublish';
      const { data } = await api.post(endpoint, { classId, subjectId, termId });
      toast.success(data.message || (confirmAction === 'publish' ? 'Results published.' : 'Results unpublished.'));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['result-sheet', classId, subjectId, termId] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      setConfirmAction(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setConfirming(false);
    }
  }

  const isLoading = bootstrapQuery.isLoading || (!isAdmin && overviewQuery.isLoading);
  const isError = bootstrapQuery.isError || (!isAdmin && overviewQuery.isError);
  const error = bootstrapQuery.error || overviewQuery.error;

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-9 w-40 animate-pulse rounded-lg bg-slate-200/70" />
        <Card className="h-28 animate-pulse bg-slate-100/80" />
        <Card className="h-96 animate-pulse bg-slate-100/80" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-5">
        <PageHeader title="Results" />
        <ErrorPanel
          message={getErrorMessage(error)}
          onRetry={() => {
            bootstrapQuery.refetch();
            overviewQuery.refetch();
          }}
        />
      </div>
    );
  }

  const missingSelections = !classes.length || !subjects.length || !terms.length;

  return (
    <div>
      <PageHeader
        eyebrow="Assessment"
        title="Results"
        description="Enter CA and exam scores. Totals, grades and class positions are calculated automatically."
        actions={
          sheet ? (
            <>
              <Button
                variant="secondary"
                onClick={() => setClassReportOpen(true)}
                disabled={dirty}
                title={dirty ? 'Save your scores before creating class reports.' : undefined}
              >
                <Printer className="h-4 w-4" /> Class reports PDF
              </Button>
              {isAdmin ? (
                <>
                  {sheet.publishedCount > 0 ? (
                    <Button variant="secondary" onClick={() => setConfirmAction('unpublish')}>
                      <Undo2 className="h-4 w-4" /> Unpublish
                    </Button>
                  ) : null}
                  <Button
                    variant="secondary"
                    onClick={() => setConfirmAction('publish')}
                    disabled={dirty || !rows.length}
                    title={dirty ? 'Save your scores before publishing.' : undefined}
                  >
                    <Send className="h-4 w-4" /> Publish
                  </Button>
                </>
              ) : null}
              <Button onClick={saveScores} loading={saving} disabled={!dirty || !rows.length}>
                <Save className="h-4 w-4" /> Save scores
              </Button>
            </>
          ) : null
        }
      />

      <Card className="mb-5 p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-3">
          <div>
            <label htmlFor="results-class" className="mb-1.5 block text-[12px] font-semibold text-slate-700">
              Class
            </label>
            <Select id="results-class" value={classId} onChange={(event) => setClassId(event.target.value)}>
              {!classes.length ? <option value="">No classes available</option> : null}
              {classes.map((klass) => (
                <option key={klass.id} value={klass.id}>
                  {klass.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="results-subject" className="mb-1.5 block text-[12px] font-semibold text-slate-700">
              Subject
            </label>
            <Select
              id="results-subject"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
            >
              {!subjects.length ? <option value="">No subjects available</option> : null}
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                  {subject.isActive === false ? ' (inactive)' : ''}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="results-term" className="mb-1.5 block text-[12px] font-semibold text-slate-700">
              Term
            </label>
            <Select id="results-term" value={termId} onChange={(event) => setTermId(event.target.value)}>
              {!sortedTerms.length ? <option value="">No terms available</option> : null}
              {sortedTerms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name}
                  {sessionNames[term.session?.id || term.session]
                    ? ` · ${sessionNames[term.session?.id || term.session]}`
                    : ''}
                  {term.id === currentTermId ? ' (current)' : ''}
                </option>
              ))}
            </Select>
          </div>
        </div>
        {sheet ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-700">
              {sheet.class.name} · {sheet.subject.name}
            </span>
            <span>{termLabel(sheet.term)}</span>
            <span>
              CA1 / {settings.ca1Max} · CA2 / {settings.ca2Max} · Exam / {settings.examMax}
            </span>
            {dirty ? <Badge tone="warning">Unsaved changes</Badge> : <Badge tone="success" dot>Up to date</Badge>}
          </div>
        ) : null}
      </Card>

      {missingSelections ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title={
              !classes.length
                ? isAdmin
                  ? 'Create a class first'
                  : 'No classes assigned'
                : !subjects.length
                  ? isAdmin
                    ? 'Create a subject first'
                    : 'No subjects assigned to you'
                  : 'Create an academic term first'
            }
            description={
              !classes.length
                ? 'Classes and subjects are configured under Academics.'
                : !subjects.length
                  ? isAdmin
                    ? 'Subjects are configured under Academics.'
                    : 'Ask your school admin to assign subjects to your staff profile.'
                  : 'Results must belong to a term. Set up your academic calendar under Academics.'
            }
            className="py-14"
          />
        </Card>
      ) : sheetQuery.isLoading ? (
        <Card className="h-96 animate-pulse bg-slate-100/70" />
      ) : sheetQuery.isError ? (
        <ErrorPanel message={getErrorMessage(sheetQuery.error)} onRetry={sheetQuery.refetch} />
      ) : sheet ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Students in class"
              value={formatNumber(stats.students)}
              icon={Users}
              tone="brand"
            />
            <StatCard
              label="Scores entered"
              value={`${formatNumber(stats.entered)} / ${formatNumber(stats.students)}`}
              hint={`${percent(stats.entered, stats.students)}% complete`}
              icon={CheckCircle2}
              tone="sky"
            />
            <StatCard
              label="Class average"
              value={`${stats.average}%`}
              hint="Across entered scores"
              icon={BarChart3}
              tone="violet"
            />
            <StatCard
              label="Published"
              value={`${formatNumber(stats.published)} / ${formatNumber(stats.students)}`}
              hint={stats.published ? 'Included on report cards' : 'Draft only'}
              icon={Send}
              tone={stats.published ? 'violet' : 'amber'}
            />
          </div>

          {sheet.publishedCount > 0 ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] leading-5 text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Some scores in this sheet are already published. {isAdmin ? 'Unpublish before making edits to avoid confusion.' : 'Ask an administrator to unpublish before editing published scores.'}
              </p>
            </div>
          ) : null}

          <Card className="overflow-hidden">
            {computedRows.length ? (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th className="w-10">#</th>
                        <th>Student</th>
                        <th className="text-center">CA1 / {settings.ca1Max}</th>
                        <th className="text-center">CA2 / {settings.ca2Max}</th>
                        <th className="text-center">Exam / {settings.examMax}</th>
                        <th className="text-center">Total</th>
                        <th className="text-center">Grade</th>
                        <th>Remark</th>
                        <th className="w-10" />
                      </tr>
                    </thead>
                    <tbody>
                      {computedRows.map((row, index) => (
                        <tr key={row.student.id} className={row.status === 'published' ? 'bg-violet-50/20' : undefined}>
                          <td className="text-[10px] font-bold text-slate-300">
                            {String(index + 1).padStart(2, '0')}
                          </td>
                          <td>
                            <p className="whitespace-nowrap text-[12.5px] font-semibold text-slate-800">
                              {row.student.fullName}
                            </p>
                            <p className="text-[10px] text-slate-400">{row.student.admissionNo}</p>
                          </td>
                          <td>
                            <div className="flex justify-center">
                              <ScoreInput
                                value={row.ca1}
                                max={settings.ca1Max}
                                onChange={(value) => updateRow(row.student.id, 'ca1', value)}
                              />
                            </div>
                          </td>
                          <td>
                            <div className="flex justify-center">
                              <ScoreInput
                                value={row.ca2}
                                max={settings.ca2Max}
                                onChange={(value) => updateRow(row.student.id, 'ca2', value)}
                              />
                            </div>
                          </td>
                          <td>
                            <div className="flex justify-center">
                              <ScoreInput
                                value={row.exam}
                                max={settings.examMax}
                                onChange={(value) => updateRow(row.student.id, 'exam', value)}
                              />
                            </div>
                          </td>
                          <td className="text-center text-[13px] font-display font-bold text-slate-900">
                            {row.numeric.total}
                          </td>
                          <td className="text-center">
                            {row.grade ? (
                              <span
                                className={cn(
                                  'inline-flex rounded px-1.5 py-0.5 text-[10px] font-display font-bold',
                                  gradeTones[row.grade] || 'bg-slate-100 text-slate-600'
                                )}
                              >
                                {row.grade}
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-300">—</span>
                            )}
                          </td>
                          <td>
                            <Input
                              value={row.remark}
                              maxLength={240}
                              placeholder="Optional remark"
                              onChange={(event) => updateRow(row.student.id, 'remark', event.target.value)}
                              className="h-9 w-36 text-[11px]"
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() =>
                                setReportTarget({
                                  id: row.student.id,
                                  name: row.student.fullName,
                                })
                              }
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                              title="View report card"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="text-[11px] text-slate-500">
                    Class average <span className="font-bold text-slate-700">{stats.average}%</span> ·
                    Entered <span className="font-bold text-slate-700">{stats.entered}</span> of{' '}
                    {stats.students}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin && sheet.publishedCount > 0 ? (
                      <Button variant="secondary" size="sm" onClick={() => setConfirmAction('unpublish')}>
                        <Undo2 className="h-3.5 w-3.5" /> Unpublish
                      </Button>
                    ) : null}
                    {isAdmin ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setConfirmAction('publish')}
                        disabled={dirty || !rows.length}
                      >
                        <Send className="h-3.5 w-3.5" /> Publish results
                      </Button>
                    ) : null}
                    <Button size="sm" onClick={saveScores} loading={saving} disabled={!dirty || !rows.length}>
                      <Save className="h-3.5 w-3.5" /> Save scores
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState
                icon={Users}
                title="No active students"
                description="Admit active students to this class before entering results."
                className="py-14"
              />
            )}
          </Card>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={runPublishAction}
        title={confirmAction === 'publish' ? 'Publish these results?' : 'Unpublish these results?'}
        description={
          confirmAction === 'publish'
            ? 'Published results are marked final and included on report cards. You can unpublish later if you need to correct a score.'
            : 'Results will return to draft and become editable again.'
        }
        confirmLabel={confirmAction === 'publish' ? 'Publish results' : 'Unpublish results'}
        danger={confirmAction === 'unpublish'}
        loading={confirming}
      />

      <ReportCardModal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        studentId={reportTarget?.id}
        termId={termId}
        studentName={reportTarget?.name}
      />
      <ClassReportModal
        open={classReportOpen}
        onClose={() => setClassReportOpen(false)}
        classId={classId}
        termId={termId}
        className={classes.find((klass) => klass.id === classId)?.name}
      />
    </div>
  );
}
