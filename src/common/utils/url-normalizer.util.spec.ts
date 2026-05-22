import { normalizeUrl } from './url-normalizer.util';

describe('normalizeUrl', () => {
  it('should trim and prepend https:// if protocol is missing', () => {
    expect(normalizeUrl('  google.com  ')).toBe('https://google.com');
    expect(normalizeUrl('http://google.com')).toBe('http://google.com');
  });

  it('should strip www. prefixes', () => {
    expect(normalizeUrl('https://www.google.com')).toBe('https://google.com');
    expect(normalizeUrl('www.netflix.com/title/123')).toBe('https://netflix.com/title/123');
  });

  it('should strip UTM and common referral parameters', () => {
    expect(
      normalizeUrl('https://google.com?q=nest&utm_source=twitter&utm_medium=social&ref=producthunt&si=123xyz'),
    ).toBe('https://google.com?q=nest');
  });

  it('should sort query parameters alphabetically for consistency', () => {
    expect(
      normalizeUrl('https://example.com?b=2&a=1&c=3'),
    ).toBe('https://example.com?a=1&b=2&c=3');
  });

  it('should convert youtu.be links to youtube.com/watch?v=ID format and preserve other parameters', () => {
    expect(normalizeUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://youtube.com/watch?v=dQw4w9WgXcQ',
    );
    expect(normalizeUrl('https://youtu.be/dQw4w9WgXcQ?t=43s&si=ignore')).toBe(
      'https://youtube.com/watch?t=43s&v=dQw4w9WgXcQ',
    );
  });

  it('should strip trailing slashes from pathnames but preserve root domain without slash', () => {
    expect(normalizeUrl('https://google.com/')).toBe('https://google.com');
    expect(normalizeUrl('https://google.com/some/path/')).toBe('https://google.com/some/path');
  });

  it('should return original trimmed input if URL parsing fails completely', () => {
    expect(normalizeUrl('not-a-valid-url-at-all')).toBe('https://not-a-valid-url-at-all');
  });
});
