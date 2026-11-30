// リンク1件のチェック結果ステータス
export type CheckStatus = 'exists' | 'not-found' | 'fetch-failed' | 'skipped';

// リンク1件分のチェック結果
export type LinkCheckResult = {
  linkText: string;
  href: string;
  status: CheckStatus;
};

/** ステータスコード → 結果テーブル表示文言 */
export const STATUS_LABEL: Record<CheckStatus, string> = {
  exists: '存在する',
  'not-found': '存在しない',
  skipped: '対象外',
  'fetch-failed': '取得失敗',
};
