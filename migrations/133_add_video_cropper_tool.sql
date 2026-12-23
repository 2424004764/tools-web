-- 注册「在线视频裁剪」工具到 tool_features
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/133_add_video_cropper_tool.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/133_add_video_cropper_tool.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('video-cropper-2026-12-23', '在线视频裁剪', '/video-cropper/', 7, '其他工具',
   '纯前端本地视频裁剪工具，同时支持时间轴片段剪切与画面区域裁剪（16:9/9:16/1:1/4:3/自由比例），可保留或静音导出，视频不上传',
   '/images/logo/video-cropper.png', 245, 1, '2026-12-23 00:00:00', '2026-12-23 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
