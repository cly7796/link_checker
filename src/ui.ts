import { STATUS_LABEL, type CheckStatus, type LinkCheckResult } from './types';

// 結果オーバーレイの要素のID
const OVERLAY_ID = 'link-checker-overlay';
// ステータスごとの「存在」列の背景色スタイル
const STATUS_STYLE: Record<CheckStatus, string> = {
  exists: '',
  'not-found': 'background:#dc2626;color:#fff',
  skipped: 'background:#fef08a',
  'fetch-failed': 'background:#e5e7eb',
};

/**
 * チェック結果をページ上部のオーバーレイとして表示
 * @param results - リンクチェックの結果の配列
 */
export function showResults(results: LinkCheckResult[]) {
  // すでにチェックを行っている場合、既存のオーバーレイを除去
  document.getElementById(OVERLAY_ID)?.remove();

  // 新しいオーバーレイ要素を作成
  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.style.cssText = [
    'position:fixed',
    'top:0',
    'left:0',
    'right:0',
    'z-index:2147483647',
    'height:70vh',
    'overflow-y:auto',
    'padding:16px 20px',
    'color:#1a1a1a',
    'font:14px/1.5 system-ui,sans-serif',
    'background:#fff',
    'box-shadow:0 4px 16px rgba(0,0,0,0.15)',
    'resize:vertical',
  ].join(';');

  const summary = document.createElement('p');
  summary.style.cssText = 'margin:0 0 12px;font-weight:600';
  summary.textContent = buildSummary(results);
  overlay.appendChild(summary);

  const table = document.createElement('table');
  table.style.cssText = 'width:100%;border-collapse:collapse';

  const thead = document.createElement('thead');
  thead.innerHTML = `
    <tr>
      <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #e5e7eb">リンクテキスト</th>
      <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #e5e7eb">href</th>
      <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #e5e7eb">存在</th>
    </tr>
  `;
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (const result of results) {
    const tr = document.createElement('tr');
    const statusStyle = STATUS_STYLE[result.status];
    const statusCellStyle = statusStyle
      ? `padding:4px 8px;${statusStyle}`
      : 'padding:4px 8px';

    tr.innerHTML = `
      <td style="padding:6px 8px;border-bottom:1px solid #f3f4f6;vertical-align:top">${escapeHtml(result.linkText)}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f3f4f6;vertical-align:top;word-break:break-all">${escapeHtml(result.href)}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f3f4f6;vertical-align:top;${statusCellStyle}">${escapeHtml(STATUS_LABEL[result.status])}</td>
    `;
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  overlay.appendChild(table);

  document.body.appendChild(overlay);
}

/**
 * 結果サマリー行の文言を組み立てる
 * @param results - リンクチェックの結果の配列
 * @returns 結果サマリー行の文言
 */
function buildSummary(results: LinkCheckResult[]) {
  const total = results.length;
  const notFound = results.filter((r) => r.status === 'not-found').length;
  const fetchFailed = results.filter((r) => r.status === 'fetch-failed').length;

  const parts = [`${total}件のリンクをチェックしました`];
  if (notFound > 0) parts.push(`${notFound}件が存在しません`);
  if (fetchFailed > 0) parts.push(`${fetchFailed}件が取得失敗`);
  return parts.join('。') + '。';
}

/**
 * innerHTML 挿入時の XSS 防止
 * @param text - 挿入するテキスト
 * @returns エスケープされたテキスト
 */
function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
