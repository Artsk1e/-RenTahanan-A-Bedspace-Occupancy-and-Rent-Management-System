import React, { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';

export const LaunchScreen: React.FC = () => {
  const { navigate } = useApp();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      navigate('/login', { replace: true });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [navigate]);

  return (
    <button
      type="button"
      onClick={() => navigate('/login', { replace: true })}
      className="relative flex h-full w-full flex-col items-center justify-center bg-[#F6F3EA] px-6 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]"
      aria-label="Tap anywhere to enter Log In"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center"
      >
        <svg
          width={64}
          height={64}
          viewBox="0 0 88 88"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Chimney */}
          <path
            d="M24 27V19H31V22"
            stroke="#C59B27"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* House Roof & Walls */}
          <path
            d="M12 40L44 14L76 40"
            stroke="#C59B27"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21 34V72H67V34"
            stroke="#C59B27"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Bed / Dorm silhouette inside house */}
          <rect
            x="30"
            y="46"
            width="28"
            height="18"
            rx="4"
            fill="#FBD981"
            fillOpacity="0.45"
            stroke="#1C1917"
            strokeWidth="3.5"
          />
          {/* Pillow / Headboard detail */}
          <path
            d="M27 54V69M61 54V69M27 64H61"
            stroke="#1C1917"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Base floor line */}
          <path
            d="M16 72H72"
            stroke="#1C1917"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>

        <h1 className="font-display mt-4 text-[32px] font-semibold leading-none tracking-[-0.02em]">
          <span className="text-[#C59B27]">Ren</span>
          <span className="text-[#1C1917]">Tahanan</span>
        </h1>
      </motion.div>

      <div className="absolute bottom-12 flex items-center gap-2 text-[11px] font-normal text-[#57534E]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C59B27]" />
        <span>Tap anywhere to enter</span>
      </div>
    </button>
  );
};

