import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Download,
  FileImage,
  GitBranch,
  Layers,
  Plus,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { canPerform } from '../lib/permissions';
import { exportRowsToCSV, exportRowsToExcel } from '../lib/export';
import { formatDateIN, todayISO } from '../lib/utils';
import type { DrawingStatus, DrawingType } from '../types/models';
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

const DRAWING_TYPES: DrawingType[] = [
  'Architectural Plan',
  'Elevation',
  'Section',
  'Detail Sheet',
  'Reflected Ceiling Plan',
  'Site Layout',
  '3D Perspective',
  'Schedule',
];

const DRAWING_STATUSES: DrawingStatus[] = [
  'Draft',
  'Internal Review',
  'Issued for Approval',
  'Approved',
  'Revision Required',
  'Superseded',
];

export function DrawingsPage() {
  const { id } = useParams<{ id?: string }>();
  if (id) return <DrawingDetailView id={id} />;
  return <DrawingListView />;
}

function DrawingListView() {
  const navigate = useNavigate();
  const {
    drawings,
    projects,
    deliverables,
    staff,
    activeRole,
    activeUserId,
    activeBranchId,
    settings,
    addDrawing,
    toggleArchiveDrawing,
    pushToast,
  } = useAppStore();

  const canCreate = canPerform(activeRole, 'drawings', 'create');
  const canArchive = canPerform(activeRole, 'drawings', 'archive');
  const canExport = canPerform(activeRole, 'drawings', 'export');

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    projectId: projects[0]?.id ?? '',
    deliverableId: '',
    drawingCode: 'A-103',
    title: '',
    type: 'Architectural Plan' as DrawingType,
    revision: 'R0',
    scale: '1:50',
    sheetSize: 'A1' as 'A0' | 'A1' | 'A2' | 'A3' | 'A4',
    fileNote: '',
    fileName: '',
    fileSizeKb: 0,
    previewDataUrl: '',
    issueDate: todayISO(),
    status: 'Draft' as DrawingStatus,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drawings
      .filter((d) => (showArchived ? true : !d.archived))
      .filter((d) => {
        if (activeBranchId === 'all') return true;
        const proj = projects.find((p) => p.id === d.projectId);
        return proj?.branchId === activeBranchId;
      })
      .filter((d) => (projectFilter === 'all' ? true : d.projectId === projectFilter))
      .filter((d) => (statusFilter === 'all' ? true : d.status === statusFilter))
      .filter((d) => (typeFilter === 'all' ? true : d.type === typeFilter))
      .filter((d) => {
        if (!q) return true;
        const projName = projects.find((p) => p.id === d.projectId)?.name ?? '';
        return `${d.refId} ${d.drawingCode} ${d.title} ${d.revision} ${projName} ${d.fileName}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [drawings, projects, activeBranchId, projectFilter, statusFilter, typeFilter, search, showArchived]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    if (file.type.startsWith('image/') && file.size <= 1.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        setForm((f) => ({
          ...f,
          fileName: file.name,
          fileSizeKb: sizeKb,
          previewDataUrl: String(reader.result || ''),
        }));
      };
      reader.readAsDataURL(file);
    } else {
      setForm((f) => ({ ...f, fileName: file.name, fileSizeKb: sizeKb, previewDataUrl: '' }));
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.projectId) errs.projectId = 'Select a project.';
    if (!form.drawingCode.trim()) errs.drawingCode = 'Drawing code required.';
    if (!form.title.trim()) errs.title = 'Title required.';
    if (!form.revision.trim()) errs.revision = 'Revision required.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const created = addDrawing({
      projectId: form.projectId,
      deliverableId: form.deliverableId || undefined,
      drawingCode: form.drawingCode.trim().toUpperCase(),
      title: form.title.trim(),
      type: form.type,
      revision: form.revision.trim().toUpperCase(),
      scale: form.scale.trim() || 'NTS',
      sheetSize: form.sheetSize,
      fileNote: form.fileNote.trim() || 'Initial local reference logged.',
      fileName: form.fileName || `${form.drawingCode.trim().toUpperCase()}_${form.revision.trim().toUpperCase()}.pdf`,
      fileSizeKb: form.fileSizeKb || undefined,
      previewDataUrl: form.previewDataUrl || undefined,
      issueDate: form.issueDate,
      authorId: activeUserId,
      status: form.status,
    });
    pushToast({ title: 'Drawing added', description: `${created.drawingCode} ${created.revision} registered.`, variant: 'success' });
    setModalOpen(false);
  };

  const buildExport = () =>
    filtered.map((d) => ({
      'Ref ID': d.refId,
      Project: projects.find((p) => p.id === d.projectId)?.name ?? '',
      'Drawing Code': d.drawingCode,
      Title: d.title,
      Type: d.type,
      Revision: d.revision,
      File: d.fileName,
      Scale: d.scale,
      Sheet: d.sheetSize,
      'Issue Date': formatDateIN(d.issueDate, settings.dateFormat),
      Status: d.archived ? 'Archived' : d.status,
    }));

  return (
    <div>
      <PageHeader
        title="Drawings & Revisions"
        subtitle="Drawing register with version history metadata, local file preview references and approval status."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => exportRowsToCSV('drawings-register', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportRowsToExcel('drawings-register', 'Drawings', buildExport())}>
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setForm((f) => ({ ...f, projectId: projects[0]?.id ?? '', title: '', fileNote: '', fileName: '', previewDataUrl: '' }));
                  setErrors({});
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Register Drawing
              </Button>
            )}
          </>
        }
      />

      <Card className="mb-4 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, title, file..."
              className="pl-8"
            />
          </div>
          <Select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="w-48">
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-44">
            <option value="all">All Types</option>
            {DRAWING_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
            <option value="all">All Statuses</option>
            {DRAWING_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-ink-secondary cursor-pointer">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Archived
          </label>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No drawings found"
          description="Register a new architectural sheet or adjust your filters."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-3.5 py-2.5">Ref ID</th>
                  <th className="px-3.5 py-2.5">Project</th>
                  <th className="px-3.5 py-2.5">Code</th>
                  <th className="px-3.5 py-2.5">Title & Type</th>
                  <th className="px-3.5 py-2.5">Rev</th>
                  <th className="px-3.5 py-2.5">File Note / Preview</th>
                  <th className="px-3.5 py-2.5">Issue Date</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((d) => {
                  const proj = projects.find((p) => p.id === d.projectId);
                  const author = staff.find((s) => s.id === d.authorId);
                  return (
                    <tr key={d.id} className={`hover:bg-surface-elevated/80 ${d.archived ? 'opacity-60' : ''}`}>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-sage-text whitespace-nowrap">
                        <Link to={`/drawings/${d.id}`} className="hover:underline">{d.refId}</Link>
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-secondary max-w-[160px] truncate">{proj?.name ?? '—'}</td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-ink whitespace-nowrap">
                        {d.drawingCode}
                        <span className="ml-1.5 text-[10px] font-normal text-ink-muted">{d.sheetSize}</span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Link to={`/drawings/${d.id}`} className="font-medium text-ink hover:text-sage-text">{d.title}</Link>
                        <p className="text-[11px] text-ink-muted">{d.type} · {d.scale} · {author?.initials ?? '—'}</p>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className="inline-flex items-center gap-1 rounded border border-sage-border bg-sage-soft px-1.5 py-0.5 font-mono text-[11px] font-semibold text-sage-text">
                          <GitBranch className="h-3 w-3" /> {d.revision}
                        </span>
                        <span className="ml-1 text-[10px] text-ink-muted">({d.revisionHistory.length})</span>
                      </td>
                      <td className="px-3.5 py-2.5 max-w-[200px]">
                        <div className="flex items-center gap-1.5 text-[11px] text-ink-secondary truncate">
                          <FileImage className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                          <span className="truncate font-mono">{d.fileName}</span>
                        </div>
                        <p className="truncate text-[10px] text-ink-muted">{d.fileNote}</p>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                        {formatDateIN(d.issueDate, settings.dateFormat)}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <StatusBadge status={d.archived ? 'Archived' : d.status} />
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="outline" size="sm" onClick={() => navigate(`/drawings/${d.id}`)}>
                            Compare
                          </Button>
                          {canArchive && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title={d.archived ? 'Restore' : 'Archive'}
                              onClick={() => toggleArchiveDrawing(d.id)}
                            >
                              {d.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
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
        title="Register Drawing Sheet"
        subtitle="Attach local preview metadata. Files stay in your browser only."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Register Drawing</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <FormField label="Project" required error={errors.projectId}>
            <Select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.refId} — {p.name}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Linked Deliverable (optional)">
            <Select value={form.deliverableId} onChange={(e) => setForm({ ...form, deliverableId: e.target.value })}>
              <option value="">None</option>
              {deliverables
                .filter((del) => del.projectId === form.projectId)
                .map((del) => (
                  <option key={del.id} value={del.id}>{del.refId} — {del.title}</option>
                ))}
            </Select>
          </FormField>
          <FormField label="Drawing Code" required error={errors.drawingCode}>
            <Input value={form.drawingCode} onChange={(e) => setForm({ ...form, drawingCode: e.target.value })} placeholder="A-103" />
          </FormField>
          <FormField label="Revision" required error={errors.revision}>
            <Input value={form.revision} onChange={(e) => setForm({ ...form, revision: e.target.value })} placeholder="R0" />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Sheet Title" required error={errors.title}>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="First Floor Framing Coordination" />
            </FormField>
          </div>
          <FormField label="Drawing Type">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as DrawingType })}>
              {DRAWING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </FormField>
          <FormField label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as DrawingStatus })}>
              {DRAWING_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </Select>
          </FormField>
          <FormField label="Scale / Sheet Size">
            <div className="flex gap-1.5">
              <Input value={form.scale} onChange={(e) => setForm({ ...form, scale: e.target.value })} />
              <Select value={form.sheetSize} onChange={(e) => setForm({ ...form, sheetSize: e.target.value as typeof form.sheetSize })} className="w-24">
                {(['A0', 'A1', 'A2', 'A3', 'A4'] as const).map((sz) => <option key={sz} value={sz}>{sz}</option>)}
              </Select>
            </div>
          </FormField>
          <FormField label="Issue Date">
            <Input type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Local File Reference / Image Preview" hint="Images under 1.5 MB display an inline preview locally.">
              <label className="flex cursor-pointer items-center gap-2 rounded border border-dashed border-line-strong bg-surface-elevated px-3 py-2 text-xs text-ink-secondary hover:border-sage">
                <Upload className="h-4 w-4 text-sage" />
                <span>{form.fileName ? `${form.fileName} (${form.fileSizeKb} KB)` : 'Choose local PDF/PNG/JPG reference...'}</span>
                <input type="file" className="sr-only" onChange={handleFileChange} accept="image/*,.pdf,.dwg,.dxf" />
              </label>
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="File / Revision Note">
              <Textarea rows={2} value={form.fileNote} onChange={(e) => setForm({ ...form, fileNote: e.target.value })} />
            </FormField>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function DrawingDetailView({ id }: { id: string }) {
  const {
    drawings,
    projects,
    staff,
    approvals,
    activeRole,
    settings,
    addDrawingRevision,
    pushToast,
  } = useAppStore();

  const drawing = drawings.find((d) => d.id === id);
  const canEdit = canPerform(activeRole, 'drawings', 'edit');

  const [revModal, setRevModal] = useState(false);
  const [compareLeft, setCompareLeft] = useState(0);
  const [compareRight, setCompareRight] = useState(drawing ? Math.max(0, drawing.revisionHistory.length - 1) : 0);

  const nextRevNumber = drawing ? `R${drawing.revisionHistory.length}` : 'R1';
  const [revForm, setRevForm] = useState({
    revision: nextRevNumber,
    issueDate: todayISO(),
    summary: '',
    status: 'Issued for Approval' as DrawingStatus,
    fileName: drawing ? `${drawing.drawingCode}_${nextRevNumber}.pdf` : '',
  });

  if (!drawing) {
    return (
      <EmptyState
        icon={Layers}
        title="Drawing not found"
        description="The requested drawing sheet could not be located."
        action={<Link to="/drawings"><Button variant="primary" size="sm">Back to Drawings</Button></Link>}
      />
    );
  }

  const project = projects.find((p) => p.id === drawing.projectId);
  const linkedApprovals = approvals.filter((a) => a.drawingId === drawing.id);
  const leftRev = drawing.revisionHistory[Math.min(compareLeft, drawing.revisionHistory.length - 1)];
  const rightRev = drawing.revisionHistory[Math.min(compareRight, drawing.revisionHistory.length - 1)];

  const handleIssueRev = () => {
    if (!revForm.summary.trim()) {
      pushToast({ title: 'Summary required', description: 'Describe what changed in this revision.', variant: 'error' });
      return;
    }
    addDrawingRevision(drawing.id, {
      revision: revForm.revision.trim().toUpperCase(),
      issueDate: revForm.issueDate,
      summary: revForm.summary.trim(),
      status: revForm.status,
      fileName: revForm.fileName.trim() || `${drawing.drawingCode}_${revForm.revision}.pdf`,
    });
    setCompareRight(drawing.revisionHistory.length);
    setRevModal(false);
    pushToast({ title: 'New revision issued', description: `${drawing.drawingCode} ${revForm.revision} logged. Previous marked Superseded.`, variant: 'success' });
  };

  return (
    <div>
      <Link to="/drawings" className="mb-3 inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Drawings & Revisions
      </Link>

      <PageHeader
        title={`${drawing.drawingCode} — ${drawing.title}`}
        subtitle={`${drawing.refId} · ${project?.name ?? '—'} · ${drawing.type} · Scale ${drawing.scale} (${drawing.sheetSize})`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={drawing.status} />
            {canEdit && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const next = `R${drawing.revisionHistory.length}`;
                  setRevForm({
                    revision: next,
                    issueDate: todayISO(),
                    summary: '',
                    status: 'Issued for Approval',
                    fileName: `${drawing.drawingCode}_${next}.pdf`,
                  });
                  setRevModal(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Issue Revision
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Version Compare Panel */}
        <Card className="p-4 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Revision Metadata Compare</h3>
            <div className="flex items-center gap-2 text-xs">
              <Select value={String(compareLeft)} onChange={(e) => setCompareLeft(Number(e.target.value))} className="h-8 w-24">
                {drawing.revisionHistory.map((h, i) => (
                  <option key={h.revision} value={i}>{h.revision}</option>
                ))}
              </Select>
              <span className="text-ink-muted">vs</span>
              <Select value={String(compareRight)} onChange={(e) => setCompareRight(Number(e.target.value))} className="h-8 w-24">
                {drawing.revisionHistory.map((h, i) => (
                  <option key={h.revision} value={i}>{h.revision}</option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { label: 'Baseline Revision', entry: leftRev },
              { label: 'Comparison Revision', entry: rightRev },
            ].map(({ label, entry }) => {
              const author = staff.find((s) => s.id === entry?.authorId);
              return (
                <div key={label} className="rounded border border-line bg-surface-elevated p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">{label}</span>
                    {entry && <StatusBadge status={entry.status} />}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-lg font-semibold text-sage-text">{entry?.revision}</span>
                    <span className="font-mono text-[11px] text-ink-muted">{formatDateIN(entry?.issueDate, settings.dateFormat)}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink">{entry?.summary}</p>
                  <div className="border-t border-line pt-2 text-[11px] text-ink-muted space-y-0.5">
                    <p className="font-mono truncate">{entry?.fileName}</p>
                    <p>Issued by: {author?.name ?? 'Studio Staff'}</p>
                  </div>
                  {entry?.previewDataUrl && (
                    <img src={entry.previewDataUrl} alt={`${entry.revision} preview`} className="mt-2 max-h-48 w-full rounded border border-line object-contain bg-surface" />
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Revision Trail + Approval History */}
        <div className="space-y-4">
          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-ink">Revision History ({drawing.revisionHistory.length})</h3>
            <div className="space-y-2.5">
              {[...drawing.revisionHistory].reverse().map((h) => (
                <div key={h.revision} className="rounded border border-line p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-ink">{h.revision}</span>
                    <StatusBadge status={h.status} />
                  </div>
                  <p className="mt-1 text-ink-secondary">{h.summary}</p>
                  <p className="mt-1 font-mono text-[10px] text-ink-muted">{formatDateIN(h.issueDate, settings.dateFormat)} · {h.fileName}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">Linked Approvals ({linkedApprovals.length})</h3>
            {linkedApprovals.length === 0 ? (
              <p className="text-xs text-ink-muted">No approval records linked to this sheet yet.</p>
            ) : (
              <div className="space-y-2">
                {linkedApprovals.map((a) => (
                  <Link key={a.id} to={`/approvals/${a.id}`} className="block rounded border border-line p-2.5 hover:bg-surface-elevated">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-medium text-sage-text">{a.refId} ({a.revision})</span>
                      <StatusBadge status={a.decision} />
                    </div>
                    <p className="mt-1 text-[11px] text-ink-muted truncate">{a.reviewerName}</p>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={revModal}
        onClose={() => setRevModal(false)}
        title={`Issue New Revision — ${drawing.drawingCode}`}
        subtitle="Issuing a new revision automatically marks prior open revisions as Superseded."
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setRevModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleIssueRev}>Issue Revision</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Revision Code" required>
              <Input value={revForm.revision} onChange={(e) => setRevForm({ ...revForm, revision: e.target.value })} />
            </FormField>
            <FormField label="Issue Date" required>
              <Input type="date" value={revForm.issueDate} onChange={(e) => setRevForm({ ...revForm, issueDate: e.target.value })} />
            </FormField>
          </div>
          <FormField label="Status">
            <Select value={revForm.status} onChange={(e) => setRevForm({ ...revForm, status: e.target.value as DrawingStatus })}>
              {DRAWING_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </Select>
          </FormField>
          <FormField label="File Reference Name">
            <Input value={revForm.fileName} onChange={(e) => setRevForm({ ...revForm, fileName: e.target.value })} />
          </FormField>
          <FormField label="Change Summary" required>
            <Textarea rows={3} value={revForm.summary} onChange={(e) => setRevForm({ ...revForm, summary: e.target.value })} placeholder="Summarize drawing revisions..." />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
