import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckSquare,
  Download,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { canPerform } from '../lib/permissions';
import { isOverdue } from '../lib/calculations';
import { exportRowsToCSV, exportRowsToExcel } from '../lib/export';
import { formatDateIN, todayISO } from '../lib/utils';
import type { DeliverableStage, DeliverableStatus } from '../types/models';
import {
  Avatar,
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

const DEL_STAGES: DeliverableStage[] = [
  'Concept',
  'Schematic',
  'Design Development',
  'Documentation',
];

const DEL_STATUSES: DeliverableStatus[] = [
  'Not Started',
  'In Progress',
  'Ready for Review',
  'Changes Requested',
  'Approved',
];

export function DeliverablesPage() {
  const { id } = useParams<{ id?: string }>();
  if (id) return <DeliverableDetailView id={id} />;
  return <DeliverableBoardView />;
}

function DeliverableBoardView() {
  const {
    deliverables,
    projects,
    staff,
    activeRole,
    activeBranchId,
    settings,
    addDeliverable,
    updateDeliverable,
    moveDeliverableStage,
    toggleArchiveDeliverable,
    pushToast,
  } = useAppStore();

  const canCreate = canPerform(activeRole, 'deliverables', 'create');
  const canEdit = canPerform(activeRole, 'deliverables', 'edit');
  const canArchive = canPerform(activeRole, 'deliverables', 'archive');
  const canExport = canPerform(activeRole, 'deliverables', 'export');

  const [view, setView] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    projectId: projects[0]?.id ?? '',
    stage: 'Concept' as DeliverableStage,
    title: '',
    description: '',
    ownerId: staff[0]?.id ?? '',
    dueDate: todayISO(),
    estimatedHours: '16',
    status: 'Not Started' as DeliverableStatus,
    progress: '0',
    dependencyIds: [] as string[],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deliverables
      .filter((d) => (showArchived ? true : !d.archived))
      .filter((d) => {
        if (activeBranchId === 'all') return true;
        const proj = projects.find((p) => p.id === d.projectId);
        return proj?.branchId === activeBranchId;
      })
      .filter((d) => (projectFilter === 'all' ? true : d.projectId === projectFilter))
      .filter((d) => (ownerFilter === 'all' ? true : d.ownerId === ownerFilter))
      .filter((d) => {
        if (!q) return true;
        const projName = projects.find((p) => p.id === d.projectId)?.name ?? '';
        return `${d.refId} ${d.title} ${d.stage} ${projName}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [deliverables, projects, activeBranchId, projectFilter, ownerFilter, search, showArchived]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.projectId) errs.projectId = 'Select a project.';
    if (!form.title.trim()) errs.title = 'Title is required.';
    if (!form.dueDate) errs.dueDate = 'Due date required.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const created = addDeliverable({
      projectId: form.projectId,
      stage: form.stage,
      title: form.title.trim(),
      description: form.description.trim(),
      ownerId: form.ownerId,
      dueDate: form.dueDate,
      estimatedHours: Math.max(1, Number(form.estimatedHours) || 8),
      status: form.status,
      progress: Math.min(100, Math.max(0, Number(form.progress) || 0)),
      dependencyIds: form.dependencyIds,
      linkedDrawingIds: [],
    });
    pushToast({ title: 'Deliverable added', description: `${created.refId} assigned.`, variant: 'success' });
    setModalOpen(false);
  };

  const buildExport = () =>
    filtered.map((d) => ({
      'Ref ID': d.refId,
      Project: projects.find((p) => p.id === d.projectId)?.name ?? '',
      Stage: d.stage,
      Deliverable: d.title,
      Owner: staff.find((s) => s.id === d.ownerId)?.name ?? '',
      'Due Date': formatDateIN(d.dueDate, settings.dateFormat),
      'Progress %': d.progress,
      'Est. Hours': d.estimatedHours,
      Status: d.archived ? 'Archived' : d.status,
    }));

  return (
    <div>
      <PageHeader
        title="Design Deliverables"
        subtitle="Stage board across Concept, Schematic, Design Development and Documentation packages."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => exportRowsToCSV('design-deliverables', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportRowsToExcel('design-deliverables', 'Deliverables', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setForm((f) => ({ ...f, title: '', description: '', dependencyIds: [] }));
                  setErrors({});
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add Deliverable
              </Button>
            )}
          </>
        }
      />

      <Card className="mb-4 p-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1 max-w-xs">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search deliverables..." className="pl-8" />
            </div>
            <Select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="w-48">
              <option value="all">All Projects</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            <Select value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)} className="w-44">
              <option value="all">All Owners</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <label className="flex items-center gap-1.5 text-xs text-ink-secondary cursor-pointer">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
              Archived
            </label>
          </div>
          <div className="flex items-center gap-1 rounded border border-line bg-surface-alt p-0.5 self-start md:self-auto">
            <button
              onClick={() => setView('board')}
              className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${view === 'board' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted'}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Board
            </button>
            <button
              onClick={() => setView('table')}
              className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${view === 'table' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted'}`}
            >
              <List className="h-3.5 w-3.5" /> Table
            </button>
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={CheckSquare} title="No deliverables found" description="Create a stage deliverable or adjust filters." />
      ) : view === 'board' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {DEL_STAGES.map((stage) => {
            const items = filtered.filter((d) => d.stage === stage);
            return (
              <div key={stage} className="flex flex-col rounded-md border border-line bg-surface-elevated/70 p-2.5">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-ink">{stage}</span>
                  <span className="rounded bg-surface-alt px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {items.map((d) => {
                    const proj = projects.find((p) => p.id === d.projectId);
                    const owner = staff.find((s) => s.id === d.ownerId);
                    const overdue = d.status !== 'Approved' && isOverdue(d.dueDate);
                    return (
                      <div key={d.id} className="rounded border border-line bg-surface p-3 space-y-2 hover:border-sage-border transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <Link to={`/deliverables/${d.id}`} className="font-mono text-[10px] font-medium text-sage-text hover:underline">
                            {d.refId}
                          </Link>
                          <StatusBadge status={d.status} />
                        </div>
                        <Link to={`/deliverables/${d.id}`} className="block text-xs font-semibold text-ink hover:text-sage-text leading-snug">
                          {d.title}
                        </Link>
                        <p className="text-[11px] text-ink-muted truncate">{proj?.name}</p>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-ink-muted">
                            <span>Progress</span>
                            <span className="font-mono">{d.progress}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-surface-alt overflow-hidden">
                            <div className="h-full bg-sage" style={{ width: `${d.progress}%` }} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-1.5">
                            {owner && <Avatar initials={owner.initials} color={owner.avatarColor} size="xs" title={owner.name} />}
                            <span className={`font-mono text-[10px] flex items-center gap-1 ${overdue ? 'text-red-600 font-semibold' : 'text-ink-muted'}`}>
                              {overdue && <AlertTriangle className="h-3 w-3" />}
                              {formatDateIN(d.dueDate, settings.dateFormat)}
                            </span>
                          </div>
                          {canEdit && (
                            <select
                              value={d.stage}
                              aria-label={`Move ${d.title} stage`}
                              onChange={(e) => moveDeliverableStage(d.id, e.target.value as DeliverableStage)}
                              className="h-6 rounded border border-line bg-surface-alt px-1 text-[10px] text-ink-secondary focus:outline-none"
                            >
                              {DEL_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                            </select>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {items.length === 0 && (
                    <div className="rounded border border-dashed border-line py-8 text-center text-[11px] text-ink-muted">
                      No deliverables
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-3.5 py-2.5">Ref ID</th>
                  <th className="px-3.5 py-2.5">Project</th>
                  <th className="px-3.5 py-2.5">Stage</th>
                  <th className="px-3.5 py-2.5">Deliverable</th>
                  <th className="px-3.5 py-2.5">Owner</th>
                  <th className="px-3.5 py-2.5">Due Date</th>
                  <th className="px-3.5 py-2.5">Progress</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((d) => {
                  const proj = projects.find((p) => p.id === d.projectId);
                  const owner = staff.find((s) => s.id === d.ownerId);
                  const overdue = d.status !== 'Approved' && isOverdue(d.dueDate);
                  return (
                    <tr key={d.id} className="hover:bg-surface-elevated/80">
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-sage-text">
                        <Link to={`/deliverables/${d.id}`} className="hover:underline">{d.refId}</Link>
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-secondary max-w-[160px] truncate">{proj?.name}</td>
                      <td className="px-3.5 py-2.5">{d.stage}</td>
                      <td className="px-3.5 py-2.5 font-medium text-ink">
                        <Link to={`/deliverables/${d.id}`} className="hover:text-sage-text">{d.title}</Link>
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-secondary">{owner?.name ?? '—'}</td>
                      <td className={`px-3.5 py-2.5 font-mono text-[11px] ${overdue ? 'text-red-600 font-semibold' : 'text-ink-muted'}`}>
                        {formatDateIN(d.dueDate, settings.dateFormat)}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          {canEdit ? (
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={d.progress}
                              onChange={(e) => updateDeliverable(d.id, { progress: Number(e.target.value) })}
                              className="w-20 accent-sage"
                            />
                          ) : null}
                          <span className="font-mono text-[11px]">{d.progress}%</span>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={d.status} /></td>
                      <td className="px-3.5 py-2.5 text-right">
                        {canArchive && (
                          <Button variant="ghost" size="icon" onClick={() => toggleArchiveDeliverable(d.id)} title={d.archived ? 'Restore' : 'Archive'}>
                            {d.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                          </Button>
                        )}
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
        title="Add Design Deliverable"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Create Deliverable</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <FormField label="Project" required error={errors.projectId}>
            <Select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.refId} — {p.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Stage">
            <Select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as DeliverableStage })}>
              {DEL_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Deliverable Title" required error={errors.title}>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Exterior Facade Material Schedule" />
            </FormField>
          </div>
          <FormField label="Owner">
            <Select value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Due Date" required error={errors.dueDate}>
            <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </FormField>
          <FormField label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as DeliverableStatus })}>
              {DEL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </Select>
          </FormField>
          <FormField label="Estimated Hours / Progress %">
            <div className="flex gap-1.5">
              <Input type="number" min="1" value={form.estimatedHours} onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })} placeholder="Hours" />
              <Input type="number" min="0" max="100" value={form.progress} onChange={(e) => setForm({ ...form, progress: e.target.value })} placeholder="%" />
            </div>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Description">
              <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </FormField>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function DeliverableDetailView({ id }: { id: string }) {
  const { deliverables, projects, staff, drawings, approvals, activeRole, settings, updateDeliverable } = useAppStore();
  const deliverable = deliverables.find((d) => d.id === id);
  const canEdit = canPerform(activeRole, 'deliverables', 'edit');

  if (!deliverable) {
    return (
      <EmptyState
        icon={CheckSquare}
        title="Deliverable not found"
        description="The requested deliverable could not be found."
        action={<Link to="/deliverables"><Button variant="primary" size="sm">Back to Deliverables</Button></Link>}
      />
    );
  }

  const project = projects.find((p) => p.id === deliverable.projectId);
  const owner = staff.find((s) => s.id === deliverable.ownerId);
  const deps = deliverables.filter((d) => deliverable.dependencyIds.includes(d.id));
  const linkedDrawings = drawings.filter((dr) => deliverable.linkedDrawingIds.includes(dr.id) || dr.deliverableId === deliverable.id);
  const linkedApprovals = approvals.filter((a) => a.deliverableId === deliverable.id);

  return (
    <div>
      <Link to="/deliverables" className="mb-3 inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Design Deliverables
      </Link>

      <PageHeader
        title={deliverable.title}
        subtitle={`${deliverable.refId} · ${project?.name ?? '—'} · ${deliverable.stage} Stage`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={deliverable.status} />
            {canEdit && (
              <Select
                value={deliverable.status}
                onChange={(e) => updateDeliverable(deliverable.id, { status: e.target.value as DeliverableStatus })}
                className="h-8 w-44 text-xs"
              >
                {DEL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
              </Select>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 space-y-4 lg:col-span-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">Scope & Description</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{deliverable.description || 'No description added.'}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs sm:grid-cols-4">
            <div>
              <span className="text-ink-muted">Owner</span>
              <p className="mt-0.5 font-medium text-ink">{owner?.name ?? '—'}</p>
            </div>
            <div>
              <span className="text-ink-muted">Due Date</span>
              <p className="mt-0.5 font-mono font-medium text-ink">{formatDateIN(deliverable.dueDate, settings.dateFormat)}</p>
            </div>
            <div>
              <span className="text-ink-muted">Est. Hours</span>
              <p className="mt-0.5 font-mono font-medium text-ink">{deliverable.estimatedHours} hrs</p>
            </div>
            <div>
              <span className="text-ink-muted">Progress</span>
              <p className="mt-0.5 font-mono font-medium text-ink">{deliverable.progress}%</p>
            </div>
          </div>
          {canEdit && (
            <div className="border-t border-line pt-3">
              <label className="mb-1 block text-xs font-medium text-ink-secondary">Update Completion Progress</label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={deliverable.progress}
                onChange={(e) => updateDeliverable(deliverable.id, { progress: Number(e.target.value) })}
                className="w-full accent-sage"
              />
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">Dependencies ({deps.length})</h3>
            {deps.length === 0 ? (
              <p className="text-xs text-ink-muted">No upstream dependencies.</p>
            ) : (
              <div className="space-y-1.5">
                {deps.map((dep) => (
                  <Link key={dep.id} to={`/deliverables/${dep.id}`} className="flex items-center justify-between rounded border border-line px-2.5 py-1.5 text-xs hover:bg-surface-elevated">
                    <span className="truncate">{dep.title}</span>
                    <StatusBadge status={dep.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">Linked Drawings ({linkedDrawings.length})</h3>
            {linkedDrawings.length === 0 ? (
              <p className="text-xs text-ink-muted">No sheets linked yet.</p>
            ) : (
              <div className="space-y-1.5">
                {linkedDrawings.map((dr) => (
                  <Link key={dr.id} to={`/drawings/${dr.id}`} className="flex items-center justify-between rounded border border-line px-2.5 py-1.5 text-xs hover:bg-surface-elevated">
                    <span className="font-mono text-sage-text">{dr.drawingCode} {dr.revision}</span>
                    <StatusBadge status={dr.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">Approvals ({linkedApprovals.length})</h3>
            {linkedApprovals.length === 0 ? (
              <p className="text-xs text-ink-muted">No approval requests yet.</p>
            ) : (
              <div className="space-y-1.5">
                {linkedApprovals.map((a) => (
                  <Link key={a.id} to={`/approvals/${a.id}`} className="flex items-center justify-between rounded border border-line px-2.5 py-1.5 text-xs hover:bg-surface-elevated">
                    <span className="font-mono">{a.refId}</span>
                    <StatusBadge status={a.decision} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
