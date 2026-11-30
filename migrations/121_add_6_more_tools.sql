-- 新增第三批 6 个实用在线工具
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- category_id 含义：2=开发运维, 5=图片处理, 7=其他工具, 14=编码与加密
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/121_add_6_more_tools.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/121_add_6_more_tools.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('screen-test-2026-11-30', '屏幕坏点与刷新率检测', '/screen-test/', 7, '其他工具',
   '全屏纯色切换检测显示器坏点、亮点与漏光，提供 256 级灰阶、彩条、网格测试并实时检测屏幕刷新率（Hz）',
   '/images/logo/screen-test.svg', 223, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('keyboard-test-2026-11-30', '键盘测试与打字测速', '/keyboard-test/', 7, '其他工具',
   '可视化键盘逐键触发检测与全键无冲（NKRO）测试，实时显示键码，内置中英文打字速度 WPM 与准确率测试',
   '/images/logo/keyboard-test.svg', 224, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('video-frame-capture-2026-11-30', '视频帧高清截取', '/video-frame-capture/', 5, '图片处理',
   '本地视频封面提取工具，支持时间轴与逐帧微调定位，按原画质导出无损 PNG 或高清 JPG 并支持多帧打包 ZIP 下载',
   '/images/logo/video-frame-capture.svg', 225, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('docker-compose-gen-2026-11-30', 'Docker Compose 生成器', '/docker-compose-gen/', 2, '开发运维',
   '可视化勾选 Nginx、MySQL、PostgreSQL、Redis、MongoDB 服务并配置端口与密码，一键生成标准 docker-compose.yml',
   '/images/logo/docker-compose-gen.svg', 226, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('zero-width-watermark-2026-11-30', '零宽字符盲水印', '/zero-width-watermark/', 14, '编码与加密',
   '利用不可见 Unicode 零宽字符将追踪标识或秘密文本隐写进普通文案中，支持一键解码溯源与清除零宽字符',
   '/images/logo/zero-width-watermark.svg', 227, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('jsonpath-2026-11-30', 'JSONPath 在线查询', '/jsonpath/', 2, '开发运维',
   '使用 JSONPath 表达式从复杂嵌套 JSON 中实时提取目标字段，支持通配符、切片、深度递归与条件过滤，支持去重导出',
   '/images/logo/jsonpath.svg', 228, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
