import { useDeferredValue, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Megaphone,
  Pencil,
  Pin,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage, getFieldErrors } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorPanel,
  Field,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Select,
  Textarea,
} from '../components/ui.jsx';
import { cn, formatDateTime, fullName } from '../lib/utils.js';

const audienceOptions = [
  { value: 'all', label: 'All staff' },
  { value: 'teachers', label: 'Teachers only' },
  { value: 'class', label: 'A single class' },
];

const audienceTones = {
  all: 'brand',
  teachers: 'violet',
  class: 'success',
};

function AnnouncementModal({ open, onClose, announcement, classes }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    title: '',
    body: '',
    audience: 'all',
    classId: '',
    pinned: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const editing = Boolean(announcement?.id);

  useEffect(() => {
    if (!open) return;
    setForm({
      title: announcement?.title || '',
      body: announcement?.body || '',
      audience: announcement?.audience || 'all',
      classId: announcement?.class?.id || announcement?.class?._id || announcement?.class || '',
      pinned: Boolean(announcement?.pinned),
    });
    setError('');
    setFieldErrors({});
  }, [open, announcement]);

  function update(field) {
    return (event) => {
      const value =
        event.target.type === 'checkbox' ? event.target.checked : event.target.value;
      setForm((previous) => ({ ...previous, [field]: value }));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const payload = {
        title: form.title,
        body: form.body,
        audience: form.audience,
        classId: form.audience === 'class' ? form.classId : '',
        pinned: form.pinned,
      };
      if (editing) {
        await api.patch(`/announcements/${announcement.id}`, payload);
        toast.success('Announcement updated.');
      } else {
        await api.post('/announcements', payload);
        toast.success('Announcement published.');
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['announcements'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      onClose();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setFieldErrors(getFieldErrors(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit announcement' : 'New announcement'}
      description="Announcements appear in your school's staff feed and are delivered to subscribed devices."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="announcement-form" loading={submitting}>
            <Send className="h-4 w-4" /> {editing ? 'Save changes' : 'Publish announcement'}
          </Button>
        </>
      }
    >
      <form id="announcement-form" onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
            {error}
          </div>
        ) : null}

        <Field label="Title" htmlFor="announcementTitle" required error={fieldErrors.title}>
          <Input
            id="announcementTitle"
            required
            maxLength={160}
            value={form.title}
            onChange={update('title')}
            placeholder="e.g. Mid-term break and resumption date"
          />
        </Field>

        <Field label="Message" htmlFor="announcementBody" required error={fieldErrors.body}>
          <Textarea
            id="announcementBody"
            required
            rows={6}
            maxLength={5000}
            value={form.body}
            onChange={update('body')}
            placeholder="Write the message your staff need to see."
          />
          <p className="mt-1 text-right text-[10px] text-slate-400">{form.body.length} / 5000</p>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Audience" htmlFor="announcementAudience">
            <Select id="announcementAudience" value={form.audience} onChange={update('audience')}>
              {audienceOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          {form.audience === 'class' ? (
            <Field label="Class" htmlFor="announcementClass" required error={fieldErrors.classId}>
              <Select id="announcementClass" required value={form.classId} onChange={update('classId')}>
                <option value="">Select a class</option>
                {classes.map((klass) => (
                  <option key={klass.id} value={klass.id}>
                    {klass.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
        </div>

        <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[13px] font-medium text-slate-700">
          <input
            type="checkbox"
            checked={form.pinned}
            onChange={update('pinned')}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-200"
          />
          <Pin className="h-3.5 w-3.5 text-slate-400" />
          Pin to the top
        </label>
      </form>
    </Modal>
  );
}

export default function Announcements() {
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'adminStaff';
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [modal, setModal] = useState({ open: false, announcement: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const bootstrapQuery = useQuery({
    queryKey: ['academics'],
    queryFn: () => api.get('/academics/bootstrap').then((response) => response.data),
    staleTime: 60_000,
  });

  const announcementsQuery = useQuery({
    queryKey: ['announcements', { search: deferredSearch, audience: audienceFilter }],
    queryFn: () =>
      api
        .get('/announcements', {
          params: {
            search: deferredSearch || undefined,
            audience: audienceFilter === 'all' ? undefined : audienceFilter,
            limit: 100,
          },
        })
        .then((response) => response.data),
  });

  async function deleteAnnouncement() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/announcements/${deleteTarget.id}`);
      toast.success('Announcement deleted.');
      setDeleteTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['announcements'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  const announcements = announcementsQuery.data?.items || [];
  const audienceFilters = audienceOptions.filter((option) => option.value !== 'all');

  return (
    <div>
      <PageHeader
        eyebrow="Communication"
        title="Announcements"
        description="School news, reminders and notices for your staff."
        actions={
          canManage ? (
            <Button onClick={() => setModal({ open: true, announcement: null })}>
              <Plus className="h-4 w-4" /> New announcement
            </Button>
          ) : null
        }
      />

      <Card className="mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          className="w-full sm:max-w-xs"
          placeholder="Search announcements"
          value={search}
          maxLength={120}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className="flex items-center gap-2">
          <Select
            className="h-9 w-auto min-w-[150px] text-[12px]"
            value={audienceFilter}
            onChange={(event) => setAudienceFilter(event.target.value)}
          >
            <option value="all">All audiences</option>
            {audienceFilters.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500">
            {announcements.length} post{announcements.length === 1 ? '' : 's'}
          </span>
        </div>
      </Card>

      {announcementsQuery.isError ? (
        <ErrorPanel
          message={getErrorMessage(announcementsQuery.error)}
          onRetry={announcementsQuery.refetch}
        />
      ) : announcementsQuery.isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((key) => (
            <Card key={key} className="h-32 animate-pulse bg-slate-100/80" />
          ))}
        </div>
      ) : announcements.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {announcements.map((announcement) => (
            <Card
              key={announcement.id}
              className={cn(
                'relative overflow-hidden p-5',
                announcement.pinned ? 'border-brand-200 bg-brand-50/20' : undefined
              )}
            >
              {announcement.pinned ? (
                <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-amber-800">
                  <Pin className="h-2.5 w-2.5" /> Pinned
                </span>
              ) : null}
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
                    announcement.pinned
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-brand-50 text-brand-700'
                  )}
                >
                  <Megaphone className="h-5 w-5" />
                </span>
                <div className={cn('min-w-0 flex-1', announcement.pinned ? 'pr-20' : '')}>
                  <h2 className="text-[14px] font-bold leading-5 text-slate-900">
                    {announcement.title}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <Badge tone={audienceTones[announcement.audience] || 'neutral'}>
                      {announcement.audience === 'class'
                        ? announcement.class?.name || 'Class'
                        : audienceOptions.find((option) => option.value === announcement.audience)
                            ?.label || announcement.audience}
                    </Badge>
                    <span className="text-[10px] text-slate-400">
                      {formatDateTime(announcement.publishedAt || announcement.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line text-[12.5px] leading-6 text-slate-600">
                {announcement.body}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
                  <Users className="h-3.5 w-3.5" />
                  {announcement.author ? fullName(announcement.author) : 'School admin'}
                  {announcement.author?.role ? ` · ${announcement.author.role}` : ''}
                </div>
                {canManage ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setModal({ open: true, announcement })}
                      aria-label={`Edit announcement: ${announcement.title}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      title="Edit announcement"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(announcement)}
                      aria-label={`Delete announcement: ${announcement.title}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      title="Delete announcement"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={Megaphone}
            title="No announcements found"
            description={
              search || audienceFilter !== 'all'
                ? 'Try a different search term or audience.'
                : 'Publish your first announcement to keep everyone informed.'
            }
            action={
              canManage ? (
                <Button onClick={() => setModal({ open: true, announcement: null })}>
                  <Plus className="h-4 w-4" /> New announcement
                </Button>
              ) : null
            }
            className="py-14"
          />
        </Card>
      )}

      <AnnouncementModal
        open={modal.open}
        announcement={modal.announcement}
        classes={bootstrapQuery.data?.classes || []}
        onClose={() => setModal({ open: false, announcement: null })}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteAnnouncement}
        title="Delete this announcement?"
        description="It will disappear from the dashboard and the mobile app. This cannot be undone."
        confirmLabel="Delete announcement"
        danger
        loading={deleting}
      />
    </div>
  );
}
