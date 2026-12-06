-- 127: AI 网关调度组增加「应用 (app_key) → 场景 (scene_key)」两级归属字段
--
-- 说明：
--   - app_key   所属应用标识（如 tools-web / tiji / demo），留空表示全局通用调度组
--   - scene_key 应用内场景标识（如 chat / translate / ocr），与 app_key 组合形成 group_key = "app_key:scene_key"
--   - 每个场景沿用 candidates JSON 列表配置「主模型 + 降级模型链」（按 priority 升序容灾）
--   - 现有存量调度组默认 app_key = ''、scene_key = ''，完全向后兼容
--
-- 执行方式：
--   本地：pnpm exec wrangler d1 execute yifang-tool --local  --file=migrations/127_add_gateway_app_scene.sql
--   线上：pnpm exec wrangler d1 execute yifang-tool --remote --file=migrations/127_add_gateway_app_scene.sql

ALTER TABLE gateway_groups ADD COLUMN app_key TEXT NOT NULL DEFAULT '';
ALTER TABLE gateway_groups ADD COLUMN scene_key TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_gateway_groups_app_scene
  ON gateway_groups (app_key, scene_key);
