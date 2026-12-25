export type UserRole =
  | 'principal_architect'
  | 'designer'
  | 'draftsperson'
  | 'project_coordinator'
  | 'client_reviewer';

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve' | 'archive' | 'export';

export type ModuleKey =
  | 'dashboard'
  | 'projects'
  | 'drawings'
  | 'deliverables'
  | 'approvals'
  | 'site_visits'
  | 'fees'
  | 'reports'
  | 'settings';

export type ProjectStage =
  | 'Brief & Discovery'
  | 'Concept Design'
  | 'Schematic Design'
  | 'Design Development'
  | 'Construction Docs'
  | 'Site Administration'
  | 'Completed'
  | 'On Hold';

export type DrawingType =
  | 'Architectural Plan'
  | 'Elevation'
  | 'Section'
  | 'Detail Sheet'
  | 'Reflected Ceiling Plan'
  | 'Site Layout'
  | '3D Perspective'
  | 'Schedule';

export type DrawingStatus =
  | 'Draft'
  | 'Internal Review'
  | 'Issued for Approval'
  | 'Approved'
  | 'Revision Required'
  | 'Superseded';

export type DeliverableStage =
  | 'Concept'
  | 'Schematic'
  | 'Design Development'
  | 'Documentation';

export type DeliverableStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Ready for Review'
  | 'Changes Requested'
  | 'Approved';

export type ApprovalDecision =
  | 'Pending'
  | 'Approved'
  | 'Revise & Resubmit'
  | 'On Hold'
  | 'Rejected';

export type SiteVisitPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type SiteVisitStatus = 'Scheduled' | 'Open' | 'In Follow-up' | 'Resolved' | 'Archived';

export type InvoiceStatus = 'Draft' | 'Posted' | 'Partially Paid' | 'Paid' | 'Void' | 'Reversed';

export type ActivityEntityType =
  | 'project'
  | 'drawing'
  | 'deliverable'
  | 'approval'
  | 'site_visit'
  | 'fee'
  | 'client'
  | 'staff'
  | 'settings'
  | 'system';

export interface BaseRecord {
  id: string;
  refId: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: UserRole;
  title: string;
  email: string;
  phone: string;
  branchId: string;
  weeklyCapacityHours: number;
  active: boolean;
  initials: string;
  avatarColor: string;
}

export interface Client {
  id: string;
  refId: string;
  name: string;
  organization: string;
  city: string;
  phone: string;
  email: string;
  notes: string;
  createdAt: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  stage: ProjectStage;
  dueDate: string;
  completed: boolean;
  completedAt?: string;
}

export interface ProjectRecord extends BaseRecord {
  name: string;
  clientId: string;
  site: string;
  branchId: string;
  scope: string;
  areaSqFt: number;
  areaUnit: 'sq.ft' | 'sq.m';
  budgetMin: number;
  budgetMax: number;
  startDate: string;
  targetEndDate: string;
  assignedTeamIds: string[];
  leadArchitectId: string;
  stage: ProjectStage;
  status: 'Active' | 'On Hold' | 'Completed' | 'Archived';
  briefNotes: string;
  milestones: ProjectMilestone[];
}

export interface DrawingRevisionEntry {
  revision: string;
  issueDate: string;
  authorId: string;
  summary: string;
  status: DrawingStatus;
  fileName: string;
  fileSizeKb?: number;
  previewDataUrl?: string;
}

export interface DrawingRecord extends BaseRecord {
  projectId: string;
  deliverableId?: string;
  drawingCode: string;
  title: string;
  type: DrawingType;
  revision: string;
  fileNote: string;
  fileName: string;
  fileSizeKb?: number;
  previewDataUrl?: string;
  scale: string;
  sheetSize: 'A0' | 'A1' | 'A2' | 'A3' | 'A4';
  issueDate: string;
  authorId: string;
  status: DrawingStatus;
  revisionHistory: DrawingRevisionEntry[];
}

export interface DeliverableRecord extends BaseRecord {
  projectId: string;
  stage: DeliverableStage;
  title: string;
  description: string;
  ownerId: string;
  dueDate: string;
  dependencyIds: string[];
  progress: number; // 0-100
  estimatedHours: number;
  status: DeliverableStatus;
  linkedDrawingIds: string[];
}

export interface ApprovalSnapshot {
  deliverableTitle: string;
  projectName: string;
  stage: DeliverableStage;
  drawingCode?: string;
  revision: string;
  capturedAt: string;
  reviewerName: string;
  decision: ApprovalDecision;
  comments: string;
}

export interface ApprovalRecord extends BaseRecord {
  projectId: string;
  deliverableId: string;
  drawingId?: string;
  revision: string;
  reviewerId: string;
  reviewerName: string;
  reviewerType: 'Client' | 'Principal Architect' | 'Internal Lead';
  decision: ApprovalDecision;
  comments: string;
  decisionDate: string;
  requestedDate: string;
  snapshot?: ApprovalSnapshot;
}

export interface SiteVisitRecord extends BaseRecord {
  projectId: string;
  visitDate: string;
  staffId: string;
  observation: string;
  imageNote: string;
  imagePreviewUrl?: string;
  areaZone: string;
  priority: SiteVisitPriority;
  followUpAction: string;
  followUpAssigneeId?: string;
  followUpDueDate?: string;
  status: SiteVisitStatus;
  weatherNote?: string;
}

export interface FeeLineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
  discountPercent: number;
}

export interface ExpenseItem {
  id: string;
  description: string;
  category: 'Travel' | 'Plotting & Prints' | '3D Render' | 'Survey Support' | 'Misc';
  amount: number;
  date: string;
  billable: boolean;
}

export interface PaymentEntry {
  id: string;
  date: string;
  amount: number;
  mode: 'NEFT/RTGS' | 'UPI' | 'Cheque' | 'Cash' | 'Adjustment';
  reference: string;
  note: string;
  isRefund?: boolean;
}

export interface FeeRecord extends BaseRecord {
  projectId: string;
  phaseLabel: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  taxPercent: number;
  lineItems: FeeLineItem[];
  expenses: ExpenseItem[];
  payments: PaymentEntry[];
  status: InvoiceStatus;
  notes: string;
  voidReason?: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  entityType: ActivityEntityType;
  entityId: string;
  entityRef: string;
  action: string;
  details: string;
  projectId?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  severity: 'info' | 'warning' | 'success';
  linkTo: string;
}

export interface RefFormatSettings {
  projectPrefix: string;
  drawingPrefix: string;
  deliverablePrefix: string;
  approvalPrefix: string;
  siteVisitPrefix: string;
  invoicePrefix: string;
}

export interface BusinessSettings {
  studioName: string;
  legalName: string;
  tagline: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  gstinDemo: string;
  defaultTaxPercent: number;
  currencySymbol: string;
  dateFormat: 'DD/MM/YYYY' | 'DD MMM YYYY' | 'YYYY-MM-DD';
  operatingHours: string;
  weeklyOff: string;
  holidays: string[];
  theme: 'light' | 'dark';
  compactDensity: boolean;
  showDisclaimerBanner: boolean;
  notificationsEnabled: boolean;
  refFormats: RefFormatSettings;
}

export interface AppStateSnapshot {
  schemaVersion: number;
  lastSeededAt: string;
  activeUserId: string;
  activeRole: UserRole;
  activeBranchId: string; // 'all' or Branch.id
  branches: Branch[];
  staff: StaffMember[];
  clients: Client[];
  projects: ProjectRecord[];
  drawings: DrawingRecord[];
  deliverables: DeliverableRecord[];
  approvals: ApprovalRecord[];
  siteVisits: SiteVisitRecord[];
  fees: FeeRecord[];
  activityLog: ActivityLogEntry[];
  notifications: NotificationItem[];
  settings: BusinessSettings;
}
