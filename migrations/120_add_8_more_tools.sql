-- 新增第二批 8 个实用在线工具
-- 数据来源：src/components/Tools/tools.ts（id、url、category_id、category_name、logo 保持一致）
-- category_id 含义：2=开发运维, 3=文本处理, 5=图片处理, 7=其他工具
-- 本地执行：pnpm exec wrangler d1 execute yifang-tool --local --file=migrations/120_add_8_more_tools.sql
-- 生产执行：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/120_add_8_more_tools.sql

INSERT INTO tool_features
  (id, title, url, category_id, category_name, description, logo, sort_order, is_enabled, created_at, updated_at)
VALUES
  ('pdf-watermark-2026-11-30', 'PDF 文字水印', '/pdf-watermark/', 5, '图片处理',
   '为合同、简历、证件扫描件 PDF 批量添加中文/英文斜向防盗文字水印，支持平铺与居中、角度透明度调节，纯本地处理不上传',
   '/images/logo/pdf-watermark.svg', 215, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('signature-pad-2026-11-30', '电子手写签名板', '/signature-pad/', 5, '图片处理',
   '支持鼠标与触屏手写签名，自然笔锋平滑算法，一键导出自动裁剪留白的透明背景 PNG 或矢量 SVG',
   '/images/logo/signature-pad.svg', 216, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('split-bill-2026-11-30', 'AA 分账结算器', '/split-bill/', 7, '其他工具',
   '多人聚餐、旅游、合租记账分摊，自动按最少转账次数计算最优结算方案，一键复制微信群账单文案',
   '/images/logo/split-bill.svg', 217, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('screenshot-mockup-2026-11-30', '截图套壳美化', '/screenshot-mockup/', 5, '图片处理',
   '上传或粘贴产品截图，一键添加渐变背景、macOS 浅/深色窗口栏、圆角与柔和投影，支持多画布比例导出高清 PNG',
   '/images/logo/screenshot-mockup.svg', 218, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('css-shadow-2026-11-30', 'CSS 阴影与玻璃拟态', '/css-shadow/', 2, '开发运维',
   '可视化调试 CSS box-shadow 阴影与 Glassmorphism 毛玻璃拟态效果，内置设计预设并一键复制标准 CSS 代码',
   '/images/logo/css-shadow.svg', 219, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('color-contrast-2026-11-30', 'WCAG 颜色对比度', '/color-contrast/', 5, '图片处理',
   '依据 W3C WCAG 2.1 标准计算前景与背景色对比度比值，实时校验 AA/AAA 无障碍达标状态并预览文字可读性',
   '/images/logo/color-contrast.svg', 220, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('nginx-generator-2026-11-30', 'Nginx 配置生成器', '/nginx-generator/', 2, '开发运维',
   '可视化生成生产级 Nginx 站点配置，支持反向代理、前端 SPA、HTTPS 跳转、HTTP/2、Gzip、WebSocket 与 CORS 跨域',
   '/images/logo/nginx-generator.svg', 221, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00'),
  ('text-extractor-2026-11-30', '文本信息批量提取', '/text-extractor/', 3, '文本处理',
   '从杂乱日志或长文档中一键批量提取 URL、邮箱、手机号、IPv4、日期、数字或自定义正则内容，支持去重排序与导出',
   '/images/logo/text-extractor.svg', 222, 1, '2026-11-30 00:00:00', '2026-11-30 00:00:00')
ON CONFLICT(url) DO UPDATE SET
  title = excluded.title,
  category_id = excluded.category_id,
  category_name = excluded.category_name,
  description = excluded.description,
  logo = excluded.logo,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
