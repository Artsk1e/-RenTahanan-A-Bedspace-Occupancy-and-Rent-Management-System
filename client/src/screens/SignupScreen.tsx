import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DormRulesCard } from '../components/TenantRulesViews';

const isValidPhMobile = (value: string) => /^09\d{9}$/.test(value.replace(/\D/g, ''));

// Phone input: digits only, auto-grouped 4-3-4 (e.g. 0976 234 5223).
const formatPhone = (value: string) =>
  value
    .replace(/\D/g, '')
    .slice(0, 11)
    // shortcut: cursor jumps to end when editing mid-number — fine for 11-digit entry
    .replace(/(\d{4})(\d{0,3})(\d{0,4})$/, (_m, a: string, b: string, c: string) =>
      [a, b, c].filter(Boolean).join(' ')
    );

export const SignupScreen: React.FC = () => {
  const { navigate, registerBoarder, users, checkFlaggedDebt } = useApp();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedToRules, setAgreedToRules] = useState(false);

  // Username is derived from the name fields, lowercase alphanumeric (angela.santos),
  // with automatic numeric suffixing (-2, -3, ...) if already taken.
  const baseUsername = [firstName, lastName]
    .map((name) => name.trim().toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
    .join('.');

  const { derivedUsername, isUsernameSuffixed } = useMemo(() => {
    if (!baseUsername) return { derivedUsername: '', isUsernameSuffixed: false };
    const taken = new Set(users.map((u) => u.username.toLowerCase()));
    if (!taken.has(baseUsername)) {
      return { derivedUsername: baseUsername, isUsernameSuffixed: false };
    }
    let suffix = 2;
    while (taken.has(`${baseUsername}-${suffix}`)) {
      suffix += 1;
    }
    return { derivedUsername: `${baseUsername}-${suffix}`, isUsernameSuffixed: true };
  }, [baseUsername, users]);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2>(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (step === 1) {
      const trimmedPassword = password.trim();
      const trimmedConfirm = confirmPassword.trim();

      if (
        !firstName.trim() ||
        !lastName.trim() ||
        !contactNumber.trim() ||
        !emergencyContactName.trim() ||
        !emergencyContactPhone.trim() ||
        !trimmedPassword
      ) {
        setFormError('Please fill out all boarder details before continuing.');
        return;
      }

      if (!derivedUsername) {
        setFormError('Please enter a valid first and last name using letters or numbers.');
        return;
      }

      if (!isValidPhMobile(contactNumber)) {
        setFormError('Please enter a valid 11-digit Philippine mobile number starting with 09.');
        return;
      }

      if (!isValidPhMobile(emergencyContactPhone)) {
        setFormError('Please enter a valid 11-digit Philippine emergency contact number starting with 09.');
        return;
      }

      if (trimmedPassword.length < 6) {
        setFormError('Password must be at least 6 characters long (excluding leading/trailing spaces).');
        return;
      }

      if (trimmedPassword !== trimmedConfirm) {
        setFormError('Passwords do not match. Please re-enter to confirm.');
        return;
      }

      const flagged = checkFlaggedDebt(firstName, lastName, contactNumber);
      if (flagged) {
        setFormError(
          `Registration blocked: ${flagged.first_name} ${flagged.last_name} has an unsettled balance of ₱${flagged.unpaid_balance.toLocaleString()}.`
        );
        return;
      }

      setStep(2);
      return;
    }

    if (!agreedToRules) {
      setFormError('Please read the House Rules and Regulations and tick the agreement box.');
      return;
    }

    const combinedEmergencyContact = `${emergencyContactName.trim()} · ${emergencyContactPhone.trim()}`;

    const res = registerBoarder({
      first_name: firstName,
      last_name: lastName,
      username: derivedUsername,
      contact_number: contactNumber,
      emergency_contact: combinedEmergencyContact,
      password: password.trim(),
    });

    if (!res.ok) {
      setFormError(res.error ?? 'Could not complete registration.');
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#F6F3EA]">
      {/* Sticky Top Bar */}
      <div className="mx-auto flex w-full max-w-[min(600px,100%)] shrink-0 items-center justify-between px-4 pt-3 pb-2 @4xl:pt-6">
        <button
          type="button"
          onClick={() => {
            if (step === 2) {
              setStep(1);
              setFormError(null);
            } else {
              navigate('/login');
            }
          }}
          aria-label={step === 2 ? 'Back to credentials' : 'Back to Log In'}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFFFFF] text-[#1C1917] shadow-xs transition-transform active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      </div>

      {step === 2 ? (
        /* Page 2 — mirrors the tenant Rules & Regulations view */
        <div className="mx-auto flex w-full max-w-[min(600px,100%)] min-h-0 flex-1 flex-col overflow-hidden">
          <header className="shrink-0 px-4 pt-2 pb-3 text-left">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#C59B27]">
              EVELYN LADY&apos;S DORMITORY
            </p>
            <h1 className="font-display mt-0.5 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
              Rules and Regulations
            </h1>
            <p className="mt-1 text-[13px] font-normal leading-snug text-[#57534E]">
              Please review and agree to the house policies before continuing.
            </p>
            <p className="mt-1 text-[12px] font-normal text-[#57534E]">
              Step 2 of 2 — house rules
            </p>
          </header>

          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            {/* Scrollable rules — outside the white card, like the tenant rules view */}
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-2">
              <DormRulesCard paddingClass="p-5 @4xl:p-7" />
            </div>

            {/* Grounded bottom action area */}
            <footer className="shrink-0 px-4 pt-3 pb-5">
              {formError && (
                <div
                  role="alert"
                  className="mb-3 rounded-xl bg-[#FEE2E2] px-4 py-3 text-left text-[13px] font-medium text-[#991B1B]"
                >
                  {formError}
                </div>
              )}
              <label className="flex cursor-pointer select-none items-start gap-3 text-left">
                <input
                  type="checkbox"
                  checked={agreedToRules}
                  onChange={(e) => setAgreedToRules(e.target.checked)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#1C1917]/30 peer-focus-visible:ring-offset-2 ${
                    agreedToRules
                      ? 'border-[#1C1917] bg-[#1C1917] text-white'
                      : 'border-[#1C1917]/40 bg-white text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </span>
                <span className="text-[13px] font-medium leading-snug text-[#1C1917]">
                  I have read the Rules and Regulations of Evelyn Lady&apos;s Dormitory and agree to its terms.
                </span>
              </label>

              <button
                type="submit"
                disabled={!agreedToRules}
                className={`mt-3.5 flex h-12 w-full items-center justify-center rounded-2xl text-[15px] font-semibold transition-all ${
                  agreedToRules
                    ? 'bg-[#1C1917] text-white shadow-sm hover:bg-[#292524] active:scale-[0.99]'
                    : 'cursor-not-allowed bg-[#EBDDB8]/70 text-[#1C1917]/40'
                }`}
              >
                Sign Up
              </button>

              <div className="mt-3 text-center">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="inline-flex h-12 min-h-[48px] items-center justify-center px-4 text-[14px] font-normal text-stone-500"
                >
                  <span className="font-normal text-stone-500">Already have an account?</span>&nbsp;
                  <span className="font-semibold text-stone-900 underline underline-offset-2">
                    Log In
                  </span>
                </button>
              </div>
            </footer>
          </form>
        </div>
      ) : (
        /* Page 1 — boarder details (centered column on desktop) */
      <div className="no-scrollbar mx-auto w-full max-w-[min(600px,100%)] flex-1 overflow-y-auto px-4 pb-8 pt-2 @4xl:pb-10 @4xl:pt-3">
        <h1 className="font-display text-left text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917] @4xl:text-[28px]">
          Create Account
        </h1>
        <p className="mt-1 text-left text-[13px] font-normal text-[#57534E] @4xl:text-[14px]">
          Register as a boarder — the caretaker will assign your bed after approval.
        </p>
        <p className="mt-2 text-left text-[12px] font-normal text-[#57534E]">
          Step {step} of 2 — {step === 1 ? 'your details' : 'house rules'}
        </p>

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-[#FEE2E2] px-4 py-3 text-left text-[13px] font-medium text-[#991B1B]"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 rounded-2xl bg-[#FFFFFF] p-4 shadow-xs @4xl:p-6">
          {step === 1 && (
          <div className="space-y-4 @4xl:grid @4xl:grid-cols-2 @4xl:gap-x-4 @4xl:gap-y-4 @4xl:space-y-0">
            <div>
              <label
                htmlFor="first_name"
                className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
              >
                First Name
              </label>
              <input
                id="first_name"
                name="first_name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Angela"
                className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
            </div>

            <div>
              <label
                htmlFor="last_name"
                className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
              >
                Last Name
              </label>
              <input
                id="last_name"
                name="last_name"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Santos"
                className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
            </div>

            <div>
              <label
                htmlFor="username"
                className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
              >
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                readOnly
                value={derivedUsername}
                placeholder="angela.santos"
                className="h-12 min-h-[48px] w-full cursor-default select-all rounded-xl bg-[#EFE9DA] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none"
              />
              {isUsernameSuffixed && (
                <p className="mt-1 text-left text-[11px] font-normal text-[#57534E]">
                  Added a suffix because &ldquo;{baseUsername}&rdquo; is already taken.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="contact_number"
                className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
              >
                Contact Number
              </label>
              <input
                id="contact_number"
                name="contact_number"
                type="tel"
                inputMode="numeric"
                value={contactNumber}
                onChange={(e) => setContactNumber(formatPhone(e.target.value))}
                placeholder="0917 234 5678"
                className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
            </div>

            <div>
              <label
                htmlFor="emergency_contact_name"
                className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
              >
                Emergency Contact Name / Relationship
              </label>
              <input
                id="emergency_contact_name"
                name="emergency_contact_name"
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="Maria Santos (Mother)"
                className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
            </div>

            <div>
              <label
                htmlFor="emergency_contact_phone"
                className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
              >
                Emergency Contact Mobile
              </label>
              <input
                id="emergency_contact_phone"
                name="emergency_contact_phone"
                type="tel"
                inputMode="numeric"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(formatPhone(e.target.value))}
                placeholder="0917 000 0000"
                className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
            </div>

            <div>
              <label
                htmlFor="signup_password"
                className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="signup_password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] pl-4 pr-12 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center text-[#57534E] hover:text-[#1C1917]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm_password"
                className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
              >
                Confirm Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="confirm_password"
                  name="confirm_password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] pl-4 pr-12 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((p) => !p)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-0 flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center text-[#57534E] hover:text-[#1C1917]"
                >
                  {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
          </div>
          )}

          <button
            type="submit"
            className="mt-6 flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1C1917] px-6 text-[15px] font-semibold text-[#FFFFFF] transition-[background-color,color,transform] hover:bg-[#292524] active:scale-[0.98]"
          >
            Next
          </button>
        </form>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="inline-flex h-12 min-h-[48px] items-center justify-center px-4 text-[14px] font-normal text-stone-500"
          >
            <span className="font-normal text-stone-500">Already have an account?</span>&nbsp;
            <span className="font-semibold text-stone-900 underline underline-offset-2">
              Log In
            </span>
          </button>
        </div>
      </div>
      )}
    </div>
  );
};
