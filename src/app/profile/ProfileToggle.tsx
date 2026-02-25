'use client';

import { useState, useEffect } from 'react';

/* ---- Section header component ---- */
export function SectionHeader({ label }: { label: string }) {
  return (
    <div className="px-4 pt-4 pb-3">
      <h3 className="text-[11px] font-heading font-semibold uppercase tracking-wider text-text-secondary">
        {label}
      </h3>
    </div>
  );
}

/* ---- Toggle row with icon ---- */
export function ToggleRow({
  icon,
  label,
  description,
  enabled,
  onChange,
}: {
  icon?: React.ReactNode;
  label: string;
  description: string;
  enabled: boolean;
  onChange?: (value: boolean) => Promise<boolean>;
}) {
  const [isOn, setIsOn] = useState(enabled);

  useEffect(() => {
    setIsOn(enabled);
  }, [enabled]);

  async function handleClick() {
    const next = !isOn;
    setIsOn(next);

    if (onChange) {
      const success = await onChange(next);
      if (!success) {
        setIsOn(!next);
      }
    }
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-start gap-3 flex-1 min-w-0">
        {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-medium text-text-primary leading-tight">{label}</p>
          <p className="text-sm text-text-tertiary mt-0.5 leading-snug">{description}</p>
        </div>
      </div>
      <button
        role="switch"
        aria-checked={isOn}
        aria-label={label}
        onClick={handleClick}
        className={`relative w-12 h-7 rounded-full transition-all duration-200 shrink-0 ${
          isOn ? 'bg-accent-lime shadow-[0_0_12px_rgba(196,244,65,0.25)]' : 'bg-overlay-hover'
        }`}
      >
        <div
          className={`absolute top-[3px] w-[22px] h-[22px] rounded-full shadow-sm transition-all duration-200 ${
            isOn ? 'translate-x-[23px] bg-white' : 'translate-x-[3px] bg-foreground/70'
          }`}
        />
      </button>
    </div>
  );
}

/* ---- Mini toggle for notification type grid ---- */
export function MiniToggle({
  enabled,
  disabled,
  onChange,
  label,
}: {
  enabled: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!enabled);
      }}
      className={`relative w-10 h-[22px] rounded-full transition-all duration-200 ${
        disabled
          ? 'bg-overlay-subtle cursor-not-allowed'
          : enabled
            ? 'bg-accent-lime shadow-[0_0_8px_rgba(196,244,65,0.2)]'
            : 'bg-overlay-hover'
      }`}
    >
      <div
        className={`absolute top-[3px] w-4 h-4 rounded-full shadow-sm transition-all duration-200 ${
          disabled ? 'bg-foreground/20' : enabled ? 'bg-white' : 'bg-foreground/60'
        } ${enabled ? 'translate-x-[21px]' : 'translate-x-[3px]'}`}
      />
    </button>
  );
}
