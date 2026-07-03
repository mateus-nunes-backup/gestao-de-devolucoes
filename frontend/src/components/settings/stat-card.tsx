interface StatCardProps {
  label: string;
  value: string;
  hint: string;
}

export function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-[#e5eaf2] bg-white p-4 shadow">
      <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-[#7a8499]">{label}</span>
      <strong className="mt-2 block text-2xl text-[#1f2937]">{value}</strong>
      <span className="mt-1 block text-sm text-[#667085]">{hint}</span>
    </div>
  );
}
