import React, { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ViewModeToggle } from '../components/ViewModeToggle';
import { UserRole } from '../types/dorm';

interface CaretakerPreferences {
  paymentAlerts: boolean;
  moveOutRequests: boolean;
}

const PREFS_STORAGE_KEY = 'rentahanan_caretaker_prefs_v2';

const DEFAULT_PREFS: CaretakerPreferences = {
  paymentAlerts: true,
  moveOutRequests: true,
};

function loadCaretakerPrefs(): CaretakerPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<CaretakerPreferences>;
    return {
      paymentAlerts:
        typeof parsed.paymentAlerts === 'boolean'
          ? parsed.paymentAlerts
          : DEFAULT_PREFS.paymentAlerts,
      moveOutRequests:
        typeof parsed.moveOutRequests === 'boolean'
          ? parsed.moveOutRequests
          : DEFAULT_PREFS.moveOutRequests,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const CaretakerSettingsView: React.FC = () => {
  const { currentUser, users, logout } = useApp();
  const [prefs, setPrefs] = useState<CaretakerPreferences>(loadCaretakerPrefs);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [prefs]);

  const owner = users.find((u) => u.role === UserRole.OWNER);
  const caretakerName =
    `${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim() ||
    'Caretaker';

  const togglePref = (key: keyof CaretakerPreferences) => {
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
        <p className="text-[16px] font-semibold leading-snug text-[#1C1917]">
          {caretakerName}
        </p>
        <p className="mt-0.5 truncate text-[12.5px] font-normal text-[#57534E]">
          Caretaker · Evelyn&apos;s Lady&apos;s Dormitory
        </p>
      </section>

      {/* Dorm Details */}
      <section className="rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1C1917]">
          Dorm Details
        </h2>
        <dl className="mt-3 space-y-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-[13px] font-normal text-[#57534E]">Dormitory</dt>
            <dd className="text-right text-[13px] font-semibold text-[#1C1917]">
              Evelyn&apos;s Lady&apos;s Dormitory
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
              { key: 'paymentAlerts', label: 'Payment Alerts' },
              { key: 'moveOutRequests', label: 'Move-Out Requests' },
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
