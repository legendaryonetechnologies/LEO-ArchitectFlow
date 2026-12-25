import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  FolderKanban,
  HardHat,
  Layers,
  Plus,
  ReceiptIndianRupee,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { computeDashboardMetrics, daysUntil, isOverdue } from '../lib/calculations';
import { formatCompactINR, formatDateIN, formatDateTimeIN, formatINR } from '../lib/utils';
import { ROLE_LABELS } from '../lib/permissions';
import { Button, Card, PageHeader, StatCard, StatusBadge } from '../components/ui/Primitives';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    projects,
    drawings,
    deliverables,
    approvals,
    siteVisits,
    fees,
    activityLog,
    activeBranchId,
    activeRole,
    branches,
    settings,
  } = useAppStore();

  const scoped = useMemo(() => {
    const branchProjIds = new Set(
      projects
        .filter((p) => (activeBranchId === 'all' ? true : p.branchId === activeBranchId))
        .map((p) => p.id)
    );
    return {
      projects: projects.filter((p) => branchProjIds.has(p.id)),
      drawings: drawings.filter((d) => branchProjIds.has(d.projectId)),
      deliverables: deliverables.filter((d) => branchProjIds.has(d.projectId)),
      approvals: approvals.filter((a) => branchProjIds.has(a.projectId)),
      siteVisits: siteVisits.filter((v) => branchProjIds.has(v.projectId)),
      fees: fees.filter((f) => branchProjIds.has(f.projectId)),
    };
  }, [projects, drawings, deliverables, approvals, siteVisits, fees, activeBranchId]);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        ...scoped,
        referenceDate: '2026-12-25',
      }),
    [scoped]
  );

  const pendingApprovalsList = scoped.approvals
    .filter((a) => !a.archived && (a.decision === 'Pending' || a.decision === 'On Hold'))
    .slice(0, 5);

  const openVisitsList = scoped.siteVisits
    .filter((v) => !v.archived && (v.status === 'Open' || v.status === 'In Follow-up'))
    .slice(0, 5);

  const upcomingDeliverables = scoped.deliverables
    .filter((d) => !d.archived && d.status !== 'Approved')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 6);

  const branchLabel =
    activeBranchId === 'all'
      ? 'All Tamil Nadu Studios'
      : branches.find((b) => b.id === activeBranchId)?.name ?? 'Studio';

  return (
    <div>
      <PageHeader
        title="Studio Command Center"
        subtitle={`${branchLabel} · ${ROLE_LABELS[activeRole]} view · Metrics computed live from local browser records`}
        actions={
          <>
            <Link to="/projects">
              <Button variant="outline" size="sm">
                <Plus className="h-3.5 w-3.5" /> Project Brief
              </Button>
            </Link>
            <Link to="/drawings">
              <Button variant="outline" size="sm">
                <Layers className="h-3.5 w-3.5" /> Drawing Sheet
              </Button>
            </Link>
            <Link to="/reports">
              <Button variant="primary" size="sm">
                View Reports <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </>
        }
      />

      {/* KPI Row */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Active Projects"
          value={metrics.activeProjects}
          sublabel={`${metrics.totalProjects} total in studio`}
          icon={FolderKanban}
          accent="sage"
          onClick={() => navigate('/projects')}
        />
        <StatCard
          label="Pending Approvals"
          value={metrics.pendingApprovals}
          sublabel="Awaiting client/lead sign-off"
          icon={ClipboardCheck}
          accent={metrics.pendingApprovals > 0 ? 'amber' : 'neutral'}
          onClick={() => navigate('/approvals')}
        />
        <StatCard
          label="Open Site Tasks"
          value={metrics.openSiteTasks}
          sublabel={`${metrics.criticalSiteTasks} high / critical`}
          icon={HardHat}
          accent={metrics.criticalSiteTasks > 0 ? 'red' : 'neutral'}
          onClick={() => navigate('/site-visits')}
        />
        <StatCard
          label="Deadlines (14d)"
          value={metrics.upcomingDeadlines}
          sublabel={`${metrics.overdueDeliverables} overdue deliverable${metrics.overdueDeliverables === 1 ? '' : 's'}`}
          icon={CalendarClock}
          accent={metrics.overdueDeliverables > 0 ? 'amber' : 'sage'}
          onClick={() => navigate('/deliverables')}
        />
        <StatCard
          label="Fees Collected"
          value={formatCompactINR(metrics.totalCollected)}
          sublabel={`Outstanding: ${formatCompactINR(metrics.totalOutstanding)}`}
          icon={ReceiptIndianRupee}
          accent="sage"
          onClick={() => navigate('/fees')}
        />
      </div>

      {/* Charts Row */}
      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">Projects by Stage</h2>
              <p className="text-[11px] text-ink-muted">Distribution across active commissions</p>
            </div>
            <Link to="/projects" className="text-xs text-sage-text hover:underline">Open Board</Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.projectsByStage} margin={{ top: 6, right: 8, left: -20, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-line)" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  angle={-20}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-line)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Projects" fill="#4f6b5b" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">Milestone Fees — Billed vs Collected</h2>
              <p className="text-[11px] text-ink-muted">Posted invoices (INR ₹) by month</p>
            </div>
            <Link to="/fees" className="text-xs text-sage-text hover:underline">Open Ledger</Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.feesSummaryByMonth} margin={{ top: 6, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-line)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickFormatter={(v) => formatCompactINR(Number(v))}
                />
                <Tooltip
                  formatter={(value: unknown) => formatINR(Number(value))}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-line)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="billed" name="Billed" fill="#7c9084" radius={[3, 3, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#3f5749" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Actionable Queues */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Pending Approvals */}
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Pending Approvals</h2>
            <Link to="/approvals" className="text-[11px] text-sage-text hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-line">
            {pendingApprovalsList.map((a) => {
              const del = scoped.deliverables.find((d) => d.id === a.deliverableId);
              return (
                <Link key={a.id} to={`/approvals/${a.id}`} className="block py-2.5 hover:bg-surface-elevated/60 px-1 rounded">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium text-sage-text">{a.refId} ({a.revision})</span>
                    <StatusBadge status={a.decision} />
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-ink">{del?.title ?? 'Deliverable'}</p>
                  <p className="text-[11px] text-ink-muted">{a.reviewerName}</p>
                </Link>
              );
            })}
            {pendingApprovalsList.length === 0 && (
              <p className="py-6 text-center text-xs text-ink-muted">No pending approvals.</p>
            )}
          </div>
        </Card>

        {/* Upcoming Deadlines */}
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Upcoming Deadlines</h2>
            <Link to="/deliverables" className="text-[11px] text-sage-text hover:underline">View board</Link>
          </div>
          <div className="divide-y divide-line">
            {upcomingDeliverables.map((d) => {
              const overdue = isOverdue(d.dueDate, '2026-12-25');
              const days = daysUntil(d.dueDate, '2026-12-25');
              return (
                <Link key={d.id} to={`/deliverables/${d.id}`} className="block py-2.5 hover:bg-surface-elevated/60 px-1 rounded">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-ink">{d.title}</span>
                    <span className={`font-mono text-[10px] shrink-0 flex items-center gap-1 ${overdue ? 'text-red-600 font-semibold' : 'text-ink-muted'}`}>
                      {overdue && <AlertTriangle className="h-3 w-3" />}
                      {overdue ? `${Math.abs(days)}d late` : `${days}d`}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-ink-muted">
                    <span>{d.stage}</span>
                    <span className="font-mono">{formatDateIN(d.dueDate, settings.dateFormat)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>

        {/* Site Visit Tasks */}
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Site Visit Tasks</h2>
            <Link to="/site-visits" className="text-[11px] text-sage-text hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-line">
            {openVisitsList.map((v) => (
              <Link key={v.id} to={`/site-visits/${v.id}`} className="block py-2.5 hover:bg-surface-elevated/60 px-1 rounded">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-sage-text">{v.refId}</span>
                  <StatusBadge status={v.priority} />
                </div>
                <p className="mt-0.5 text-xs font-medium text-ink">{v.areaZone}</p>
                <p className="truncate text-[11px] text-ink-muted">{v.followUpAction}</p>
              </Link>
            ))}
            {openVisitsList.length === 0 && (
              <p className="py-6 text-center text-xs text-ink-muted">All site observations resolved.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="mt-4 p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">Recent Studio Activity</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {activityLog.slice(0, 6).map((act) => (
            <div key={act.id} className="rounded border border-line bg-surface-elevated/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink">{act.action}</span>
                <span className="font-mono text-[10px] text-sage-text">{act.entityRef}</span>
              </div>
              <p className="mt-1 text-[11px] text-ink-secondary line-clamp-2">{act.details}</p>
              <p className="mt-1.5 text-[10px] text-ink-muted">
                {act.actorName} · {formatDateTimeIN(act.timestamp)}
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
