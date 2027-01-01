import React, { useState } from 'react';
import { ChevronRight, FileText, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import {
  ChangePasswordModal,
  PrivacyAboutModal,
} from '../components/AccountSecurityModals';
import { TenantRulesModal } from '../components/TenantRulesViews';
import { ViewModeToggle } from '../components/ViewModeToggle';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types/dorm';

const DORMITORY_NAME = "Evelyn Lady's Dormitory";

export const TenantSettingsView: React.FC = () => {
  const { currentUser, users, tenants, beds, logout } = useApp();
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const tenant = tenants.find((t) => t.user_id === currentUser?.id);
  const bed = tenant?.bed_id ? beds.find((b) => b.id === tenant.bed_id) : null;
  const caretaker = users.find((u) => u.role === UserRole.CARETAKER);
  const owner = users.find((u) => u.role === UserRole.OWNER);

  const fullName = tenant
    ? `${tenant.first_name} ${tenant.last_name}`
    : `${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim();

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
          Tenant · {bed ? `Bed ${bed.bed_code}` : 'Unassigned Bed'} · {DORMITORY_NAME}
        </p>
      </section>

      {/* Account & Policies Actions */}
      <section className="overflow-hidden rounded-2xl bg-[#FFFFFF] text-left shadow-xs">
        <div className="border-b border-[#1C1917]/[0.06] px-4 py-3">
          <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1C1917]">
            Account &amp; Policies
          </h2>
        </div>
        <div className="divide-y divide-[#1C1917]/[0.06]">
          <button
            type="button"
            onClick={() => setPasswordModalOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#EFE9DA]/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C59B27]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFE9DA] text-[#57534E]">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold leading-snug text-[#1C1917]">
                  Change Password
                </p>
                <p className="text-[12.5px] font-normal text-[#57534E]">
                  Update your account password
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setRulesModalOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#EFE9DA]/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C59B27]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFE9DA] text-[#57534E]">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold leading-snug text-[#1C1917]">
                  House Rules &amp; Regulations
                </p>
                <p className="text-[12.5px] font-normal text-[#57534E]">
                  {DORMITORY_NAME} guidelines
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setPrivacyModalOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#EFE9DA]/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C59B27]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFE9DA] text-[#57534E]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold leading-snug text-[#1C1917]">
                  Privacy Policy &amp; About
                </p>
                <p className="text-[12.5px] font-normal text-[#57534E]">
                  Data privacy notice and app info
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
          </button>
        </div>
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
        className="flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#B91C1C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27]"
      >
        <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Sign Out</span>
      </button>

      <ChangePasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
      <TenantRulesModal
        isOpen={rulesModalOpen}
        onClose={() => setRulesModalOpen(false)}
      />
      <PrivacyAboutModal
        isOpen={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
      />
    </div>
  );
};
