-- 注册「GJSON 在线查询」工具到 tool_features
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/136_add_gjson_tool.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/136_add_gjson_tool.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('gjson-2026-12-24', 'GJSON 在线查询', '/gjson/', 2, '开发运维',
   '输入 JSON 与 GJSON 匹配规则，一键提取数组指定字段并一行一个输出，支持条件过滤、管道修饰符与去重导出',
   '', 246, 1, '2026-12-24 00:00:00', '2026-12-24 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
