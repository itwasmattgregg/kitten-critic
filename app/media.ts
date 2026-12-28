const MAX_URL_LENGTH = 500;

function parseUrl(url: string) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/**
 * Kitten URLs are rendered as <img>/<video> sources for every user, so only
 * media hosted by Imgur may be stored or displayed.
 */
export function isAllowedKittenUrl(url: string) {
  if (url.length > MAX_URL_LENGTH) return false;

  const parsed = parseUrl(url);
  if (!parsed || parsed.protocol !== "https:") return false;

  return (
    parsed.hostname === "imgur.com" || parsed.hostname.endsWith(".imgur.com")
  );
}

export function isVideoUrl(url: string) {
  const parsed = parseUrl(url);
  return parsed !== null && /\.(mp4|webm)$/i.test(parsed.pathname);
}
