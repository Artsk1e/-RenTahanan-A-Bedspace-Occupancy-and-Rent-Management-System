/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from './Modal';

export const ChangePasswordModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const { currentUser, changeOwnPassword } = useApp();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setError(null);
      setSuccess(null);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Please fill in all password fields.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    const res = await changeOwnPassword(currentPassword, newPassword);
    if (!res.ok) {
      setError(res.error ?? 'Unable to update password.');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSuccess('Your password has been updated.');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFE9DA] text-[#1C1917]">
            <KeyRound className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold leading-tight text-[#1C1917]">
              Change Password
            </h2>
            {currentUser && (
              <p className="mt-0.5 text-[12.5px] text-[#57534E]">
                Account · {currentUser.username}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close change password modal"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#57534E] transition-colors hover:bg-[#EFE9DA] hover:text-[#1C1917]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-[13px] leading-snug text-[#B91C1C]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-3 text-[13px] leading-snug text-[#15803D]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="change-pw-current"
            className="block text-[13px] font-medium text-[#1C1917]"
          >
            Current Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="change-pw-current"
              type={showCurrent ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter current password"
              className="h-11 w-full rounded-xl border border-[#1C1917]/15 bg-[#F6F3EA]/60 pl-3.5 pr-11 text-[14px] text-[#1C1917] placeholder:text-[#57534E]/60 focus:border-[#C59B27] focus:bg-[#FFFFFF] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#EFE9DA] hover:text-[#1C1917]"
            >
              {showCurrent ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="change-pw-new"
            className="block text-[13px] font-medium text-[#1C1917]"
          >
            New Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="change-pw-new"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="At least 6 characters"
              className="h-11 w-full rounded-xl border border-[#1C1917]/15 bg-[#F6F3EA]/60 pl-3.5 pr-11 text-[14px] text-[#1C1917] placeholder:text-[#57534E]/60 focus:border-[#C59B27] focus:bg-[#FFFFFF] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? 'Hide new password' : 'Show new password'}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#EFE9DA] hover:text-[#1C1917]"
            >
              {showNew ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="mt-1 text-[12px] text-[#57534E]">
            Minimum 6 characters and different from your current password.
          </p>
        </div>

        <div>
          <label
            htmlFor="change-pw-confirm"
            className="block text-[13px] font-medium text-[#1C1917]"
          >
            Confirm New Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="change-pw-confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Re-enter new password"
              className="h-11 w-full rounded-xl border border-[#1C1917]/15 bg-[#F6F3EA]/60 pl-3.5 pr-11 text-[14px] text-[#1C1917] placeholder:text-[#57534E]/60 focus:border-[#C59B27] focus:bg-[#FFFFFF] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={
                showConfirm ? 'Hide confirm new password' : 'Show confirm new password'
              }
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#EFE9DA] hover:text-[#1C1917]"
            >
              {showConfirm ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-xl bg-[#EFE9DA] px-4 text-[14px] font-medium text-[#1C1917] transition-colors hover:bg-[#EBDDB8]"
          >
            {success ? 'Close' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="h-11 rounded-xl bg-[#1C1917] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#292524]"
          >
            Update Password
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const PrivacyAboutModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFE9DA] text-[#1C1917]">
            <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold leading-tight text-[#1C1917]">
              Privacy &amp; About
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#57534E]">
              Evelyn Lady&rsquo;s Dormitory
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close privacy and about modal"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#57534E] transition-colors hover:bg-[#EFE9DA] hover:text-[#1C1917]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-5 space-y-4">
        <section className="rounded-2xl border border-[#1C1917]/10 bg-[#F6F3EA] p-4">
          <h3 className="text-[14px] font-semibold text-[#1C1917]">
            Data Privacy Notice (RA 10173)
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#57534E]">
            In accordance with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173),
            Evelyn Lady&rsquo;s Dormitory collects and uses personal data strictly for dormitory
            administration and residency management.
          </p>

          <ul className="mt-3 space-y-2.5 border-t border-[#1C1917]/10 pt-3 text-[13px] leading-snug text-[#57534E]">
            <li>
              <span className="font-medium text-[#1C1917]">Boarder contact info:</span>{' '}
              Full name, mobile number, and emergency contact details are used only for residency
              identification and urgent safety notices.
            </li>
            <li>
              <span className="font-medium text-[#1C1917]">Lease records:</span>{' '}
              Bed assignments, contract dates, and signed agreements are kept to document active
              and past stays and clearance status.
            </li>
            <li>
              <span className="font-medium text-[#1C1917]">Payment receipts:</span>{' '}
              Monthly statements, cash payments, and unique Official Receipt (OR) numbers are
              retained for accurate ledger accounting and deposit settlement.
            </li>
          </ul>

          <p className="mt-3 border-t border-[#1C1917]/10 pt-2.5 text-[12px] leading-relaxed text-[#57534E]">
            Records are accessible only to authorized dormitory staff (Owner and Caretaker) and
            the respective boarder. Contact the dormitory desk to update your details or raise a
            privacy inquiry.
          </p>
        </section>

        <section className="rounded-2xl border border-[#1C1917]/10 bg-[#F6F3EA] p-4">
          <h3 className="text-[14px] font-semibold text-[#1C1917]">About RenTahanan</h3>
          <dl className="mt-2.5 space-y-2 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#57534E]">System</dt>
              <dd className="text-right font-medium text-[#1C1917]">
                Bedspace Occupancy &amp; Rent Ledger
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#57534E]">Version</dt>
              <dd className="tabular-nums font-medium text-[#1C1917]">v1.0.0</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#57534E]">Property</dt>
              <dd className="text-right font-medium text-[#1C1917]">
                Evelyn Lady&rsquo;s Dormitory
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#57534E]">Support</dt>
              <dd className="text-right font-medium text-[#1C1917]">
                Dormitory Admin Desk (Owner / Caretaker)
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="h-11 w-full rounded-xl bg-[#1C1917] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#292524] sm:w-auto"
        >
          Close
        </button>
      </div>
    </Modal>
  );
};
