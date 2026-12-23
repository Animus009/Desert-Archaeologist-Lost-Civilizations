import React, { useRef, useState } from 'react';

interface MobileControlsProps {
  visible: boolean;
  scale: number;
  opacity: number;
  onMove: (x: number, y: number) => void;
  onJump: () => void;
  onAction: () => void;
  onInteract: () => void;
  onLook: (dx: number, dy: number) => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  scale,
  opacity,
  onMove,
  onJump,
  onAction,
  onInteract,
  onLook,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const lookRef = useRef<{ x: number; y: number } | null>(null);

  if (!visible) return null;

  const handleStickMove = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20" style={{ opacity }}>
      {/* Right-side invisible touch look pad */}
      <div
        className="pointer-events-auto absolute top-28 right-0 bottom-36 left-1/2"
        onTouchStart={(e) => {
          const t = e.touches[0];
          lookRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchMove={(e) => {
          if (!lookRef.current) return;
          const t = e.touches[0];
          onLook((t.clientX - lookRef.current.x) * 1.4, (t.clientY - lookRef.current.y) * 1.4);
          lookRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={() => {
          lookRef.current = null;
        }}
      />

      {/* Left Virtual Movement Joystick */}
      <div
        ref={baseRef}
        className="pointer-events-auto absolute bottom-20 left-5 w-24 h-24 rounded-full border-2 border-[#d8a64f]/60 bg-[#14100c]/65 flex items-center justify-center"
        style={{ transform: `scale(${scale})`, transformOrigin: 'bottom left' }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          handleStickMove(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          handleStickMove(t.clientX, t.clientY);
        }}
        onTouchEnd={() => {
          setKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
      >
        <div
          className="w-10 h-10 rounded-full bg-[#d8a64f]/90 border border-[#f5ecd9]"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Action Buttons */}
      <div
        className="pointer-events-auto absolute bottom-20 right-5 flex flex-col gap-2"
        style={{ transform: `scale(${scale})`, transformOrigin: 'bottom right' }}
      >
        <div className="flex gap-2">
          <button onTouchStart={onInteract} onClick={onInteract} className="w-12 h-12 rounded-full bg-[#2ea89c]/90 text-[#14100c] font-bold text-xs border border-white/40">
            USE
          </button>
          <button onTouchStart={onJump} onClick={onJump} className="w-12 h-12 rounded-full bg-[#14100c]/80 text-[#f5ecd9] font-bold text-[10px] border border-[#d8a64f]/60">
            JUMP
          </button>
        </div>
        <button onTouchStart={onAction} onClick={onAction} className="w-full h-12 rounded-full bg-[#d8a64f]/95 text-[#14100c] font-bold text-xs border border-white/40">
          DIG / ACT
        </button>
      </div>
    </div>
  );
};
