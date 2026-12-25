import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActivityEntityType,
  ActivityLogEntry,
  AppStateSnapshot,
  ApprovalDecision,
  ApprovalRecord,
  BusinessSettings,
  Client,
  DeliverableRecord,
  DeliverableStatus,
  DrawingRecord,
  DrawingStatus,
  ExpenseItem,
  FeeRecord,
  NotificationItem,
  PaymentEntry,
  ProjectRecord,
  SiteVisitRecord,
  UserRole,
} from '../types/models';
import { createSeedData, SCHEMA_VERSION } from '../data/seed';
import { deriveInvoiceStatus } from '../lib/calculations';
import { generateId, nextRefCode, todayISO } from '../lib/utils';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info' | 'warning';
}

interface AppStore extends AppStateSnapshot {
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Context & shell
  setActiveRole: (role: UserRole) => void;
  setActiveBranch: (branchId: string) => void;
  toggleTheme: () => void;
  updateSettings: (patch: Partial<BusinessSettings>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Clients
  addClient: (data: Omit<Client, 'id' | 'refId' | 'createdAt'>) => Client;

  // Projects
  addProject: (data: Omit<ProjectRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'archived'>) => ProjectRecord;
  updateProject: (id: string, patch: Partial<ProjectRecord>) => void;
  toggleArchiveProject: (id: string) => void;
  duplicateProject: (id: string) => ProjectRecord | null;

  // Drawings
  addDrawing: (data: Omit<DrawingRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'archived' | 'revisionHistory'>) => DrawingRecord;
  updateDrawing: (id: string, patch: Partial<DrawingRecord>) => void;
  addDrawingRevision: (
    id: string,
    revision: {
      revision: string;
      issueDate: string;
      summary: string;
      status: DrawingStatus;
      fileName: string;
      fileSizeKb?: number;
      previewDataUrl?: string;
    }
  ) => void;
  toggleArchiveDrawing: (id: string) => void;

  // Deliverables
  addDeliverable: (data: Omit<DeliverableRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'archived'>) => DeliverableRecord;
  updateDeliverable: (id: string, patch: Partial<DeliverableRecord>) => void;
  moveDeliverableStage: (id: string, stage: DeliverableRecord['stage']) => void;
  toggleArchiveDeliverable: (id: string) => void;

  // Approvals
  addApproval: (data: Omit<ApprovalRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'archived' | 'snapshot'>) => ApprovalRecord;
  decideApproval: (
    id: string,
    decision: ApprovalDecision,
    comments: string,
    reviewerName?: string
  ) => void;
  toggleArchiveApproval: (id: string) => void;

  // Site Visits
  addSiteVisit: (data: Omit<SiteVisitRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'archived'>) => SiteVisitRecord;
  updateSiteVisit: (id: string, patch: Partial<SiteVisitRecord>) => void;
  toggleArchiveSiteVisit: (id: string) => void;

  // Fees & Expenses
  addFee: (data: Omit<FeeRecord, 'id' | 'refId' | 'invoiceNumber' | 'createdAt' | 'updatedAt' | 'archived'>) => FeeRecord;
  updateFee: (id: string, patch: Partial<FeeRecord>) => void;
  postFee: (id: string) => void;
  voidFee: (id: string, reason: string) => void;
  addFeePayment: (id: string, payment: Omit<PaymentEntry, 'id'>) => void;
  addFeeExpense: (id: string, expense: Omit<ExpenseItem, 'id'>) => void;
  toggleArchiveFee: (id: string) => void;

  // Data management
  exportSnapshot: () => AppStateSnapshot;
  importSnapshot: (raw: unknown) => { ok: boolean; error?: string };
  resetDemoData: () => void;
}

const STORAGE_KEY = 'leo-architectflow-store-v1';

function createActivity(
  state: AppStateSnapshot,
  entityType: ActivityEntityType,
  entityId: string,
  entityRef: string,
  action: string,
  details: string,
  projectId?: string
): ActivityLogEntry {
  const actor = state.staff.find((s) => s.id === state.activeUserId) ?? state.staff[0];
  return {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    actorId: actor?.id ?? 'system',
    actorName: actor?.name ?? 'Studio Demo Admin',
    actorRole: state.activeRole,
    entityType,
    entityId,
    entityRef,
    action,
    details,
    projectId,
  };
}

function createNotification(
  title: string,
  message: string,
  severity: NotificationItem['severity'],
  linkTo: string
): NotificationItem {
  return {
    id: generateId('ntf'),
    title,
    message,
    timestamp: new Date().toISOString(),
    read: false,
    severity,
    linkTo,
  };
}

const seed = createSeedData();

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      ...seed,
      toasts: [],

      pushToast: (toast) => {
        const id = generateId('toast');
        set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 4200);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      setActiveRole: (role) =>
        set((s) => {
          const matchingStaff = s.staff.find((st) => st.role === role);
          return {
            activeRole: role,
            activeUserId: matchingStaff?.id ?? s.activeUserId,
          };
        }),

      setActiveBranch: (branchId) => set({ activeBranchId: branchId }),

      toggleTheme: () =>
        set((s) => ({
          settings: {
            ...s.settings,
            theme: s.settings.theme === 'dark' ? 'light' : 'dark',
          },
        })),

      updateSettings: (patch) =>
        set((s) => ({
          settings: { ...s.settings, ...patch },
          activityLog: [
            createActivity(
              s,
              'settings',
              'settings',
              'SETTINGS',
              'Updated settings',
              'Modified studio profile, preferences or policies.'
            ),
            ...s.activityLog,
          ],
        })),

      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),

      addClient: (data) => {
        const state = get();
        const client: Client = {
          ...data,
          id: generateId('cli'),
          refId: nextRefCode('CL', state.clients.map((c) => c.refId)),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({
          clients: [client, ...s.clients],
          activityLog: [
            createActivity(s, 'client', client.id, client.refId, 'Added client', `Created ${client.name} (${client.organization}).`),
            ...s.activityLog,
          ],
        }));
        return client;
      },

      addProject: (data) => {
        const state = get();
        const now = new Date().toISOString();
        const project: ProjectRecord = {
          ...data,
          id: generateId('prj'),
          refId: nextRefCode(state.settings.refFormats.projectPrefix || 'PRJ', state.projects.map((p) => p.refId)),
          createdAt: now,
          updatedAt: now,
          archived: false,
        };
        set((s) => ({
          projects: [project, ...s.projects],
          activityLog: [
            createActivity(s, 'project', project.id, project.refId, 'Created project brief', `Created "${project.name}" at ${project.site}.`, project.id),
            ...s.activityLog,
          ],
          notifications: [
            createNotification('New project created', `${project.refId} — ${project.name} added to workspace.`, 'success', `/projects/${project.id}`),
            ...s.notifications,
          ],
        }));
        return project;
      },

      updateProject: (id, patch) =>
        set((s) => {
          const existing = s.projects.find((p) => p.id === id);
          if (!existing) return s;
          const updated: ProjectRecord = {
            ...existing,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          return {
            projects: s.projects.map((p) => (p.id === id ? updated : p)),
            activityLog: [
              createActivity(s, 'project', id, existing.refId, 'Updated project', `Updated "${updated.name}" (${updated.stage}).`, id),
              ...s.activityLog,
            ],
          };
        }),

      toggleArchiveProject: (id) =>
        set((s) => {
          const existing = s.projects.find((p) => p.id === id);
          if (!existing) return s;
          const archived = !existing.archived;
          return {
            projects: s.projects.map((p) =>
              p.id === id ? { ...p, archived, updatedAt: new Date().toISOString() } : p
            ),
            activityLog: [
              createActivity(
                s,
                'project',
                id,
                existing.refId,
                archived ? 'Archived project' : 'Restored project',
                `${archived ? 'Archived' : 'Restored'} "${existing.name}".`,
                id
              ),
              ...s.activityLog,
            ],
          };
        }),

      duplicateProject: (id) => {
        const state = get();
        const source = state.projects.find((p) => p.id === id);
        if (!source) return null;
        return state.addProject({
          name: `${source.name} (Copy)`,
          clientId: source.clientId,
          site: source.site,
          branchId: source.branchId,
          scope: source.scope,
          areaSqFt: source.areaSqFt,
          areaUnit: source.areaUnit,
          budgetMin: source.budgetMin,
          budgetMax: source.budgetMax,
          startDate: todayISO(),
          targetEndDate: source.targetEndDate,
          assignedTeamIds: [...source.assignedTeamIds],
          leadArchitectId: source.leadArchitectId,
          stage: 'Brief & Discovery',
          status: 'Active',
          briefNotes: source.briefNotes,
          milestones: source.milestones.map((m) => ({
            ...m,
            id: generateId('ms'),
            completed: false,
            completedAt: undefined,
          })),
        });
      },

      addDrawing: (data) => {
        const state = get();
        const now = new Date().toISOString();
        const drawing: DrawingRecord = {
          ...data,
          id: generateId('drw'),
          refId: nextRefCode(state.settings.refFormats.drawingPrefix || 'DRW', state.drawings.map((d) => d.refId)),
          revisionHistory: [
            {
              revision: data.revision,
              issueDate: data.issueDate,
              authorId: data.authorId,
              summary: data.fileNote || 'Initial issue.',
              status: data.status,
              fileName: data.fileName,
              fileSizeKb: data.fileSizeKb,
              previewDataUrl: data.previewDataUrl,
            },
          ],
          createdAt: now,
          updatedAt: now,
          archived: false,
        };
        set((s) => ({
          drawings: [drawing, ...s.drawings],
          deliverables: data.deliverableId
            ? s.deliverables.map((del) =>
                del.id === data.deliverableId && !del.linkedDrawingIds.includes(drawing.id)
                  ? { ...del, linkedDrawingIds: [...del.linkedDrawingIds, drawing.id], updatedAt: now }
                  : del
              )
            : s.deliverables,
          activityLog: [
            createActivity(s, 'drawing', drawing.id, drawing.refId, 'Added drawing', `Issued ${drawing.drawingCode} (${drawing.revision}) — ${drawing.title}.`, drawing.projectId),
            ...s.activityLog,
          ],
        }));
        return drawing;
      },

      updateDrawing: (id, patch) =>
        set((s) => {
          const existing = s.drawings.find((d) => d.id === id);
          if (!existing) return s;
          return {
            drawings: s.drawings.map((d) =>
              d.id === id ? { ...d, ...patch, updatedAt: new Date().toISOString() } : d
            ),
            activityLog: [
              createActivity(s, 'drawing', id, existing.refId, 'Updated drawing', `Updated metadata for ${existing.drawingCode}.`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      addDrawingRevision: (id, rev) =>
        set((s) => {
          const existing = s.drawings.find((d) => d.id === id);
          if (!existing) return s;
          const now = new Date().toISOString();
          const prevHistory = existing.revisionHistory.map((h) =>
            h.status !== 'Superseded' ? { ...h, status: 'Superseded' as DrawingStatus } : h
          );
          const updated: DrawingRecord = {
            ...existing,
            revision: rev.revision,
            issueDate: rev.issueDate,
            fileNote: rev.summary,
            fileName: rev.fileName,
            fileSizeKb: rev.fileSizeKb ?? existing.fileSizeKb,
            previewDataUrl: rev.previewDataUrl ?? existing.previewDataUrl,
            status: rev.status,
            revisionHistory: [
              ...prevHistory,
              {
                revision: rev.revision,
                issueDate: rev.issueDate,
                authorId: s.activeUserId,
                summary: rev.summary,
                status: rev.status,
                fileName: rev.fileName,
                fileSizeKb: rev.fileSizeKb,
                previewDataUrl: rev.previewDataUrl,
              },
            ],
            updatedAt: now,
          };
          return {
            drawings: s.drawings.map((d) => (d.id === id ? updated : d)),
            activityLog: [
              createActivity(s, 'drawing', id, existing.refId, 'Issued revision', `Issued ${existing.drawingCode} ${rev.revision}: ${rev.summary}`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      toggleArchiveDrawing: (id) =>
        set((s) => {
          const existing = s.drawings.find((d) => d.id === id);
          if (!existing) return s;
          const archived = !existing.archived;
          return {
            drawings: s.drawings.map((d) =>
              d.id === id ? { ...d, archived, updatedAt: new Date().toISOString() } : d
            ),
            activityLog: [
              createActivity(s, 'drawing', id, existing.refId, archived ? 'Archived drawing' : 'Restored drawing', `${existing.drawingCode} ${existing.revision}.`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      addDeliverable: (data) => {
        const state = get();
        const now = new Date().toISOString();
        const deliverable: DeliverableRecord = {
          ...data,
          id: generateId('del'),
          refId: nextRefCode(state.settings.refFormats.deliverablePrefix || 'DEL', state.deliverables.map((d) => d.refId)),
          createdAt: now,
          updatedAt: now,
          archived: false,
        };
        set((s) => ({
          deliverables: [deliverable, ...s.deliverables],
          activityLog: [
            createActivity(s, 'deliverable', deliverable.id, deliverable.refId, 'Created deliverable', `Added "${deliverable.title}" (${deliverable.stage}).`, deliverable.projectId),
            ...s.activityLog,
          ],
        }));
        return deliverable;
      },

      updateDeliverable: (id, patch) =>
        set((s) => {
          const existing = s.deliverables.find((d) => d.id === id);
          if (!existing) return s;
          return {
            deliverables: s.deliverables.map((d) =>
              d.id === id ? { ...d, ...patch, updatedAt: new Date().toISOString() } : d
            ),
            activityLog: [
              createActivity(s, 'deliverable', id, existing.refId, 'Updated deliverable', `Updated "${existing.title}" (${patch.status ?? existing.status}).`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      moveDeliverableStage: (id, stage) =>
        set((s) => {
          const existing = s.deliverables.find((d) => d.id === id);
          if (!existing || existing.stage === stage) return s;
          return {
            deliverables: s.deliverables.map((d) =>
              d.id === id ? { ...d, stage, updatedAt: new Date().toISOString() } : d
            ),
            activityLog: [
              createActivity(s, 'deliverable', id, existing.refId, 'Moved deliverable stage', `Moved "${existing.title}" from ${existing.stage} to ${stage}.`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      toggleArchiveDeliverable: (id) =>
        set((s) => {
          const existing = s.deliverables.find((d) => d.id === id);
          if (!existing) return s;
          const archived = !existing.archived;
          return {
            deliverables: s.deliverables.map((d) =>
              d.id === id ? { ...d, archived, updatedAt: new Date().toISOString() } : d
            ),
            activityLog: [
              createActivity(s, 'deliverable', id, existing.refId, archived ? 'Archived deliverable' : 'Restored deliverable', `"${existing.title}".`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      addApproval: (data) => {
        const state = get();
        const now = new Date().toISOString();
        const approval: ApprovalRecord = {
          ...data,
          id: generateId('app'),
          refId: nextRefCode(state.settings.refFormats.approvalPrefix || 'APR', state.approvals.map((a) => a.refId)),
          createdAt: now,
          updatedAt: now,
          archived: false,
        };
        set((s) => ({
          approvals: [approval, ...s.approvals],
          activityLog: [
            createActivity(s, 'approval', approval.id, approval.refId, 'Requested approval', `Created approval request for rev ${approval.revision}.`, approval.projectId),
            ...s.activityLog,
          ],
          notifications: [
            createNotification('Approval requested', `${approval.refId} awaiting review from ${approval.reviewerName}.`, 'info', `/approvals/${approval.id}`),
            ...s.notifications,
          ],
        }));
        return approval;
      },

      decideApproval: (id, decision, comments, reviewerName) =>
        set((s) => {
          const existing = s.approvals.find((a) => a.id === id);
          if (!existing) return s;
          const now = new Date().toISOString();
          const project = s.projects.find((p) => p.id === existing.projectId);
          const deliverable = s.deliverables.find((d) => d.id === existing.deliverableId);
          const drawing = s.drawings.find((dr) => dr.id === existing.drawingId);
          const finalReviewer = reviewerName || existing.reviewerName;

          const snapshot =
            decision !== 'Pending'
              ? {
                  deliverableTitle: deliverable?.title ?? 'Unknown Deliverable',
                  projectName: project?.name ?? 'Unknown Project',
                  stage: deliverable?.stage ?? 'Concept',
                  drawingCode: drawing?.drawingCode,
                  revision: existing.revision,
                  capturedAt: now,
                  reviewerName: finalReviewer,
                  decision,
                  comments,
                }
              : existing.snapshot;

          const delStatus: DeliverableStatus | undefined =
            decision === 'Approved'
              ? 'Approved'
              : decision === 'Revise & Resubmit' || decision === 'Rejected'
              ? 'Changes Requested'
              : undefined;

          const drwStatus: DrawingStatus | undefined =
            decision === 'Approved'
              ? 'Approved'
              : decision === 'Revise & Resubmit' || decision === 'Rejected'
              ? 'Revision Required'
              : undefined;

          return {
            approvals: s.approvals.map((a) =>
              a.id === id
                ? {
                    ...a,
                    decision,
                    comments,
                    reviewerName: finalReviewer,
                    decisionDate: decision === 'Pending' ? '' : todayISO(),
                    snapshot,
                    updatedAt: now,
                  }
                : a
            ),
            deliverables:
              delStatus && existing.deliverableId
                ? s.deliverables.map((d) =>
                    d.id === existing.deliverableId
                      ? {
                          ...d,
                          status: delStatus,
                          progress: decision === 'Approved' ? 100 : d.progress,
                          updatedAt: now,
                        }
                      : d
                  )
                : s.deliverables,
            drawings:
              drwStatus && existing.drawingId
                ? s.drawings.map((dr) =>
                    dr.id === existing.drawingId ? { ...dr, status: drwStatus, updatedAt: now } : dr
                  )
                : s.drawings,
            activityLog: [
              createActivity(
                s,
                'approval',
                id,
                existing.refId,
                `Approval: ${decision}`,
                `${finalReviewer} marked ${existing.refId} (${existing.revision}) as ${decision}.`,
                existing.projectId
              ),
              ...s.activityLog,
            ],
            notifications: [
              createNotification(
                `Approval ${decision}`,
                `${existing.refId} (${drawing?.drawingCode ?? existing.revision}) marked ${decision}.`,
                decision === 'Approved' ? 'success' : 'warning',
                `/approvals/${id}`
              ),
              ...s.notifications,
            ],
          };
        }),

      toggleArchiveApproval: (id) =>
        set((s) => {
          const existing = s.approvals.find((a) => a.id === id);
          if (!existing) return s;
          const archived = !existing.archived;
          return {
            approvals: s.approvals.map((a) =>
              a.id === id ? { ...a, archived, updatedAt: new Date().toISOString() } : a
            ),
            activityLog: [
              createActivity(s, 'approval', id, existing.refId, archived ? 'Archived approval' : 'Restored approval', `${existing.refId}.`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      addSiteVisit: (data) => {
        const state = get();
        const now = new Date().toISOString();
        const visit: SiteVisitRecord = {
          ...data,
          id: generateId('sv'),
          refId: nextRefCode(state.settings.refFormats.siteVisitPrefix || 'SV', state.siteVisits.map((v) => v.refId)),
          createdAt: now,
          updatedAt: now,
          archived: false,
        };
        set((s) => ({
          siteVisits: [visit, ...s.siteVisits],
          activityLog: [
            createActivity(s, 'site_visit', visit.id, visit.refId, 'Logged site visit', `${visit.priority} observation at ${visit.areaZone}.`, visit.projectId),
            ...s.activityLog,
          ],
          notifications:
            visit.priority === 'Critical' || visit.priority === 'High'
              ? [
                  createNotification(`${visit.priority} site observation`, `${visit.refId} at ${visit.areaZone} requires follow-up.`, 'warning', `/site-visits/${visit.id}`),
                  ...s.notifications,
                ]
              : s.notifications,
        }));
        return visit;
      },

      updateSiteVisit: (id, patch) =>
        set((s) => {
          const existing = s.siteVisits.find((v) => v.id === id);
          if (!existing) return s;
          return {
            siteVisits: s.siteVisits.map((v) =>
              v.id === id ? { ...v, ...patch, updatedAt: new Date().toISOString() } : v
            ),
            activityLog: [
              createActivity(s, 'site_visit', id, existing.refId, 'Updated site visit', `Status: ${patch.status ?? existing.status}.`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      toggleArchiveSiteVisit: (id) =>
        set((s) => {
          const existing = s.siteVisits.find((v) => v.id === id);
          if (!existing) return s;
          const archived = !existing.archived;
          return {
            siteVisits: s.siteVisits.map((v) =>
              v.id === id ? { ...v, archived, updatedAt: new Date().toISOString() } : v
            ),
            activityLog: [
              createActivity(s, 'site_visit', id, existing.refId, archived ? 'Archived site visit' : 'Restored site visit', `${existing.refId}.`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      addFee: (data) => {
        const state = get();
        const now = new Date().toISOString();
        const invNum = nextRefCode(state.settings.refFormats.invoicePrefix || 'INV', state.fees.map((f) => f.invoiceNumber));
        const fee: FeeRecord = {
          ...data,
          id: generateId('fee'),
          refId: nextRefCode('FEE', state.fees.map((f) => f.refId)),
          invoiceNumber: invNum,
          createdAt: now,
          updatedAt: now,
          archived: false,
        };
        set((s) => ({
          fees: [fee, ...s.fees],
          activityLog: [
            createActivity(s, 'fee', fee.id, fee.invoiceNumber, 'Created fee invoice', `Created ${fee.status.toLowerCase()} invoice "${fee.phaseLabel}".`, fee.projectId),
            ...s.activityLog,
          ],
        }));
        return fee;
      },

      updateFee: (id, patch) =>
        set((s) => {
          const existing = s.fees.find((f) => f.id === id);
          if (!existing) return s;
          const merged = { ...existing, ...patch, updatedAt: new Date().toISOString() };
          merged.status = deriveInvoiceStatus(merged);
          return {
            fees: s.fees.map((f) => (f.id === id ? merged : f)),
            activityLog: [
              createActivity(s, 'fee', id, existing.invoiceNumber, 'Updated invoice', `Updated "${merged.phaseLabel}".`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      postFee: (id) =>
        set((s) => {
          const existing = s.fees.find((f) => f.id === id);
          if (!existing || existing.status !== 'Draft') return s;
          const updated: FeeRecord = { ...existing, status: 'Posted', updatedAt: new Date().toISOString() };
          updated.status = deriveInvoiceStatus(updated);
          return {
            fees: s.fees.map((f) => (f.id === id ? updated : f)),
            activityLog: [
              createActivity(s, 'fee', id, existing.invoiceNumber, 'Posted invoice', `Posted ${existing.invoiceNumber} to billing ledger.`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      voidFee: (id, reason) =>
        set((s) => {
          const existing = s.fees.find((f) => f.id === id);
          if (!existing || existing.status === 'Void') return s;
          const updated: FeeRecord = {
            ...existing,
            status: existing.payments.length > 0 ? 'Reversed' : 'Void',
            voidReason: reason,
            updatedAt: new Date().toISOString(),
          };
          return {
            fees: s.fees.map((f) => (f.id === id ? updated : f)),
            activityLog: [
              createActivity(s, 'fee', id, existing.invoiceNumber, `${updated.status} invoice`, `Reason: ${reason}`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      addFeePayment: (id, payment) =>
        set((s) => {
          const existing = s.fees.find((f) => f.id === id);
          if (!existing || existing.status === 'Void' || existing.status === 'Reversed') return s;
          const newPayment: PaymentEntry = { ...payment, id: generateId('pay') };
          const updated: FeeRecord = {
            ...existing,
            payments: [...existing.payments, newPayment],
            status: existing.status === 'Draft' ? 'Posted' : existing.status,
            updatedAt: new Date().toISOString(),
          };
          updated.status = deriveInvoiceStatus(updated);
          return {
            fees: s.fees.map((f) => (f.id === id ? updated : f)),
            activityLog: [
              createActivity(
                s,
                'fee',
                id,
                existing.invoiceNumber,
                newPayment.isRefund ? 'Recorded refund' : 'Recorded payment',
                `${newPayment.mode} ₹${newPayment.amount.toLocaleString('en-IN')} (${newPayment.reference || 'manual'}).`,
                existing.projectId
              ),
              ...s.activityLog,
            ],
          };
        }),

      addFeeExpense: (id, expense) =>
        set((s) => {
          const existing = s.fees.find((f) => f.id === id);
          if (!existing) return s;
          const updated: FeeRecord = {
            ...existing,
            expenses: [...existing.expenses, { ...expense, id: generateId('ex') }],
            updatedAt: new Date().toISOString(),
          };
          updated.status = deriveInvoiceStatus(updated);
          return {
            fees: s.fees.map((f) => (f.id === id ? updated : f)),
            activityLog: [
              createActivity(s, 'fee', id, existing.invoiceNumber, 'Added expense', `${expense.category}: ₹${expense.amount.toLocaleString('en-IN')}.`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      toggleArchiveFee: (id) =>
        set((s) => {
          const existing = s.fees.find((f) => f.id === id);
          if (!existing) return s;
          // Posted/paid invoices should remain archived only as non-destructive record
          const archived = !existing.archived;
          return {
            fees: s.fees.map((f) =>
              f.id === id ? { ...f, archived, updatedAt: new Date().toISOString() } : f
            ),
            activityLog: [
              createActivity(s, 'fee', id, existing.invoiceNumber, archived ? 'Archived fee record' : 'Restored fee record', `${existing.invoiceNumber}.`, existing.projectId),
              ...s.activityLog,
            ],
          };
        }),

      exportSnapshot: () => {
        const s = get();
        return {
          schemaVersion: SCHEMA_VERSION,
          lastSeededAt: s.lastSeededAt,
          activeUserId: s.activeUserId,
          activeRole: s.activeRole,
          activeBranchId: s.activeBranchId,
          branches: s.branches,
          staff: s.staff,
          clients: s.clients,
          projects: s.projects,
          drawings: s.drawings,
          deliverables: s.deliverables,
          approvals: s.approvals,
          siteVisits: s.siteVisits,
          fees: s.fees,
          activityLog: s.activityLog,
          notifications: s.notifications,
          settings: s.settings,
        };
      },

      importSnapshot: (raw) => {
        if (!raw || typeof raw !== 'object') {
          return { ok: false, error: 'Backup file is not a valid JSON object.' };
        }
        const candidate = raw as Partial<AppStateSnapshot>;
        if (candidate.schemaVersion !== SCHEMA_VERSION) {
          return {
            ok: false,
            error: `Unsupported schema version (${String(candidate.schemaVersion)}). Expected v${SCHEMA_VERSION}.`,
          };
        }
        const requiredArrays: (keyof AppStateSnapshot)[] = [
          'branches',
          'staff',
          'clients',
          'projects',
          'drawings',
          'deliverables',
          'approvals',
          'siteVisits',
          'fees',
          'activityLog',
        ];
        for (const key of requiredArrays) {
          if (!Array.isArray(candidate[key])) {
            return { ok: false, error: `Backup is missing valid array "${key}".` };
          }
        }
        if (!candidate.settings || typeof candidate.settings !== 'object') {
          return { ok: false, error: 'Backup is missing settings object.' };
        }
        set({ ...(candidate as AppStateSnapshot) });
        return { ok: true };
      },

      resetDemoData: () => {
        const fresh = createSeedData();
        set({ ...fresh, toasts: [] });
      },
    }),
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      partialize: (state) => {
        const { toasts: _toasts, ...persisted } = state;
        return persisted;
      },
    }
  )
);
