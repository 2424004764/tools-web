-- 129: AI 网关调用日志新增单次消耗字段（cost）
--
-- 说明：
--   - cost：本次调用消耗的积分/费用（按次固定收费模型在调用成功时记入 price_per_call，免费或失败为 0）
--
-- 执行方式：
--   本地：pnpm exec wrangler d1 execute yifang-tool --local  --file=migrations/129_add_gateway_logs_cost.sql
--   线上：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/129_add_gateway_logs_cost.sql

ALTER TABLE gateway_logs ADD COLUMN cost REAL NOT NULL DEFAULT 0;
