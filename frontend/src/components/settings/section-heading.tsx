interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  description: string;
  compact?: boolean;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  compact = false,
}: SectionHeadingProps) {
  return (
    <div>
      <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#4459d9]">{eyebrow}</p>
      <h2 className={`mt-1 ${compact ? 'text-lg' : 'text-xl'} -tracking-[0.25px]`}>{title}</h2>
      <p className="mt-1 text-sm text-[#667085]">{description}</p>
    </div>
  );
}
