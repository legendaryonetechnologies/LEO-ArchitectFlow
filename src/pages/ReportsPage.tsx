import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { calculateFeeTotals, computeStaffWorkload, isOverdue } from '../lib/calculations';
import { exportRowsToCSV, exportRowsToExcel } from '../lib/export';
import { formatDateIN, formatINR } from '../lib/utils';
import { Button, Card, PageHeader, Select, StatusBadge } from '../components/ui/Primitives';

type ReportTab = 'projects' | 'approvals' | 'site_visits' | 'deadlines' | 'fees' | 'utilisation';

const PIE_COLORS = ['#4f6b5b', '#7c9084', '#c9a25f', '#b85c4f', '#6b7280', '#3d5246'];

export function ReportsPage() {
  const {
    projects,
    deliverables,
    approvals,
    siteVisits,
    fees,
    staff,
    branches,
    settings,
  } = useAppStore();

  const [tab, setTab] = useState<ReportTab>('projects');
  const [branchFilter, setBranchFilter] = useState('all');

  const scopedProjects = useMemo(
    () => projects.filter((p) => !p.archived && (branchFilter === 'all' ? true : p.branchId === branchFilter)),
    [projects, branchFilter]
  );
  const projectIds = useMemo(() => new Set(scopedProjects.map((p) => p.id)), [scopedProjects]);

  const scopedDeliverables = deliverables.filter((d) => !d.archived && projectIds.has(d.projectId));
  const scopedApprovals = approvals.filter((a) => !a.archived && projectIds.has(a.projectId));
  const scopedVisits = siteVisits.filter((v) => !v.archived && projectIds.has(v.projectId));
  const scopedFees = fees.filter((f) => !f.archived && projectIds.has(f.projectId));

  const workload = useMemo(() => computeStaffWorkload(staff, scopedDeliverables), [staff, scopedDeliverables]);

  const chartData = useMemo(() => {
    if (tab === 'projects') {
      const m = new Map<string, number>();
      scopedProjects.forEach((p) => m.set(p.stage, (m.get(p.stage) || 0) + 1));
      return Array.from(m.entries()).map(([name, value]) => ({ name, value }));
    }
    if (tab === 'approvals') {
      const m = new Map<string, number>();
      scopedApprovals.forEach((a) => m.set(a.decision, (m.get(a.decision) || 0) + 1));
      return Array.from(m.entries()).map(([name, value]) => ({ name, value }));
    }
    if (tab === 'site_visits') {
      const m = new Map<string, number>();
      scopedVisits.forEach((v) => m.set(v.priority, (m.get(v.priority) || 0) + 1));
      return Array.from(m.entries()).map(([name, value]) => ({ name, value }));
    }
    if (tab === 'deadlines') {
      const overdue = scopedDeliverables.filter((d) => d.status !== 'Approved' && isOverdue(d.dueDate, '2026-12-25')).length;
      const active = scopedDeliverables.filter((d) => d.status !== 'Approved' && !isOverdue(d.dueDate, '2026-12-25')).length;
      const approved = scopedDeliverables.filter((d) => d.status === 'Approved').length;
      return [
        { name: 'Overdue', value: overdue },
        { name: 'Upcoming / Active', value: active },
        { name: 'Approved', value: approved },
      ];
    }
    if (tab === 'fees') {
      return scopedFees
        .filter((f) => f.status !== 'Void' && f.status !== 'Reversed')
        .map((f) => {
          const t = calculateFeeTotals(f);
          return { name: f.invoiceNumber, value: t.payableTotal, paid: t.netPaid };
        });
    }
    return workload.map((w) => ({ name: w.staff.initials, value: w.utilizationPct }));
  }, [tab, scopedProjects, scopedApprovals, scopedVisits, scopedDeliverables, scopedFees, workload]);

  const exportRows = useMemo(() => {
    if (tab === 'projects') {
      return scopedProjects.map((p) => ({
        Ref: p.refId,
        Project: p.name,
        Site: p.site,
        Stage: p.stage,
        'Area (sq.ft)': p.areaSqFt,
        'Budget Max (INR)': p.budgetMax,
      }));
    }
    if (tab === 'approvals') {
      return scopedApprovals.map((a) => ({
        Ref: a.refId,
        Revision: a.revision,
        Reviewer: a.reviewerName,
        Decision: a.decision,
        Date: formatDateIN(a.decisionDate || a.requestedDate, settings.dateFormat),
      }));
    }
    if (tab === 'site_visits') {
      return scopedVisits.map((v) => ({
        Ref: v.refId,
        Zone: v.areaZone,
        Priority: v.priority,
        Status: v.status,
        Date: formatDateIN(v.visitDate, settings.dateFormat),
      }));
    }
    if (tab === 'deadlines') {
      return scopedDeliverables.map((d) => ({
        Ref: d.refId,
        Title: d.title,
        Stage: d.stage,
        'Due Date': formatDateIN(d.dueDate, settings.dateFormat),
        'Progress %': d.progress,
        Status: d.status,
      }));
    }
    if (tab === 'fees') {
      return scopedFees.map((f) => {
        const t = calculateFeeTotals(f);
        return {
          Invoice: f.invoiceNumber,
          Phase: f.phaseLabel,
          Payable: t.payableTotal,
          Paid: t.netPaid,
          Balance: t.balance,
          Status: f.status,
        };
      });
    }
    return workload.map((w) => ({
      Staff: w.staff.name,
      Role: w.staff.title,
      'Active Deliverables': w.activeDeliverables,
      'Estimated Hours': w.estimatedHours,
      'Capacity (2 wks)': w.capacityHours,
      'Utilisation %': w.utilizationPct,
    }));
  }, [tab, scopedProjects, scopedApprovals, scopedVisits, scopedDeliverables, scopedFees, workload, settings.dateFormat]);

  const reportTabs: { key: ReportTab; label: string }[] = [
    { key: 'projects', label: 'Projects by Stage' },
    { key: 'approvals', label: 'Pending Approvals' },
    { key: 'site_visits', label: 'Site Visit Tasks' },
    { key: 'deadlines', label: 'Deadlines' },
    { key: 'fees', label: 'Fees & Expenses' },
    { key: 'utilisation', label: 'Staff Utilisation' },
  ];

  return (
    <div>
      <PageHeader
        title="Report Center"
        subtitle="Filtered studio reports with matching tables, charts, CSV/Excel exports and print layout."
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="h-8 w-44 text-xs">
              <option value="all">All Studios</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
            <Button variant="outline" size="sm" onClick={() => exportRowsToCSV(`leo-report-${tab}`, exportRows)}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportRowsToExcel(`leo-report-${tab}`, tab, exportRows)}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </Button>
          </div>
        }
      />

      <div className="no-print mb-4 flex flex-wrap gap-1.5">
        {reportTabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === t.key
                ? 'border-sage-border bg-sage-soft text-sage-text'
                : 'border-line bg-surface text-ink-secondary hover:bg-surface-elevated'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="print-container grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="p-4 lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold text-ink">Visualization</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              {tab === 'approvals' || tab === 'deadlines' ? (
                <PieChart>
                  <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={80} label>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              ) : (
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-line)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} angle={-15} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    formatter={(v: unknown) =>
                      tab === 'fees' ? formatINR(Number(v)) : tab === 'utilisation' ? `${v}%` : String(v)
                    }
                  />
                  <Bar dataKey="value" fill="#4f6b5b" radius={[3, 3, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="overflow-hidden lg:col-span-3">
          <div className="border-b border-line px-4 py-3">
            <h3 className="text-sm font-semibold text-ink">
              Filtered Report Data ({exportRows.length} rows)
            </h3>
          </div>
          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  {exportRows[0] && Object.keys(exportRows[0]).map((col) => (
                    <th key={col} className="px-3 py-2 whitespace-nowrap">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {exportRows.map((row, i) => (
                  <tr key={i} className="hover:bg-surface-elevated/60">
                    {Object.entries(row).map(([k, val]) => (
                      <td key={k} className="px-3 py-2 whitespace-nowrap">
                        {k === 'Status' || k === 'Decision' || k === 'Priority' ? (
                          <StatusBadge status={String(val)} />
                        ) : typeof val === 'number' && /INR|Payable|Paid|Balance|Budget/.test(k) ? (
                          <span className="font-mono">{formatINR(val)}</span>
                        ) : (
                          String(val)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
