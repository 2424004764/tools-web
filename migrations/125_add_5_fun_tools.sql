-- 新增 5 个趣味互动与创意工具
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- category_id 含义：5=图片处理, 11=趣味互动
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/125_add_5_fun_tools.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/125_add_5_fun_tools.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('bubble-wrap-2026-12-04', '无限捏泡泡纸', '/bubble-wrap/', 11, '趣味互动',
   '无限解压电子泡泡纸，支持点击与滑动连捏，自带清脆爆破音效、触感震动与整张捏完自动换新膜',
   '/images/logo/bubble-wrap.svg', 238, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00'),
  ('fireworks-sim-2026-12-04', '夜空烟花模拟器', '/fireworks-sim/', 11, '趣味互动',
   '深邃夜空粒子烟花模拟器，点击任意位置发射菊花、心形、光环与双层爆裂烟花，支持自动烟花秀',
   '/images/logo/fireworks-sim.svg', 239, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00'),
  ('game-of-life-2026-12-04', '康威生命游戏', '/game-of-life/', 11, '趣味互动',
   '经典元胞自动机演化沙盒，支持手绘细胞与调节速度，内置高斯帕滑翔机枪与脉冲星经典图案',
   '/images/logo/game-of-life.svg', 241, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00'),
  ('pixel-art-2026-12-04', '像素画编辑器', '/pixel-art/', 5, '图片处理',
   '复古像素画在线画板，支持 16×16/24×24/32×32 尺寸、油漆桶填充、左右镜像对称绘制与高清 PNG 导出',
   '/images/logo/pixel-art.svg', 242, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
