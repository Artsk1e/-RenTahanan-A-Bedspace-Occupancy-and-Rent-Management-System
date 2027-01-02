import React, { useState } from 'react';
import { Eye, EyeOff, AlertCircle, Building2, User, Lock } from 'lucide-react';
import { DORMITORY_NAME } from '../constants/dorm';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types/dorm';

export const LoginScreen: React.FC = () => {
  const { login, quickDemoLogin, navigate, isDemoMode } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await login(identifier, password);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Unable to log in. Please check your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="no-scrollbar relative flex h-full w-full flex-col overflow-y-auto bg-white @3xl:items-center @3xl:justify-center @3xl:overflow-hidden @3xl:bg-[#1C1917] @3xl:p-6">
      {/* Dorm exterior photo: top hero band on mobile, full-bleed backdrop on desktop */}
      <div className="relative h-[35vh] min-h-[240px] max-h-[320px] w-full shrink-0 overflow-hidden bg-[#292524] @3xl:absolute @3xl:inset-0 @3xl:h-full @3xl:max-h-none @3xl:min-h-0">
        {!imgError ? (
          <img
            src="/assets/dorm-exterior.jpg"
            alt={`${DORMITORY_NAME} exterior building`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#3F3832] to-[#1C1917] text-[#FBD981]">
            <Building2 className="h-12 w-12" />
          </div>
        )}
        {/* Mobile bottom-to-top gradient scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent @3xl:hidden"
        />
        {/* Desktop subtle vertical dark vignette overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden @3xl:absolute @3xl:inset-0 @3xl:block @3xl:bg-gradient-to-b @3xl:from-black/10 @3xl:via-black/15 @3xl:to-black/25"
        />
      </div>

      {/* Full-height rounded white sheet (mobile) / centered floating card (desktop) */}
      <div className="no-scrollbar relative z-10 -mt-6 flex flex-1 flex-col rounded-t-[28px] bg-white px-6 pt-8 pb-6 shadow-[0_-8px_24px_rgba(28,25,23,0.12)] @3xl:mt-0 @3xl:h-auto @3xl:max-h-[calc(100dvh-3rem)] @3xl:w-full @3xl:max-w-[380px] @3xl:flex-none @3xl:overflow-y-auto @3xl:rounded-[20px] @3xl:px-7 @3xl:py-8 @3xl:shadow-[0_20px_50px_rgba(0,0,0,0.28)] @3xl:ring-1 @3xl:ring-black/5">
        {/* Centered wordmark header (no house icon, no subtitle) */}
        <div className="text-center text-[26px] font-bold leading-tight tracking-[-0.02em] text-[#1C1917]">
          <span className="text-[#D9A73E]">Ren</span>
          <span>Tahanan</span>
        </div>

        <h1 className="font-display mt-3 mb-5 text-center text-[17px] font-semibold leading-tight text-[#1C1917]">
          Log In
        </h1>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-[#DC2626]/15 bg-[#FEE2E2] px-4 py-3 text-[13px] font-medium text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label
              htmlFor="login-identifier"
              className="mb-1.5 block text-left text-[12.5px] font-medium text-[#44403C]"
            >
              Username
            </label>
            <div className="relative flex items-center">
              <User
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#78716C]"
              />
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter your username"
                className="h-11 w-full rounded-[10px] border border-[#E7E5E4] bg-[#F5F5F4] pl-10 pr-4 text-[13.5px] text-[#1C1917] placeholder:text-[#78716C] transition focus:border-[#1C1917] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1C1917]/10"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-left text-[12.5px] font-medium text-[#44403C]"
            >
              Password
            </label>
            <div className="relative flex items-center">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#78716C]"
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-11 w-full rounded-[10px] border border-[#E7E5E4] bg-[#F5F5F4] pl-10 pr-11 text-[13.5px] text-[#1C1917] placeholder:text-[#78716C] transition focus:border-[#1C1917] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1C1917]/10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#57534E] transition hover:text-[#1C1917] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/20"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex h-11 w-full items-center justify-center rounded-[10px] bg-[#1C1917] px-6 text-[13.5px] font-semibold text-white transition hover:bg-[#292524] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Logging In...' : 'Log In'}
          </button>
        </form>

        <p className="mt-4 text-center text-[12px] leading-relaxed text-[#78716C]">
          Forgot your password?
          <br />
          Visit the Dormitory Admin Desk for a reset.
        </p>

        {/* Quick Demo Access Pills (demo mode only) */}
        {isDemoMode && (
          <div className="mt-5">
            <p className="mb-2 text-left text-[12px] font-medium text-[#57534E]">
              Quick demo access
            </p>
            <div
              role="group"
              aria-label="Quick Demo Access"
              className="grid grid-cols-3 gap-2"
            >
              {[
                { label: 'Owner', role: UserRole.OWNER },
                { label: 'Caretaker', role: UserRole.CARETAKER },
                { label: 'Tenant', role: UserRole.TENANT },
              ].map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => quickDemoLogin(item.role)}
                  className="flex h-10 items-center justify-center rounded-full border border-[#E5DEC9] bg-[#FAF8F4] px-3 text-[13px] font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DA] active:bg-[#FBD981]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Anchored footer link to Sign Up */}
        <div className="mt-auto pt-6 @3xl:mt-5 @3xl:pt-0">
          <div className="border-t border-[#1C1917]/[0.08] pt-4 text-center">
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="group inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-[13px] font-normal text-[#57534E] transition hover:text-[#1C1917] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/20"
            >
              <span>Don&apos;t have an account?</span>&nbsp;
              <span className="font-semibold text-[#1C1917] underline-offset-4 group-hover:underline hover:underline">
                Sign Up
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

