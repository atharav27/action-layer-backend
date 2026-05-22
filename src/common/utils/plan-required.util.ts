import { ContentType } from '@prisma/client';

const LEARNING_KEYWORDS = [
  'learn',
  'tutorial',
  'guide',
  'course',
  'how to',
  'how-to',
  'deep dive',
  'deepdive',
  'introduction to',
  'intro to',
  'masterclass',
  'roadmap',
  'syllabus',
  'explained',
  'cracking',
  'bootcamp',
  'complete guide',
  'ultimate guide',
  'handbook',
  'crash course',
];

export function detectIsPlanRequired(
  title: string | null | undefined,
  contentType: ContentType,
): boolean | null {
  if (contentType === ContentType.PLAYLIST || contentType === ContentType.PDF) {
    return true;
  }
  if (contentType === ContentType.BOOKMARK) {
    return false;
  }

  // Check title for keywords
  const normalizedTitle = title?.toLowerCase().trim() || '';
  const hasKeyword = LEARNING_KEYWORDS.some((keyword) =>
    normalizedTitle.includes(keyword),
  );

  if (contentType === ContentType.VIDEO || contentType === ContentType.ARTICLE) {
    return hasKeyword ? true : null;
  }

  if (contentType === ContentType.AUDIO) {
    return hasKeyword ? true : false;
  }

  return null;
}
