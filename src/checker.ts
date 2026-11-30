import type { CheckStatus, LinkCheckResult } from './types';
import {
  classifyHref,
  getLinkText,
  isSamePage,
  pageUrlWithoutHash,
  resolveUrl,
} from './url';

// アンカーリンク検証用HTMLのキャッシュ
const htmlCache = new Map();
// 同時に実行できるリンクチェック数の上限
const CONCURRENCY = 5;

/**
 * ページ内の全てのa要素を収集してリンクチェックを実行する
 * @returns リンクチェックの結果の配列
 */
export async function checkAllLinks() {
  // HTMLのキャッシュをクリア
  htmlCache.clear();

  // a要素を取得
  const anchors = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')];
  // リンクチェックを並列実行
  return checkLinksWithConcurrency(anchors);
}

/**
 * a要素のリンクチェックを並列実行
 * @param anchors - a要素の配列
 * @returns リンクチェックの結果の配列
 */
async function checkLinksWithConcurrency(
  anchors: HTMLAnchorElement[],
) {
  // リンクチェックの結果を格納する配列
  const results = new Array<LinkCheckResult>(anchors.length);
  // 現在チェック中のa要素のインデックス
  let currentIndex = 0;
  // 並列実行できるスロット数
  const parallelCount = Math.min(CONCURRENCY, anchors.length);
  // 並列実行のPromiseを格納する配列
  const runningChecks = [];

  // 並列実行のスロットの準備
  for (let i = 0; i < parallelCount; i++) {
    runningChecks.push(
      (async () => {
        // 各スロットでa要素のリンクチェックを順次実行
        while (currentIndex < anchors.length) {
          const index = currentIndex;
          currentIndex++;
          results[index] = await checkSingleLink(anchors[index]);
        }
      })(),
    );
  }
  // 並列処理完了を待って結果を返す
  await Promise.all(runningChecks);
  return results;
}

/**
 * a要素1件のhref種別に応じて適切なチェック処理を呼び出す
 * @param anchor - a要素
 * @returns リンクチェックの結果
 */
async function checkSingleLink(anchor: HTMLAnchorElement): Promise<LinkCheckResult> {
  // href属性を取得・判定
  // 空文字列や#単体、mailto:などの場合は'skipped'、#idの場合は'anchor-only'、それ以外は'url'
  const href = anchor.getAttribute('href') ?? '';
  const kind = classifyHref(href);
  const linkText = getLinkText(anchor) || '(テキストなし)';

  // チェック不要の場合
  if (kind === 'skipped') {
    return {
      linkText,
      href,
      status: 'skipped',
    };
  }

  // 同一ページ内アンカーの場合
  if (kind === 'anchor-only') {
    return {
      linkText,
      href,
      status: checkAnchor(anchor),
    };
  }

  // 通常のURLの場合
  return {
    linkText,
    href,
    status: await checkUrl(anchor),
  };
}

/**
 * 同一ページ内アンカーのチェック
 * @param anchor - a要素
 * @returns アンカーの存在状態（存在する場合：'exists'、存在しない場合：'not-found'）
 */
function checkAnchor(anchor: HTMLAnchorElement): CheckStatus {
  // アンカーIDを取得
  const href = anchor.getAttribute('href') ?? '';
  const anchorId = decodeURIComponent(href.slice(1));

  // アンカーが存在するかを確認
  const exists = hasAnchorInDocument(document, anchorId);
  return exists ? 'exists' : 'not-found';
}

/**
 * HTML要素に指定IDまたはname属性のアンカーが存在するかを確認
 * @param doc - HTML要素
 * @param id - アンカーID
 * @returns アンカーが存在するかどうか
 */
function hasAnchorInDocument(doc: Document, id: string) {
  // IDが指定されていない場合
  if (!id) return false;
  // IDが存在する場合
  if (doc.getElementById(id)) return true;
  // name属性が存在する場合
  if (doc.getElementsByName(id).length > 0) return true;
  return false;
}

/**
 * 通常URLのチェック
 * @param anchor - a要素
 * @returns リンクチェックの結果
 */
async function checkUrl(anchor: HTMLAnchorElement): Promise<CheckStatus> {
  // hrefを現在ページ基準で絶対URLに変換
  const href = anchor.getAttribute('href') ?? '';
  const resolved = resolveUrl(href, location.href);
  // 変換できない場合は存在しないと判定
  if (!resolved) {
    return 'not-found';
  }

  // ハッシュを除いたページURLとハッシュ部分を取得
  const pageUrl = pageUrlWithoutHash(resolved);
  const hash = resolved.hash;

  // ハッシュなしの場合
  if (!hash || hash === '#') {
    return await checkResource(pageUrl);
  }

  // ハッシュありの場合、先にパスのリソースが存在するかを確認してからアンカーを検証
  const pathResult = await checkResource(pageUrl);
  // パスのリソースが存在しない場合は終了
  if (pathResult === 'fetch-failed' || pathResult === 'not-found') {
    return pathResult;
  }

  const anchorId = decodeURIComponent(hash.slice(1));
  if (!anchorId) {
    return 'skipped';
  }
  return checkAnchorOnPage(pageUrl, anchorId, resolved);
}

/**
 * URLのリソースが存在するかを確認
 */
export async function checkResource(url: string) {
  try {
    // レスポンスヘッダーのみ取得
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
    });

    if (response.ok) return 'exists';
    if (response.status === 404 || response.status === 410) {
      return 'not-found';
    }
    return 'not-found';
  } catch {
    return 'fetch-failed';
  }
}

/**
 * 別ページまたは同一ページ内アンカーのチェック
 * @param pageUrl - ページURL
 * @param anchorId - アンカーID
 * @param resolved - 解決されたURL
 * @returns アンカーの存在状態（存在する場合：'exists'、存在しない場合：'not-found'）
 */
async function checkAnchorOnPage(
  pageUrl: string,
  anchorId: string,
  resolved: URL,
): Promise<CheckStatus> {
  // 同一ページの場合
  const current = new URL(location.href);
  if (isSamePage(resolved, current)) {
    return hasAnchorInDocument(document, anchorId) ? 'exists' : 'not-found';
  }

  // 別ページの場合
  const html = await fetchHtml(pageUrl);
  if (html === null) return 'fetch-failed';

  const doc = new DOMParser().parseFromString(html, 'text/html');
  return hasAnchorInDocument(doc, anchorId) ? 'exists' : 'not-found';
}

/**
 * アンカー検証のためページHTMLを取得
 * @param url - ページURL
 * @returns ページHTML
 */
async function fetchHtml(url: string) {
  // キャッシュがある場合はキャッシュから取得
  if (htmlCache.has(url)) {
    return htmlCache.get(url) ?? null;
  }

  try {
    // ページHTMLを取得し、キャッシュに保存
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!response.ok) {
      htmlCache.set(url, null);
      return null;
    }
    const html = await response.text();
    htmlCache.set(url, html);
    return html;
  } catch {
    htmlCache.set(url, null);
    return null;
  }
}
