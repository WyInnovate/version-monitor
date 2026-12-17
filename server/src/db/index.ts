import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import path from 'path';
import fs from 'fs';

const dataDir = process.env.NODE_ENV === 'production'
  ? path.join(__dirname, '../../../data')
  : path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'version-monitor.db');
const sqlite = new Database(dbPath);

sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle(sqlite, { schema });

export function initializeDatabase() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS repositories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner TEXT NOT NULL,
      repo TEXT NOT NULL,
      description TEXT,
      html_url TEXT,
      is_active INTEGER DEFAULT 1,
      use_global_cron INTEGER DEFAULT 1,
      cron_expression TEXT DEFAULT '0 */6 * * *',
      local_version TEXT,
      latest_version TEXT,
      latest_version_url TEXT,
      has_update INTEGER DEFAULT 0,
      last_checked_at TEXT,
      latest_release_published_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(owner, repo)
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL UNIQUE,
      value TEXT,
      description TEXT
    );
  `);

  const hasUseGlobalCron = sqlite.prepare(`PRAGMA table_info(repositories)`).all()
    .some((col: any) => col.name === 'use_global_cron');
  if (!hasUseGlobalCron) {
    sqlite.exec(`ALTER TABLE repositories ADD COLUMN use_global_cron INTEGER DEFAULT 1`);
    console.log('Migration: added use_global_cron column');
  }

  const hasLatestReleasePublishedAt = sqlite.prepare(`PRAGMA table_info(repositories)`).all()
    .some((col: any) => col.name === 'latest_release_published_at');
  if (!hasLatestReleasePublishedAt) {
    sqlite.exec(`ALTER TABLE repositories ADD COLUMN latest_release_published_at TEXT`);
    console.log('Migration: added latest_release_published_at column');
  }

  const defaultSettings = [
    { key: 'github_token', value: '', description: 'GitHub Personal Access Token (optional)' },
    { key: 'webhook_url', value: '', description: 'Webhook URL for notifications' },
    { key: 'webhook_method', value: 'POST', description: 'Webhook request method (GET/POST)' },
    { key: 'webhook_headers', value: '', description: 'Webhook request headers (Key: Value per line)' },
    { key: 'webhook_body', value: '', description: 'Webhook request body template' },
    { key: 'webhook_enabled', value: 'false', description: 'Whether webhook notifications are enabled' },
    { key: 'ntfy_url', value: '', description: 'ntfy server URL' },
    { key: 'ntfy_topic', value: '', description: 'ntfy topic' },
    { key: 'ntfy_method', value: 'POST', description: 'ntfy request method (GET/POST)' },
    { key: 'ntfy_headers', value: '', description: 'ntfy request headers (Key: Value per line)' },
    { key: 'ntfy_body', value: '', description: 'ntfy request body template' },
    { key: 'ntfy_enabled', value: 'false', description: 'Whether ntfy notifications are enabled' },
    { key: 'vocechat_url', value: '', description: 'VoceChat server URL' },
    { key: 'vocechat_token', value: '', description: 'VoceChat API token' },
    { key: 'vocechat_target_type', value: 'channel', description: 'VoceChat target type (channel/user)' },
    { key: 'vocechat_channel', value: '', description: 'VoceChat channel ID' },
    { key: 'vocechat_user', value: '', description: 'VoceChat user ID' },
    { key: 'vocechat_method', value: 'POST', description: 'VoceChat request method (GET/POST)' },
    { key: 'vocechat_headers', value: '', description: 'VoceChat request headers (Key: Value per line)' },
    { key: 'vocechat_body', value: '', description: 'VoceChat request body template' },
    { key: 'vocechat_enabled', value: 'false', description: 'Whether VoceChat notifications are enabled' },
    { key: 'global_cron', value: '0 2 * * *', description: 'Global cron expression for repositories using global schedule' },
    { key: 'access_password', value: '', description: 'Access password for frontend authentication' },
  ];

  const existingSettings = new Map(
    (sqlite.prepare('SELECT key, value FROM settings').all() as Array<{ key: string; value: string | null }>)
      .map((row) => [row.key, row.value || ''])
  );

  const insertSetting = sqlite.prepare(
    'INSERT OR IGNORE INTO settings (key, value, description) VALUES (?, ?, ?)'
  );

  for (const setting of defaultSettings) {
    let value = setting.value;
    // 现有安装中已配置渠道的，保留启用状态；新安装默认关闭
    if (setting.key.endsWith('_enabled') && !existingSettings.has(setting.key)) {
      const channel = setting.key.slice(0, -'_enabled'.length);
      const hasConfig = channel === 'webhook'
        ? Boolean(existingSettings.get('webhook_url'))
        : channel === 'ntfy'
          ? Boolean(existingSettings.get('ntfy_url') && existingSettings.get('ntfy_topic'))
          : Boolean(
              existingSettings.get('vocechat_url') &&
              existingSettings.get('vocechat_token') &&
              (existingSettings.get('vocechat_target_type') === 'user'
                ? existingSettings.get('vocechat_user')
                : existingSettings.get('vocechat_channel'))
            );
      if (hasConfig) {
        value = 'true';
      }
    }
    insertSetting.run(setting.key, value, setting.description);
  }

  console.log('Database initialized successfully');
}
