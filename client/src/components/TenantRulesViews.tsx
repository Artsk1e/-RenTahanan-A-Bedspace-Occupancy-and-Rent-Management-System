import React, { useState } from 'react';
import { Check, LogOut, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DORM_RULES } from '../data/dormRules';
import { Modal } from './Modal';

function renderHighlightedDescription(
  text: string,
  highlights?: string[]
): React.ReactNode {
  if (!highlights || highlights.length === 0) {
    return text;
  }

  let nodes: React.ReactNode[] = [text];

  highlights.forEach((phrase) => {
    const nextNodes: React.ReactNode[] = [];
    nodes.forEach((node, nodeIdx) => {
      if (typeof node !== 'string') {
        nextNodes.push(node);
        return;
      }
      const parts = node.split(phrase);
      parts.forEach((part, partIdx) => {
        if (part) {
          nextNodes.push(part);
        }
        if (partIdx < parts.length - 1) {
          nextNodes.push(
            <strong
              key={`${phrase}-${nodeIdx}-${partIdx}`}
              className="font-semibold text-[#1C1917]"
            >
              {phrase}
            </strong>
          );
        }
      });
    });
    nodes = nextNodes;
  });

  return nodes;
}

export const DormRulesCard: React.FC<{ paddingClass?: string }> = ({
  paddingClass = 'p-5',
}) => {
  return (
    <div className={`rounded-3xl bg-white shadow-sm ${paddingClass}`}>
      <ol className="space-y-3.5 text-left">
        {DORM_RULES.map((rule) => (
          <li key={rule.code} className="flex items-start gap-3">
            <span className="w-5 shrink-0 pt-0.5 text-xs font-bold tabular-nums text-[#C59B27]">
              {rule.code}
            </span>
            <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-[#57534E]">
              {renderHighlightedDescription(rule.description, rule.highlights)}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
};

interface TenantRulesGateProps {
  tenantName?: string;
  onAccept: () => void;
}

export const TenantRulesGate: React.FC<TenantRulesGateProps> = ({
  onAccept,
}) => {
  const { viewMode, logout } = useApp();
  const [agreed, setAgreed] = useState(false);
  const isPhoneMode = viewMode === 'mobile';

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#F6F3EA]">
      <div
        className={`box-border mx-auto flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F6F3EA] ${
          isPhoneMode ? 'max-w-md' : 'max-w-md md:max-w-2xl'
        }`}
      >
        {/* Top Bar and Header */}
        <header
          className={`shrink-0 bg-[#F6F3EA] pt-5 pb-3 text-left ${
            isPhoneMode ? 'px-5' : 'px-5 md:px-8 md:pt-7 md:pb-4'
          }`}
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <span className="font-display inline-block whitespace-nowrap text-[22px] font-semibold leading-none tracking-[-0.02em]">
              <span className="text-[#C59B27]">Ren</span>
              <span className="text-[#1C1917]">Tahanan</span>
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex h-10 min-h-[40px] items-center gap-1.5 rounded-xl border border-[#1C1917]/15 bg-[#FFFFFF] px-3 text-[13px] font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DA] active:scale-[0.98]"
            >
              <LogOut className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
              <span>Log Out</span>
            </button>
          </div>

          <p className="text-[12px] font-semibold text-[#C59B27]">
            Evelyn Lady&apos;s Dormitory
          </p>
          <h1 className="font-display mt-0.5 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
            Rules and Regulations
          </h1>
          <p className="mt-1 text-[13px] font-normal leading-snug text-[#57534E]">
            Please review and agree to the house policies before continuing.
          </p>
        </header>

        {/* Scrollable Content Area (outside white card so rounded-3xl never clips) */}
        <div
          className={`no-scrollbar flex-1 min-h-0 overflow-y-auto py-2 ${
            isPhoneMode ? 'px-5' : 'px-5 md:px-8'
          }`}
        >
          <DormRulesCard paddingClass={isPhoneMode ? 'p-5' : 'p-5 md:p-7'} />
        </div>

        {/* Grounded Bottom Action Area */}
        <footer
          className={`shrink-0 bg-[#F6F3EA] pt-3 pb-5 ${
            isPhoneMode ? 'px-5' : 'px-5 md:px-8 md:pt-4 md:pb-6'
          }`}
        >
          <label className="flex cursor-pointer items-start gap-3 text-left select-none">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#1C1917]/30 peer-focus-visible:ring-offset-2 ${
                agreed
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
            type="button"
            disabled={!agreed}
            onClick={() => {
              if (agreed) onAccept();
            }}
            className={`mt-3.5 flex h-12 w-full items-center justify-center rounded-2xl text-[15px] font-semibold transition-all ${
              agreed
                ? 'bg-[#1C1917] text-white shadow-sm hover:bg-[#292524] active:scale-[0.99]'
                : 'cursor-not-allowed bg-[#EBDDB8]/70 text-[#1C1917]/40'
            }`}
          >
            Accept and Continue
          </button>
        </footer>
      </div>
    </div>
  );
};

interface TenantRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TenantRulesModal: React.FC<TenantRulesModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { viewMode } = useApp();
  const isPhoneMode = viewMode === 'mobile';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      backdropClass="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4 anim-fade-in"
      panelClass={`box-border mx-auto flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-[#F6F3EA] shadow-2xl sm:rounded-3xl anim-scale-in ${
        isPhoneMode ? 'max-w-md' : 'max-w-md md:max-w-xl'
      }`}
    >
      {/* Top Drag-Handle Pill */}
      <div className="shrink-0 pt-2.5">
        <div
          aria-hidden="true"
          className="mx-auto h-1 w-10 rounded-full bg-[#1C1917]/15"
        />
      </div>

      {/* Modal Header */}
      <div
        className={`flex shrink-0 items-start justify-between gap-3 pt-3 pb-3 ${
          isPhoneMode ? 'px-5' : 'px-5 md:px-6'
        }`}
      >
        <div className="min-w-0 text-left">
          <p className="text-[12px] font-semibold text-[#C59B27]">
            Evelyn Lady&apos;s Dormitory
          </p>
          <h2 className="font-display mt-1 text-[20px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
            Rules and Regulations
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917] transition-colors hover:bg-[#EBDDB8]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Padding-safe Scrollable Area (outside white card) */}
      <div
        className={`no-scrollbar flex-1 min-h-0 overflow-y-auto pt-1 pb-6 ${
          isPhoneMode ? 'px-5' : 'px-5 md:px-6'
        }`}
      >
        <DormRulesCard paddingClass={isPhoneMode ? 'p-5' : 'p-5 md:p-6'} />
      </div>
    </Modal>
  );
};
