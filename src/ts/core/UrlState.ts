/**
 * Query-string helpers, extracted verbatim from `Main` so they can be tested
 * without a WebGL application.
 *
 * Behaviour is intentionally preserved, including the quirks the shared-link
 * format depends on: `+` is decoded as a space, a present-but-empty parameter
 * returns `''` (not `null`), and removing a value cleans up a dangling `?`/`&`.
 */

export function getParameterByName(name: string, url: string = window.location.href): string | null {
  const escaped = name.replace(/[[\]]/g, '\\$&');
  const regex = new RegExp(`[?&]${escaped}(=([^&#]*)|&|#|$)`);
  const results = regex.exec(url);
  if (!results) return null;
  if (!results[2]) return '';
  return decodeURIComponent(results[2].replace(/\+/g, ' '));
}

export function updateQueryString(
  key: string,
  value?: string | null,
  url: string = window.location.href
): string {
  const re = new RegExp(`([?&])${key}=.*?(&|#|$)(.*)`, 'gi');
  let hash: string[] | undefined;

  if (re.test(url)) {
    if (typeof value !== 'undefined' && value !== null) {
      return url.replace(re, `$1${key}=${value}$2$3`);
    }
    hash = url.split('#');
    let stripped = hash[0].replace(re, '$1$3').replace(/(&|\?)$/, '');
    if (typeof hash[1] !== 'undefined' && hash[1] !== null) {
      stripped += `#${hash[1]}`;
    }
    return stripped;
  }

  if (typeof value !== 'undefined' && value !== null) {
    const separator = url.indexOf('?') !== -1 ? '&' : '?';
    hash = url.split('#');
    let next = `${hash[0]}${separator}${key}=${value}`;
    if (typeof hash[1] !== 'undefined' && hash[1] !== null) {
      next += `#${hash[1]}`;
    }
    return next;
  }

  return url;
}

/** URL carrying `seed`, with the previous entry replaced in history. */
export function seedUrl(seed: string, url: string = window.location.href): string {
  return updateQueryString('seed', encodeURIComponent(seed), url);
}
