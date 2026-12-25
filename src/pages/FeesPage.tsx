import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Download,
  Plus,
  Printer,
  ReceiptIndianRupee,
  Search,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { canPerform } from '../lib/permissions';
import { calculateFeeTotals } from '../lib/calculations';
import { exportRowsToCSV, exportRowsToExcel } from '../lib/export';
import { formatDateIN, formatINR, generateId, todayISO } from '../lib/utils';
import type { ExpenseItem, FeeLineItem, PaymentEntry } from '../types/models';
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
  StatCard,
  StatusBadge,
  Textarea,
} from '../components/ui/Primitives';

export function FeesPage() {
  const { id } = useParams<{ id?: string }>();
  if (id) return <FeeDetailView id={id} />;
  return <FeeListView />;
}

function FeeListView() {
  const {
    fees,
    projects,
    activeRole,
    activeBranchId,
    settings,
    addFee,
    pushToast,
  } = useAppStore();

  const canCreate = canPerform(activeRole, 'fees', 'create');
  const canExport = canPerform(activeRole, 'fees', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [projectId, setProjectId] = useState(projects[0]?.id ?? '');
  const [phaseLabel, setPhaseLabel] = useState('');
  const [dueDate, setDueDate] = useState(todayISO());
  const [taxPercent, setTaxPercent] = useState(String(settings.defaultTaxPercent));
  const [lineItems, setLineItems] = useState<FeeLineItem[]>([
    { id: generateId('li'), description: 'Architectural Milestone Fee', quantity: 1, rate: 250000, discountPercent: 0 },
  ]);
  const [notes, setNotes] = useState('Demo invoice — not a statutory tax filing.');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fees
      .filter((f) => !f.archived)
      .filter((f) => {
        if (activeBranchId === 'all') return true;
        const proj = projects.find((p) => p.id === f.projectId);
        return proj?.branchId === activeBranchId;
      })
      .filter((f) => (statusFilter === 'all' ? true : f.status === statusFilter))
      .filter((f) => {
        if (!q) return true;
        const projName = projects.find((p) => p.id === f.projectId)?.name ?? '';
        return `${f.invoiceNumber} ${f.phaseLabel} ${projName} ${f.status}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  }, [fees, projects, activeBranchId, statusFilter, search]);

  const summary = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let outstanding = 0;
    let expenses = 0;
    for (const f of filtered) {
      if (f.status === 'Void' || f.status === 'Reversed') continue;
      const t = calculateFeeTotals(f);
      expenses += t.totalExpenses;
      if (f.status !== 'Draft') {
        billed += t.payableTotal;
        collected += t.netPaid;
        outstanding += t.balance;
      }
    }
    return { billed, collected, outstanding, expenses };
  }, [filtered]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !phaseLabel.trim()) {
      pushToast({ title: 'Required fields missing', description: 'Select a project and enter phase label.', variant: 'error' });
      return;
    }
    const created = addFee({
      projectId,
      phaseLabel: phaseLabel.trim(),
      issueDate: todayISO(),
      dueDate,
      taxPercent: Math.max(0, Math.min(100, Number(taxPercent) || 0)),
      lineItems: lineItems.filter((li) => li.description.trim() && li.rate >= 0),
      expenses: [],
      payments: [],
      status: 'Draft',
      notes: notes.trim(),
    });
    pushToast({ title: 'Draft invoice created', description: `${created.invoiceNumber} ready to review and post.`, variant: 'success' });
    setModalOpen(false);
    setPhaseLabel('');
  };

  const buildExport = () =>
    filtered.map((f) => {
      const t = calculateFeeTotals(f);
      return {
        Invoice: f.invoiceNumber,
        Project: projects.find((p) => p.id === f.projectId)?.name ?? '',
        Phase: f.phaseLabel,
        'Issue Date': formatDateIN(f.issueDate, settings.dateFormat),
        'Payable (INR)': t.payableTotal,
        'Expenses (INR)': t.totalExpenses,
        'Paid (INR)': t.netPaid,
        'Balance (INR)': t.balance,
        Status: f.status,
      };
    });

  return (
    <div>
      <PageHeader
        title="Fees & Expenses"
        subtitle="Milestone billing ledger, expense tracking, payment history and INR invoice calculations (demo config only)."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => exportRowsToCSV('fees-expenses', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportRowsToExcel('fees-expenses', 'Fees', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> New Draft Invoice
              </Button>
            )}
          </>
        }
      />

      {/* Summary KPIs */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Posted Fees" value={formatINR(summary.billed)} icon={ReceiptIndianRupee} accent="sage" />
        <StatCard label="Collected" value={formatINR(summary.collected)} icon={CheckCircle2} accent="sage" />
        <StatCard label="Outstanding" value={formatINR(summary.outstanding)} icon={ReceiptIndianRupee} accent={summary.outstanding > 0 ? 'amber' : 'neutral'} />
        <StatCard label="Logged Expenses" value={formatINR(summary.expenses)} icon={ReceiptIndianRupee} accent="neutral" />
      </div>

      <Card className="mb-4 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice, project, phase..." className="pl-8" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
            <option value="all">All Statuses</option>
            {['Draft', 'Posted', 'Partially Paid', 'Paid', 'Void', 'Reversed'].map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={ReceiptIndianRupee} title="No fee records" description="Create a milestone draft invoice to begin tracking studio billing." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-3.5 py-2.5">Invoice</th>
                  <th className="px-3.5 py-2.5">Project</th>
                  <th className="px-3.5 py-2.5">Phase</th>
                  <th className="px-3.5 py-2.5 text-right">Payable</th>
                  <th className="px-3.5 py-2.5 text-right">Expenses</th>
                  <th className="px-3.5 py-2.5 text-right">Paid</th>
                  <th className="px-3.5 py-2.5 text-right">Balance</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((f) => {
                  const proj = projects.find((p) => p.id === f.projectId);
                  const t = calculateFeeTotals(f);
                  return (
                    <tr key={f.id} className="hover:bg-surface-elevated/80">
                      <td className="px-3.5 py-2.5 font-mono text-[11px] font-medium text-sage-text whitespace-nowrap">
                        <Link to={`/fees/${f.id}`} className="hover:underline">{f.invoiceNumber}</Link>
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-secondary max-w-[170px] truncate">{proj?.name ?? '—'}</td>
                      <td className="px-3.5 py-2.5 font-medium text-ink">
                        <Link to={`/fees/${f.id}`} className="hover:text-sage-text">{f.phaseLabel}</Link>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{formatINR(t.payableTotal)}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-ink-muted">{formatINR(t.totalExpenses)}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{formatINR(t.netPaid)}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-medium">{formatINR(t.balance)}</td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={f.status} /></td>
                      <td className="px-3.5 py-2.5 text-right">
                        <Link to={`/fees/${f.id}`}>
                          <Button variant="outline" size="sm">Open</Button>
                        </Link>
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
        title="Create Draft Milestone Invoice"
        subtitle="Uses configurable demo GST rate from Settings."
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Save Draft</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Project" required>
              <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.refId} — {p.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Phase Label" required>
              <Input value={phaseLabel} onChange={(e) => setPhaseLabel(e.target.value)} placeholder="e.g., Schematic Design Fee" />
            </FormField>
            <FormField label="Due Date">
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </FormField>
            <FormField label="Tax % (Demo GST)">
              <Input type="number" min="0" max="100" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} />
            </FormField>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Line Items</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setLineItems((items) => [
                    ...items,
                    { id: generateId('li'), description: '', quantity: 1, rate: 0, discountPercent: 0 },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Line
              </Button>
            </div>
            <div className="space-y-2">
              {lineItems.map((li, idx) => (
                <div key={li.id} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    className="col-span-5"
                    placeholder="Description"
                    value={li.description}
                    onChange={(e) => setLineItems((arr) => arr.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))}
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min="1"
                    placeholder="Qty"
                    value={li.quantity}
                    onChange={(e) => setLineItems((arr) => arr.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))}
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min="0"
                    placeholder="Rate ₹"
                    value={li.rate}
                    onChange={(e) => setLineItems((arr) => arr.map((x, i) => (i === idx ? { ...x, rate: Number(e.target.value) } : x)))}
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Disc %"
                    value={li.discountPercent}
                    onChange={(e) => setLineItems((arr) => arr.map((x, i) => (i === idx ? { ...x, discountPercent: Number(e.target.value) } : x)))}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="col-span-1"
                    onClick={() => setLineItems((arr) => arr.filter((_, i) => i !== idx))}
                    disabled={lineItems.length === 1}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <FormField label="Invoice Notes">
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

function FeeDetailView({ id }: { id: string }) {
  const {
    fees,
    projects,
    clients,
    activeRole,
    settings,
    postFee,
    voidFee,
    addFeePayment,
    addFeeExpense,
    pushToast,
  } = useAppStore();

  const fee = fees.find((f) => f.id === id);
  const canEdit = canPerform(activeRole, 'fees', 'edit');
  const canApprove = canPerform(activeRole, 'fees', 'approve');

  const [payModal, setPayModal] = useState(false);
  const [expModal, setExpModal] = useState(false);
  const [voidModal, setVoidModal] = useState(false);
  const [voidReason, setVoidReason] = useState('');

  const [payForm, setPayForm] = useState({
    amount: '',
    mode: 'NEFT/RTGS' as PaymentEntry['mode'],
    reference: '',
    note: '',
    isRefund: false,
  });

  const [expForm, setExpForm] = useState({
    description: '',
    category: 'Travel' as ExpenseItem['category'],
    amount: '',
    billable: true,
  });

  if (!fee) {
    return (
      <EmptyState
        icon={ReceiptIndianRupee}
        title="Invoice not found"
        description="The requested fee invoice does not exist."
        action={<Link to="/fees"><Button variant="primary" size="sm">Back to Fees</Button></Link>}
      />
    );
  }

  const project = projects.find((p) => p.id === fee.projectId);
  const client = clients.find((c) => c.id === project?.clientId);
  const totals = calculateFeeTotals(fee);

  const handlePayment = () => {
    const amt = Number(payForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      pushToast({ title: 'Enter valid positive amount', variant: 'error' });
      return;
    }
    addFeePayment(fee.id, {
      date: todayISO(),
      amount: amt,
      mode: payForm.mode,
      reference: payForm.reference.trim(),
      note: payForm.note.trim(),
      isRefund: payForm.isRefund,
    });
    setPayModal(false);
    setPayForm({ amount: '', mode: 'NEFT/RTGS', reference: '', note: '', isRefund: false });
    pushToast({ title: payForm.isRefund ? 'Refund recorded' : 'Payment recorded', description: `${formatINR(amt)} logged locally.`, variant: 'success' });
  };

  const handleExpense = () => {
    const amt = Number(expForm.amount);
    if (!expForm.description.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addFeeExpense(fee.id, {
      description: expForm.description.trim(),
      category: expForm.category,
      amount: amt,
      date: todayISO(),
      billable: expForm.billable,
    });
    setExpModal(false);
    setExpForm({ description: '', category: 'Travel', amount: '', billable: true });
    pushToast({ title: 'Expense logged', variant: 'success' });
  };

  return (
    <div>
      <div className="no-print">
        <Link to="/fees" className="mb-3 inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Fees & Expenses
        </Link>

        <PageHeader
          title={`${fee.invoiceNumber} — ${fee.phaseLabel}`}
          subtitle={`${project?.name ?? '—'} · ${client?.name ?? '—'}`}
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print Invoice
              </Button>
              {fee.status === 'Draft' && canApprove && (
                <Button variant="primary" size="sm" onClick={() => { postFee(fee.id); pushToast({ title: 'Invoice posted', variant: 'success' }); }}>
                  Post Invoice
                </Button>
              )}
              {fee.status !== 'Void' && fee.status !== 'Reversed' && canEdit && (
                <>
                  <Button variant="outline" size="sm" onClick={() => setExpModal(true)}>+ Expense</Button>
                  <Button variant="primary" size="sm" onClick={() => { setPayForm((p) => ({ ...p, amount: String(Math.round(totals.balance)) })); setPayModal(true); }}>
                    Record Payment
                  </Button>
                </>
              )}
              {fee.status !== 'Void' && fee.status !== 'Reversed' && canApprove && (
                <Button variant="danger" size="sm" onClick={() => setVoidModal(true)}>
                  <Ban className="h-3.5 w-3.5" /> Void / Reverse
                </Button>
              )}
            </>
          }
        />
      </div>

      {/* Printable Invoice Body */}
      <Card className="print-container p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <Logo size="md" />
            <div>
              <h2 className="text-base font-semibold text-ink">{settings.studioName}</h2>
              <p className="text-xs text-ink-muted">{settings.legalName}</p>
              <p className="text-[11px] text-ink-muted">{settings.address}</p>
              <p className="font-mono text-[10px] text-ink-muted">GSTIN: {settings.gstinDemo}</p>
            </div>
          </div>
          <div className="text-right space-y-1">
            <StatusBadge status={fee.status} />
            <p className="font-mono text-sm font-semibold text-ink">{fee.invoiceNumber}</p>
            <p className="text-xs text-ink-muted">Issued: {formatDateIN(fee.issueDate, settings.dateFormat)}</p>
            <p className="text-xs text-ink-muted">Due: {formatDateIN(fee.dueDate, settings.dateFormat)}</p>
          </div>
        </div>

        {/* Client Bill To */}
        <div className="text-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Bill To</span>
          <p className="mt-1 font-semibold text-ink">{client?.name ?? '—'} — {client?.organization ?? ''}</p>
          <p className="text-ink-secondary">{project?.name} · {project?.site}</p>
        </div>

        {/* Line Items */}
        <div className="overflow-x-auto rounded border border-line">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface-elevated text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <th className="px-3 py-2">Description</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-right">Rate</th>
                <th className="px-3 py-2 text-right">Disc %</th>
                <th className="px-3 py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {fee.lineItems.map((li) => {
                const net = li.quantity * li.rate * (1 - (li.discountPercent || 0) / 100);
                return (
                  <tr key={li.id}>
                    <td className="px-3 py-2 text-ink">{li.description}</td>
                    <td className="px-3 py-2 text-right font-mono">{li.quantity}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatINR(li.rate)}</td>
                    <td className="px-3 py-2 text-right font-mono">{li.discountPercent}%</td>
                    <td className="px-3 py-2 text-right font-mono font-medium">{formatINR(net)}</td>
                  </tr>
                );
              })}
              {fee.expenses.filter((e) => e.billable).map((ex) => (
                <tr key={ex.id} className="bg-surface-elevated/50">
                  <td className="px-3 py-2 text-ink-secondary">Reimbursable: {ex.description} ({ex.category})</td>
                  <td className="px-3 py-2 text-right font-mono">1</td>
                  <td className="px-3 py-2 text-right font-mono">{formatINR(ex.amount)}</td>
                  <td className="px-3 py-2 text-right font-mono">0%</td>
                  <td className="px-3 py-2 text-right font-mono">{formatINR(ex.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-72 space-y-1.5 text-xs">
            <div className="flex justify-between"><span className="text-ink-muted">Subtotal</span><span className="font-mono">{formatINR(totals.lineSubtotal, true)}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Discount</span><span className="font-mono">-{formatINR(totals.discountTotal, true)}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Billable Expenses</span><span className="font-mono">{formatINR(totals.billableExpenses, true)}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Tax ({fee.taxPercent}% demo)</span><span className="font-mono">{formatINR(totals.taxAmount, true)}</span></div>
            <div className="flex justify-between border-t border-line pt-1.5 text-sm font-semibold"><span>Payable Total</span><span className="font-mono">{formatINR(totals.payableTotal, true)}</span></div>
            <div className="flex justify-between text-emerald-700 dark:text-emerald-400"><span>Net Paid</span><span className="font-mono">{formatINR(totals.netPaid, true)}</span></div>
            <div className="flex justify-between border-t border-line pt-1.5 font-semibold"><span>Balance Due</span><span className="font-mono">{formatINR(totals.balance, true)}</span></div>
          </div>
        </div>

        {/* Payment History */}
        <div className="border-t border-line pt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">Payment & Refund History ({fee.payments.length})</h3>
          {fee.payments.length === 0 ? (
            <p className="text-xs text-ink-muted">No payments recorded yet.</p>
          ) : (
            <div className="space-y-1.5">
              {fee.payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded border border-line px-3 py-2 text-xs">
                  <div>
                    <span className="font-medium text-ink">{p.isRefund ? 'Refund' : 'Payment'} · {p.mode}</span>
                    <span className="ml-2 font-mono text-[11px] text-ink-muted">{p.reference}</span>
                    {p.note && <p className="text-[11px] text-ink-muted">{p.note}</p>}
                  </div>
                  <div className="text-right font-mono">
                    <p className={p.isRefund ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}>
                      {p.isRefund ? '-' : '+'}{formatINR(p.amount, true)}
                    </p>
                    <p className="text-[10px] text-ink-muted">{formatDateIN(p.date, settings.dateFormat)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {fee.voidReason && (
          <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            Void / Reversal Reason: {fee.voidReason}
          </div>
        )}

        <p className="border-t border-line pt-3 text-[11px] text-ink-muted">
          {fee.notes} · Powered by Legendary One (Demo simulation only; no real payment or tax filing occurs).
        </p>
      </Card>

      {/* Payment Modal */}
      <Modal
        open={payModal}
        onClose={() => setPayModal(false)}
        title="Record Local Payment / Refund"
        subtitle="Simulated local ledger entry only — no external payment gateway."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setPayModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={handlePayment}>Record Entry</Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Amount (INR ₹)" required>
            <Input type="number" min="1" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
          </FormField>
          <FormField label="Mode">
            <Select value={payForm.mode} onChange={(e) => setPayForm({ ...payForm, mode: e.target.value as PaymentEntry['mode'] })}>
              {['NEFT/RTGS', 'UPI', 'Cheque', 'Cash', 'Adjustment'].map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </FormField>
          <FormField label="Reference No.">
            <Input value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} placeholder="UTR / Cheque no." />
          </FormField>
          <FormField label="Note">
            <Input value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} />
          </FormField>
          <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
            <input type="checkbox" checked={payForm.isRefund} onChange={(e) => setPayForm({ ...payForm, isRefund: e.target.checked })} />
            Mark as refund entry
          </label>
        </div>
      </Modal>

      {/* Expense Modal */}
      <Modal
        open={expModal}
        onClose={() => setExpModal(false)}
        title="Log Project Expense"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setExpModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleExpense}>Add Expense</Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Description" required>
            <Input value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} />
          </FormField>
          <FormField label="Category">
            <Select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value as ExpenseItem['category'] })}>
              {['Travel', 'Plotting & Prints', '3D Render', 'Survey Support', 'Misc'].map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </FormField>
          <FormField label="Amount (INR ₹)" required>
            <Input type="number" min="1" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
          </FormField>
          <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
            <input type="checkbox" checked={expForm.billable} onChange={(e) => setExpForm({ ...expForm, billable: e.target.checked })} />
            Billable reimbursable expense (included in invoice tax base)
          </label>
        </div>
      </Modal>

      {/* Void Modal */}
      <Modal
        open={voidModal}
        onClose={() => setVoidModal(false)}
        title={`Void / Reverse ${fee.invoiceNumber}`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setVoidModal(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!voidReason.trim()) return;
                voidFee(fee.id, voidReason.trim());
                setVoidModal(false);
                pushToast({ title: 'Invoice voided/reversed', variant: 'warning' });
              }}
            >
              Confirm Void / Reverse
            </Button>
          </>
        }
      >
        <FormField label="Reason for void/reversal" required>
          <Textarea rows={3} value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="Explain why this invoice is being voided or reversed..." />
        </FormField>
      </Modal>
    </div>
  );
}
