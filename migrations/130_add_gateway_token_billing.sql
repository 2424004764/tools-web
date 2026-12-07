-- 130: AI 网关按 Token 计费（输入 / 输出 / 缓存命中单价）与用户零头积分池
--
-- 说明：
--   - gateway_models.input_price_per_m：每 1M 输入 tokens 积分数（1 积分 = 1 分钱）
--   - gateway_models.output_price_per_m：每 1M 输出 tokens 积分数
--   - gateway_models.cache_read_price_per_m：每 1M 缓存命中输入 tokens 积分数（NULL 表示按 input_price_per_m 计）
--   - user_credits.pending_micro_credits：零头积分池（1 积分 = 1,000,000 微积分），累计满 1 积分自动扣除
--   - gateway_logs.cached_tokens：本次调用命中的缓存输入 tokens 数
--
-- 执行方式：
--   本地：node .\node_modules\wrangler\bin\wrangler.js d1 execute yifang-tool --local  --file=migrations/130_add_gateway_token_billing.sql
--   线上：node .\node_modules\wrangler\bin\wrangler.js d1 execute yifang-tool --remote --file=migrations/130_add_gateway_token_billing.sql

ALTER TABLE gateway_models ADD COLUMN input_price_per_m REAL NOT NULL DEFAULT 0;
ALTER TABLE gateway_models ADD COLUMN output_price_per_m REAL NOT NULL DEFAULT 0;
ALTER TABLE gateway_models ADD COLUMN cache_read_price_per_m REAL;

ALTER TABLE user_credits ADD COLUMN pending_micro_credits INTEGER NOT NULL DEFAULT 0;

ALTER TABLE gateway_logs ADD COLUMN cached_tokens INTEGER NOT NULL DEFAULT 0;
