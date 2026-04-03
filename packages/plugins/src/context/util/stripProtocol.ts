/**
 * Strip protocol from URL
 * @param url - URL to strip protocol from
 * @returns URL without protocol
 * @example stripProtocol('https://example.com') // 'example.com'
 */
export function stripProtocol(url: string): string {
  return url.replace(/^https?:\/\//, '');
}
