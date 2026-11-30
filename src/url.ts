// チェック不要とするスキーム一覧
const SKIP_SCHEMES = ['mailto:', 'javascript:', 'tel:', 'data:', 'blob:'];

/**
 * hrefを種別に分類
 * - skipped:チェック不要（mailtoや#単体など）
 * - anchor-only:同一ページ内アンカー（#id）
 * - url:通常のURL相対・絶対問わずfetchで確認）
 * @param href - href属性の値
 * @returns hrefの種別
 */
export function classifyHref(href: string) {
  const trimmed = href.trim();
  // 空文字列や#単体の場合
  if (!trimmed || trimmed === '#') return 'skipped';

  const lower = trimmed.toLowerCase();
  // チェック不要スキームの場合
  if (SKIP_SCHEMES.some((scheme) => lower.startsWith(scheme))) {
    return 'skipped';
  }

  // 同一ページ内アンカーの場合
  if (trimmed.startsWith('#') && trimmed.length > 1) {
    return 'anchor-only';
  }

  // 通常のURLの場合
  return 'url';
}

/**
 * 結果テーブルに表示するリンクテキストを取得
 * @param anchor - a要素
 * @returns リンクテキスト
 */
export function getLinkText(anchor: HTMLAnchorElement) {
  // a要素にテキストが存在する場合
  const text = anchor.textContent?.trim() ?? '';
  if (text) return text;

  // a要素にaria-label属性が存在する場合
  const ariaLabel = anchor.getAttribute('aria-label')?.trim() ?? '';
  if (ariaLabel) return ariaLabel;

  // a要素にimg[alt]属性が存在する場合
  const imgAlts = [...anchor.querySelectorAll('img')]
    .map((img) => img.getAttribute('alt')?.trim() ?? '')
    .filter(Boolean);
  if (imgAlts.length > 0) return imgAlts.join(' / ');

  // a要素にsvg > titleが存在する場合
  const svgTitles = [...anchor.querySelectorAll('svg > title')]
    .map((el) => el.textContent?.trim() ?? '')
    .filter(Boolean);
  if (svgTitles.length > 0) return svgTitles.join(' / ');

  // 上記のいずれも存在しない場合
  return '';
}

/**
 * hrefを現在ページ基準で絶対URLに変換
 * @param href - href属性の値
 * @param base - 現在ページのURL
 * @returns 絶対URL
 */
export function resolveUrl(href: string, base: string) {
  try {
    return new URL(href, base);
  } catch {
    return null;
  }
}

/**
 * ハッシュを除いたページURLを取得
 * @param url - URLオブジェクト
 * @returns ハッシュを除いたページURL
 */
export function pageUrlWithoutHash(url: URL) {
  return url.origin + url.pathname + url.search;
}

/**
 * 2つの URL が同一ページ（オリジン・パス・クエリ一致）かどうか
 * @param a - URLオブジェクト
 * @param b - URLオブジェクト
 * @returns 同一ページかどうか
 */
export function isSamePage(a: URL, b: URL) {
  return a.origin === b.origin && a.pathname === b.pathname && a.search === b.search;
}
