import Link from 'next/link';
import { Star } from 'lucide-react';
import type { Course } from '@/lib/types';
import { fullName, levelLabel, money, priceLabel } from '@/lib/format';
import { Badge, buttonClass } from './ui';

export function CourseArt({
  title,
  url,
  className = '',
}: {
  title: string;
  url: string | null;
  className?: string;
}) {
  if (url) {
    return <img src={url} alt="" className={`h-full w-full object-cover ${className}`} />;
  }
  return (
    <div className={`flex h-full w-full items-end bg-[linear-gradient(150deg,#111111_0%,#333333_58%,#6E224F_100%)] p-4 ${className}`}>
      <span className="font-display text-4xl text-white">{title.slice(0, 1).toUpperCase()}</span>
    </div>
  );
}

export function Stars({ value }: { value: number | null }) {
  const rating = value ?? 0;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-ink-soft dark:text-gray-300">
      <Star className={`h-4 w-4 ${rating ? 'fill-plum text-plum' : 'text-line'}`} />
      {value == null ? 'New' : value.toFixed(1)}
    </span>
  );
}

export function CourseCard({ course, currency }: { course: Course; currency: string }) {
  const badge = course.badge || (course.isFeatured ? 'Best Seller' : null);
  return (
    <Link href={`/courses/${course.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition hover:-translate-y-0.5 hover:border-plum/30 hover:shadow-card dark:border-white/10 dark:bg-[#1A1A2E]">
      <div className="relative aspect-[16/10] overflow-hidden">
        <CourseArt title={course.title} url={course.thumbnailUrl} className="transition duration-500 group-hover:scale-[1.03]" />
        {badge ? (
          <span className="absolute left-3 top-3">
            <Badge tone="plum">{badge}</Badge>
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-3 text-xs uppercase tracking-wide">
          <span className="rounded-full bg-plum-mist px-2 py-0.5 font-medium text-plum">{course.category.name}</span>
          <span className="text-muted">{levelLabel(course.level)}</span>
        </div>
        <h3 className="mt-2 font-display text-2xl leading-tight text-ink dark:text-white">{course.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted dark:text-gray-300">{course.subtitle || course.description}</p>
        <div className="mt-auto flex items-center justify-between pt-4 text-sm">
          <span className="text-ink-soft dark:text-gray-300">{fullName(course.instructor)}</span>
          <span className="flex items-center gap-2 font-medium">
            {course.compareAtPrice && course.compareAtPrice > course.price ? (
              <span className="text-xs text-muted line-through">{money(course.compareAtPrice, currency)}</span>
            ) : null}
            <span className="text-plum">{priceLabel(course, currency)}</span>
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-muted">
          <span className="inline-flex items-center gap-2">
            <Stars value={course.ratingAverage} />
            <span>({course.enrollmentCount.toLocaleString()} students)</span>
          </span>
          <span>{course.lessonCount} lessons</span>
        </div>
        <span className={`${buttonClass('primary', 'sm')} mt-4 w-full`}>View Course</span>
      </div>
    </Link>
  );
}
