import type { ModuleKey, PermissionAction, UserRole } from '../types/models';

export const ROLE_LABELS: Record<UserRole, string> = {
  principal_architect: 'Principal Architect',
  designer: 'Designer',
  draftsperson: 'Draftsperson',
  project_coordinator: 'Project Coordinator',
  client_reviewer: 'Client Reviewer',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  principal_architect: 'Full demo access across projects, approvals, fees, reports and studio settings.',
  designer: 'Create and edit briefs, drawings, deliverables and site observations.',
  draftsperson: 'Maintain drawings, revisions, CAD references and deliverable progress.',
  project_coordinator: 'Schedule projects, manage deliverables, site visits, fees and reports.',
  client_reviewer: 'Read-only project/drawing access with approval decision & comment controls.',
};

type Matrix = Record<UserRole, Record<ModuleKey, PermissionAction[]>>;

const ALL: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'archive', 'export'];

export const PERMISSIONS_MATRIX: Matrix = {
  principal_architect: {
    dashboard: ['view', 'export'],
    projects: ALL,
    drawings: ALL,
    deliverables: ALL,
    approvals: ALL,
    site_visits: ALL,
    fees: ALL,
    reports: ['view', 'export'],
    settings: ['view', 'edit', 'export'],
  },
  designer: {
    dashboard: ['view'],
    projects: ['view', 'create', 'edit', 'export'],
    drawings: ['view', 'create', 'edit', 'export'],
    deliverables: ['view', 'create', 'edit', 'export'],
    approvals: ['view', 'create'],
    site_visits: ['view', 'create', 'edit'],
    fees: ['view'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
  draftsperson: {
    dashboard: ['view'],
    projects: ['view'],
    drawings: ['view', 'create', 'edit', 'export'],
    deliverables: ['view', 'edit'],
    approvals: ['view'],
    site_visits: ['view', 'create'],
    fees: [],
    reports: ['view'],
    settings: ['view'],
  },
  project_coordinator: {
    dashboard: ['view', 'export'],
    projects: ['view', 'create', 'edit', 'archive', 'export'],
    drawings: ['view', 'export'],
    deliverables: ['view', 'create', 'edit', 'archive', 'export'],
    approvals: ['view', 'create', 'edit', 'export'],
    site_visits: ['view', 'create', 'edit', 'archive', 'export'],
    fees: ['view', 'create', 'edit', 'approve', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
  client_reviewer: {
    dashboard: ['view'],
    projects: ['view'],
    drawings: ['view'],
    deliverables: ['view'],
    approvals: ['view', 'approve'],
    site_visits: ['view'],
    fees: ['view'],
    reports: [],
    settings: [],
  },
};

export function canPerform(
  role: UserRole,
  moduleKey: ModuleKey,
  action: PermissionAction
): boolean {
  const allowed = PERMISSIONS_MATRIX[role]?.[moduleKey] ?? [];
  return allowed.includes(action);
}
