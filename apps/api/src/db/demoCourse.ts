import { randomUUID } from 'crypto';
import type { RowDataPacket } from 'mysql2';
import { config } from '../config';
import { exec, query, withTransaction } from './pool';

const WEB_SLUG = 'complete-web-development-bootcamp';
const AI_SLUG = 'ai-automation';

const WEB_THUMBNAIL =
  'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1400&q=80';
const AI_THUMBNAIL =
  'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1400&q=80';

const WEB_CHAPTERS = [
  'Getting Started with the Web',
  'HTML Foundations',
  'CSS Layout and Design',
  'Responsive Design',
  'JavaScript Essentials',
  'DOM and Browser APIs',
  'Modern JavaScript',
  'React Fundamentals',
  'React Projects',
  'Node.js and APIs',
  'Databases and Auth',
  'Deploy and Ship',
];

const AI_CHAPTERS = [
  'What AI Automation Is',
  'Prompts and Workflows',
  'Connecting Your Tools',
  'Shipping an Automated Process',
];

type CourseSeed = {
  slug: string;
  titleMatch: string;
  title: string;
  subtitle: string;
  description: string;
  thumbnail: string;
  price: number;
  compareAtPrice: number | null;
  isFree: boolean;
  students: number;
  rating: number;
  chapters: string[];
  lessonCounts: number[];
  totalMinutes: number;
  categorySlug: string;
  categoryName: string;
  categoryDescription: string;
};

const COURSES: CourseSeed[] = [
  {
    slug: WEB_SLUG,
    titleMatch: '%Web Development%',
    title: 'Complete Web Development Bootcamp',
    subtitle: 'From HTML to React and Node — build real projects end to end.',
    description: 'Learn HTML, CSS, JavaScript, React, Node.js and build real projects from zero to hero.',
    thumbnail: WEB_THUMBNAIL,
    price: 0,
    compareAtPrice: null,
    isFree: true,
    students: 2340,
    rating: 4.8,
    chapters: WEB_CHAPTERS,
    lessonCounts: [4, 4, 4, 4, 4, 4, 4, 4, 4, 3, 3, 3],
    totalMinutes: 1200,
    categorySlug: 'development',
    categoryName: 'Development',
    categoryDescription: 'Programming, web, and software courses.',
  },
  {
    slug: AI_SLUG,
    titleMatch: '%AI Automation%',
    title: 'AI Automation',
    subtitle: 'Build practical automations with AI tools and ship them.',
    description: 'Learn how to design prompts, connect everyday tools, and ship AI automations you can run for real work.',
    thumbnail: AI_THUMBNAIL,
    price: 49,
    compareAtPrice: 99,
    isFree: false,
    students: 860,
    rating: 4.7,
    chapters: AI_CHAPTERS,
    lessonCounts: [3, 3, 3, 3],
    totalMinutes: 480,
    categorySlug: 'ai-automation',
    categoryName: 'AI Automation',
    categoryDescription: 'ChatGPT, AI workflows, and business automation courses.',
  },
];

async function ensureCurriculum(courseId: string, seed: CourseSeed) {
  const expectedLessons = seed.lessonCounts.reduce((sum, count) => sum + count, 0);
  const counts = await query<RowDataPacket & { sections: number; lessons: number }>(
    `SELECT
       (SELECT COUNT(*) FROM sections WHERE course_id = :courseId) AS sections,
       (SELECT COUNT(*) FROM lessons l JOIN sections s ON s.id = l.section_id WHERE s.course_id = :courseId) AS lessons`,
    { courseId },
  );
  const sections = Number(counts[0]?.sections ?? 0);
  const lessons = Number(counts[0]?.lessons ?? 0);
  if (sections === seed.chapters.length && lessons === expectedLessons) return;

  await withTransaction(async (conn) => {
    await conn.query(
      `DELETE l FROM lessons l
       INNER JOIN sections s ON s.id = l.section_id
       WHERE s.course_id = ?`,
      [courseId],
    );
    await conn.query('DELETE FROM sections WHERE course_id = ?', [courseId]);

    let lessonIndex = 0;
    const minutesPerLesson = Math.round(seed.totalMinutes / expectedLessons);

    for (let chapterIndex = 0; chapterIndex < seed.chapters.length; chapterIndex += 1) {
      const sectionId = randomUUID();
      const chapter = seed.chapters[chapterIndex];
      await conn.query(
        `INSERT INTO sections (id, course_id, title, position) VALUES (?, ?, ?, ?)`,
        [sectionId, courseId, chapter, chapterIndex + 1],
      );
      const count = seed.lessonCounts[chapterIndex];
      for (let i = 0; i < count; i += 1) {
        lessonIndex += 1;
        await conn.query(
          `INSERT INTO lessons (id, section_id, title, content, duration_minutes, position, is_preview)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            sectionId,
            `${chapter}: Lesson ${i + 1}`,
            `In this lesson you will practice ${chapter.toLowerCase()}.`,
            minutesPerLesson,
            i + 1,
            lessonIndex <= 2 ? 1 : 0,
          ],
        );
      }
    }
  });
}

async function categoryIdBySlug(slug: string) {
  const existing = (
    await query<RowDataPacket & { id: string }>('SELECT id FROM categories WHERE slug = :slug LIMIT 1', { slug })
  )[0];
  return existing?.id ?? null;
}

async function ensureCategory(seed: CourseSeed) {
  const existing = await categoryIdBySlug(seed.categorySlug);
  if (existing) return existing;

  const id = randomUUID();
  try {
    await exec(
      `INSERT INTO categories (id, name, slug, description)
       VALUES (:id, :name, :slug, :description)`,
      { id, name: seed.categoryName, slug: seed.categorySlug, description: seed.categoryDescription },
    );
    return id;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== 'ER_DUP_ENTRY') throw error;
    const again = await categoryIdBySlug(seed.categorySlug);
    if (!again) throw error;
    return again;
  }
}

async function ownerId() {
  const email = config.adminEmail || 'maryamashfaqqq@gmail.com';
  const owner = (
    await query<RowDataPacket & { id: string }>(
      `SELECT id FROM users
       WHERE email = :email OR role = 'admin'
       ORDER BY (email = :email) DESC, created_at ASC
       LIMIT 1`,
      { email },
    )
  )[0];
  return owner?.id ?? null;
}

async function upsertCourse(seed: CourseSeed, instructorId: string, categoryId: string) {
  const existing = (
    await query<RowDataPacket & { id: string }>(
      `SELECT id FROM courses
       WHERE slug = :slug OR title LIKE :titleMatch
       ORDER BY slug = :slug DESC
       LIMIT 1`,
      { slug: seed.slug, titleMatch: seed.titleMatch },
    )
  )[0];

  const params = {
    instructorId,
    categoryId,
    title: seed.title,
    subtitle: seed.subtitle,
    description: seed.description,
    thumbnail: seed.thumbnail,
    price: seed.price,
    compareAtPrice: seed.compareAtPrice,
    isFree: seed.isFree ? 1 : 0,
    students: seed.students,
    rating: seed.rating,
  };

  let courseId = existing?.id;
  if (!courseId) {
    courseId = randomUUID();
    await exec(
      `INSERT INTO courses (
         id, instructor_id, category_id, title, slug, subtitle, description, thumbnail_url,
         price, compare_at_price, is_free, level, language, status, is_featured, showcase_students, showcase_rating
       ) VALUES (
         :id, :instructorId, :categoryId, :title, :slug, :subtitle, :description, :thumbnail,
         :price, :compareAtPrice, :isFree, 'beginner', 'English', 'published', 1, :students, :rating
       )`,
      { ...params, id: courseId, slug: seed.slug },
    );
  } else {
    await exec(
      `UPDATE courses
       SET instructor_id = :instructorId, category_id = :categoryId, title = :title, subtitle = :subtitle,
           description = :description, thumbnail_url = :thumbnail, price = :price, compare_at_price = :compareAtPrice,
           is_free = :isFree, level = 'beginner', status = 'published', is_featured = 1,
           showcase_students = :students, showcase_rating = :rating, rejection_reason = NULL
       WHERE id = :id`,
      { ...params, id: courseId },
    );
  }

  await ensureCurriculum(courseId, seed);
}

/** Keeps the public catalog on one free Web Development course and one paid AI Automation course. */
export async function ensureDemoCourse() {
  try {
    const instructorId = await ownerId();
    if (!instructorId) return;

    for (const seed of COURSES) {
      const categoryId = await ensureCategory(seed);
      await upsertCourse(seed, instructorId, categoryId);
    }

    await exec(
      `DELETE FROM categories
       WHERE slug = 'ai'
         AND NOT EXISTS (SELECT 1 FROM courses WHERE courses.category_id = categories.id)`,
    );
  } catch (error) {
    console.warn('[LearnHub] Demo course seed skipped:', error instanceof Error ? error.message : error);
  }
}
