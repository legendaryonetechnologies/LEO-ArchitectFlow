import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  HardHat,
  Layers,
  Plus,
  ReceiptIndianRupee,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { calculateFeeTotals, computeProjectProgress } from '../lib/calculations';
import { formatDateIN, formatDateTimeIN, formatINR, generateId, todayISO } from '../lib/utils';
import { canPerform } from '../lib/permissions';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  StatusBadge,
} from '../components/ui/Primitives';

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    projects,
    clients,
    staff,
    branches,
    drawings,
    deliverables,
    approvals,
    siteVisits,
    fees,
    activityLog,
    activeRole,
    settings,
    updateProject,
    pushToast,
  } = useAppStore();

  const [tab, setTab] = useState<'overview' | 'drawings' | 'deliverables' | 'approvals' | 'visits' | 'fees' | 'activity'>('overview');
  const [newMilestone, setNewMilestone] = useState('');
  const [newMilestoneDate, setNewMilestoneDate] = useState(todayISO());

  const project = projects.find((p) => p.id === id);
  if (!project) {
    return (
      <EmptyState
        icon={Layers}
        title="Project not found"
        description="The requested project reference does not exist in local storage."
        action={
          <Link to="/projects">
            <Button variant="primary" size="sm">Back to Projects</Button>
          </Link>
        }
      />
    );
  }

  const client = clients.find((c) => c.id === project.clientId);
  const branch = branches.find((b) => b.id === project.branchId);
  const team = staff.filter((s) => project.assignedTeamIds.includes(s.id));
  const lead = staff.find((s) => s.id === project.leadArchitectId);
  const canEdit = canPerform(activeRole, 'projects', 'edit');

  const pDrawings = drawings.filter((d) => d.projectId === project.id && !d.archived);
  const pDeliverables = deliverables.filter((d) => d.projectId === project.id && !d.archived);
  const pApprovals = approvals.filter((a) => a.projectId === project.id && !a.archived);
  const pVisits = siteVisits.filter((v) => v.projectId === project.id && !v.archived);
  const pFees = fees.filter((f) => f.projectId === project.id && !f.archived);
  const pActivity = activityLog.filter((a) => a.projectId === project.id);

  const progress = computeProjectProgress(project, deliverables);
  const billed = pFees
    .filter((f) => f.status !== 'Draft' && f.status !== 'Void' && f.status !== 'Reversed')
    .reduce((sum, f) => sum + calculateFeeTotals(f).payableTotal, 0);
  const collected = pFees
    .filter((f) => f.status !== 'Draft' && f.status !== 'Void' && f.status !== 'Reversed')
    .reduce((sum, f) => sum + calculateFeeTotals(f).netPaid, 0);

  const toggleMilestone = (msId: string) => {
    if (!canEdit) return;
    const updated = project.milestones.map((m) =>
      m.id === msId
        ? { ...m, completed: !m.completed, completedAt: !m.completed ? todayISO() : undefined }
        : m
    );
    updateProject(project.id, { milestones: updated });
  };

  const handleAddMilestone = () => {
    if (!newMilestone.trim() || !canEdit) return;
    updateProject(project.id, {
      milestones: [
        ...project.milestones,
        {
          id: generateId('ms'),
          title: newMilestone.trim(),
          stage: project.stage,
          dueDate: newMilestoneDate,
          completed: false,
        },
      ],
    });
    setNewMilestone('');
    pushToast({ title: 'Milestone added', variant: 'success' });
  };

  const tabs: { key: typeof tab; label: string; count?: number }[] = [
    { key: 'overview', label: 'Overview & Milestones' },
    { key: 'drawings', label: 'Drawings', count: pDrawings.length },
    { key: 'deliverables', label: 'Deliverables', count: pDeliverables.length },
    { key: 'approvals', label: 'Approvals', count: pApprovals.length },
    { key: 'visits', label: 'Site Visits', count: pVisits.length },
    { key: 'fees', label: 'Fees', count: pFees.length },
    { key: 'activity', label: 'Activity', count: pActivity.length },
  ];

  return (
    <div>
      <Link to="/projects" className="mb-3 inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Projects & Briefs
      </Link>

      <PageHeader
        title={`${project.name}`}
        subtitle={`${project.refId} · ${client?.name ?? 'Unknown Client'} (${client?.organization ?? ''}) · ${project.site}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={project.archived ? 'Archived' : project.stage} />
            <StatusBadge status={project.status} />
          </div>
        }
      />

      {/* Quick Summary Strip */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card className="p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Built-up Area</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
            {project.areaSqFt.toLocaleString('en-IN')} <span className="text-xs font-normal text-ink-muted">{project.areaUnit}</span>
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Budget Band</p>
          <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
            {formatINR(project.budgetMin)} – {formatINR(project.budgetMax)}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Overall Progress</p>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-2 flex-1 rounded-full bg-surface-alt overflow-hidden">
              <div className="h-full bg-sage" style={{ width: `${progress}%` }} />
            </div>
            <span className="font-mono text-sm font-semibold">{progress}%</span>
          </div>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Billed / Collected</p>
          <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
            {formatINR(collected)} <span className="text-ink-muted font-normal">/ {formatINR(billed)}</span>
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Target Handover</p>
          <p className="mt-1 font-mono text-sm font-semibold">
            {formatDateIN(project.targetEndDate, settings.dateFormat)}
          </p>
        </Card>
      </div>

      {/* Tabs */}
      <div className="mb-4 flex flex-wrap gap-1 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
              tab === t.key
                ? 'border-sage text-sage-text'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {t.label}
            {t.count !== undefined && (
              <span className="ml-1.5 rounded bg-surface-alt px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card className="p-4">
              <h3 className="text-sm font-semibold text-ink">Project Brief</h3>
              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                {project.briefNotes || 'No brief notes recorded yet.'}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-ink-muted">Scope</span>
                  <p className="mt-0.5 font-medium text-ink">{project.scope}</p>
                </div>
                <div>
                  <span className="text-ink-muted">Studio Branch</span>
                  <p className="mt-0.5 font-medium text-ink">{branch?.name ?? '—'}</p>
                </div>
                <div>
                  <span className="text-ink-muted">Start Date</span>
                  <p className="mt-0.5 font-mono font-medium text-ink">{formatDateIN(project.startDate, settings.dateFormat)}</p>
                </div>
              </div>
            </Card>

            <Card className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">Milestone Timeline</h3>
                <span className="font-mono text-[11px] text-ink-muted">
                  {project.milestones.filter((m) => m.completed).length}/{project.milestones.length} completed
                </span>
              </div>
              <div className="divide-y divide-line">
                {project.milestones.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => toggleMilestone(m.id)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-surface-elevated/60 px-1 rounded"
                  >
                    <div className="flex items-center gap-2.5">
                      {m.completed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-ink-muted" />
                      )}
                      <div>
                        <p className={`text-xs font-medium ${m.completed ? 'line-through text-ink-muted' : 'text-ink'}`}>
                          {m.title}
                        </p>
                        <p className="text-[10px] text-ink-muted">{m.stage}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {formatDateIN(m.dueDate, settings.dateFormat)}
                    </span>
                  </button>
                ))}
                {project.milestones.length === 0 && (
                  <p className="py-4 text-center text-xs text-ink-muted">No milestones yet.</p>
                )}
              </div>
              {canEdit && (
                <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3 sm:flex-row">
                  <Input
                    value={newMilestone}
                    onChange={(e) => setNewMilestone(e.target.value)}
                    placeholder="Add milestone title..."
                    className="flex-1"
                  />
                  <Input
                    type="date"
                    value={newMilestoneDate}
                    onChange={(e) => setNewMilestoneDate(e.target.value)}
                    className="sm:w-40"
                  />
                  <Button variant="primary" size="sm" onClick={handleAddMilestone}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="p-4">
              <h3 className="mb-3 text-sm font-semibold text-ink">Client Contact</h3>
              {client ? (
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-ink">{client.name}</p>
                  <p className="text-ink-secondary">{client.organization}</p>
                  <p className="text-ink-muted">{client.city}</p>
                  <p className="font-mono text-[11px] text-ink-secondary">{client.phone}</p>
                  <p className="text-[11px] text-ink-secondary">{client.email}</p>
                </div>
              ) : (
                <p className="text-xs text-ink-muted">No client linked.</p>
              )}
            </Card>

            <Card className="p-4">
              <h3 className="mb-3 text-sm font-semibold text-ink">Assigned Team</h3>
              <div className="space-y-2.5">
                {team.map((m) => (
                  <div key={m.id} className="flex items-center gap-2.5">
                    <Avatar initials={m.initials} color={m.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-ink">
                        {m.name} {m.id === lead?.id && <span className="text-[10px] text-sage-text">(Lead)</span>}
                      </p>
                      <p className="truncate text-[11px] text-ink-muted">{m.title}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'drawings' && (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line">
            {pDrawings.map((d) => (
              <Link key={d.id} to={`/drawings/${d.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-elevated">
                <div>
                  <span className="font-mono text-xs font-semibold text-sage-text">{d.drawingCode} · {d.revision}</span>
                  <p className="text-xs font-medium text-ink">{d.title}</p>
                  <p className="text-[11px] text-ink-muted">{d.type} · Issued {formatDateIN(d.issueDate, settings.dateFormat)}</p>
                </div>
                <StatusBadge status={d.status} />
              </Link>
            ))}
            {pDrawings.length === 0 && (
              <div className="p-8 text-center text-xs text-ink-muted">No drawings linked to this project.</div>
            )}
          </div>
        </Card>
      )}

      {tab === 'deliverables' && (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line">
            {pDeliverables.map((d) => (
              <Link key={d.id} to={`/deliverables/${d.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-elevated">
                <div>
                  <span className="font-mono text-[11px] text-sage-text">{d.refId} · {d.stage}</span>
                  <p className="text-xs font-medium text-ink">{d.title}</p>
                  <p className="text-[11px] text-ink-muted">Due {formatDateIN(d.dueDate, settings.dateFormat)} · {d.progress}% complete</p>
                </div>
                <StatusBadge status={d.status} />
              </Link>
            ))}
            {pDeliverables.length === 0 && (
              <div className="p-8 text-center text-xs text-ink-muted">No deliverables linked yet.</div>
            )}
          </div>
        </Card>
      )}

      {tab === 'approvals' && (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line">
            {pApprovals.map((a) => (
              <Link key={a.id} to={`/approvals/${a.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-elevated">
                <div className="flex items-start gap-2.5">
                  <ClipboardCheck className="mt-0.5 h-4 w-4 text-sage" />
                  <div>
                    <p className="text-xs font-medium text-ink">{a.refId} · Rev {a.revision}</p>
                    <p className="text-[11px] text-ink-muted">{a.reviewerName} — {a.comments || 'No comments'}</p>
                  </div>
                </div>
                <StatusBadge status={a.decision} />
              </Link>
            ))}
            {pApprovals.length === 0 && (
              <div className="p-8 text-center text-xs text-ink-muted">No approval requests recorded.</div>
            )}
          </div>
        </Card>
      )}

      {tab === 'visits' && (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line">
            {pVisits.map((v) => (
              <Link key={v.id} to={`/site-visits/${v.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-elevated">
                <div className="flex items-start gap-2.5">
                  <HardHat className="mt-0.5 h-4 w-4 text-sage" />
                  <div>
                    <p className="text-xs font-medium text-ink">{v.refId} · {v.areaZone}</p>
                    <p className="text-[11px] text-ink-muted line-clamp-1">{v.observation}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusBadge status={v.priority} />
                  <StatusBadge status={v.status} />
                </div>
              </Link>
            ))}
            {pVisits.length === 0 && (
              <div className="p-8 text-center text-xs text-ink-muted">No site visits logged yet.</div>
            )}
          </div>
        </Card>
      )}

      {tab === 'fees' && (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line">
            {pFees.map((f) => {
              const t = calculateFeeTotals(f);
              return (
                <Link key={f.id} to={`/fees/${f.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-elevated">
                  <div className="flex items-start gap-2.5">
                    <ReceiptIndianRupee className="mt-0.5 h-4 w-4 text-sage" />
                    <div>
                      <p className="text-xs font-medium text-ink">{f.invoiceNumber} · {f.phaseLabel}</p>
                      <p className="font-mono text-[11px] text-ink-muted">
                        Payable {formatINR(t.payableTotal)} · Balance {formatINR(t.balance)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={f.status} />
                </Link>
              );
            })}
            {pFees.length === 0 && (
              <div className="p-8 text-center text-xs text-ink-muted">No invoices for this project.</div>
            )}
          </div>
        </Card>
      )}

      {tab === 'activity' && (
        <Card className="p-4">
          <div className="space-y-3">
            {pActivity.map((act) => (
              <div key={act.id} className="border-l-2 border-sage-border pl-3">
                <p className="text-xs font-medium text-ink">
                  {act.action} <span className="font-mono text-[11px] text-sage-text">({act.entityRef})</span>
                </p>
                <p className="text-[11px] text-ink-secondary">{act.details}</p>
                <p className="mt-0.5 text-[10px] text-ink-muted">
                  {act.actorName} · {formatDateTimeIN(act.timestamp)}
                </p>
              </div>
            ))}
            {pActivity.length === 0 && (
              <p className="py-6 text-center text-xs text-ink-muted">No activity entries logged yet.</p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
