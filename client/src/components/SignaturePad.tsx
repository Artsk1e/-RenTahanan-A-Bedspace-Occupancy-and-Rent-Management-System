import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';

interface SignaturePadProps {
  value: string;
  onChange: (base64: string) => void;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({ value, onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const pointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const [hasStroke, setHasStroke] = useState(Boolean(value));

  const configureContext = useCallback((ctx: CanvasRenderingContext2D, dpr: number) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1C1917';
  }, []);

  const resetCanvasBitmap = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = window.devicePixelRatio || 1;
    drawingRef.current = false;
    pointsRef.current = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    configureContext(ctx, dpr);
  }, [configureContext]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const syncCanvasSize = () => {
      const cssWidth = canvas.clientWidth;
      const cssHeight = canvas.clientHeight;
      if (cssWidth === 0 || cssHeight === 0) return;

      const dpr = window.devicePixelRatio || 1;
      const nextWidth = Math.max(280, Math.floor(cssWidth * dpr));
      const nextHeight = Math.max(112, Math.floor(cssHeight * dpr));

      if (canvas.width === nextWidth && canvas.height === nextHeight) return;

      // Preserve existing drawing if already stroked
      let snapshot: HTMLCanvasElement | null = null;
      if (pointsRef.current.length > 0 && canvas.width > 0 && canvas.height > 0) {
        snapshot = document.createElement('canvas');
        snapshot.width = canvas.width;
        snapshot.height = canvas.height;
        const snapCtx = snapshot.getContext('2d');
        snapCtx?.drawImage(canvas, 0, 0);
      }

      canvas.width = nextWidth;
      canvas.height = nextHeight;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        configureContext(ctx, dpr);
        if (snapshot) {
          ctx.drawImage(snapshot, 0, 0, cssWidth, cssHeight);
        }
      }
    };

    syncCanvasSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => syncCanvasSize());
      observer.observe(canvas);
      return () => observer.disconnect();
    }
    return undefined;
  }, [configureContext]);

  useEffect(() => {
    if (!value) {
      resetCanvasBitmap();
      setHasStroke(false);
    }
  }, [value, resetCanvasBitmap]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.clientWidth / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.clientHeight / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events without an active pointerId
    }
    const pt = getCoords(e);
    drawingRef.current = true;
    pointsRef.current.push(pt);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.01, pt.y + 0.01);
    ctx.stroke();
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pt = getCoords(e);
    pointsRef.current.push(pt);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && pointsRef.current.length > 0) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    resetCanvasBitmap();
    setHasStroke(false);
    onChange('');
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold text-[#57534E]">
          Tenant Touch Signature <span className="text-[#DC2626]">*</span>
        </span>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1 rounded-full bg-[#EFE9DA] px-3 py-1 text-[12px] font-semibold text-[#1C1917] transition-colors hover:bg-[#EBDDB8]"
        >
          <Eraser className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-dashed border-[#57534E]/40 bg-[#F6F3EA]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="block h-28 w-full touch-none cursor-crosshair"
          aria-label="Tenant signature pad"
        />
        {!hasStroke && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-[12px] font-normal text-[#57534E]/75">
              Sign inside this box with finger or pointer
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
