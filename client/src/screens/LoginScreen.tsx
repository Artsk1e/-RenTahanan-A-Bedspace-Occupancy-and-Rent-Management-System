import React, { useState } from 'react';
import { Eye, EyeOff, AlertCircle, Building2 } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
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
    <div className="relative flex h-full w-full flex-col overflow-y-auto bg-[#FFFFFF] @4xl:items-center @4xl:justify-center @4xl:bg-[#292524] @4xl:p-4">
      {/* Unobstructed Top Dorm Exterior Photo (mobile top band / desktop full-bleed backdrop) */}
      <div className="relative h-[32%] min-h-[160px] max-h-[260px] w-full shrink-0 overflow-hidden bg-[#292524] @4xl:fixed @4xl:inset-0 @4xl:h-full @4xl:max-h-none @4xl:min-h-0">
        {!imgError ? (
          <img
            src="/assets/dorm-exterior.png"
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
        {/* Soft scrim so the floating card reads clearly over the photo */}
        <div className="hidden @4xl:absolute @4xl:inset-0 @4xl:block @4xl:bg-[#1C1917]/30" />
      </div>

      {/* Overlapping bottom-sheet card (mobile) / centered floating panel (desktop) */}
      <div className="no-scrollbar relative z-10 -mt-7 flex flex-1 flex-col rounded-t-[32px] bg-[#FFFFFF] px-5 pt-5 pb-5 shadow-md @4xl:my-auto @4xl:mt-0 @4xl:max-h-[94dvh] @4xl:w-full @4xl:max-w-[420px] @4xl:flex-none @4xl:overflow-y-auto @4xl:rounded-[24px] @4xl:p-[clamp(1.25rem,3vh,2rem)] @4xl:shadow-2xl">
        {/* Desktop-only brand moment above the form */}
        <div className="hidden @4xl:flex @4xl:items-center @4xl:gap-3">
          <BrandMark size={40} variant="charcoal" />
          <span className="text-[18px] font-semibold tracking-[-0.02em] text-[#1C1917]">
            <span className="text-[#C59B27]">Ren</span>
            <span>Tahanan</span>
          </span>
        </div>

        <h1 className="font-display text-left text-2xl font-semibold leading-tight tracking-[-0.02em] text-[#1C1917] @4xl:mt-4">
          Log In
        </h1>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl bg-[#FEE2E2] px-4 py-3 text-[13px] font-medium text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col">
          <div>
            <label
              htmlFor="login-identifier"
              className="mb-1.5 block text-left text-[13px] font-medium text-[#57534E]"
            >
              Username
            </label>
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter your username"
              className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-[15px] font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/60 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
            />
          </div>

          <div className="mt-4">
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-left text-[13px] font-medium text-[#57534E]"
            >
              Password
            </label>
            <div className="relative flex items-center">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] pl-4 pr-12 text-[15px] font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/60 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-0 flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center text-[#57534E] hover:text-[#1C1917] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1C1917] px-6 text-[15px] font-semibold text-[#FFFFFF] transition-transform active:scale-[0.98] hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Logging In...' : 'Log In'}
          </button>
          <p className="mt-2.5 text-center text-[12px] font-normal text-[#57534E]">
            Forgot your password? Visit the Dormitory Admin Desk for a reset.
          </p>
        </form>

        {/* Quick Demo Access Pills (demo mode only) */}
        {isDemoMode && (
          <div className="mt-4">
            <p className="mb-2.5 text-left text-[12px] font-medium text-[#57534E]">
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
                  className="flex h-11 items-center justify-center rounded-full bg-[#EFE9DA] px-3 text-[13px] font-medium text-[#1C1917] transition-colors hover:bg-[#EBDDB8] active:bg-[#FBD981]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Link to Sign Up */}
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => navigate('/signup')}
            className="inline-flex h-11 items-center justify-center px-4 text-[13px] font-normal text-stone-500"
          >
            <span className="font-normal text-stone-500">Don&apos;t have an account?</span>&nbsp;
            <span className="font-semibold text-[#1C1917] underline underline-offset-2">
              Sign Up
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

