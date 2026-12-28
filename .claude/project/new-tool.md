---
description: 添加新工具的完整步骤
---

## 添加新工具

**双注册**：前端 `src/components/Tools/tools.ts` + 数据库 `tool_features` 表（写 migration），缺一不可。

1. **`tools.ts`** - `getToolsCate()` 对应分类的 list 里加条目
2. **数据库** - 写 migration(`migrations/031_xxx.sql`) INSERT 到 `tool_features`，用 `ON CONFLICT(url) DO UPDATE SET` 幂等
3. **执行**：本地 `wrangler d1 execute yifang-tool --local --file=...`，线上加 `--remote`
4. **`src/router/router.ts`** - 添加路由
5. **创建组件** - 复制 Example/ 并改名为你的工具名
6. **站点地图** - 部署时运行 `gen:page-meta` 和 `generate:sitemap` 自动收录，无需手改
7. **`README.md`** - 更新功能日志
8. **使用说明（必需）** - 按 `AGENTS.md` 和 `docs/tool-ui-guidelines.md`，在操作区之后用 `ToolDetail` 展示「使用说明」，包含用途、步骤、输入输出、参数示例、限制、常见错误与解决办法。多文件工具写明选择方法和顺序。
9. **验收** - 按说明从输入到输出实际操作一次，确认步骤、按钮和结果一致。缺少说明不得视为完成。
