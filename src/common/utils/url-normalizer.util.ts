export function normalizeUrl(url: string): string {
  if (!url) return '';

  let cleaned = url.trim();
  // Ensure protocol exists
  if (!/^https?:\/\//i.test(cleaned)) {
    cleaned = 'https://' + cleaned;
  }

  try {
    const parsed = new URL(cleaned);

    // 1. YouTube Conversion: youtu.be/ID -> youtube.com/watch?v=ID
    if (parsed.hostname.toLowerCase() === 'youtu.be') {
      const videoId = parsed.pathname.substring(1); // remove leading '/'
      parsed.host = 'youtube.com';
      parsed.pathname = '/watch';
      if (videoId) {
        parsed.searchParams.set('v', videoId);
      }
    }

    // 2. Strip www. prefix
    if (parsed.hostname.toLowerCase().startsWith('www.')) {
      parsed.hostname = parsed.hostname.substring(4);
    }

    // 3. Strip UTM and referral params
    const keysToRemove: string[] = [];
    parsed.searchParams.forEach((_, key) => {
      const lowerKey = key.toLowerCase();
      if (
        lowerKey.startsWith('utm_') ||
        ['ref', 'si', 'fbclid', 'gclid', 'msclkid', 'aff'].includes(lowerKey)
      ) {
        keysToRemove.push(key);
      }
    });
    keysToRemove.forEach((key) => parsed.searchParams.delete(key));

    // Sort parameters to ensure consistent ordering
    parsed.searchParams.sort();

    // 4. Remove trailing slash from pathname except if it is root
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }

    // Reconstruct the URL string
    let result = parsed.toString();

    // Remove root trailing slash for cleaner URLs (e.g. https://google.com/ -> https://google.com or https://google.com/?q=nest -> https://google.com?q=nest)
    if (parsed.pathname === '/') {
      const searchFor = parsed.host + '/';
      const idx = result.indexOf(searchFor);
      if (idx !== -1) {
        const slashIdx = idx + parsed.host.length;
        const nextChar = result[slashIdx + 1];
        if (!nextChar || nextChar === '?' || nextChar === '#') {
          result = result.slice(0, slashIdx) + result.slice(slashIdx + 1);
        }
      }
    }

    return result;
  } catch {
    return url.trim();
  }
}
