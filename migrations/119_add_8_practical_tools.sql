-- 新增 8 个实用在线工具
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- category_id 含义：2=开发运维, 3=文本处理, 4=教育学术, 5=图片处理, 8=数据图表
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/119_add_8_practical_tools.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/119_add_8_practical_tools.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('pdf-merge-split-2026-11-30', 'PDF 合并与拆分', '/pdf-merge-split/', 5, '图片处理',
   '多个 PDF 合并、逐页缩略图预览与旋转重排、按页码范围提取或逐页拆分打包 ZIP、多图合成 PDF，纯浏览器本地处理不上传',
   '/images/logo/pdf-merge-split.svg', 207, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('table-convert-2026-11-30', 'Excel/CSV 多格式转换', '/table-convert/', 3, '文本处理',
   '上传 Excel/CSV 或直接粘贴表格数据，一键转换为 Markdown 表格、SQL INSERT、JSON 数组、HTML 表格或标准 CSV',
   '/images/logo/table-convert.svg', 208, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('mermaid-editor-2026-11-30', 'Mermaid 流程图编辑', '/mermaid-editor/', 8, '数据图表',
   '在线编写与实时渲染 Mermaid 流程图、时序图、ER 图、甘特图与思维导图，支持多主题切换及高清 PNG/SVG 导出',
   '/images/logo/mermaid-editor.svg', 209, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('json-to-types-2026-11-30', 'JSON 转代码类型', '/json-to-types/', 2, '开发运维',
   '粘贴 JSON 自动递归推断数据结构，一键生成 TypeScript Interface/Type、Go Struct、Java Class、Python Dataclass 与 Zod Schema',
   '/images/logo/json-to-types.svg', 210, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('curl-to-code-2026-11-30', 'cURL 转代码', '/curl-to-code/', 2, '开发运维',
   '将浏览器 Copy as cURL 或终端 cURL 命令一键转换为 JS Fetch、Axios、Python Requests、Go net/http 与 PHP cURL 代码',
   '/images/logo/curl-to-code.svg', 211, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('svg-optimizer-2026-11-30', 'SVG 压缩与优化', '/svg-optimizer/', 5, '图片处理',
   '纯前端剔除 SVG 注释、元数据与冗余属性，压缩小数精度，实时对比体积并一键复制 SVG、Data URI 与 CSS 背景代码',
   '/images/logo/svg-optimizer.svg', 212, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('timezone-converter-2026-11-30', '世界时区转换器', '/timezone-converter/', 4, '教育学术',
   '全球主要城市实时时钟与滑动时间轴换算，自动处理夏令时（DST），一键复制多时区跨国会议时间对照表',
   '/images/logo/timezone-converter.svg', 213, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('barcode-generator-2026-11-30', '条形码生成器', '/barcode-generator/', 5, '图片处理',
   '支持 CODE128、EAN-13、EAN-8、UPC-A、CODE39、ITF-14 条形码在线生成，支持单条导出 PNG/SVG 及批量打包 ZIP 下载',
   '/images/logo/barcode-generator.svg', 214, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
