import { useDeferredValue, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { keepPreviousData } from '@tanstack/react-query';
import { ChevronRight, Pencil, Plus, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import api, { getErrorMessage } from '../lib/api.js';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorPanel,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
} from '../components/ui.jsx';
import { StudentFormModal } from '../components/StudentFormModal.jsx';
import { formatDateShort, formatNumber } from '../lib/utils.js';

const statusTones = {
  active: 'success',
  graduated: 'info',
  withdrawn: 'neutral',
  suspended: 'danger',
};

export default function Students() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState({ open: false, student: null });

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, classFilter, statusFilter]);

  const bootstrapQuery = useQuery({
    queryKey: ['academics'],
    queryFn: () => api.get('/academics/bootstrap').then((response) => response.data),
    staleTime: 60_000,
  });

  const studentsQuery = useQuery({
    queryKey: ['students', { page, search: deferredSearch, classFilter, statusFilter }],
    queryFn: () =>
      api
        .get('/students', {
          params: {
            page,
            limit: 15,
            search: deferredSearch || undefined,
            classId: classFilter || undefined,
            status: statusFilter,
          },
        })
        .then((response) => response.data),
    placeholderData: keepPreviousData,
  });

  const classes = bootstrapQuery.data?.classes || [];
  const data = studentsQuery.data;
  const students = data?.items || [];

  return (
    <div>
      <PageHeader
        eyebrow="Student records"
        title="Students"
        description="Admissions, class placement and guardian contacts in one record."
        actions={
          isAdmin ? (
            <Button
              onClick={() => setModal({ open: true, student: null })}
              disabled={!classes.length}
              title={!classes.length ? 'Create a class first' : undefined}
            >
              <Plus className="h-4 w-4" /> Admit student
            </Button>
          ) : null
        }
      />

      {isAdmin && bootstrapQuery.isSuccess && !classes.length ? (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-800 sm:flex-row sm:items-center sm:justify-between">
          <p>You need at least one class before you can admit students.</p>
          <Link
            to="/academics"
            className="inline-flex items-center gap-1 font-bold text-amber-900 hover:underline"
          >
            Set up classes <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            className="w-full lg:max-w-xs"
            placeholder="Search name, admission no or guardian"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="h-9 w-auto min-w-[140px] text-[12px]"
              value={classFilter}
              onChange={(event) => setClassFilter(event.target.value)}
            >
              <option value="">All classes</option>
              {classes.map((klass) => (
                <option key={klass.id} value={klass.id}>
                  {klass.name}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-auto min-w-[130px] text-[12px]"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="active">Active students</option>
              <option value="all">All statuses</option>
              <option value="graduated">Graduated</option>
              <option value="withdrawn">Withdrawn</option>
              <option value="suspended">Suspended</option>
            </Select>
            <span className="hidden rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 sm:inline-block">
              {formatNumber(data?.pagination?.total || 0)} record
              {data?.pagination?.total === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {studentsQuery.isError ? (
          <div className="p-4">
            <ErrorPanel message={getErrorMessage(studentsQuery.error)} onRetry={studentsQuery.refetch} />
          </div>
        ) : studentsQuery.isLoading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4, 5].map((key) => (
              <div key={key} className="flex items-center gap-4 px-5 py-4">
                <div className="h-10 w-10 animate-pulse rounded-full bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-40 animate-pulse rounded bg-slate-100" />
                  <div className="h-2.5 w-24 animate-pulse rounded bg-slate-50" />
                </div>
                <div className="h-6 w-16 animate-pulse rounded-full bg-slate-100" />
              </div>
            ))}
          </div>
        ) : students.length ? (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Class</th>
                    <th>Guardian</th>
                    <th>Admitted</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => (
                    <tr
                      key={student.id}
                      onClick={() => navigate(`/students/${student.id}`)}
                      className="cursor-pointer"
                    >
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar
                            firstName={student.firstName}
                            lastName={student.lastName}
                            src={student.photoUrl}
                            size="sm"
                          />
                          <div>
                            <p className="whitespace-nowrap text-[13px] font-semibold text-slate-800">
                              {student.firstName} {student.middleName} {student.lastName}
                            </p>
                            <p className="mt-0.5 text-[10.5px] font-medium text-slate-400">
                              {student.admissionNo}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="text-[13px] font-medium text-slate-700">
                          {student.class?.name || '—'}
                        </span>
                      </td>
                      <td>
                        <p className="max-w-[170px] truncate text-[12px] font-medium text-slate-700">
                          {student.guardian?.name || '—'}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-slate-400">
                          {student.guardian?.phone || 'No phone'}
                        </p>
                      </td>
                      <td>
                        <span className="text-[12px] text-slate-500">
                          {formatDateShort(student.admissionDate)}
                        </span>
                      </td>
                      <td>
                        <Badge tone={statusTones[student.status] || 'neutral'} dot>
                          {student.status}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          {isAdmin ? (
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setModal({ open: true, student });
                              }}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                              title="Edit student"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          ) : null}
                          <ChevronRight className="h-4 w-4 text-slate-300" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.pagination.page}
              pages={data.pagination.pages}
              total={data.pagination.total}
              onPageChange={setPage}
            />
          </>
        ) : (
          <EmptyState
            icon={Users}
            title={search || classFilter || statusFilter !== 'active' ? 'No students match' : 'No students yet'}
            description={
              search || classFilter
                ? 'Try a different search term or filter.'
                : 'Admit your first student to begin building your school records.'
            }
            action={
              isAdmin && classes.length ? (
                <Button onClick={() => setModal({ open: true, student: null })}>
                  <Plus className="h-4 w-4" /> Admit student
                </Button>
              ) : null
            }
          />
        )}
      </Card>

      <StudentFormModal
        open={modal.open}
        student={modal.student}
        classes={classes}
        onClose={() => setModal({ open: false, student: null })}
      />
    </div>
  );
}
