import { describe, expect, it } from 'vitest';
import {
  calculateFeeTotals,
  computeDashboardMetrics,
  computeProjectProgress,
  deriveInvoiceStatus,
} from './calculations';
import { createSeedData } from '../data/seed';
import type { FeeRecord } from '../types/models';

describe('LEO ArchitectFlow — Financial & Studio Calculations', () => {
  it('computes line subtotal, discount, billable expenses, tax, net paid and balance accurately', () => {
    const sampleFee: FeeRecord = {
      id: 'fee_test',
      refId: 'FEE-T-001',
      projectId: 'prj_01',
      phaseLabel: 'Concept & Schematic',
      invoiceNumber: 'INV-T-001',
      issueDate: '2026-12-01',
      dueDate: '2026-12-15',
      taxPercent: 18,
      lineItems: [
        { id: '1', description: 'Concept', quantity: 1, rate: 200000, discountPercent: 10 }, // net 180000
        { id: '2', description: 'Site Visit', quantity: 2, rate: 10000, discountPercent: 0 }, // net 20000
      ],
      expenses: [
        { id: 'e1', description: 'Plotting', category: 'Plotting & Prints', amount: 5000, date: '2026-12-02', billable: true },
        { id: 'e2', description: 'Studio Coffee', category: 'Misc', amount: 1500, date: '2026-12-02', billable: false },
      ],
      payments: [
        { id: 'p1', date: '2026-12-05', amount: 100000, mode: 'NEFT/RTGS', reference: 'UTR1', note: '' },
        { id: 'p2', date: '2026-12-06', amount: 10000, mode: 'NEFT/RTGS', reference: 'REF1', note: '', isRefund: true },
      ],
      status: 'Posted',
      notes: '',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-06T00:00:00Z',
      archived: false,
    };

    const totals = calculateFeeTotals(sampleFee);
    // Gross: 200000 + 20000 = 220000, Discount: 20000, Net Lines: 200000
    expect(totals.lineSubtotal).toBe(220000);
    expect(totals.discountTotal).toBe(20000);
    expect(totals.billableExpenses).toBe(5000);
    expect(totals.nonBillableExpenses).toBe(1500);
    expect(totals.totalExpenses).toBe(6500);
    // Taxable: 200000 + 5000 = 205000, Tax @ 18% = 36900, Payable = 241900
    expect(totals.taxableAmount).toBe(205000);
    expect(totals.taxAmount).toBe(36900);
    expect(totals.payableTotal).toBe(241900);
    // Net paid: 100000 - 10000 = 90000, Balance = 151900
    expect(totals.netPaid).toBe(90000);
    expect(totals.balance).toBe(151900);
    expect(deriveInvoiceStatus(sampleFee)).toBe('Partially Paid');
  });

  it('marks invoice Paid when net paid equals payable total', () => {
    const seed = createSeedData();
    const paidFee = seed.fees.find((f) => f.id === 'fee_01')!;
    const t = calculateFeeTotals(paidFee);
    expect(t.balance).toBeLessThanOrEqual(0.01);
    expect(deriveInvoiceStatus(paidFee)).toBe('Paid');
  });

  it('computes project progress and live dashboard metrics from seed data', () => {
    const seed = createSeedData();
    const proj = seed.projects[0];
    const progress = computeProjectProgress(proj, seed.deliverables);
    expect(progress).toBeGreaterThan(0);
    expect(progress).toBeLessThanOrEqual(100);

    const metrics = computeDashboardMetrics({
      projects: seed.projects,
      drawings: seed.drawings,
      deliverables: seed.deliverables,
      approvals: seed.approvals,
      siteVisits: seed.siteVisits,
      fees: seed.fees,
      referenceDate: '2026-12-25',
    });

    expect(metrics.totalProjects).toBe(seed.projects.length);
    expect(metrics.activeProjects).toBeGreaterThan(0);
    expect(metrics.pendingApprovals).toBe(4); // 3 Pending + 1 On Hold
    expect(metrics.totalBilled).toBeGreaterThan(0);
    expect(metrics.totalCollected).toBeGreaterThan(0);
    expect(metrics.totalOutstanding).toBeCloseTo(metrics.totalBilled - metrics.totalCollected, 1);
  });
});
