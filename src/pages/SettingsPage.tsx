import React, { useState } from 'react';
import {
  Database,
  Download,
  RotateCcw,
  Shield,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { PERMISSIONS_MATRIX, ROLE_DESCRIPTIONS, ROLE_LABELS } from '../lib/permissions';
import { exportJsonBackup } from '../lib/export';
import { formatDateTimeIN } from '../lib/utils';
import type { ModuleKey, UserRole } from '../types/models';
import {
  Button,
  Card,
  ConfirmDialog,
  FormField,
  Input,
  PageHeader,
  Select,
} from '../components/ui/Primitives';

const MODULE_LIST: ModuleKey[] = [
  'dashboard',
  'projects',
  'drawings',
  'deliverables',
  'approvals',
  'site_visits',
  'fees',
  'reports',
  'settings',
];

export function SettingsPage() {
  const {
    settings,
    branches,
    staff,
    activityLog,
    activeRole,
    setActiveRole,
    updateSettings,
    exportSnapshot,
    importSnapshot,
    resetDemoData,
    pushToast,
  } = useAppStore();

  const [tab, setTab] = useState<'profile' | 'roles' | 'policies' | 'data' | 'activity'>('profile');
  const [profileForm, setProfileForm] = useState({ ...settings });
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const saveProfile = () => {
    updateSettings({
      studioName: profileForm.studioName,
      legalName: profileForm.legalName,
      tagline: profileForm.tagline,
      email: profileForm.email,
      phone: profileForm.phone,
      address: profileForm.address,
      gstinDemo: profileForm.gstinDemo,
      defaultTaxPercent: Number(profileForm.defaultTaxPercent) || 0,
      dateFormat: profileForm.dateFormat,
      operatingHours: profileForm.operatingHours,
      weeklyOff: profileForm.weeklyOff,
      theme: profileForm.theme,
      showDisclaimerBanner: profileForm.showDisclaimerBanner,
      refFormats: profileForm.refFormats,
    });
    pushToast({ title: 'Settings saved', description: 'Studio profile and print metadata updated.', variant: 'success' });
  };

  const handleRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = importSnapshot(parsed);
        if (res.ok) {
          pushToast({ title: 'Backup restored', description: 'All local studio records updated.', variant: 'success' });
        } else {
          pushToast({ title: 'Restore failed', description: res.error, variant: 'error' });
        }
      } catch {
        pushToast({ title: 'Invalid JSON', description: 'Selected file could not be parsed.', variant: 'error' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div>
      <PageHeader
        title="Studio Settings"
        subtitle="Configure studio profile, simulated role permissions, policies, JSON backups and demo reset."
      />

      <div className="mb-4 flex flex-wrap gap-1 border-b border-line">
        {[
          { key: 'profile', label: 'Studio Profile & Print' },
          { key: 'roles', label: 'Users & Role Matrix' },
          { key: 'policies', label: 'Formats, Tax & Hours' },
          { key: 'data', label: 'Backup, Restore & Reset' },
          { key: 'activity', label: `Activity History (${activityLog.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
              tab === t.key ? 'border-sage text-sage-text' : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="p-4 space-y-3 lg:col-span-2">
            <h3 className="text-sm font-semibold text-ink">Business Profile (used in printouts)</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Product / Studio Name">
                <Input value={profileForm.studioName} onChange={(e) => setProfileForm({ ...profileForm, studioName: e.target.value })} />
              </FormField>
              <FormField label="Legal Entity Name">
                <Input value={profileForm.legalName} onChange={(e) => setProfileForm({ ...profileForm, legalName: e.target.value })} />
              </FormField>
              <FormField label="Email">
                <Input value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} />
              </FormField>
              <FormField label="Phone">
                <Input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Address">
                  <Input value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} />
                </FormField>
              </div>
              <FormField label="GSTIN (Demo Label)">
                <Input value={profileForm.gstinDemo} onChange={(e) => setProfileForm({ ...profileForm, gstinDemo: e.target.value })} />
              </FormField>
              <FormField label="Theme Preference">
                <Select value={profileForm.theme} onChange={(e) => setProfileForm({ ...profileForm, theme: e.target.value as 'light' | 'dark' })}>
                  <option value="light">Warm Light (Default)</option>
                  <option value="dark">Charcoal Dark</option>
                </Select>
              </FormField>
            </div>
            <label className="flex items-center gap-2 text-xs text-ink-secondary pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={profileForm.showDisclaimerBanner}
                onChange={(e) => setProfileForm({ ...profileForm, showDisclaimerBanner: e.target.checked })}
              />
              Show frontend-only demo disclaimer strip in app header
            </label>
            <div className="pt-2">
              <Button variant="primary" size="sm" onClick={saveProfile}>Save Studio Settings</Button>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-ink">Studio Branches ({branches.length})</h3>
            <div className="space-y-2.5 text-xs">
              {branches.map((b) => (
                <div key={b.id} className="rounded border border-line bg-surface-elevated p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink">{b.name}</span>
                    <span className="font-mono text-[10px] text-sage-text">{b.code}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-muted">{b.address}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-ink-secondary">{b.phone}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                  <Shield className="h-4 w-4 text-sage" /> Simulated Role-Based Permissions Matrix
                </h3>
                <p className="text-[11px] text-amber-700 dark:text-amber-400">
                  Frontend demo access controls only — not production-grade authentication or security.
                </p>
              </div>
              <Select
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value as UserRole)}
                className="h-8 w-52 text-xs"
              >
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                  <option key={r} value={r}>Active Role: {ROLE_LABELS[r]}</option>
                ))}
              </Select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-surface-elevated text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="px-3 py-2">Module</th>
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                      <th key={r} className="px-3 py-2">{ROLE_LABELS[r]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {MODULE_LIST.map((mod) => (
                    <tr key={mod}>
                      <td className="px-3 py-2 font-medium capitalize text-ink">{mod.replace('_', ' ')}</td>
                      {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                        <td key={r} className="px-3 py-2 font-mono text-[10px] text-ink-secondary">
                          {PERMISSIONS_MATRIX[r][mod].length > 0
                            ? PERMISSIONS_MATRIX[r][mod].join(', ')
                            : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-ink">Studio Team ({staff.length})</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {staff.map((s) => (
                <div key={s.id} className="rounded border border-line p-3">
                  <p className="font-semibold text-ink">{s.name}</p>
                  <p className="text-ink-muted">{s.title} · {s.weeklyCapacityHours} hrs/wk</p>
                  <p className="mt-1 text-[11px] text-ink-secondary">{ROLE_DESCRIPTIONS[s.role]}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'policies' && (
        <Card className="p-4 space-y-4 max-w-2xl">
          <h3 className="text-sm font-semibold text-ink">Reference Formats, Tax & Operating Hours</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <FormField label="Project Prefix">
              <Input value={profileForm.refFormats.projectPrefix} onChange={(e) => setProfileForm({ ...profileForm, refFormats: { ...profileForm.refFormats, projectPrefix: e.target.value.toUpperCase() } })} />
            </FormField>
            <FormField label="Drawing Prefix">
              <Input value={profileForm.refFormats.drawingPrefix} onChange={(e) => setProfileForm({ ...profileForm, refFormats: { ...profileForm.refFormats, drawingPrefix: e.target.value.toUpperCase() } })} />
            </FormField>
            <FormField label="Deliverable Prefix">
              <Input value={profileForm.refFormats.deliverablePrefix} onChange={(e) => setProfileForm({ ...profileForm, refFormats: { ...profileForm.refFormats, deliverablePrefix: e.target.value.toUpperCase() } })} />
            </FormField>
            <FormField label="Approval Prefix">
              <Input value={profileForm.refFormats.approvalPrefix} onChange={(e) => setProfileForm({ ...profileForm, refFormats: { ...profileForm.refFormats, approvalPrefix: e.target.value.toUpperCase() } })} />
            </FormField>
            <FormField label="Site Visit Prefix">
              <Input value={profileForm.refFormats.siteVisitPrefix} onChange={(e) => setProfileForm({ ...profileForm, refFormats: { ...profileForm.refFormats, siteVisitPrefix: e.target.value.toUpperCase() } })} />
            </FormField>
            <FormField label="Invoice Prefix">
              <Input value={profileForm.refFormats.invoicePrefix} onChange={(e) => setProfileForm({ ...profileForm, refFormats: { ...profileForm.refFormats, invoicePrefix: e.target.value.toUpperCase() } })} />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Default Demo Tax (%)">
              <Input type="number" min="0" max="100" value={profileForm.defaultTaxPercent} onChange={(e) => setProfileForm({ ...profileForm, defaultTaxPercent: Number(e.target.value) })} />
            </FormField>
            <FormField label="Date Display Format">
              <Select value={profileForm.dateFormat} onChange={(e) => setProfileForm({ ...profileForm, dateFormat: e.target.value as typeof profileForm.dateFormat })}>
                <option value="DD MMM YYYY">25 Dec 2026</option>
                <option value="DD/MM/YYYY">25/12/2026</option>
                <option value="YYYY-MM-DD">2026-12-25</option>
              </Select>
            </FormField>
            <FormField label="Operating Hours">
              <Input value={profileForm.operatingHours} onChange={(e) => setProfileForm({ ...profileForm, operatingHours: e.target.value })} />
            </FormField>
            <FormField label="Weekly Off">
              <Input value={profileForm.weeklyOff} onChange={(e) => setProfileForm({ ...profileForm, weeklyOff: e.target.value })} />
            </FormField>
          </div>
          <Button variant="primary" size="sm" onClick={saveProfile}>Save Policies</Button>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-sage" />
              <h3 className="text-sm font-semibold text-ink">Export JSON Backup</h3>
            </div>
            <p className="text-xs text-ink-muted">Download a complete snapshot of all studio records, settings and activity history.</p>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                exportJsonBackup('leo-architectflow-backup.json', exportSnapshot());
                pushToast({ title: 'Backup downloaded', variant: 'success' });
              }}
            >
              <Download className="h-3.5 w-3.5" /> Download Backup
            </Button>
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-sage" />
              <h3 className="text-sm font-semibold text-ink">Restore JSON Backup</h3>
            </div>
            <p className="text-xs text-ink-muted">Validates schema version and required entity tables before restoring locally.</p>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium hover:bg-surface-alt">
              <Upload className="h-3.5 w-3.5" /> Choose Backup JSON
              <input type="file" accept="application/json" className="sr-only" onChange={handleRestore} />
            </label>
          </Card>

          <Card className="p-4 space-y-3 border-red-200 dark:border-red-900">
            <div className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-red-600" />
              <h3 className="text-sm font-semibold text-ink">Reset Demo Data</h3>
            </div>
            <p className="text-xs text-ink-muted">Clears local changes and restores the original realistic Tamil Nadu studio seed dataset.</p>
            <Button variant="danger" size="sm" onClick={() => setResetConfirmOpen(true)}>
              Reset to Initial Seed
            </Button>
          </Card>
        </div>
      )}

      {tab === 'activity' && (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line max-h-[500px] overflow-y-auto">
            {activityLog.map((act) => (
              <div key={act.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold text-ink">{act.action}</span>
                  <span className="ml-2 font-mono text-[11px] text-sage-text">{act.entityRef}</span>
                  <p className="mt-0.5 text-ink-secondary">{act.details}</p>
                </div>
                <div className="text-right text-[11px] text-ink-muted">
                  <p>{act.actorName}</p>
                  <p className="font-mono">{formatDateTimeIN(act.timestamp)}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset Demo Data?"
        description="This will replace all records stored in your browser with the initial fictional seed data for LEO ArchitectFlow."
        confirmLabel="Yes, Reset Demo Data"
        danger
        onConfirm={() => {
          resetDemoData();
          pushToast({ title: 'Demo data reset', description: 'Restored initial realistic studio seed.', variant: 'info' });
        }}
        onClose={() => setResetConfirmOpen(false)}
      />
    </div>
  );
}
