-- 新增 8 个趣味互动与创意视觉工具
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- category_id 含义：5=图片处理, 11=趣味互动
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/124_add_8_fun_tools.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/124_add_8_fun_tools.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('wooden-fish-2026-12-04', '电子木鱼', '/wooden-fish/', 11, '趣味互动',
   '赛博积功德解压神器，Web Audio 实时合成木鱼与颂钵音效，支持自定义飘字、暴击特效与自动挂机',
   '/images/logo/wooden-fish.svg', 230, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00'),
  ('white-noise-2026-12-04', '专注白噪音混音台', '/white-noise/', 11, '趣味互动',
   '纯前端实时合成雨声、海浪、微风、篝火与冥想等环境音，支持多轨独立调音、预设场景与定时关闭',
   '/images/logo/white-noise.svg', 231, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00'),
  ('falling-sand-2026-12-04', '落沙物理沙盒', '/falling-sand/', 11, '趣味互动',
   'Canvas 像素级 2D 物理沙盒，自由绘制沙子、水流、木头、火焰、酸液与岩石并观察实时交互反应',
   '/images/logo/falling-sand.svg', 232, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00'),
  ('reaction-test-2026-12-04', '人类极限反应测试', '/reaction-test/', 11, '趣味互动',
   '集合毫秒级视觉反应速度、5 秒手速 CPS 与色觉敏感度找不同三项经典 Human Benchmark 挑战',
   '/images/logo/reaction-test.svg', 233, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00'),
  ('fake-screen-2026-12-04', '屏幕摸鱼伪装器', '/fake-screen/', 11, '趣味互动',
   '一键全屏模拟 Windows 11 更新、经典蓝屏、macOS 升级与黑客编译滚屏，按 ESC 或双击随时退出',
   '/images/logo/fake-screen.svg', 234, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00'),
  ('life-weeks-2026-12-04', '人生格子', '/life-weeks/', 11, '趣味互动',
   '输入出生日期将人生按每周一格可视化呈现，直观展示已度过周数、剩余时间与人生各阶段分布',
   '/images/logo/life-weeks.svg', 235, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00'),
  ('ascii-art-2026-12-04', '图片转 ASCII 字符画', '/ascii-art/', 5, '图片处理',
   '纯前端将图片实时转换为彩色或黑白 ASCII 字符画与像素方块画，支持调节宽度密度与一键复制文本',
   '/images/logo/ascii-art.svg', 236, 1, '2026-12-04 00:00:00', '2026-12-04 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
