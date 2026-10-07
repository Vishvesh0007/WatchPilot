/**
 * Text and URL Sanitizer
 * Enforces zero-URL policy on user-generated reviews, suggestions, and public submissions.
 */

const URL_PATTERN = new RegExp(
  "https?:\\/\\/|" + // http:// or https://
    "www\\.[a-z0-9-]+\\.[a-z]+|" + // www.example.com
    "\\b[a-z0-9-]+\\.(com|org|net|io|co|cc|me|app|dev|to|ru|xyz|tv|site|online|info|biz|top|club|link|vip)\\b|" + // common domains
    "\\b\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\b|" + // IPv4 addresses
    "magnet:\\?|torrent", // legal-scan: regex pattern blocking illicit transfer schemes
  "i"
);

export function containsUrl(text: string): boolean {
  if (!text || typeof text !== "string") return false;
  return URL_PATTERN.test(text);
}

export function validateZeroUrlText(
  text: string,
  fieldName: string = "Content"
): { isValid: boolean; error?: string } {
  if (!text || typeof text !== "string") {
    return { isValid: false, error: `${fieldName} cannot be empty.` };
  }

  if (containsUrl(text)) {
    return {
      isValid: false,
      error: `${fieldName} contains links or website addresses. External URLs are strictly prohibited on WatchPilot.`,
    };
  }

  return { isValid: true };
}

export function sanitizeText(text: string): string {
  if (!text || typeof text !== "string") return "";
  return text
    .trim()
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F]/g, "");
}
