-- 131: AI 网关模型新增闲时折扣字段（offpeak_discount）
--
-- 说明：
--   - offpeak_discount：空闲时段折扣系数（如 0.5 表示闲时半价；NULL 表示不启用闲时折扣）
--   - 高峰时段：北京时间周一至周五（不含中国法定节假日）09:00-12:00、14:00-18:00；其余时段含周末及节假日全天为闲时
--
-- 执行方式：
--   本地：node .\node_modules\wrangler\bin\wrangler.js d1 execute yifang-tool --local  --file=migrations/131_add_gateway_offpeak_discount.sql
--   线上：node .\node_modules\wrangler\bin\wrangler.js d1 execute yifang-tool --remote --file=migrations/131_add_gateway_offpeak_discount.sql

ALTER TABLE gateway_models ADD COLUMN offpeak_discount REAL;
