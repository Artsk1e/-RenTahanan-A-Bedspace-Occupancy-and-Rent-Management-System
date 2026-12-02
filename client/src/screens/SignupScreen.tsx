import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const SignupScreen: React.FC = () => {
  const { navigate, registerBoarder } = useApp();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !username.trim() ||
      !contactNumber.trim() ||
      !emergencyContact.trim() ||
      !password
    ) {
      setFormError('Please fill out all boarder details before creating your account.');
      return;
    }

    if (password.length < 6) {
      setFormError('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match. Please re-enter to confirm.');
      return;
    }

    const res = registerBoarder({
      first_name: firstName,
      last_name: lastName,
      username,
      contact_number: contactNumber,
      emergency_contact: emergencyContact,
      password,
    });

    if (!res.ok) {
      setFormError(res.error ?? 'Could not complete registration.');
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#FFFCE9]">
      {/* Sticky Top Bar */}
      <div className="flex shrink-0 items-center justify-between px-4 pt-3 pb-2">
        <button
          type="button"
          onClick={() => navigate('/login')}
          aria-label="Back to Log In"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFFFFF] text-[#1C1917] shadow-[0_2px_12px_rgba(28,25,23,0.05)] transition-transform active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Form Body */}
      <div className="no-scrollbar flex-1 overflow-y-auto px-4 pb-8 pt-2">
        <h1 className="font-display text-left text-[24px] font-bold leading-tight tracking-[-0.02em] text-[#1C1917]">
          Create Account
        </h1>

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-2xl bg-[#FEE2E2] px-4 py-3 text-left text-[13px] font-medium text-[#991B1B]"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 rounded-3xl bg-[#FFFFFF] p-4 shadow-[0_2px_12px_rgba(28,25,23,0.05)]">
          <div className="space-y-[18px]">
            <div className="grid grid-cols-2 gap-2">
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
                  className="h-12 min-h-[48px] w-full rounded-2xl bg-[#FEF8CC] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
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
                  className="h-12 min-h-[48px] w-full rounded-2xl bg-[#FEF8CC] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                />
              </div>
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
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="angela.santos"
                className="h-12 min-h-[48px] w-full rounded-2xl bg-[#FEF8CC] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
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
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="0917-234-5678"
                className="h-12 min-h-[48px] w-full rounded-2xl bg-[#FEF8CC] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
            </div>

            <div>
              <label
                htmlFor="emergency_contact"
                className="mb-1.5 block text-left text-[12px] font-normal text-[#57534E]"
              >
                Emergency Contact
              </label>
              <input
                id="emergency_contact"
                name="emergency_contact"
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Guardian Name · 0917-000-0000"
                className="h-12 min-h-[48px] w-full rounded-2xl bg-[#FEF8CC] px-4 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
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
                  className="h-12 min-h-[48px] w-full rounded-2xl bg-[#FEF8CC] pl-4 pr-12 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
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
                  className="h-12 min-h-[48px] w-full rounded-2xl bg-[#FEF8CC] pl-4 pr-12 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/70 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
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

          <button
            type="submit"
            className="mt-6 flex h-12 min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#1C1917] px-6 text-[15px] font-semibold text-[#FFFFFF] transition-all hover:bg-[#292524] active:scale-[0.98]"
          >
            Create Account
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
    </div>
  );
};
