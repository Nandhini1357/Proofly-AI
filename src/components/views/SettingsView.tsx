import { useState, type FormEvent } from 'react';
import { Database, Moon, Save, Sun, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.ts';
import type { UserProfile } from '../../types/proofly.ts';
import { useToast } from '../Toast.tsx';

interface SettingsViewProps {
  user: UserProfile;
  darkMode: boolean;
  hasDemoData: boolean;
  onToggleTheme: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onRefreshAll: () => Promise<void>;
  onAccountDeleted: () => void;
}

export function SettingsView({
  user,
  darkMode,
  hasDemoData,
  onToggleTheme,
  onUserUpdated,
  onRefreshAll,
  onAccountDeleted,
}: SettingsViewProps) {
  const { toast } = useToast();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [phone, setPhone] = useState(user.phone || '');
  const [location, setLocation] = useState(user.location || '');
  const [currency, setCurrency] = useState(user.currency || 'USD');
  const [saving, setSaving] = useState(false);

  const [demoBusy, setDemoBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { user: updated } = await api.updateProfile({
        displayName,
        phone,
        location,
        currency,
      });
      onUserUpdated(updated);
      toast('Profile settings saved.', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDemoToggle = async () => {
    setDemoBusy(true);
    try {
      if (hasDemoData) {
        const res = await api.clearDemo();
        toast(`Cleared ${res.removed} demonstration product(s).`, 'info');
      } else {
        await api.seedDemo();
        toast('Loaded clearly labeled demonstration portfolio.', 'success');
      }
      await onRefreshAll();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Demo data operation failed.', 'error');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (deleteConfirm.trim() !== 'DELETE') {
      toast('Type DELETE in uppercase to confirm permanent account removal.', 'error');
      return;
    }
    setDeletingAccount(true);
    try {
      await api.deleteAccount();
      toast('Your Proofly account and all stored records have been permanently deleted.', 'info');
      onAccountDeleted();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Account deletion failed.', 'error');
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B172A] dark:text-white">
          Account &amp; Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your personal profile, display currency, appearance, and data privacy controls.
        </p>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
          Profile Information
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Email Address ({user.authProvider === 'google' ? 'Google Sign-In' : 'Email Account'})
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-sm text-slate-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Phone (Optional — used in warranty claims)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 555-0192"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              City / Region (For E-Waste Guidance)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Bengaluru, India"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Display Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B172A] dark:text-white"
            >
              <option value="USD">USD ($)</option>
              <option value="INR">INR (₹)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="CAD">CAD ($)</option>
              <option value="AUD">AUD ($)</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </form>

      {/* Appearance & Demonstration Data */}
      <div className="p-6 rounded-xl bg-white dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">Appearance</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between light and dark workspace themes.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-[#0B172A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </button>
        </div>

        <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0B172A] dark:text-white">
              Demonstration Portfolio
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Load or clear clearly labeled sample products to explore dashboards and AI tools.
            </p>
          </div>
          <button
            type="button"
            disabled={demoBusy}
            onClick={handleDemoToggle}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-[#0B172A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Database className="w-4 h-4" />
            <span>
              {demoBusy
                ? 'Updating...'
                : hasDemoData
                  ? 'Clear Demo Data'
                  : 'Load Demo Portfolio'}
            </span>
          </button>
        </div>
      </div>

      {/* Danger Zone: Account & Data Deletion */}
      <form
        onSubmit={handleDeleteAccount}
        className="p-6 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-rose-800 dark:text-rose-300">
            Delete Account &amp; All Stored Data
          </h2>
          <p className="mt-1 text-xs text-rose-700 dark:text-rose-300/90 leading-relaxed">
            Permanently removes your Proofly profile, all registered products, private uploaded
            invoices, repair logs, and maintenance schedules from the database. This action cannot
            be undone.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="text"
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder='Type "DELETE" to confirm'
            className="px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-950 text-sm text-[#0B172A] dark:text-white"
          />
          <button
            type="submit"
            disabled={deletingAccount || deleteConfirm.trim() !== 'DELETE'}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4" />
            <span>{deletingAccount ? 'Deleting...' : 'Permanently Delete Account'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
