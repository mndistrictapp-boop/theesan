import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, Upload, Check } from 'lucide-react';
import {
  compressCanvasSignature,
  compressImageFileToDataUrl,
} from '../utils/dateAndValidation';
import type { SignatureStatus } from '../types';

interface SignaturePadControlProps {
  signatureStatus: SignatureStatus;
  signatureDataUrl: string;
  onChange: (status: SignatureStatus, dataUrl: string) => void;
  onError?: (msg: string) => void;
}

export function SignaturePadControl({
  signatureStatus,
  signatureDataUrl,
  onChange,
  onError,
}: SignaturePadControlProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [showPad, setShowPad] = useState(false);

  useEffect(() => {
    if (!showPad || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, [showPad]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setDrawing(true);
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    setDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
  };

  const applyCanvasSignature = () => {
    if (!canvasRef.current || !hasStroke) return;
    const compressed = compressCanvasSignature(canvasRef.current);
    onChange('Signed', compressed);
    setShowPad(false);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file);
      onChange('Uploaded', compressed);
      setShowPad(false);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Failed to process signature image.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={signatureStatus}
          onChange={(e) => onChange(e.target.value as SignatureStatus, signatureDataUrl)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="Pending">Pending</option>
          <option value="Signed">Signed (Confirmed)</option>
          <option value="Uploaded">Uploaded Image</option>
        </select>

        <button
          type="button"
          onClick={() => setShowPad((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
        >
          <PenTool className="w-3.5 h-3.5" />
          {showPad ? 'Hide Signature Pad' : 'Draw Signature'}
        </button>

        <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors whitespace-nowrap shrink-0">
          <Upload className="w-3.5 h-3.5" />
          Upload Image
          <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </label>

        {signatureDataUrl && (
          <button
            type="button"
            onClick={() => onChange('Pending', '')}
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Eraser className="w-3.5 h-3.5" />
            Clear Signature
          </button>
        )}
      </div>

      {showPad && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <p className="text-xs text-slate-600">
            Draw beneficiary signature below using mouse, stylus, or touch:
          </p>
          <canvas
            ref={canvasRef}
            width={340}
            height={120}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="w-full max-w-[340px] h-[120px] bg-white border border-slate-300 rounded touch-none cursor-crosshair"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearCanvas}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Reset Pad
            </button>
            <button
              type="button"
              disabled={!hasStroke}
              onClick={applyCanvasSignature}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              Save Signature
            </button>
          </div>
        </div>
      )}

      {signatureDataUrl && (
        <div className="inline-block p-2 bg-white border border-slate-200 rounded-lg">
          <img
            src={signatureDataUrl}
            alt="Beneficiary Signature"
            referrerPolicy="no-referrer"
            className="h-12 w-auto object-contain"
          />
        </div>
      )}
    </div>
  );
}
