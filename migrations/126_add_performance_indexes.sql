-- 126: 性能与高频查询索引补齐（降低 D1 全表扫描行数与 Worker 等待耗时）
--
-- 背景（基于 Cloudflare D1 线上遥测分析）：
--   1. tool_usage_records（048 建表时未建任何索引）：
--      - /api/me/tool-usage/recent 按 uid 聚合每次全表扫 ~2.5 万行（月累计 2,261 万行）
--      - /api/tools/hot 按 tool_url 聚合每次全表扫
--      - /api/admin/dashboard 与 /api/admin/tool-usage 按 used_at / uid / source 过滤每次全表扫
--   2. task_runs（tools-web-worker 定时清理 DELETE FROM task_runs WHERE run_at < ?）：
--      - 缺少 run_at 单列索引，导致 8,476 次清理累计全表扫 2,735 万行
--   3. comments / api_error_logs / tool_features / ip_bans：
--      - 补齐复合索引以覆盖前台评论分页（含 parent_id IS NULL）、错误日志按时间倒序、工具列表与过期封禁过滤
--
-- 执行方式：
--   本地：pnpm exec wrangler d1 execute yifang-tool --local  --file=migrations/126_add_performance_indexes.sql
--   线上：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/126_add_performance_indexes.sql

-- 1. 工具使用记录表索引
CREATE INDEX IF NOT EXISTS idx_tool_usage_records_used_at
  ON tool_usage_records (used_at DESC);

CREATE INDEX IF NOT EXISTS idx_tool_usage_records_uid_tool_used
  ON tool_usage_records (uid, tool_url, used_at DESC);

CREATE INDEX IF NOT EXISTS idx_tool_usage_records_uid_used_at
  ON tool_usage_records (uid, used_at DESC);

CREATE INDEX IF NOT EXISTS idx_tool_usage_records_tool_url_used_at
  ON tool_usage_records (tool_url, used_at DESC);

CREATE INDEX IF NOT EXISTS idx_tool_usage_records_source_used_at
  ON tool_usage_records (source, used_at DESC);

-- 2. 定时任务运行去重表（本地库若未初始化先兜底建表，线上已存在时 CREATE TABLE IF NOT EXISTS 为空操作）
CREATE TABLE IF NOT EXISTS task_runs (
  task   TEXT    NOT NULL,
  run_at INTEGER NOT NULL,
  PRIMARY KEY (task, run_at)
);

CREATE INDEX IF NOT EXISTS idx_task_runs_run_at
  ON task_runs (run_at);

-- 3. 评论表前台查询覆盖索引（覆盖 WHERE page_path = ? AND status = 'approved' AND parent_id IS NULL ORDER BY created_at DESC）
CREATE INDEX IF NOT EXISTS idx_comments_page_status_parent_created
  ON comments (page_path, status, parent_id, created_at DESC);

-- 4. API 错误日志时间与路径索引
CREATE INDEX IF NOT EXISTS idx_api_error_logs_created_at
  ON api_error_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_api_error_logs_path_created_at
  ON api_error_logs (path, created_at DESC);

-- 5. 工具开关与首页工具列表复合索引
CREATE INDEX IF NOT EXISTS idx_tool_features_enabled_cat_sort
  ON tool_features (is_enabled, category_id, sort_order);

-- 6. IP 封禁过期时间索引
CREATE INDEX IF NOT EXISTS idx_ip_bans_expires_at
  ON ip_bans (expires_at);
