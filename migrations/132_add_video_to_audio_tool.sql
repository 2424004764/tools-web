-- 注册「视频提取音频」工具到 tool_features
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/132_add_video_to_audio_tool.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/132_add_video_to_audio_tool.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('video-to-audio-2026-12-15', '视频提取音频', '/video-to-audio/', 7, '其他工具',
   '纯前端本地从 MP4/WebM/MOV 视频中提取音轨，支持波形预览、片段截取、音量增益与淡入淡出，导出 MP3 / WAV / OGG',
   '/images/logo/video-to-audio.png', 244, 1, '2026-12-15 00:00:00', '2026-12-15 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
