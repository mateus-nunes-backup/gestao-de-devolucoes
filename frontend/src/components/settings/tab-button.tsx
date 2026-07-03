'use client';

interface TabButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
}

export function TabButton({ label, active, onClick }: TabButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
        active
          ? 'border-[#4459d9] bg-[#4459d9] text-white'
          : 'border-[#d9dfeb] bg-white text-[#49526a] hover:bg-[#f9faff]'
      }`}
    >
      {label}
    </button>
  );
}
