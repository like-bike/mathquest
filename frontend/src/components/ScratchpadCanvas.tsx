import React, { useEffect, useRef, useState } from 'react';
import { Pencil, Eraser, Trash2, Undo2, Sparkles, Loader2 } from 'lucide-react';

interface ScratchpadCanvasProps {
  onSendToAi?: (file: File) => Promise<void>;
  sendingToAi?: boolean;
}

const COLORS = [
  { name: '亮白', hex: '#f8fafc' },
  { name: '青蓝', hex: '#38bdf8' },
  { name: '琥珀', hex: '#fbbf24' },
  { name: '玫红', hex: '#fb7185' },
];

export const ScratchpadCanvas: React.FC<ScratchpadCanvasProps> = ({
  onSendToAi,
  sendingToAi = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState('#f8fafc');
  const [eraser, setEraser] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Subtle math grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 24; x < canvas.width; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 24; y < canvas.height; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  };

  useEffect(() => {
    initCanvas();
  }, []);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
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
    setHistory((prev) => [...prev.slice(-14), canvas.toDataURL('image/png')]);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = eraser ? '#090f1d' : color;
    ctx.lineWidth = eraser ? 18 : 2.6;
    setDrawing(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    setDrawing(false);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = prev;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      setHistory((prev) => [...prev.slice(-14), canvas.toDataURL('image/png')]);
    }
    initCanvas();
  };

  const handleAskAi = () => {
    const canvas = canvasRef.current;
    if (!canvas || !onSendToAi) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], 'scratchpad.png', { type: 'image/png' });
      onSendToAi(file);
    }, 'image/png');
  };

  return (
    <div className="rounded-2xl bg-[#090f1d] border border-cyan-500/30 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              title={c.name}
              onClick={() => {
                setColor(c.hex);
                setEraser(false);
              }}
              className={`w-5 h-5 rounded-full border-2 cursor-pointer transition ${
                !eraser && color === c.hex ? 'border-cyan-400 scale-110' : 'border-slate-700'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          ))}
          <button
            type="button"
            onClick={() => setEraser((v) => !v)}
            className={`ml-1 px-2 py-1 rounded-lg text-[11px] flex items-center gap-1 border cursor-pointer ${
              eraser
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            {eraser ? <Eraser className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
            {eraser ? '橡皮擦' : '画笔'}
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="px-2 py-1 rounded-lg text-[11px] bg-slate-900 border border-slate-700 text-slate-300 hover:text-white disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3 h-3" /> 撤销
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="px-2 py-1 rounded-lg text-[11px] bg-slate-900 border border-slate-700 text-rose-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" /> 清空
          </button>
        </div>

        {onSendToAi && (
          <button
            type="button"
            onClick={handleAskAi}
            disabled={sendingToAi}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {sendingToAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {sendingToAi ? '正在识别草稿...' : '把草稿发给 AI 识别/检查'}
          </button>
        )}
      </div>

      <canvas
        ref={canvasRef}
        width={720}
        height={240}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-[210px] rounded-xl border border-slate-800 touch-none cursor-crosshair block"
      />
      <div className="text-[11px] text-slate-500">
        支持鼠标 / 平板触控笔 / 手机手指直接演算；写完后点击右上角按钮即可把草稿识别为答案或发给 AI 导师检查。
      </div>
    </div>
  );
};
