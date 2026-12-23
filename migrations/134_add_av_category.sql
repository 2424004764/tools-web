-- 新增「音视频工具」分类（id = 15，紧跟在「图片处理」后），并将 7 个音视频相关工具归入该分类
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/134_add_av_category.sql

INSERT INTO tool_categories (id, name, sort_order, is_enabled, created_at, updated_at)
VALUES (15, '音视频工具', 55, 1, '2026-12-23 00:00:00', '2026-12-23 00:00:00')
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  sort_order = excluded.sort_order,
  is_enabled = excluded.is_enabled,
  updated_at = excluded.updated_at;

UPDATE tool_features
SET category_id = 15,
    category_name = '音视频工具',
    updated_at = '2026-12-23 00:00:00'
WHERE url IN (
  '/video-cropper/',
  '/video-to-gif/',
  '/video-frame-capture/',
  '/screen-recorder/',
  '/video-to-audio/',
  '/audio-clipper/',
  '/video-parser/'
);
