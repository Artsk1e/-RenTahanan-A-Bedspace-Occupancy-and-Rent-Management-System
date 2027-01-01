import React, { useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  KeyRound,
  LogOut,
  Shield,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ChangePasswordModal,
  PrivacyAboutModal,
} from '../components/AccountSecurityModals';
import { TenantRulesModal } from '../components/TenantRulesViews';
import { ViewModeToggle } from '../components/ViewModeToggle';
import { UserRole } from '../types/dorm';

export const CaretakerSettingsView: React.FC = () => {
  const { currentUser, users, logout } = useApp();

  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const owner = users.find((u) => u.role === UserRole.OWNER);
  const caretakerName =
    `${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim() ||
    'Caretaker';
  const caretakerUsername = currentUser?.username ?? 'caretaker';

  return (
    <div className="space-y-4 pb-24 @4xl:pb-6">
      <div className="mt-5">
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          Settings
        </h1>
      </div>

      {/* Account Card */}
      <section className="rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[16px] font-semibold leading-snug text-[#1C1917]">
              {caretakerName}
            </p>
            <p className="mt-0.5 truncate text-[12.5px] font-normal text-[#57534E]">
              @{caretakerUsername} · Evelyn&apos;s Lady&apos;s Dormitory
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D63DC]">
            Caretaker
          </span>
        </div>
      </section>

      {/* Dorm Contacts */}
      <section className="rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1C1917]">
          Dorm Contacts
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

      {/* Security & Policies */}
      <section className="overflow-hidden rounded-2xl bg-[#FFFFFF] text-left shadow-xs">
        <div className="divide-y divide-[#1C1917]/[0.06]">
          <button
            type="button"
            onClick={() => setChangePasswordOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F6F3EA]/70 active:bg-[#EFE9DA]/70"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EA] text-[#57534E]">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-[#1C1917]">
                  Change Password
                </p>
                <p className="truncate text-[12px] font-normal text-[#57534E]">
                  Update your caretaker login password
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F6F3EA]/70 active:bg-[#EFE9DA]/70"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EA] text-[#57534E]">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-[#1C1917]">
                  House Rules &amp; Regulations
                </p>
                <p className="truncate text-[12px] font-normal text-[#57534E]">
                  Dormitory guidelines and resident policies
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F6F3EA]/70 active:bg-[#EFE9DA]/70"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EA] text-[#57534E]">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-[#1C1917]">
                  Privacy Policy &amp; About
                </p>
                <p className="truncate text-[12px] font-normal text-[#57534E]">
                  Data privacy and RenTahanan system info
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
          </button>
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

      <ChangePasswordModal
        isOpen={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
      />
      <TenantRulesModal
        isOpen={rulesOpen}
        onClose={() => setRulesOpen(false)}
      />
      <PrivacyAboutModal
        isOpen={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
      />
    </div>
  );
};
