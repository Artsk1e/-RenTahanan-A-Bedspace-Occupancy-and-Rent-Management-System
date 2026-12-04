import React, { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ViewModeToggle } from '../components/ViewModeToggle';
import { UserRole } from '../types/dorm';

interface TenantPreferences {
  rentDueReminders: boolean;
  paymentReceipts: boolean;
}

const DEFAULT_PREFS: TenantPreferences = {
  rentDueReminders: true,
  paymentReceipts: true,
};

function getStorageKey(userId?: string): string {
  return `rentahanan_tenant_prefs_v2_${userId ?? 'default'}`;
}

function loadTenantPrefs(userId?: string): TenantPreferences {
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<TenantPreferences>;
    return {
      rentDueReminders:
        typeof parsed.rentDueReminders === 'boolean'
          ? parsed.rentDueReminders
          : DEFAULT_PREFS.rentDueReminders,
      paymentReceipts:
        typeof parsed.paymentReceipts === 'boolean'
          ? parsed.paymentReceipts
          : DEFAULT_PREFS.paymentReceipts,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const TenantSettingsView: React.FC = () => {
  const { currentUser, users, tenants, beds, logout } = useApp();

  const [prefs, setPrefs] = useState<TenantPreferences>(() =>
    loadTenantPrefs(currentUser?.id)
  );

  useEffect(() => {
    setPrefs(loadTenantPrefs(currentUser?.id));
  }, [currentUser?.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem(getStorageKey(currentUser?.id), JSON.stringify(prefs));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [prefs, currentUser?.id]);

  const tenant = tenants.find((t) => t.user_id === currentUser?.id);
  const bed = tenant?.bed_id ? beds.find((b) => b.id === tenant.bed_id) : null;
  const caretaker = users.find((u) => u.role === UserRole.CARETAKER);
  const owner = users.find((u) => u.role === UserRole.OWNER);

  const fullName = tenant
    ? `${tenant.first_name} ${tenant.last_name}`
    : `${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim();

  const togglePref = (key: keyof TenantPreferences) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-4 pb-24 @4xl:pb-6">
      <div className="mt-5">
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          Settings
        </h1>
      </div>

      {/* Compact Account Header Card */}
      <section className="rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs">
        <p className="text-[16px] font-semibold leading-snug text-[#1C1917]">{fullName}</p>
        <p className="tabular-nums mt-0.5 truncate text-[12.5px] font-normal text-[#57534E]">
          Tenant · {bed ? `Bed ${bed.bed_code}` : 'Unassigned Bed'} · Evelyn&apos;s Lady&apos;s Dormitory
        </p>
      </section>

      {/* Dorm Contacts */}
      <section className="rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1C1917]">
          Dorm Contacts
        </h2>
        <dl className="mt-3 space-y-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-[13px] font-normal text-[#57534E]">Caretaker</dt>
            <dd className="tabular-nums text-right text-[13px] font-semibold text-[#1C1917]">
              {caretaker
                ? `${caretaker.first_name} ${caretaker.last_name} · ${caretaker.contact_number}`
                : 'Rosa Mendoza · 0918-442-8890'}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-[13px] font-normal text-[#57534E]">Owner</dt>
            <dd className="tabular-nums text-right text-[13px] font-semibold text-[#1C1917]">
              {owner
                ? `${owner.first_name} ${owner.last_name} · ${owner.contact_number}`
                : 'Evelyn Soriano · 0917-800-1001'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Notifications */}
      <section className="rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1C1917]">
          Notifications
        </h2>
        <div className="mt-2 divide-y divide-[#1C1917]/[0.06]">
          {(
            [
              { key: 'rentDueReminders', label: 'Rent Due Reminders' },
              { key: 'paymentReceipts', label: 'Payment Receipts' },
            ] as const
          ).map((item) => {
            const enabled = prefs[item.key];
            return (
              <div
                key={item.key}
                className="flex min-h-[48px] items-center justify-between gap-3 py-2 first:pt-1 last:pb-0"
              >
                <span className="text-[14px] font-medium text-[#1C1917]">
                  {item.label}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.label}
                  onClick={() => togglePref(item.key)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    enabled ? 'bg-[#1C1917]' : 'bg-[#E7E5E4]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Display Mode */}
      <section className="rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1C1917]">
          Display
        </h2>
        <p className="mt-0.5 text-[12.5px] font-normal text-[#57534E]">
          Choose how the app fills your screen
        </p>
        <div className="mt-3">
          <ViewModeToggle />
        </div>
      </section>

      {/* Full-Width Sign Out Button */}
      <button
        type="button"
        onClick={logout}
        className="flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#B91C1C] active:scale-[0.98]"
      >
        <LogOut className="h-4 w-4 shrink-0" />
        <span>Sign Out</span>
      </button>
    </div>
  );
};
