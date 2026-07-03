interface ActionCardProps {
  icon: string;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  primary?: boolean;
}

export function ActionCard({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  primary = false,
}: ActionCardProps) {
  return (
    <div className="rounded-2xl border border-[#e5eaf2] bg-[#fbfcff] p-4">
      <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#edf0ff] text-[10px] font-extrabold text-[#4459d9]">{icon}</div>
      <h3 className="mt-4 text-base">{title}</h3>
      <p className="mt-1.5 min-h-[44px] text-sm text-[#667085]">{description}</p>
      <button
        onClick={onAction}
        className={`mt-4 rounded-lg px-3.5 py-2 text-sm font-bold transition-colors ${
          primary
            ? 'bg-[#4459d9] text-white hover:bg-[#3448bd]'
            : 'border border-[#e5eaf2] bg-white text-[#49526a] hover:border-[#ccd4e4] hover:bg-[#f9faff]'
        }`}
      >
        {actionLabel}
      </button>
    </div>
  );
}
