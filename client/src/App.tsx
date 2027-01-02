/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { LaunchScreen } from './screens/LaunchScreen';
import { LoginScreen } from './screens/LoginScreen';
import { SignupScreen } from './screens/SignupScreen';

const ScreenRouter: React.FC = () => {
  const { route, currentUser } = useApp();

  if (currentUser) {
    return <AppShell />;
  }
  if (route === '/') {
    return <LaunchScreen />;
  }
  if (route === '/signup') {
    return <SignupScreen />;
  }
  return <LoginScreen />;
};

/**
 * Display frame. Both modes fill the window; the mobile mode keeps a
 * phone-width column (centered on large screens) so the mobile layout
 * stays intact. The mode is chosen in Settings.
 */
const AppFrame: React.FC = () => {
  const { viewMode } = useApp();
  const [isDesktopWidth, setIsDesktopWidth] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 56rem)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 56rem)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktopWidth(e.matches);
    setIsDesktopWidth(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  if (viewMode === 'mobile') {
    return (
      <div className="flex h-dvh w-full items-center justify-center overflow-hidden bg-[#F6F3EA] print:block print:h-auto print:overflow-visible print:bg-white">
        <div className="@container h-full w-full overflow-hidden bg-[#F6F3EA] text-[#1C1917] shadow-xs sm:max-w-[430px] sm:border-x sm:border-[#1C1917]/10 print:h-auto print:w-full print:overflow-visible print:border-0 print:bg-white print:shadow-none">
          <ScreenRouter />
        </div>
      </div>
    );
  }

  return (
    <div
      data-viewport-wide={isDesktopWidth ? 'true' : 'false'}
      className="@container h-dvh w-full overflow-hidden bg-[#F6F3EA] text-[#1C1917] print:h-auto print:w-full print:overflow-visible print:bg-white"
    >
      <ScreenRouter />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppFrame />
    </AppProvider>
  );
}
