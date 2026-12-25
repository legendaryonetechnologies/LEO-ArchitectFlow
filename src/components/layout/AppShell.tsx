import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  FolderKanban,
  HardHat,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  ReceiptIndianRupee,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { canPerform, ROLE_LABELS } from '../../lib/permissions';
import type { ModuleKey, UserRole } from '../../types/models';
import { cn, formatDateTimeIN } from '../../lib/utils';
import { Logo } from '../ui/Logo';
import { Avatar, Button, Modal, ToastContainer } from '../ui/Primitives';

interface NavGroup {
  label: string;
  items: {
    key: ModuleKey;
    label: string;
    to: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Studio Overview',
    items: [
      { key: 'dashboard', label: 'Dashboard', to: '/', icon: LayoutDashboard },
      { key: 'projects', label: 'Projects & Briefs', to: '/projects', icon: FolderKanban },
    ],
  },
  {
    label: 'Design & Delivery',
    items: [
      { key: 'drawings', label: 'Drawings & Revisions', to: '/drawings', icon: Layers },
      { key: 'deliverables', label: 'Design Deliverables', to: '/deliverables', icon: CheckSquare },
      { key: 'approvals', label: 'Client Approvals', to: '/approvals', icon: ClipboardCheck },
      { key: 'site_visits', label: 'Site Visits & Obs.', to: '/site-visits', icon: HardHat },
    ],
  },
  {
    label: 'Practice & Admin',
    items: [
      { key: 'fees', label: 'Fees & Expenses', to: '/fees', icon: ReceiptIndianRupee },
      { key: 'reports', label: 'Report Center', to: '/reports', icon: BarChart3 },
      { key: 'settings', label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '': 'Dashboard',
  projects: 'Projects & Briefs',
  drawings: 'Drawings & Revisions',
  deliverables: 'Design Deliverables',
  approvals: 'Client Approvals',
  'site-visits': 'Site Visits & Observations',
  fees: 'Fees & Expenses',
  reports: 'Report Center',
  settings: 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const {
    activeRole,
    activeUserId,
    activeBranchId,
    branches,
    staff,
    projects,
    drawings,
    deliverables,
    approvals,
    siteVisits,
    fees,
    notifications,
    settings,
    setActiveRole,
    setActiveBranch,
    toggleTheme,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAppStore();

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [settings.theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  const currentUser = staff.find((s) => s.id === activeUserId) ?? staff[0];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const segments = location.pathname.split('/').filter(Boolean);
  const primarySection = segments[0] ?? '';
  const breadcrumbLabel = ROUTE_TITLES[primarySection] ?? primarySection;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { type: string; ref: string; title: string; subtitle: string; to: string }[] = [];
    for (const p of projects) {
      if (`${p.refId} ${p.name} ${p.site} ${p.scope}`.toLowerCase().includes(q)) {
        results.push({ type: 'Project', ref: p.refId, title: p.name, subtitle: `${p.site} · ${p.stage}`, to: `/projects/${p.id}` });
      }
    }
    for (const d of drawings) {
      if (`${d.refId} ${d.drawingCode} ${d.title} ${d.revision}`.toLowerCase().includes(q)) {
        results.push({ type: 'Drawing', ref: `${d.drawingCode} ${d.revision}`, title: d.title, subtitle: `${d.type} · ${d.status}`, to: `/drawings/${d.id}` });
      }
    }
    for (const del of deliverables) {
      if (`${del.refId} ${del.title} ${del.stage}`.toLowerCase().includes(q)) {
        results.push({ type: 'Deliverable', ref: del.refId, title: del.title, subtitle: `${del.stage} · ${del.status}`, to: `/deliverables/${del.id}` });
      }
    }
    for (const a of approvals) {
      if (`${a.refId} ${a.reviewerName} ${a.comments} ${a.revision}`.toLowerCase().includes(q)) {
        results.push({ type: 'Approval', ref: a.refId, title: `${a.reviewerName} (${a.decision})`, subtitle: `Rev ${a.revision}`, to: `/approvals/${a.id}` });
      }
    }
    for (const sv of siteVisits) {
      if (`${sv.refId} ${sv.areaZone} ${sv.observation}`.toLowerCase().includes(q)) {
        results.push({ type: 'Site Visit', ref: sv.refId, title: sv.areaZone, subtitle: `${sv.priority} · ${sv.status}`, to: `/site-visits/${sv.id}` });
      }
    }
    for (const f of fees) {
      if (`${f.invoiceNumber} ${f.phaseLabel} ${f.status}`.toLowerCase().includes(q)) {
        results.push({ type: 'Invoice', ref: f.invoiceNumber, title: f.phaseLabel, subtitle: f.status, to: `/fees/${f.id}` });
      }
    }
    return results.slice(0, 14);
  }, [searchQuery, projects, drawings, deliverables, approvals, siteVisits, fees]);

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-sidebar-bg text-sidebar-ink">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-3">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <Logo size="sm" />
          {(!collapsed || isMobile) && (
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-semibold tracking-tight text-sidebar-ink">
                LEO ArchitectFlow
              </div>
              <div className="truncate text-[10px] text-sidebar-muted">
                Studio OS · Demo
              </div>
            </div>
          )}
        </Link>
        {isMobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-ink"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded p-1 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-ink lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) =>
            canPerform(activeRole, item.key, 'view')
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              {(!collapsed || isMobile) && (
                <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-muted/80">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded px-2.5 py-2 text-[13px] font-medium transition-colors',
                          isActive
                            ? 'bg-sidebar-active text-white'
                            : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-ink',
                          collapsed && !isMobile && 'justify-center px-2'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Subtle attribution footer */}
      <div className="border-t border-sidebar-border px-3 py-3">
        {!collapsed || isMobile ? (
          <div className="space-y-1 text-[10px] text-sidebar-muted">
            <div className="flex items-center justify-between">
              <span className="font-medium text-sidebar-ink/90">Powered by Legendary One</span>
            </div>
            <p className="leading-snug text-sidebar-muted/80">
              {settings.tagline}
            </p>
          </div>
        ) : (
          <div className="flex justify-center" title="Powered by Legendary One">
            <span className="font-mono text-[10px] font-semibold text-sidebar-muted">L1</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'no-print hidden shrink-0 border-r border-sidebar-border transition-[width] duration-200 lg:block',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-sidebar-border">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="no-print flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>

            {/* Breadcrumbs */}
            <div className="flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
              <Link to="/" className="hidden hover:text-ink sm:inline">
                Studio
              </Link>
              {primarySection && (
                <>
                  <ChevronRight className="hidden h-3.5 w-3.5 sm:inline" />
                  <Link
                    to={`/${primarySection}`}
                    className={cn(
                      'truncate font-medium',
                      segments.length === 1 ? 'text-ink' : 'hover:text-ink'
                    )}
                  >
                    {breadcrumbLabel}
                  </Link>
                </>
              )}
              {segments.length > 1 && (
                <>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className="truncate font-mono text-[11px] text-ink">
                    Record Detail
                  </span>
                </>
              )}
              {!primarySection && (
                <span className="font-medium text-ink sm:hidden">Dashboard</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Global Search Trigger */}
            <button
              onClick={() => setSearchOpen(true)}
              className="flex h-8 items-center gap-2 rounded border border-line bg-surface-elevated px-2.5 text-xs text-ink-muted transition-colors hover:border-line-strong hover:text-ink sm:w-52 md:w-64"
              aria-label="Search studio records"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden flex-1 text-left sm:inline truncate">Search projects, drawings...</span>
              <kbd className="hidden rounded border border-line bg-surface px-1 font-mono text-[10px] sm:inline">
                Ctrl K
              </kbd>
            </button>

            {/* Branch Filter */}
            <div className="hidden items-center gap-1 xl:flex">
              <Building2 className="h-3.5 w-3.5 text-ink-muted" />
              <select
                value={activeBranchId}
                onChange={(e) => setActiveBranch(e.target.value)}
                aria-label="Filter studio branch"
                className="h-8 rounded border border-line bg-surface-elevated px-2 text-xs text-ink focus:border-sage focus:outline-none"
              >
                <option value="all">All Studios</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Theme Toggle */}
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            {/* Notifications */}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-sage" />
                )}
              </Button>

              {notifOpen && (
                <div className="absolute right-0 top-10 z-40 w-80 max-w-[90vw] rounded-md border border-line bg-surface shadow-modal">
                  <div className="flex items-center justify-between border-b border-line px-3 py-2">
                    <span className="text-xs font-semibold">Notifications ({unreadCount})</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllNotificationsRead}
                        className="text-[11px] text-sage-text hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-line">
                    {notifications.length === 0 ? (
                      <div className="px-3 py-6 text-center text-xs text-ink-muted">
                        No studio alerts right now.
                      </div>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(n.linkTo);
                          }}
                          className={cn(
                            'block w-full px-3 py-2.5 text-left transition-colors hover:bg-surface-alt',
                            !n.read && 'bg-sage-soft/40'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-ink">{n.title}</span>
                            {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-sage shrink-0" />}
                          </div>
                          <p className="mt-0.5 text-[11px] text-ink-muted">{n.message}</p>
                          <p className="mt-1 text-[10px] text-ink-muted">{formatDateTimeIN(n.timestamp)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile & Demo Role Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded border border-transparent px-1.5 py-1 hover:border-line hover:bg-surface-alt"
                aria-label="User profile and role switcher"
              >
                <Avatar
                  initials={currentUser?.initials ?? 'SI'}
                  color={currentUser?.avatarColor}
                  size="sm"
                />
                <div className="hidden text-left leading-tight md:block">
                  <div className="max-w-[130px] truncate text-xs font-medium text-ink">
                    {currentUser?.name ?? 'Demo User'}
                  </div>
                  <div className="text-[10px] text-ink-muted">{ROLE_LABELS[activeRole]}</div>
                </div>
                <ChevronDown className="hidden h-3.5 w-3.5 text-ink-muted md:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-10 z-40 w-64 rounded-md border border-line bg-surface p-2 shadow-modal">
                  <div className="border-b border-line px-2 pb-2 mb-2">
                    <p className="text-xs font-semibold text-ink">{currentUser?.name}</p>
                    <p className="text-[11px] text-ink-muted">{currentUser?.email}</p>
                    <p className="mt-1 text-[10px] text-amber-700 dark:text-amber-400">
                      Frontend demo role switch (not production security)
                    </p>
                  </div>
                  <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Switch Demo Role
                  </div>
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                    <button
                      key={role}
                      onClick={() => {
                        setActiveRole(role);
                        setProfileOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between rounded px-2 py-1.5 text-xs transition-colors',
                        activeRole === role
                          ? 'bg-sage-soft font-medium text-sage-text'
                          : 'text-ink-secondary hover:bg-surface-alt hover:text-ink'
                      )}
                    >
                      <span>{ROLE_LABELS[role]}</span>
                      {activeRole === role && <span className="h-1.5 w-1.5 rounded-full bg-sage" />}
                    </button>
                  ))}
                  <div className="mt-2 border-t border-line pt-2">
                    <Link
                      to="/settings"
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs text-ink-secondary hover:bg-surface-alt hover:text-ink"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      Studio Settings
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Subtle Demo Disclaimer Strip */}
        {settings.showDisclaimerBanner && (
          <div className="no-print flex items-center justify-between border-b border-line bg-surface-alt/70 px-4 py-1 text-[11px] text-ink-secondary">
            <div className="flex items-center gap-1.5 truncate">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-sage" />
              <span className="truncate">
                Frontend-only commercial demo using local browser storage. Records are fictional and not structural/compliance certification.
              </span>
            </div>
            <span className="hidden shrink-0 font-mono text-[10px] text-ink-muted sm:inline">
              Role: {ROLE_LABELS[activeRole]}
            </span>
          </div>
        )}

        {/* Main Workspace Scroll Area */}
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 arch-grid">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search Studio Records"
        subtitle="Find projects, drawings, revisions, deliverables, approvals, site visits and invoices."
        maxWidth="max-w-xl"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type reference ID, project name, drawing code..."
              className="h-9 w-full rounded border border-line-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-sage focus:outline-none focus:ring-1 focus:ring-sage"
            />
          </div>

          {!searchQuery.trim() ? (
            <div className="py-6 text-center text-xs text-ink-muted">
              Try searching <span className="font-mono text-ink">Kaveri</span>,{' '}
              <span className="font-mono text-ink">A-101</span>, or{' '}
              <span className="font-mono text-ink">INV-26</span>.
            </div>
          ) : searchResults.length === 0 ? (
            <div className="py-6 text-center text-xs text-ink-muted">
              No records matched "{searchQuery}".
            </div>
          ) : (
            <div className="divide-y divide-line rounded border border-line">
              {searchResults.map((r, i) => (
                <button
                  key={`${r.type}-${r.ref}-${i}`}
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                    navigate(r.to);
                  }}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-surface-alt"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-surface-alt px-1.5 py-0.5 text-[10px] font-medium text-ink-secondary">
                        {r.type}
                      </span>
                      <span className="font-mono text-[11px] font-medium text-sage-text">
                        {r.ref}
                      </span>
                      <span className="truncate text-xs font-medium text-ink">{r.title}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted">{r.subtitle}</p>
                  </div>
                  <FileText className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <ToastContainer />
    </div>
  );
}
