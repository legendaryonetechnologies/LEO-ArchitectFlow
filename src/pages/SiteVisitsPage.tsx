import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Download,
  HardHat,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { canPerform } from '../lib/permissions';
import { exportRowsToCSV, exportRowsToExcel } from '../lib/export';
import { formatDateIN, todayISO } from '../lib/utils';
import type { SiteVisitPriority, SiteVisitStatus } from '../types/models';
import { Logo } from '../components/ui/Logo';
import {
  Button,
  Card,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui/Primitives';

const PRIORITIES: SiteVisitPriority[] = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES: SiteVisitStatus[] = ['Scheduled', 'Open', 'In Follow-up', 'Resolved', 'Archived'];

export function SiteVisitsPage() {
  const { id } = useParams<{ id?: string }>();
  if (id) return <SiteVisitDetailView id={id} />;
  return <SiteVisitListView />;
}

function SiteVisitListView() {
  const {
    siteVisits,
    projects,
    staff,
    activeRole,
    activeBranchId,
    settings,
    addSiteVisit,
    toggleArchiveSiteVisit,
    pushToast,
  } = useAppStore();

  const canCreate = canPerform(activeRole, 'site_visits', 'create');
  const canArchive = canPerform(activeRole, 'site_visits', 'archive');
  const canExport = canPerform(activeRole, 'site_visits', 'export');

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    projectId: projects[0]?.id ?? '',
    visitDate: todayISO(),
    staffId: staff[0]?.id ?? '',
    areaZone: '',
    observation: '',
    imageNote: '',
    imagePreviewUrl: '',
    priority: 'Medium' as SiteVisitPriority,
    followUpAction: '',
    followUpAssigneeId: staff[3]?.id ?? staff[0]?.id ?? '',
    followUpDueDate: todayISO(),
    status: 'Open' as SiteVisitStatus,
    weatherNote: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siteVisits
      .filter((v) => (showArchived ? true : !v.archived))
      .filter((v) => {
        if (activeBranchId === 'all') return true;
        const proj = projects.find((p) => p.id === v.projectId);
        return proj?.branchId === activeBranchId;
      })
      .filter((v) => (priorityFilter === 'all' ? true : v.priority === priorityFilter))
      .filter((v) => (statusFilter === 'all' ? true : v.status === statusFilter))
      .filter((v) => {
        if (!q) return true;
        const projName = projects.find((p) => p.id === v.projectId)?.name ?? '';
        return `${v.refId} ${v.areaZone} ${v.observation} ${projName}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.visitDate.localeCompare(a.visitDate));
  }, [siteVisits, projects, activeBranchId, priorityFilter, statusFilter, search, showArchived]);

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/') && file.size <= 1.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        setForm((f) => ({
          ...f,
          imageNote: `Local photo: ${file.name}`,
          imagePreviewUrl: String(reader.result || ''),
        }));
      };
      reader.readAsDataURL(file);
    } else {
      setForm((f) => ({ ...f, imageNote: `Local file reference: ${file.name}` }));
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.projectId) errs.projectId = 'Select a project.';
    if (!form.areaZone.trim()) errs.areaZone = 'Area / zone required.';
    if (!form.observation.trim()) errs.observation = 'Observation notes required.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const created = addSiteVisit({
      projectId: form.projectId,
      visitDate: form.visitDate,
      staffId: form.staffId,
      areaZone: form.areaZone.trim(),
      observation: form.observation.trim(),
      imageNote: form.imageNote.trim() || 'No image attached.',
      imagePreviewUrl: form.imagePreviewUrl || undefined,
      priority: form.priority,
      followUpAction: form.followUpAction.trim() || 'Review during next site walk.',
      followUpAssigneeId: form.followUpAssigneeId || undefined,
      followUpDueDate: form.followUpDueDate || undefined,
      status: form.status,
      weatherNote: form.weatherNote.trim(),
    });
    pushToast({ title: 'Site observation logged', description: created.refId, variant: 'success' });
    setModalOpen(false);
  };

  const buildExport = () =>
    filtered.map((v) => ({
      'Ref ID': v.refId,
      Project: projects.find((p) => p.id === v.projectId)?.name ?? '',
      'Visit Date': formatDateIN(v.visitDate, settings.dateFormat),
      Staff: staff.find((s) => s.id === v.staffId)?.name ?? '',
      Zone: v.areaZone,
      Observation: v.observation,
      Priority: v.priority,
      'Follow-up': v.followUpAction,
      Status: v.status,
    }));

  return (
    <div>
      <PageHeader
        title="Site Visits & Observations"
        subtitle="Field observation logs and follow-up task assignments. Records are not professional compliance certification."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => exportRowsToCSV('site-observations', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportRowsToExcel('site-observations', 'Site Visits', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setForm((f) => ({ ...f, areaZone: '', observation: '', imageNote: '', imagePreviewUrl: '', followUpAction: '' }));
                  setErrors({});
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Log Site Visit
              </Button>
            )}
          </>
        }
      />

      <Card className="mb-4 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search zone, observation..." className="pl-8" />
          </div>
          <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="w-36">
            <option value="all">All Priorities</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40">
            <option value="all">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-ink-secondary cursor-pointer">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Archived
          </label>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={HardHat} title="No site observations found" description="Log a site visit or adjust your filters." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-3.5 py-2.5">Ref ID</th>
                  <th className="px-3.5 py-2.5">Project</th>
                  <th className="px-3.5 py-2.5">Visit Date</th>
                  <th className="px-3.5 py-2.5">Staff</th>
                  <th className="px-3.5 py-2.5">Zone & Observation</th>
                  <th className="px-3.5 py-2.5">Priority</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((v) => {
                  const proj = projects.find((p) => p.id === v.projectId);
                  const member = staff.find((s) => s.id === v.staffId);
                  return (
                    <tr key={v.id} className={`hover:bg-surface-elevated/80 ${v.archived ? 'opacity-60' : ''}`}>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-sage-text whitespace-nowrap">
                        <Link to={`/site-visits/${v.id}`} className="hover:underline">{v.refId}</Link>
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-secondary max-w-[160px] truncate">{proj?.name ?? '—'}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                        {formatDateIN(v.visitDate, settings.dateFormat)}
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-secondary whitespace-nowrap">{member?.name ?? '—'}</td>
                      <td className="px-3.5 py-2.5 max-w-[280px]">
                        <Link to={`/site-visits/${v.id}`} className="font-medium text-ink hover:text-sage-text">{v.areaZone}</Link>
                        <p className="truncate text-[11px] text-ink-muted">{v.observation}</p>
                      </td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={v.priority} /></td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={v.status} /></td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link to={`/site-visits/${v.id}`}>
                            <Button variant="outline" size="sm">Report</Button>
                          </Link>
                          {canArchive && (
                            <Button variant="ghost" size="icon" onClick={() => toggleArchiveSiteVisit(v.id)}>
                              {v.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log Site Visit Observation"
        subtitle="Record-only fictional field notes — not structural engineering or legal compliance advice."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Save Observation</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <FormField label="Project" required error={errors.projectId}>
            <Select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Visit Date">
            <Input type="date" value={form.visitDate} onChange={(e) => setForm({ ...form, visitDate: e.target.value })} />
          </FormField>
          <FormField label="Visiting Staff">
            <Select value={form.staffId} onChange={(e) => setForm({ ...form, staffId: e.target.value })}>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Area / Zone" required error={errors.areaZone}>
            <Input value={form.areaZone} onChange={(e) => setForm({ ...form, areaZone: e.target.value })} placeholder="e.g., North Courtyard Plinth" />
          </FormField>
          <FormField label="Priority">
            <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as SiteVisitPriority })}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </FormField>
          <FormField label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as SiteVisitStatus })}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Observation Notes" required error={errors.observation}>
              <Textarea rows={3} value={form.observation} onChange={(e) => setForm({ ...form, observation: e.target.value })} />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="Follow-up Action">
              <Input value={form.followUpAction} onChange={(e) => setForm({ ...form, followUpAction: e.target.value })} placeholder="Action required before next milestone" />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="Site Image Note / Local Photo">
              <div className="flex flex-col gap-2">
                <Input value={form.imageNote} onChange={(e) => setForm({ ...form, imageNote: e.target.value })} placeholder="Photo reference note..." />
                <label className="flex cursor-pointer items-center gap-2 rounded border border-dashed border-line-strong bg-surface-elevated px-3 py-2 text-xs text-ink-secondary hover:border-sage">
                  <Upload className="h-4 w-4 text-sage" />
                  <span>Attach local site photo preview (optional)</span>
                  <input type="file" className="sr-only" accept="image/*" onChange={handleImage} />
                </label>
              </div>
            </FormField>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function SiteVisitDetailView({ id }: { id: string }) {
  const { siteVisits, projects, staff, activeRole, settings, updateSiteVisit, pushToast } = useAppStore();
  const visit = siteVisits.find((v) => v.id === id);
  const canEdit = canPerform(activeRole, 'site_visits', 'edit');

  if (!visit) {
    return (
      <EmptyState
        icon={HardHat}
        title="Site report not found"
        description="The requested site observation record could not be located."
        action={<Link to="/site-visits"><Button variant="primary" size="sm">Back to Site Visits</Button></Link>}
      />
    );
  }

  const project = projects.find((p) => p.id === visit.projectId);
  const member = staff.find((s) => s.id === visit.staffId);
  const assignee = staff.find((s) => s.id === visit.followUpAssigneeId);

  return (
    <div>
      <div className="no-print">
        <Link to="/site-visits" className="mb-3 inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Site Visits
        </Link>

        <PageHeader
          title={`Site Report ${visit.refId} — ${visit.areaZone}`}
          subtitle={`${project?.name ?? '—'} · Visited ${formatDateIN(visit.visitDate, settings.dateFormat)}`}
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print Report
              </Button>
              {canEdit && (
                <Select
                  value={visit.status}
                  onChange={(e) => {
                    updateSiteVisit(visit.id, { status: e.target.value as SiteVisitStatus });
                    pushToast({ title: 'Status updated', description: `Marked ${e.target.value}.`, variant: 'success' });
                  }}
                  className="h-8 w-36 text-xs"
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              )}
            </>
          }
        />
      </div>

      <Card className="print-container p-6 space-y-5">
        <div className="flex items-start justify-between border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <Logo size="md" />
            <div>
              <h2 className="text-base font-semibold text-ink">{settings.studioName}</h2>
              <p className="text-xs text-ink-muted">Site Observation Report · {settings.address}</p>
            </div>
          </div>
          <div className="text-right font-mono text-xs">
            <p className="font-semibold text-sage-text">{visit.refId}</p>
            <p className="text-ink-muted">{formatDateIN(visit.visitDate, settings.dateFormat)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
          <div><span className="text-ink-muted">Project</span><p className="mt-0.5 font-medium text-ink">{project?.name ?? '—'}</p></div>
          <div><span className="text-ink-muted">Zone / Area</span><p className="mt-0.5 font-medium text-ink">{visit.areaZone}</p></div>
          <div><span className="text-ink-muted">Logged By</span><p className="mt-0.5 font-medium text-ink">{member?.name ?? '—'}</p></div>
          <div className="flex flex-col items-start gap-1">
            <span className="text-ink-muted">Priority / Status</span>
            <div className="flex gap-1.5"><StatusBadge status={visit.priority} /><StatusBadge status={visit.status} /></div>
          </div>
        </div>

        <div className="border-t border-line pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Observation</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink">{visit.observation}</p>
        </div>

        <div className="border-t border-line pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Follow-up Action</h3>
          <p className="mt-1.5 text-sm text-ink">{visit.followUpAction}</p>
          <p className="mt-1 text-xs text-ink-muted">
            Assigned to: {assignee?.name ?? 'Unassigned'} · Target: {formatDateIN(visit.followUpDueDate, settings.dateFormat)}
          </p>
        </div>

        <div className="border-t border-line pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Image Note</h3>
          <p className="mt-1 text-xs text-ink-secondary">{visit.imageNote}</p>
          {visit.imagePreviewUrl && (
            <img src={visit.imagePreviewUrl} alt="Site observation" className="mt-3 max-h-72 rounded border border-line object-contain" />
          )}
        </div>

        <div className="border-t border-line pt-3 text-[11px] text-ink-muted">
          Disclaimer: Record-only studio demo observation. Not a statutory inspection, structural certification, or compliance sign-off.
        </div>
      </Card>
    </div>
  );
}
