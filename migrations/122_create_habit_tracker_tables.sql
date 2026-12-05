-- 习惯打卡（Habit Tracker）数据表
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/122_create_habit_tracker_tables.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/122_create_habit_tracker_tables.sql

CREATE TABLE IF NOT EXISTS habits (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '✨',
  color TEXT NOT NULL DEFAULT '#10b981',
  description TEXT NOT NULL DEFAULT '',
  target_days_per_week INTEGER NOT NULL DEFAULT 7,
  is_archived INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_habits_uid ON habits(uid, is_archived, sort_order);

CREATE TABLE IF NOT EXISTS habit_checkins (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  habit_id TEXT NOT NULL,
  checkin_date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_habit_checkins_unique ON habit_checkins(habit_id, checkin_date);
CREATE INDEX IF NOT EXISTS idx_habit_checkins_uid_date ON habit_checkins(uid, checkin_date);

CREATE TABLE IF NOT EXISTS habit_shares (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  share_code TEXT NOT NULL UNIQUE,
  habit_id TEXT,
  title TEXT NOT NULL,
  show_notes INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_habit_shares_uid ON habit_shares(uid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_habit_shares_code ON habit_shares(share_code);
