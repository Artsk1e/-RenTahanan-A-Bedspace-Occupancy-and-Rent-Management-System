/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppShell } from './components/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { LaunchScreen } from './screens/LaunchScreen';
import { LoginScreen } from './screens/LoginScreen';
import { SignupScreen } from './screens/SignupScreen';

const ScreenRouter: React.FC = () => {
  const { route, currentUser } = useApp();

  if (route === '/') {
    return <LaunchScreen />;
  }
  if (route === '/signup') {
    return <SignupScreen />;
  }
  if (route === '/app' && currentUser) {
    return <AppShell />;
  }
  return <LoginScreen />;
};

export default function App() {
  return (
    <AppProvider>
      <div className="flex min-h-dvh w-full items-center justify-center bg-[#F4EED4] sm:p-4 print:block print:min-h-0 print:bg-white print:p-0">
        <div className="relative h-dvh w-full overflow-hidden bg-[#FFFCE9] sm:h-[844px] sm:w-[390px] sm:rounded-[38px] sm:shadow-[0_24px_60px_rgba(28,25,23,0.16)] sm:ring-8 sm:ring-[#1C1917]/90 print:h-auto print:w-full print:overflow-visible print:rounded-none print:bg-white print:shadow-none print:ring-0">
          <ScreenRouter />
        </div>
      </div>
    </AppProvider>
  );
}
