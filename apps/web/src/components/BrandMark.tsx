import Link from 'next/link';

/** LearnHub wordmark: "Learn" black, "Hub" plum. */
export function BrandMark({
  href = '/',
  className = 'font-display text-2xl tracking-tight',
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link href={href} className={className}>
      <span className="text-ink dark:text-white">Learn</span>
      <span className="text-plum">Hub</span>
    </Link>
  );
}

export function BrandText({ className = 'font-display text-2xl tracking-tight' }: { className?: string }) {
  return (
    <span className={className}>
      <span className="text-ink dark:text-white">Learn</span>
      <span className="text-plum">Hub</span>
    </span>
  );
}
