import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  Copy,
  Download,
  Edit3,
  Eye,
  FolderKanban,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { canPerform } from '../lib/permissions';
import { computeProjectProgress } from '../lib/calculations';
import { exportRowsToCSV, exportRowsToExcel } from '../lib/export';
import { formatCompactINR, formatDateIN, todayISO } from '../lib/utils';
import type { ProjectRecord, ProjectStage } from '../types/models';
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

const STAGES: ProjectStage[] = [
  'Brief & Discovery',
  'Concept Design',
  'Schematic Design',
  'Design Development',
  'Construction Docs',
  'Site Administration',
  'Completed',
  'On Hold',
];

export function ProjectsPage() {
  const navigate = useNavigate();
  const {
    projects,
    clients,
    staff,
    branches,
    deliverables,
    activeRole,
    activeBranchId,
    settings,
    addProject,
    updateProject,
    toggleArchiveProject,
    duplicateProject,
    addClient,
    pushToast,
  } = useAppStore();

  const canCreate = canPerform(activeRole, 'projects', 'create');
  const canEdit = canPerform(activeRole, 'projects', 'edit');
  const canArchive = canPerform(activeRole, 'projects', 'archive');
  const canExport = canPerform(activeRole, 'projects', 'export');

  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'updatedAt' | 'name' | 'budgetMax'>('updatedAt');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectRecord | null>(null);
  const [form, setForm] = useState({
    name: '',
    clientId: '',
    site: '',
    branchId: branches[0]?.id ?? '',
    scope: '',
    areaSqFt: '',
    areaUnit: 'sq.ft' as 'sq.ft' | 'sq.m',
    budgetMin: '',
    budgetMax: '',
    startDate: todayISO(),
    targetEndDate: '',
    leadArchitectId: staff[0]?.id ?? '',
    assignedTeamIds: [] as string[],
    stage: 'Brief & Discovery' as ProjectStage,
    briefNotes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Quick client add
  const [quickClientOpen, setQuickClientOpen] = useState(false);
  const [quickClient, setQuickClient] = useState({ name: '', organization: '', city: 'Chennai', phone: '', email: '' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => (showArchived ? true : !p.archived))
      .filter((p) => (activeBranchId === 'all' ? true : p.branchId === activeBranchId))
      .filter((p) => (stageFilter === 'all' ? true : p.stage === stageFilter))
      .filter((p) => {
        if (!q) return true;
        const clientName = clients.find((c) => c.id === p.clientId)?.name ?? '';
        return `${p.refId} ${p.name} ${p.site} ${p.scope} ${clientName}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'budgetMax') return b.budgetMax - a.budgetMax;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [projects, clients, activeBranchId, stageFilter, search, showArchived, sortBy]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      clientId: clients[0]?.id ?? '',
      site: '',
      branchId: activeBranchId !== 'all' ? activeBranchId : branches[0]?.id ?? '',
      scope: '',
      areaSqFt: '3500',
      areaUnit: 'sq.ft',
      budgetMin: '12000000',
      budgetMax: '16000000',
      startDate: todayISO(),
      targetEndDate: '',
      leadArchitectId: staff[0]?.id ?? '',
      assignedTeamIds: staff.slice(0, 2).map((s) => s.id),
      stage: 'Brief & Discovery',
      briefNotes: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (p: ProjectRecord) => {
    setEditing(p);
    setForm({
      name: p.name,
      clientId: p.clientId,
      site: p.site,
      branchId: p.branchId,
      scope: p.scope,
      areaSqFt: String(p.areaSqFt),
      areaUnit: p.areaUnit,
      budgetMin: String(p.budgetMin),
      budgetMax: String(p.budgetMax),
      startDate: p.startDate,
      targetEndDate: p.targetEndDate,
      leadArchitectId: p.leadArchitectId,
      assignedTeamIds: [...p.assignedTeamIds],
      stage: p.stage,
      briefNotes: p.briefNotes,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Project name is required.';
    if (!form.clientId) errs.clientId = 'Select a client.';
    if (!form.site.trim()) errs.site = 'Site location is required.';
    if (!form.scope.trim()) errs.scope = 'Scope is required.';
    const area = Number(form.areaSqFt);
    if (!Number.isFinite(area) || area <= 0) errs.areaSqFt = 'Enter a positive area.';
    const bMin = Number(form.budgetMin);
    const bMax = Number(form.budgetMax);
    if (!Number.isFinite(bMin) || bMin < 0) errs.budgetMin = 'Nonnegative amount required.';
    if (!Number.isFinite(bMax) || bMax < bMin) errs.budgetMax = 'Max budget must be ≥ min budget.';
    if (form.targetEndDate && form.targetEndDate < form.startDate) {
      errs.targetEndDate = 'Target end date cannot precede start date.';
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const status =
      form.stage === 'Completed' ? 'Completed' : form.stage === 'On Hold' ? 'On Hold' : 'Active';

    if (editing) {
      updateProject(editing.id, {
        name: form.name.trim(),
        clientId: form.clientId,
        site: form.site.trim(),
        branchId: form.branchId,
        scope: form.scope.trim(),
        areaSqFt: area,
        areaUnit: form.areaUnit,
        budgetMin: bMin,
        budgetMax: bMax,
        startDate: form.startDate,
        targetEndDate: form.targetEndDate,
        leadArchitectId: form.leadArchitectId,
        assignedTeamIds: form.assignedTeamIds.length > 0 ? form.assignedTeamIds : [form.leadArchitectId],
        stage: form.stage,
        status,
        briefNotes: form.briefNotes.trim(),
      });
      pushToast({ title: 'Project updated', description: `${editing.refId} saved.`, variant: 'success' });
    } else {
      const created = addProject({
        name: form.name.trim(),
        clientId: form.clientId,
        site: form.site.trim(),
        branchId: form.branchId,
        scope: form.scope.trim(),
        areaSqFt: area,
        areaUnit: form.areaUnit,
        budgetMin: bMin,
        budgetMax: bMax,
        startDate: form.startDate,
        targetEndDate: form.targetEndDate,
        leadArchitectId: form.leadArchitectId,
        assignedTeamIds: form.assignedTeamIds.length > 0 ? form.assignedTeamIds : [form.leadArchitectId],
        stage: form.stage,
        status,
        briefNotes: form.briefNotes.trim(),
        milestones: [
          { id: `ms_${Date.now()}_1`, title: 'Brief & site discovery sign-off', stage: 'Brief & Discovery', dueDate: form.startDate, completed: false },
          { id: `ms_${Date.now()}_2`, title: 'Concept presentation', stage: 'Concept Design', dueDate: form.targetEndDate || form.startDate, completed: false },
        ],
      });
      pushToast({ title: 'Project brief created', description: `${created.refId} — ${created.name}`, variant: 'success' });
    }
    setModalOpen(false);
  };

  const buildExportRows = () =>
    filtered.map((p) => ({
      'Ref ID': p.refId,
      Project: p.name,
      Client: clients.find((c) => c.id === p.clientId)?.name ?? '',
      Site: p.site,
      Studio: branches.find((b) => b.id === p.branchId)?.city ?? '',
      Scope: p.scope,
      Area: `${p.areaSqFt} ${p.areaUnit}`,
      'Budget Min (INR)': p.budgetMin,
      'Budget Max (INR)': p.budgetMax,
      Stage: p.stage,
      Status: p.archived ? 'Archived' : p.status,
      'Progress %': computeProjectProgress(p, deliverables),
      'Last Updated': formatDateIN(p.updatedAt, settings.dateFormat),
    }));

  const handleQuickClient = () => {
    if (!quickClient.name.trim()) return;
    const c = addClient({
      name: quickClient.name.trim(),
      organization: quickClient.organization.trim() || 'Private Client',
      city: quickClient.city.trim() || 'Chennai',
      phone: quickClient.phone.trim(),
      email: quickClient.email.trim(),
      notes: '',
    });
    setForm((f) => ({ ...f, clientId: c.id }));
    setQuickClient({ name: '', organization: '', city: 'Chennai', phone: '', email: '' });
    setQuickClientOpen(false);
    pushToast({ title: 'Client added', description: `${c.name} linked to form.`, variant: 'success' });
  };

  return (
    <div>
      <PageHeader
        title="Projects & Briefs"
        subtitle="Manage studio commissions, project briefs, milestone stages and assigned design teams."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => exportRowsToCSV('projects-briefs', buildExportRows())}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportRowsToExcel('projects-briefs', 'Projects', buildExportRows())}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> New Project Brief
              </Button>
            )}
          </>
        }
      />

      {/* Toolbar */}
      <Card className="mb-4 p-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, project, client, site..."
                className="pl-8"
              />
            </div>
            <Select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="w-44"
              aria-label="Filter by stage"
            >
              <option value="all">All Stages</option>
              {STAGES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </Select>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'updatedAt' | 'name' | 'budgetMax')}
              className="w-40"
              aria-label="Sort projects"
            >
              <option value="updatedAt">Sort: Recent</option>
              <option value="name">Sort: Name</option>
              <option value="budgetMax">Sort: Budget</option>
            </Select>
            <label className="flex items-center gap-1.5 text-xs text-ink-secondary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-line-strong text-sage focus:ring-sage"
              />
              Show archived
            </label>
          </div>
          <div className="flex items-center gap-1 rounded border border-line bg-surface-alt p-0.5 self-start md:self-auto">
            <button
              onClick={() => setView('table')}
              className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${view === 'table' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'}`}
            >
              <List className="h-3.5 w-3.5" /> Table
            </button>
            <button
              onClick={() => setView('kanban')}
              className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${view === 'kanban' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Stage Board
            </button>
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects match your filters"
          description="Try clearing search criteria or create a new architecture project brief."
          action={
            canCreate ? (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Create Project Brief
              </Button>
            ) : undefined
          }
        />
      ) : view === 'table' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-3.5 py-2.5">Ref ID</th>
                  <th className="px-3.5 py-2.5">Project</th>
                  <th className="px-3.5 py-2.5">Client</th>
                  <th className="px-3.5 py-2.5">Site</th>
                  <th className="px-3.5 py-2.5">Scope</th>
                  <th className="px-3.5 py-2.5 text-right">Area</th>
                  <th className="px-3.5 py-2.5 text-right">Budget Band</th>
                  <th className="px-3.5 py-2.5">Stage</th>
                  <th className="px-3.5 py-2.5">Team</th>
                  <th className="px-3.5 py-2.5">Updated</th>
                  <th className="px-3.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((p) => {
                  const client = clients.find((c) => c.id === p.clientId);
                  const team = staff.filter((s) => p.assignedTeamIds.includes(s.id));
                  const progress = computeProjectProgress(p, deliverables);
                  return (
                    <tr
                      key={p.id}
                      className={`hover:bg-surface-elevated/80 transition-colors ${p.archived ? 'opacity-60' : ''}`}
                    >
                      <td className="px-3.5 py-2.5 font-mono text-[11px] font-medium text-sage-text whitespace-nowrap">
                        <Link to={`/projects/${p.id}`} className="hover:underline">
                          {p.refId}
                        </Link>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Link to={`/projects/${p.id}`} className="font-medium text-ink hover:text-sage-text">
                          {p.name}
                        </Link>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1 w-20 rounded-full bg-surface-alt overflow-hidden">
                            <div className="h-full bg-sage" style={{ width: `${progress}%` }} />
                          </div>
                          <span className="font-mono text-[10px] text-ink-muted">{progress}%</span>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-secondary whitespace-nowrap">
                        {client?.name ?? '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-secondary">{p.site}</td>
                      <td className="px-3.5 py-2.5 text-ink-secondary max-w-[160px] truncate">{p.scope}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {p.areaSqFt.toLocaleString('en-IN')} {p.areaUnit}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCompactINR(p.budgetMin)} – {formatCompactINR(p.budgetMax)}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <StatusBadge status={p.archived ? 'Archived' : p.stage} />
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex -space-x-1.5">
                          {team.slice(0, 3).map((m) => (
                            <Avatar key={m.id} initials={m.initials} color={m.avatarColor} size="xs" title={m.name} />
                          ))}
                          {team.length > 3 && (
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-alt text-[10px] font-medium text-ink-secondary ring-1 ring-surface">
                              +{team.length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-muted whitespace-nowrap">
                        {formatDateIN(p.updatedAt, settings.dateFormat)}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" title="Open workspace" onClick={() => navigate(`/projects/${p.id}`)}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {canEdit && (
                            <Button variant="ghost" size="icon" title="Edit project" onClick={() => openEdit(p)}>
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canCreate && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Duplicate project"
                              onClick={() => {
                                const dup = duplicateProject(p.id);
                                if (dup) pushToast({ title: 'Duplicated project', description: dup.refId, variant: 'success' });
                              }}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canArchive && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title={p.archived ? 'Restore' : 'Archive'}
                              onClick={() => {
                                toggleArchiveProject(p.id);
                                pushToast({ title: p.archived ? 'Project restored' : 'Project archived', description: p.refId, variant: 'info' });
                              }}
                            >
                              {p.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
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
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {STAGES.filter((st) => filtered.some((p) => p.stage === st) || ['Brief & Discovery', 'Concept Design', 'Schematic Design', 'Design Development'].includes(st)).map((stage) => {
            const items = filtered.filter((p) => p.stage === stage);
            return (
              <div key={stage} className="flex flex-col rounded-md border border-line bg-surface-elevated/70 p-2.5">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-ink">{stage}</span>
                  <span className="rounded bg-surface-alt px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((p) => {
                    const client = clients.find((c) => c.id === p.clientId);
                    const progress = computeProjectProgress(p, deliverables);
                    return (
                      <Link
                        key={p.id}
                        to={`/projects/${p.id}`}
                        className="block rounded border border-line bg-surface p-3 hover:border-sage-border transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-sage-text">{p.refId}</span>
                          <span className="font-mono text-[10px] text-ink-muted">{progress}%</span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-ink leading-snug">{p.name}</p>
                        <p className="mt-0.5 text-[11px] text-ink-muted truncate">{client?.name} · {p.site}</p>
                        <div className="mt-2 h-1 rounded-full bg-surface-alt overflow-hidden">
                          <div className="h-full bg-sage" style={{ width: `${progress}%` }} />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[10px] text-ink-muted">
                          <span className="font-mono">{formatCompactINR(p.budgetMax)}</span>
                          <span>{p.areaSqFt.toLocaleString('en-IN')} {p.areaUnit}</span>
                        </div>
                      </Link>
                    );
                  })}
                  {items.length === 0 && (
                    <div className="rounded border border-dashed border-line py-6 text-center text-[11px] text-ink-muted">
                      No projects
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Project (${editing.refId})` : 'Create Project Brief'}
        subtitle="Brief details are record-only demo data and do not constitute structural design advice."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>
              {editing ? 'Save Changes' : 'Create Brief'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField label="Project Name" required error={errors.name}>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Marina Courtyard Residence"
              />
            </FormField>
          </div>
          <FormField label="Client" required error={errors.clientId}>
            <div className="flex gap-1.5">
              <Select
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.organization})</option>
                ))}
              </Select>
              <Button variant="outline" size="icon" title="Quick add client" onClick={() => setQuickClientOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </FormField>
          <FormField label="Studio Branch">
            <Select
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Site Location" required error={errors.site}>
            <Input
              value={form.site}
              onChange={(e) => setForm({ ...form, site: e.target.value })}
              placeholder="e.g., Besant Nagar, Chennai"
            />
          </FormField>
          <FormField label="Project Scope" required error={errors.scope}>
            <Input
              value={form.scope}
              onChange={(e) => setForm({ ...form, scope: e.target.value })}
              placeholder="e.g., Residential Villa & Landscape"
            />
          </FormField>
          <FormField label="Area" required error={errors.areaSqFt}>
            <div className="flex gap-1.5">
              <Input
                type="number"
                min="1"
                value={form.areaSqFt}
                onChange={(e) => setForm({ ...form, areaSqFt: e.target.value })}
              />
              <Select
                value={form.areaUnit}
                onChange={(e) => setForm({ ...form, areaUnit: e.target.value as 'sq.ft' | 'sq.m' })}
                className="w-24"
              >
                <option value="sq.ft">sq.ft</option>
                <option value="sq.m">sq.m</option>
              </Select>
            </div>
          </FormField>
          <FormField label="Stage">
            <Select
              value={form.stage}
              onChange={(e) => setForm({ ...form, stage: e.target.value as ProjectStage })}
            >
              {STAGES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Budget Min (INR ₹)" error={errors.budgetMin}>
            <Input
              type="number"
              min="0"
              value={form.budgetMin}
              onChange={(e) => setForm({ ...form, budgetMin: e.target.value })}
            />
          </FormField>
          <FormField label="Budget Max (INR ₹)" error={errors.budgetMax}>
            <Input
              type="number"
              min="0"
              value={form.budgetMax}
              onChange={(e) => setForm({ ...form, budgetMax: e.target.value })}
            />
          </FormField>
          <FormField label="Start Date">
            <Input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
          </FormField>
          <FormField label="Target Completion" error={errors.targetEndDate}>
            <Input
              type="date"
              value={form.targetEndDate}
              onChange={(e) => setForm({ ...form, targetEndDate: e.target.value })}
            />
          </FormField>
          <FormField label="Lead Architect">
            <Select
              value={form.leadArchitectId}
              onChange={(e) => setForm({ ...form, leadArchitectId: e.target.value })}
            >
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Assigned Team">
            <div className="flex flex-wrap gap-1.5 rounded border border-line-strong bg-surface p-2 max-h-24 overflow-y-auto">
              {staff.map((s) => {
                const checked = form.assignedTeamIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11px] border ${
                      checked
                        ? 'border-sage-border bg-sage-soft text-sage-text'
                        : 'border-line bg-surface-alt text-ink-secondary'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      onChange={() =>
                        setForm((f) => ({
                          ...f,
                          assignedTeamIds: checked
                            ? f.assignedTeamIds.filter((id) => id !== s.id)
                            : [...f.assignedTeamIds, s.id],
                        }))
                      }
                    />
                    {s.initials} · {s.name.split(' ')[1] || s.name}
                  </label>
                );
              })}
            </div>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Project Brief Notes">
              <Textarea
                rows={3}
                value={form.briefNotes}
                onChange={(e) => setForm({ ...form, briefNotes: e.target.value })}
                placeholder="Spatial program, material palette, passive cooling notes..."
              />
            </FormField>
          </div>
        </form>
      </Modal>

      {/* Quick Client Modal */}
      <Modal
        open={quickClientOpen}
        onClose={() => setQuickClientOpen(false)}
        title="Add Client"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setQuickClientOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleQuickClient}>Add Client</Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Full Name" required>
            <Input value={quickClient.name} onChange={(e) => setQuickClient({ ...quickClient, name: e.target.value })} />
          </FormField>
          <FormField label="Organization">
            <Input value={quickClient.organization} onChange={(e) => setQuickClient({ ...quickClient, organization: e.target.value })} />
          </FormField>
          <FormField label="City">
            <Input value={quickClient.city} onChange={(e) => setQuickClient({ ...quickClient, city: e.target.value })} />
          </FormField>
          <FormField label="Phone">
            <Input value={quickClient.phone} onChange={(e) => setQuickClient({ ...quickClient, phone: e.target.value })} />
          </FormField>
          <FormField label="Email">
            <Input type="email" value={quickClient.email} onChange={(e) => setQuickClient({ ...quickClient, email: e.target.value })} />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
