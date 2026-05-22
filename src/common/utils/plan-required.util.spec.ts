import { ContentType } from '@prisma/client';
import { detectIsPlanRequired } from './plan-required.util';

describe('detectIsPlanRequired', () => {
  it('should return true for PLAYLIST and PDF regardless of the title', () => {
    expect(detectIsPlanRequired('Some playlist title', ContentType.PLAYLIST)).toBe(true);
    expect(detectIsPlanRequired(null, ContentType.PLAYLIST)).toBe(true);
    expect(detectIsPlanRequired('Some PDF document', ContentType.PDF)).toBe(true);
    expect(detectIsPlanRequired(undefined, ContentType.PDF)).toBe(true);
  });

  it('should return false for BOOKMARK regardless of the title', () => {
    expect(detectIsPlanRequired('Some learning course bookmark', ContentType.BOOKMARK)).toBe(false);
    expect(detectIsPlanRequired(null, ContentType.BOOKMARK)).toBe(false);
  });

  it('should return true for VIDEO if the title contains learning keywords (case-insensitive), otherwise null', () => {
    expect(detectIsPlanRequired('Learn NestJS in 3 Hours', ContentType.VIDEO)).toBe(true);
    expect(detectIsPlanRequired('HOW-TO build an API', ContentType.VIDEO)).toBe(true);
    expect(detectIsPlanRequired('Complete guide to TypeScript', ContentType.VIDEO)).toBe(true);
    
    expect(detectIsPlanRequired('Cute cats playing compilation', ContentType.VIDEO)).toBeNull();
    expect(detectIsPlanRequired('', ContentType.VIDEO)).toBeNull();
    expect(detectIsPlanRequired(null, ContentType.VIDEO)).toBeNull();
  });

  it('should return true for ARTICLE if the title contains learning keywords (case-insensitive), otherwise null', () => {
    expect(detectIsPlanRequired('NestJS roadmap for 2026', ContentType.ARTICLE)).toBe(true);
    expect(detectIsPlanRequired('deep dive into database design', ContentType.ARTICLE)).toBe(true);
    
    expect(detectIsPlanRequired('Breaking News: Tech conference starts', ContentType.ARTICLE)).toBeNull();
    expect(detectIsPlanRequired(null, ContentType.ARTICLE)).toBeNull();
  });

  it('should return true for AUDIO if the title contains learning keywords, otherwise false', () => {
    expect(detectIsPlanRequired('Podcast: Intro to AI agents', ContentType.AUDIO)).toBe(true);
    expect(detectIsPlanRequired('Crash course in branding podcast', ContentType.AUDIO)).toBe(true);
    
    expect(detectIsPlanRequired('Lofi hiphop beats to relax/study to', ContentType.AUDIO)).toBe(false);
    expect(detectIsPlanRequired(null, ContentType.AUDIO)).toBe(false);
  });
});
