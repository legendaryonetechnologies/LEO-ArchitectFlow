import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { canPerform } from '../lib/permissions';
import { exportRowsToCSV, exportRowsToExcel } from '../lib/export';
import { formatDateIN, formatDateTimeIN, todayISO } from '../lib/utils';
import type { ApprovalDecision } from '../types/models';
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

const DECISIONS: ApprovalDecision[] = ['Pending', 'Approved', 'Revise & Resubmit', 'On Hold', 'Rejected'];

export function ApprovalsPage() {
  const { id } = useParams<{ id?: string }>();
  if (id) return <ApprovalDetailView id={id} />;
  return <ApprovalListView />;
}

function ApprovalListView() {
  const {
    approvals,
    projects,
    deliverables,
    drawings,
    staff,
    activeRole,
    activeBranchId,
    settings,
    addApproval,
    toggleArchiveApproval,
    pushToast,
  } = useAppStore();

  const canCreate = canPerform(activeRole, 'approvals', 'create');
  const canArchive = canPerform(activeRole, 'approvals', 'archive');
  const canExport = canPerform(activeRole, 'approvals', 'export');

  const [search, setSearch] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    projectId: projects[0]?.id ?? '',
    deliverableId: deliverables[0]?.id ?? '',
    drawingId: '',
    revision: 'R0',
    reviewerName: '',
    reviewerType: 'Client' as 'Client' | 'Principal Architect' | 'Internal Lead',
    comments: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return approvals
      .filter((a) => (showArchived ? true : !a.archived))
      .filter((a) => {
        if (activeBranchId === 'all') return true;
        const proj = projects.find((p) => p.id === a.projectId);
        return proj?.branchId === activeBranchId;
      })
      .filter((a) => (decisionFilter === 'all' ? true : a.decision === decisionFilter))
      .filter((a) => {
        if (!q) return true;
        const delTitle = deliverables.find((d) => d.id === a.deliverableId)?.title ?? '';
        return `${a.refId} ${a.reviewerName} ${a.comments} ${a.revision} ${delTitle}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [approvals, projects, deliverables, activeBranchId, decisionFilter, search, showArchived]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.projectId) errs.projectId = 'Select a project.';
    if (!form.deliverableId) errs.deliverableId = 'Select a deliverable.';
    if (!form.reviewerName.trim()) errs.reviewerName = 'Reviewer name required.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const selectedDrw = drawings.find((d) => d.id === form.drawingId);
    const created = addApproval({
      projectId: form.projectId,
      deliverableId: form.deliverableId,
      drawingId: form.drawingId || undefined,
      revision: form.revision.trim() || selectedDrw?.revision || 'R0',
      reviewerId: staff[0]?.id ?? 'stf_06',
      reviewerName: form.reviewerName.trim(),
      reviewerType: form.reviewerType,
      decision: 'Pending',
      comments: form.comments.trim(),
      decisionDate: '',
      requestedDate: todayISO(),
    });
    pushToast({ title: 'Approval requested', description: `${created.refId} sent to queue.`, variant: 'success' });
    setModalOpen(false);
  };

  const buildExport = () =>
    filtered.map((a) => ({
      'Ref ID': a.refId,
      Project: projects.find((p) => p.id === a.projectId)?.name ?? '',
      Deliverable: deliverables.find((d) => d.id === a.deliverableId)?.title ?? '',
      Revision: a.revision,
      Reviewer: a.reviewerName,
      'Reviewer Type': a.reviewerType,
      Decision: a.decision,
      Comments: a.comments,
      'Requested Date': formatDateIN(a.requestedDate, settings.dateFormat),
      'Decision Date': formatDateIN(a.decisionDate, settings.dateFormat),
    }));

  const projDeliverables = deliverables.filter((d) => d.projectId === form.projectId);
  const projDrawings = drawings.filter((d) => d.projectId === form.projectId);

  return (
    <div>
      <PageHeader
        title="Client Approvals"
        subtitle="Approve or request revisions with immutable decision snapshots synced to drawings & deliverables."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => exportRowsToCSV('client-approvals', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportRowsToExcel('client-approvals', 'Approvals', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const p0 = projects[0]?.id ?? '';
                  const d0 = deliverables.find((d) => d.projectId === p0)?.id ?? '';
                  setForm({
                    projectId: p0,
                    deliverableId: d0,
                    drawingId: '',
                    revision: 'R0',
                    reviewerName: '',
                    reviewerType: 'Client',
                    comments: '',
                  });
                  setErrors({});
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Request Approval
              </Button>
            )}
          </>
        }
      />

      <Card className="mb-4 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search reviewer, deliverable, rev..." className="pl-8" />
          </div>
          <Select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)} className="w-44">
            <option value="all">All Decisions</option>
            {DECISIONS.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-ink-secondary cursor-pointer">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Archived
          </label>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="No approval records" description="Submit a deliverable for client or principal review." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-3.5 py-2.5">Ref ID</th>
                  <th className="px-3.5 py-2.5">Deliverable</th>
                  <th className="px-3.5 py-2.5">Drawing / Rev</th>
                  <th className="px-3.5 py-2.5">Reviewer</th>
                  <th className="px-3.5 py-2.5">Comments</th>
                  <th className="px-3.5 py-2.5">Decision</th>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((a) => {
                  const del = deliverables.find((d) => d.id === a.deliverableId);
                  const drw = drawings.find((d) => d.id === a.drawingId);
                  return (
                    <tr key={a.id} className={`hover:bg-surface-elevated/80 ${a.archived ? 'opacity-60' : ''}`}>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-sage-text whitespace-nowrap">
                        <Link to={`/approvals/${a.id}`} className="hover:underline">{a.refId}</Link>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Link to={`/approvals/${a.id}`} className="font-medium text-ink hover:text-sage-text">
                          {del?.title ?? '—'}
                        </Link>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-ink-secondary whitespace-nowrap">
                        {drw ? `${drw.drawingCode} · ` : ''}{a.revision}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <p className="text-ink">{a.reviewerName}</p>
                        <p className="text-[10px] text-ink-muted">{a.reviewerType}</p>
                      </td>
                      <td className="px-3.5 py-2.5 max-w-[240px] truncate text-ink-secondary">
                        {a.comments || '—'}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <StatusBadge status={a.decision} />
                        {a.snapshot && (
                          <span className="ml-1 inline-flex items-center text-[10px] text-emerald-700 dark:text-emerald-400" title="Approved snapshot captured">
                            <ShieldCheck className="h-3 w-3" />
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                        {formatDateIN(a.decisionDate || a.requestedDate, settings.dateFormat)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link to={`/approvals/${a.id}`}>
                            <Button variant="outline" size="sm">Review</Button>
                          </Link>
                          {canArchive && (
                            <Button variant="ghost" size="icon" onClick={() => toggleArchiveApproval(a.id)}>
                              {a.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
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
        title="Create Approval Request"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Submit Request</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <FormField label="Project" required error={errors.projectId}>
            <Select
              value={form.projectId}
              onChange={(e) => {
                const pid = e.target.value;
                const d0 = deliverables.find((d) => d.projectId === pid)?.id ?? '';
                setForm({ ...form, projectId: pid, deliverableId: d0, drawingId: '' });
              }}
            >
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Deliverable" required error={errors.deliverableId}>
            <Select value={form.deliverableId} onChange={(e) => setForm({ ...form, deliverableId: e.target.value })}>
              <option value="">Select deliverable...</option>
              {projDeliverables.map((d) => <option key={d.id} value={d.id}>{d.refId} — {d.title}</option>)}
            </Select>
          </FormField>
          <FormField label="Linked Drawing (optional)">
            <Select
              value={form.drawingId}
              onChange={(e) => {
                const drw = drawings.find((d) => d.id === e.target.value);
                setForm({ ...form, drawingId: e.target.value, revision: drw?.revision ?? form.revision });
              }}
            >
              <option value="">None</option>
              {projDrawings.map((d) => <option key={d.id} value={d.id}>{d.drawingCode} ({d.revision}) — {d.title}</option>)}
            </Select>
          </FormField>
          <FormField label="Revision">
            <Input value={form.revision} onChange={(e) => setForm({ ...form, revision: e.target.value })} />
          </FormField>
          <FormField label="Reviewer Name" required error={errors.reviewerName}>
            <Input value={form.reviewerName} onChange={(e) => setForm({ ...form, reviewerName: e.target.value })} placeholder="Client or Lead name" />
          </FormField>
          <FormField label="Reviewer Type">
            <Select value={form.reviewerType} onChange={(e) => setForm({ ...form, reviewerType: e.target.value as typeof form.reviewerType })}>
              <option value="Client">Client</option>
              <option value="Principal Architect">Principal Architect</option>
              <option value="Internal Lead">Internal Lead</option>
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Submission Notes">
              <Textarea rows={2} value={form.comments} onChange={(e) => setForm({ ...form, comments: e.target.value })} />
            </FormField>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ApprovalDetailView({ id }: { id: string }) {
  const { approvals, projects, deliverables, drawings, activeRole, settings, decideApproval, pushToast } = useAppStore();
  const approval = approvals.find((a) => a.id === id);
  const canApprove = canPerform(activeRole, 'approvals', 'approve');

  const [comment, setComment] = useState(approval?.comments ?? '');
  const [reviewerName, setReviewerName] = useState(approval?.reviewerName ?? '');

  if (!approval) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title="Approval record not found"
        description="This approval reference could not be located."
        action={<Link to="/approvals"><Button variant="primary" size="sm">Back to Approvals</Button></Link>}
      />
    );
  }

  const project = projects.find((p) => p.id === approval.projectId);
  const deliverable = deliverables.find((d) => d.id === approval.deliverableId);
  const drawing = drawings.find((d) => d.id === approval.drawingId);

  const handleDecision = (decision: ApprovalDecision) => {
    decideApproval(approval.id, decision, comment.trim(), reviewerName.trim() || approval.reviewerName);
    pushToast({
      title: `Marked ${decision}`,
      description: 'Linked deliverable, drawing status and immutable snapshot updated.',
      variant: decision === 'Approved' ? 'success' : 'warning',
    });
  };

  return (
    <div>
      <Link to="/approvals" className="mb-3 inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Client Approvals
      </Link>

      <PageHeader
        title={`Approval ${approval.refId} — Rev ${approval.revision}`}
        subtitle={`${project?.name ?? '—'} · ${deliverable?.title ?? '—'}`}
        actions={<StatusBadge status={approval.decision} />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 space-y-4 lg:col-span-2">
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <span className="text-ink-muted">Reviewer</span>
              <p className="mt-0.5 font-medium text-ink">{approval.reviewerName}</p>
            </div>
            <div>
              <span className="text-ink-muted">Type</span>
              <p className="mt-0.5 font-medium text-ink">{approval.reviewerType}</p>
            </div>
            <div>
              <span className="text-ink-muted">Requested</span>
              <p className="mt-0.5 font-mono text-ink">{formatDateIN(approval.requestedDate, settings.dateFormat)}</p>
            </div>
            <div>
              <span className="text-ink-muted">Decision Date</span>
              <p className="mt-0.5 font-mono text-ink">{formatDateIN(approval.decisionDate, settings.dateFormat)}</p>
            </div>
          </div>

          {drawing && (
            <div className="rounded border border-line bg-surface-elevated p-3 text-xs flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Linked Drawing Sheet</p>
                <p className="mt-0.5 font-mono font-semibold text-sage-text">
                  {drawing.drawingCode} · {drawing.revision} — {drawing.title}
                </p>
              </div>
              <Link to={`/drawings/${drawing.id}`}>
                <Button variant="outline" size="sm">Open Sheet</Button>
              </Link>
            </div>
          )}

          <div className="border-t border-line pt-4 space-y-3">
            <h3 className="text-sm font-semibold text-ink">Record Decision</h3>
            {canApprove ? (
              <>
                <FormField label="Reviewer Name">
                  <Input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} />
                </FormField>
                <FormField label="Review Comments">
                  <Textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Record feedback, markups or sign-off notes..." />
                </FormField>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="sm" onClick={() => handleDecision('Approved')}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Capture Snapshot
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleDecision('Revise & Resubmit')}>
                    Revise & Resubmit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleDecision('On Hold')}>
                    Put On Hold
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => handleDecision('Rejected')}>
                    Reject
                  </Button>
                </div>
              </>
            ) : (
              <p className="rounded border border-line bg-surface-alt p-3 text-xs text-ink-muted">
                Your current demo role ({activeRole}) has read-only access to approval decisions. Switch to Principal Architect or Client Reviewer to decide.
              </p>
            )}
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sage" />
            <h3 className="text-sm font-semibold text-ink">Decision Snapshot</h3>
          </div>
          {approval.snapshot ? (
            <div className="space-y-2 rounded border border-sage-border bg-sage-soft/50 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-ink-muted">Status</span>
                <StatusBadge status={approval.snapshot.decision} />
              </div>
              <div>
                <span className="text-ink-muted">Project</span>
                <p className="font-medium text-ink">{approval.snapshot.projectName}</p>
              </div>
              <div>
                <span className="text-ink-muted">Deliverable</span>
                <p className="font-medium text-ink">{approval.snapshot.deliverableTitle}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-ink-muted">Drawing</span>
                  <p className="font-mono text-ink">{approval.snapshot.drawingCode ?? '—'}</p>
                </div>
                <div>
                  <span className="text-ink-muted">Revision</span>
                  <p className="font-mono text-ink">{approval.snapshot.revision}</p>
                </div>
              </div>
              <div>
                <span className="text-ink-muted">Comments</span>
                <p className="text-ink-secondary">{approval.snapshot.comments || 'None'}</p>
              </div>
              <p className="border-t border-sage-border/60 pt-2 font-mono text-[10px] text-ink-muted">
                Captured {formatDateTimeIN(approval.snapshot.capturedAt)} by {approval.snapshot.reviewerName}
              </p>
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              No snapshot captured yet. Approving or returning this review locks an immutable metadata snapshot here.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
