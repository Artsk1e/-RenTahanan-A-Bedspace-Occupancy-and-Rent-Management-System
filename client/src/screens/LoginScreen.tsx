import React, { useState } from 'react';
import { Eye, EyeOff, AlertCircle, Building2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types/dorm';

export const LoginScreen: React.FC = () => {
  const { login, quickDemoLogin, navigate } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = login(identifier, password);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Unable to log in. Please check your credentials.');
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#FFFFFF]">
      {/* Unobstructed Top Dorm Exterior Photo */}
      <div className="relative h-[38%] min-h-[240px] w-full shrink-0 overflow-hidden bg-[#292524]">
        {!imgError ? (
          <img
            src="/assets/dorm-exterior.png"
            alt="Evelyn's Lady's Dormitory exterior building"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#3F3832] to-[#1C1917] text-[#FBD981]">
            <Building2 className="h-12 w-12" />
          </div>
        )}
      </div>

      {/* Overlapping #FFFFFF rounded-t-[32px] card */}
      <div className="relative z-10 -mt-7 flex flex-1 flex-col overflow-y-auto rounded-t-[32px] bg-[#FFFFFF] px-5 pt-6 pb-6 shadow-[0_-4px_20px_rgba(28,25,23,0.06)]">
        <h1 className="font-display text-left text-2xl font-bold leading-tight tracking-[-0.02em] text-[#1C1917]">
          Log In
        </h1>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-2xl bg-[#FEE2E2] px-4 py-3 text-[13px] font-medium text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col">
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
              className="h-12 min-h-[48px] w-full rounded-2xl bg-[#FEF8CC] px-4 text-[15px] font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/60 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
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
                className="h-12 min-h-[48px] w-full rounded-2xl bg-[#FEF8CC] pl-4 pr-12 text-[15px] font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/60 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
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
            className="mt-5 flex h-12 min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#1C1917] px-6 text-[15px] font-semibold text-[#FFFFFF] transition-transform active:scale-[0.98] hover:bg-[#292524]"
          >
            Log In
          </button>
        </form>

        {/* Quick Demo Access Pills */}
        <div className="mt-5">
          <p className="mb-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-[#57534E]/85">
            QUICK DEMO ACCESS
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
                className="flex h-11 items-center justify-center rounded-full bg-[#FEF8CC] px-3 text-[13px] font-medium text-[#1C1917] transition-colors hover:bg-[#FEEC83] active:bg-[#FBD981]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Link to Sign Up */}
        <div className="mt-4 text-center">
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

