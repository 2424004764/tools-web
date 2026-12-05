-- 注册「习惯打卡」工具到 tool_features
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/123_add_habit_tracker_tool.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/123_add_habit_tracker_tool.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('habit-tracker-2026-12-02', '习惯打卡', '/habit-tracker/', 13, '内容管理',
   '每日习惯打卡与 GitHub 风格年度热力图，支持连续天数统计、历史补卡、云端同步与生成公开分享看板',
   '/images/logo/habit-tracker.svg', 229, 1, '2026-12-02 00:00:00', '2026-12-02 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
