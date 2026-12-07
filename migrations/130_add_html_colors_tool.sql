-- 注册「HTML 颜色表」工具到 tool_features
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/130_add_html_colors_tool.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/130_add_html_colors_tool.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('html-colors-2026-12-07', 'HTML 颜色表', '/html-colors/', 2, '开发运维',
   'W3C 140 种标准 HTML/CSS 命名颜色表与网页取色器，支持色系筛选、明暗阶梯色、常用配色组合与一键复制 HEX/RGB/HSL',
   '/images/logo/html-colors.svg', 243, 1, '2026-12-07 00:00:00', '2026-12-07 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
