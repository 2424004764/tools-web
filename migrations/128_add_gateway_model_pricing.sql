-- 128: AI 网关模型计费配置字段
--
-- 说明：
--   - billing_mode：'free'（免费，默认）| 'per_call'（按次固定收费，适用于生图/图生图等）| 'per_token'（预留按 Token 计费）
--   - price_per_call：按次固定收费单价（支持整数积分或小数金额，默认 0）
--
-- 执行方式：
--   本地：pnpm exec wrangler d1 execute yifang-tool --local  --file=migrations/128_add_gateway_model_pricing.sql
--   线上：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/128_add_gateway_model_pricing.sql

ALTER TABLE gateway_models ADD COLUMN billing_mode TEXT NOT NULL DEFAULT 'free';
ALTER TABLE gateway_models ADD COLUMN price_per_call REAL NOT NULL DEFAULT 0;
