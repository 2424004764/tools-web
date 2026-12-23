-- 整理「其他工具」分类，将 6 个工具归入更贴切的现有分类
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/135_reorganize_other_tools.sql

UPDATE tool_features
SET category_id = 3, category_name = '文本处理', updated_at = '2026-12-23 00:00:00'
WHERE url = '/numbertochinese/';

UPDATE tool_features
SET category_id = 11, category_name = '趣味互动', updated_at = '2026-12-23 00:00:00'
WHERE url = '/barrage/';

UPDATE tool_features
SET category_id = 5, category_name = '图片处理', updated_at = '2026-12-23 00:00:00'
WHERE url IN ('/palettes/', '/colorpicker/');

UPDATE tool_features
SET category_id = 15, category_name = '音视频工具', updated_at = '2026-12-23 00:00:00'
WHERE url = '/music-playlist/';

UPDATE tool_features
SET category_id = 13, category_name = '内容管理', updated_at = '2026-12-23 00:00:00'
WHERE url = '/travel-map/';
