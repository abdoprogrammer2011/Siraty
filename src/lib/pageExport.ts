import { SiratyPage } from '../types/siraty';

export function downloadPageBackup(page: SiratyPage): void {
  const {
    id: _id,
    user_id: _userId,
    is_banned: _isBanned,
    ban_reason: _banReason,
    banned_at: _bannedAt,
    views_count: _viewsCount,
    clicks_count: _clicksCount,
    created_at: _createdAt,
    updated_at: _updatedAt,
    ...profile
  } = page;

  const neutralizeFormula = (value: unknown): unknown => {
    if (typeof value === 'string' && /^[=+\-@]/.test(value.trimStart())) return `'${value}`;
    if (Array.isArray(value)) return value.map(neutralizeFormula);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, neutralizeFormula(child)]));
    }
    return value;
  };

  const backup = neutralizeFormula({
    format: 'siraty-profile',
    version: 1,
    exported_at: new Date().toISOString(),
    profile,
  });
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = `siraty-${page.username}-backup.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
}
