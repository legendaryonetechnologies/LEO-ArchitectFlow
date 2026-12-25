import type {
  ApprovalRecord,
  DeliverableRecord,
  DrawingRecord,
  FeeRecord,
  ProjectRecord,
  SiteVisitRecord,
  StaffMember,
} from '../types/models';
import { roundCurrency } from './utils';

export interface FeeTotals {
  lineSubtotal: number;
  discountTotal: number;
  taxableAmount: number;
  billableExpenses: number;
  nonBillableExpenses: number;
  totalExpenses: number;
  taxAmount: number;
  payableTotal: number;
  paidTotal: number;
  refundTotal: number;
  netPaid: number;
  balance: number;
}

export function calculateFeeTotals(fee: FeeRecord): FeeTotals {
  let lineSubtotal = 0;
  let discountTotal = 0;

  for (const item of fee.lineItems) {
    const gross = roundCurrency(Math.max(0, item.quantity) * Math.max(0, item.rate));
    const discPct = Math.min(100, Math.max(0, item.discountPercent || 0));
    const disc = roundCurrency((gross * discPct) / 100);
    lineSubtotal = roundCurrency(lineSubtotal + gross);
    discountTotal = roundCurrency(discountTotal + disc);
  }

  let billableExpenses = 0;
  let nonBillableExpenses = 0;
  for (const exp of fee.expenses) {
    const amt = roundCurrency(Math.max(0, exp.amount));
    if (exp.billable) billableExpenses = roundCurrency(billableExpenses + amt);
    else nonBillableExpenses = roundCurrency(nonBillableExpenses + amt);
  }

  const totalExpenses = roundCurrency(billableExpenses + nonBillableExpenses);
  const netLines = roundCurrency(Math.max(0, lineSubtotal - discountTotal));
  const taxableAmount = roundCurrency(netLines + billableExpenses);
  const taxPct = Math.min(100, Math.max(0, fee.taxPercent || 0));
  const taxAmount = roundCurrency((taxableAmount * taxPct) / 100);
  const payableTotal = roundCurrency(taxableAmount + taxAmount);

  let paidTotal = 0;
  let refundTotal = 0;
  for (const pay of fee.payments) {
    const amt = roundCurrency(Math.max(0, pay.amount));
    if (pay.isRefund) refundTotal = roundCurrency(refundTotal + amt);
    else paidTotal = roundCurrency(paidTotal + amt);
  }
  const netPaid = roundCurrency(paidTotal - refundTotal);
  const balance = roundCurrency(Math.max(0, payableTotal - netPaid));

  return {
    lineSubtotal,
    discountTotal,
    taxableAmount,
    billableExpenses,
    nonBillableExpenses,
    totalExpenses,
    taxAmount,
    payableTotal,
    paidTotal,
    refundTotal,
    netPaid,
    balance,
  };
}

export function deriveInvoiceStatus(fee: FeeRecord): FeeRecord['status'] {
  if (fee.status === 'Void' || fee.status === 'Reversed' || fee.status === 'Draft') {
    return fee.status;
  }
  const totals = calculateFeeTotals(fee);
  if (totals.payableTotal > 0 && totals.balance <= 0.01) return 'Paid';
  if (totals.netPaid > 0) return 'Partially Paid';
  return 'Posted';
}

export function isOverdue(dateStr: string | undefined, referenceDate?: string): boolean {
  if (!dateStr) return false;
  const ref = referenceDate ? new Date(referenceDate) : new Date();
  ref.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return target.getTime() < ref.getTime();
}

export function daysUntil(dateStr: string, referenceDate?: string): number {
  const ref = referenceDate ? new Date(referenceDate) : new Date();
  ref.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

export function computeProjectProgress(
  project: ProjectRecord,
  deliverables: DeliverableRecord[]
): number {
  const linked = deliverables.filter((d) => d.projectId === project.id && !d.archived);
  if (linked.length === 0) {
    if (project.milestones.length === 0) return 0;
    const done = project.milestones.filter((m) => m.completed).length;
    return Math.round((done / project.milestones.length) * 100);
  }
  const sum = linked.reduce((acc, d) => acc + Math.min(100, Math.max(0, d.progress)), 0);
  return Math.round(sum / linked.length);
}

export interface StaffWorkload {
  staff: StaffMember;
  activeDeliverables: number;
  estimatedHours: number;
  capacityHours: number;
  utilizationPct: number;
  overallocated: boolean;
}

export function computeStaffWorkload(
  staffList: StaffMember[],
  deliverables: DeliverableRecord[]
): StaffWorkload[] {
  return staffList.map((s) => {
    const active = deliverables.filter(
      (d) => !d.archived && d.ownerId === s.id && d.status !== 'Approved'
    );
    const estimatedHours = active.reduce((sum, d) => sum + (d.estimatedHours || 0), 0);
    // Use monthly-ish sprint capacity (4 weeks) for fair studio view
    const capacityHours = Math.max(1, s.weeklyCapacityHours * 2);
    const utilizationPct = Math.round((estimatedHours / capacityHours) * 100);
    return {
      staff: s,
      activeDeliverables: active.length,
      estimatedHours,
      capacityHours,
      utilizationPct,
      overallocated: utilizationPct > 100,
    };
  });
}

export interface DashboardMetrics {
  activeProjects: number;
  totalProjects: number;
  pendingApprovals: number;
  openSiteTasks: number;
  criticalSiteTasks: number;
  upcomingDeadlines: number;
  overdueDeliverables: number;
  totalBilled: number;
  totalCollected: number;
  totalOutstanding: number;
  totalExpenses: number;
  projectsByStage: { stage: string; count: number }[];
  feesSummaryByMonth: { month: string; billed: number; collected: number }[];
  approvalsByDecision: { decision: string; count: number }[];
}

export function computeDashboardMetrics(params: {
  projects: ProjectRecord[];
  drawings: DrawingRecord[];
  deliverables: DeliverableRecord[];
  approvals: ApprovalRecord[];
  siteVisits: SiteVisitRecord[];
  fees: FeeRecord[];
  referenceDate?: string;
}): DashboardMetrics {
  const { projects, deliverables, approvals, siteVisits, fees, referenceDate } = params;
  const activeProjs = projects.filter((p) => !p.archived);
  const activeDelivs = deliverables.filter((d) => !d.archived);
  const activeApprovals = approvals.filter((a) => !a.archived);
  const activeVisits = siteVisits.filter((v) => !v.archived);
  const activeFees = fees.filter((f) => !f.archived && f.status !== 'Void' && f.status !== 'Reversed');

  const stageCounts = new Map<string, number>();
  for (const p of activeProjs) {
    stageCounts.set(p.stage, (stageCounts.get(p.stage) || 0) + 1);
  }
  const projectsByStage = Array.from(stageCounts.entries()).map(([stage, count]) => ({
    stage,
    count,
  }));

  const pendingApprovals = activeApprovals.filter(
    (a) => a.decision === 'Pending' || a.decision === 'On Hold'
  ).length;

  const openSiteTasks = activeVisits.filter(
    (v) => v.status === 'Open' || v.status === 'In Follow-up'
  ).length;
  const criticalSiteTasks = activeVisits.filter(
    (v) => (v.status === 'Open' || v.status === 'In Follow-up') && (v.priority === 'Critical' || v.priority === 'High')
  ).length;

  const upcomingDeadlines = activeDelivs.filter((d) => {
    if (d.status === 'Approved') return false;
    const days = daysUntil(d.dueDate, referenceDate);
    return days >= 0 && days <= 14;
  }).length;

  const overdueDeliverables = activeDelivs.filter(
    (d) => d.status !== 'Approved' && isOverdue(d.dueDate, referenceDate)
  ).length;

  let totalBilled = 0;
  let totalCollected = 0;
  let totalOutstanding = 0;
  let totalExpenses = 0;
  const monthlyMap = new Map<string, { billed: number; collected: number; sortKey: string }>();

  for (const fee of activeFees) {
    const totals = calculateFeeTotals(fee);
    totalExpenses = roundCurrency(totalExpenses + totals.totalExpenses);
    if (fee.status !== 'Draft') {
      totalBilled = roundCurrency(totalBilled + totals.payableTotal);
      totalCollected = roundCurrency(totalCollected + totals.netPaid);
      totalOutstanding = roundCurrency(totalOutstanding + totals.balance);

      const d = new Date(fee.issueDate);
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const prev = monthlyMap.get(sortKey) || { billed: 0, collected: 0, sortKey };
      prev.billed = roundCurrency(prev.billed + totals.payableTotal);
      prev.collected = roundCurrency(prev.collected + totals.netPaid);
      monthlyMap.set(sortKey, { ...prev, sortKey });
      // Store label separately in key format
      if (!label) continue;
    }
  }

  const feesSummaryByMonth = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, v]) => {
      const [y, m] = key.split('-');
      const d = new Date(Number(y), Number(m) - 1, 1);
      return {
        month: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        billed: v.billed,
        collected: v.collected,
      };
    });

  const decisionMap = new Map<string, number>();
  for (const a of activeApprovals) {
    decisionMap.set(a.decision, (decisionMap.get(a.decision) || 0) + 1);
  }
  const approvalsByDecision = Array.from(decisionMap.entries()).map(([decision, count]) => ({
    decision,
    count,
  }));

  return {
    activeProjects: activeProjs.filter((p) => p.status === 'Active').length,
    totalProjects: activeProjs.length,
    pendingApprovals,
    openSiteTasks,
    criticalSiteTasks,
    upcomingDeadlines,
    overdueDeliverables,
    totalBilled,
    totalCollected,
    totalOutstanding,
    totalExpenses,
    projectsByStage,
    feesSummaryByMonth,
    approvalsByDecision,
  };
}
