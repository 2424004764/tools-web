<div align="center">
  <pre>
    _______          _         __          __  _     
 |__   __|        | |        \ \        / / | |    
    | | ___   ___ | |___ _____\ \  /\  / /__| |__  
    | |/ _ \ / _ \| / __|______\ \/  \/ / _ \ '_ \ 
    | | (_) | (_) | \__ \       \  /\  /  __/ |_) |
    |_|\___/ \___/|_|___/        \/  \/ \___|_.__/ 
                                                                                                 
  </pre>
  <p> 只需简单几步，即可快速搭建属于自己的在线工具箱。</p> 

[![node](https://img.shields.io/badge/any_text-22.13.1-red?label=node)](node)
[![pnpm](https://img.shields.io/badge/any_text-10.14.0-white?label=pnpm)](pnpm)
[![vue](https://img.shields.io/badge/any_text-3.3.10-brightgreen?label=vue)](vue)
[![tailwindcss](https://img.shields.io/badge/any_text-3.3.5-yellow?label=tailwindcss)](tailwindcss)
[![elementplus](https://img.shields.io/badge/any_text-2.11.1-blue?label=element-plus)](elementplus)
[![license](https://img.shields.io/github/license/naroat/tools-web)](LICENSE)

</div>

本仓库fork于：<a href="https://github.com/naroat/tools-web" target="_blank">Tools-Web</a>，感谢naroat做出的贡献！能让我方便在此基础上添加新功能。

一站式在线工具箱（已收录 210+ 实用工具）：覆盖开发运维、文本处理、图片与多媒体处理、数据图表、教育学术、生活效率、个人记录、趣味互动、选择随机与 AI 工具；除 JSON/YAML/SQL/正则/JWT/Cron/Nginx/Docker 等开发工具与二维码/图片压缩/视频转 GIF/PDF 编辑等效率工具外，还内置**旅游地图规划**（路线绘制/行程排序/距离统计/分享广场）、**个人记录与管理**（待办/购物清单/体重/身高/工资/收藏夹）以及 **AI 对话/绘图/文生视频/图片编辑/穿搭建议/翻译**等全栈功能。

## 目录

- [功能展示](#功能展示)
- [开始使用](#开始使用)
  - [Docker部署](#Docker部署)
  - [手动部署](#手动部署)
  - [cloudflare部署](#Cloudflare部署)
  - [搜索引擎主动推送](#搜索引擎主动推送)
- [工具列表](#工具列表)
- [其他](#其他)

## 功能展示

在线站点：<a href="https://tool.fologde.com/" target="_blank">Tools-Web</a>

## 网站效果图

> 截图于 2026-10，图片位于 [docs/screenshots/](docs/screenshots/)。

<img width="1600" alt="首页（浅色模式）" src="docs/screenshots/home-light.webp" />
<img width="1600" alt="首页（暗色模式）" src="docs/screenshots/home-dark.webp" />
<img width="1600" alt="旅游地图" src="docs/screenshots/travel-map.webp" />
<img width="1600" alt="AI 对话" src="docs/screenshots/ai-chat.webp" />


## 开始使用

我的node版本：22.13.1、pnpm版本：10.14.0



### Docker部署

```
docker run -d --name tools-web --restart unless-stopped -p 8080:80 docker0796/tools-web:latest
```

访问：`http://127.0.0.1:8080`


### 手动部署

安装`pnpm`
```
npm install pnpm -g
```

克隆
```
git clone https://github.com/2424004764/tools-web.git
```

安装
```
# 进入项目
cd tools-web

# 复制配置文件
cp .env.example .env.development

# 安装
pnpm install
```

启动
```
pnpm dev
```

打包与部署
```bash
# 开发构建（带 source map）
pnpm build

# 生产构建（自动把 functions/、wrangler.toml、robots.txt、sitemap.xml 同步到 dist/）
pnpm build:pro

# 仅同步 functions + 配置文件到 dist/（build 已经跑过、不想重新 build）
pnpm sync:functions

# 构建并通过 Wrangler 部署到 Cloudflare Pages 项目 tools-web
pnpm deploy:cf

# 构建 + 部署 + 主动推送 sitemap 到搜索引擎（百度 / IndexNow / Google）
pnpm deploy:cf --push

# 构建 + 部署 + 全量推（忽略本地增量快照）
pnpm deploy:cf --push --force

# 跳过编译，直接复用现有 dist/ 部署（只改了 functions/ 后端代码时用）
pnpm deploy:only
```

> `dist/` 是本地构建产物，已加入 `.gitignore`，不提交到 Git。执行 `pnpm deploy:cf` 时会重新生成 `dist/` 并由 Wrangler 上传。

git提交
```
git add . && git commit -m "feat 新增xx功能" && git push origin master
```

git重置本次全部改动 含：新增、删除、编辑
```
git reset --hard HEAD && git clean -df
```

### Cloudflare部署

Cloudflare Pages 项目名为 `tools-web`。本项目不在 Git 中提交 `dist/`，部署时由本地或 CI 重新构建并通过 Wrangler 上传。

首次使用先登录 Cloudflare：

```bash
pnpm exec wrangler login
```

之后在项目根目录执行：

```bash
pnpm deploy:cf
```

该命令会依次执行：

1. `pnpm build:pro`：生成生产环境的 `dist/`，并同步 Cloudflare Functions 与路由配置。
2. 删除 `dist/functions`（本地 `wrangler pages dev` 专用的源码副本，线上 Worker 由根目录 `functions/` 编译，无需随静态资源上传）。
3. `pnpm exec wrangler pages deploy dist --project-name tools-web`：将 `dist/` 部署到 Cloudflare Pages 的 `tools-web` 项目。
4. （仅当命令行带 `--push` 时）调 `scripts/submit-search.mjs`，把 sitemap 里"近 7 天没推过"的 URL 主动推给百度 / IndexNow / Google。详细配置见 [搜索引擎主动推送](#搜索引擎主动推送)。

> 构建不再生成 `.gz` / `.br` 预压缩文件：Cloudflare Pages 边缘会自动对文本资源做 gzip / brotli 压缩，预压缩文件属于死重。若将来迁移到自建 nginx 等环境，再恢复 `vite-plugin-compression` 即可。

也可以分步执行：

```bash
pnpm build:pro
pnpm exec wrangler pages deploy dist --project-name tools-web
```

如果这次只改了 `functions/`（后端），前端没动，可以跳过构建、直接复用上次构建的 `dist/` 部署：

```bash
pnpm deploy:only
```

等效于 `pnpm exec wrangler pages deploy dist --project-name tools-web`：上传现有 `dist/` 静态资源，Functions 由根目录 `functions/` 打包，会带上最新后端代码。注意 `dist/` 必须是上次 `build:pro` 的产物且没被删；如果改了 `src/` 下的前端代码但没编译，线上不会体现。

部署前请确认 `.env.production` 已正确配置，并已在 Cloudflare Pages 控制台配置 D1、KV、环境变量和密钥绑定。

详见我的公众号文章：[https://mp.weixin.qq.com/s/kIrz2uAv0cmT3f2rPWbtdQ](https://mp.weixin.qq.com/s/RXWAGN6OpKw2qa1DKF_5-g)

### 搜索引擎主动推送

`pnpm deploy:cf` 部署完成后，可以顺手把新增的工具页面主动推给搜索引擎，加快收录速度。脚本位于 `scripts/submit-search.mjs`，支持三家：

| 搜索引擎 | 覆盖 | 是否需要 token | 申请入口 |
|---|---|---|---|
| 百度站长 | 百度 | ✅ | https://ziyuan.baidu.com |
| IndexNow | Bing / Yandex / Seznam / Naver | ✅（一把 key 多家通用）| https://www.bing.com/indexnow |
| Google | Google | ❌（只 ping sitemap） | https://search.google.com/search-console |

#### 1. 申请 token

> ⚠️ **百度主动推送有门槛**：默认新站是没有权限调用的，需要先在 [百度站长平台](https://ziyuan.baidu.com) 完成站点验证后，**日均访问量达到约 1 万 UV（连续 30 天）** 才会开放「主动推送（实时）」接口的配额。低流量站点即便加了 token，调用时也会返回 `{"error":400,"message":"site init fail"}` 或 `over quota`，**这是百度限制，不是代码 bug**。如果当前站点流量还没达标，可以**暂时只配 IndexNow + Google ping**，等流量起来后再补百度。

**百度**：
1. https://ziyuan.baidu.com → 站点管理 → 添加并验证 `https://tool.fologde.com`
2. 验证通过后，左侧「链接提交 → 主动推送（实时）」会显示一个接口地址：
   ```
   http://data.zz.baidu.com/urls?site=https://tool.fologde.com&token=xxxxxxxx
   ```
4. 把 `token=` 后面的字符串填到 `.env.production` 的 `BAIDU_PUSH_TOKEN`

**IndexNow**（一次配置，Bing/Yandex/Seznam/Naver 通用）：
1. 生成一段 8~128 位的随机字符串作为 key（比如 `a3f8d2e1b9c74f6a8d2e1b9c74f6a8d2`）
2. 在 `public/` 下创建一个文件名 = key、内容也是 key 的文本文件：
   ```bash
   echo "a3f8d2e1b9c74f6a8d2e1b9c74f6a8d2" > public/a3f8d2e1b9c74f6a8d2e1b9c74f6a8d2.txt
   ```
3. 部署一次，让 key 文件上线（可访问 `https://tool.fologde.com/<key>.txt`）
4. 把 key 填到 `.env.production` 的 `INDEXNOW_KEY`，文件 URL 填到 `INDEXNOW_KEY_LOCATION`

**Google**：去 https://search.google.com/search-console 添加并验证域名，然后提交 `sitemap.xml`。脚本里的 ping 只是通知 Google 抓取，真正收录还是靠 Search Console。

#### 2. 填入 `.env.production`

```env
SITE_ORIGIN=https://tool.fologde.com
BAIDU_PUSH_TOKEN=你的百度token
INDEXNOW_KEY=你的key
INDEXNOW_KEY_LOCATION=https://tool.fologde.com/你的key.txt
GOOGLE_PING_SITEMAP=1
```

> ⚠️ `SITE_ORIGIN` 必须填 https 公网域名，`localhost` / `127.0.0.1` / `*.local` 一律被脚本拒绝推送，避免污染搜索引擎数据。

#### 3. 日常用法

```bash
pnpm deploy:cf                # 仅部署，不推送
pnpm deploy:cf --push         # 部署 + 推送（推荐：每次发布都用这条）
pnpm deploy:cf --push --force # 部署 + 全量推（忽略本地增量快照）
pnpm deploy:cf --push --resubmit-days=3   # 把"多少天内已推过不再推"改成 3 天
pnpm submit:search --dry-run  # 不部署、只看脚本会推哪些 URL
```

不带 `--push` 时，deploy 完会打印一行 `⏭️ 未传 --push，跳过搜索引擎推送（仅部署）`，不污染搜索引擎。

带 `--push` 时默认静默运行——成功不打印任何日志，只有推送失败时才会报错。要看推送详情（比如调试 token），临时加 `SEARCH_PUSH_VERBOSE=1`：

```bash
# Windows CMD
set SEARCH_PUSH_VERBOSE=1 && pnpm deploy:cf --push
# PowerShell
$env:SEARCH_PUSH_VERBOSE=1; pnpm deploy:cf --push
```

#### 4. 增量推送

脚本会维护仓库根目录的 `.search-submissions.json`，记录每条 URL 上次成功推送的时间戳。默认 7 天内已推过的会跳过，避免浪费百度配额（每天约几千条）。

- 想清空快照重新全量推：`rm .search-submissions.json`
- 想覆盖默认重推周期：见上面的 `--resubmit-days=N`

#### 5. 常见失败排查

| 现象 | 可能原因 |
|---|---|
| `SITE_ORIGIN 指向本地域名` | `.env.production` 没填 `SITE_ORIGIN` 或写成了 `http://localhost:xxx` |
| `百度返回 {"error":400,"message":"site init fail"}` | token 错，或百度站长那边"主动推送"选项卡还没打开过 |
| `百度返回 over quota` | 当天百度推送配额用完，第二天自动恢复 |
| IndexNow HTTP 403 | key 文件访问不到（404 / 路径错 / 还没部署） |
| IndexNow HTTP 422 | `urlList` 里有不在 key 文件声明 host 下的地址 |
| Google `fetch failed` | 本地网络访问不了 `www.google.com`（脚本仍在跑，部署完成不影响） |

## 本地调试functions
根目录执行命令：
```bash
pnpm exec wrangler pages dev .
```
然后会启动一个服务，之后就可以像请求functions一样的方式调用的，只是把请求地址改成本地的

## Supabase 依赖的工具

部分工具依赖 Supabase 实时数据库（[匿名告白墙](/confession-wall/)、[临时聊天室](/temp-chat/)、[AI五子棋](/gomoku-online/) 等）。自行部署时需要：

1. 在 [supabase.com](https://supabase.com) 创建免费项目
2. 在项目根目录 `supabase/` 下找到对应的 `.sql` 文件（如 `confession-wall.sql`），复制内容到 Supabase SQL Editor 执行
3. 在 `.env.production` 中填入 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY`
4. 重新构建部署

> 注：未配置 Supabase 的工具会正常显示，但涉及实时功能的工具会显示配置引导页。

### 告白墙管理员配置

**普通用户无需任何操作**——发告白、点赞、送抱抱都是完全匿名的，不需要登录。

只有当你想**创建或删除分组**时才需要成为管理员。执行完 `confession-wall.sql` 后，**在 Cloudflare D1 把你的账号设为管理员**：

```bash
wrangler d1 execute tools-web-db --command \
  "UPDATE user SET is_admin = 1 WHERE email = 'your-email@example.com'"
```

然后用项目自身的登录系统（`/login`）登录后访问 `/confession-wall/`，右上角显示 🔑 标识即代表管理员，可创建/删除分组。

> ⚠️ 管理员判断依据项目自身的 D1 `user.is_admin` 字段，**不在 Supabase 维护名单**。详见 [.claude/project/confession-wall-auth.md](.claude/project/confession-wall-auth.md)。
>
> 普通用户**仍可**匿名发布告白、点赞、送抱抱；管理员权限仅用于管理分组。

## 功能开发日志

- 2026-12-01 旅游地图全面优化：清理冗余隐藏 DOM 提升流畅度，点位选中态改为 0 覆盖物重建、行程连线增加坐标签名缓存；新增顶部常驻搜索与预览一键加点、底部悬浮工具栏（浏览/标点/画直线/沿道路）、独立分享弹窗、右键菜单增强与快捷键（Esc/Enter/Ctrl+Z）；行程连线中点与左侧面板新增距离与总距离显示，并将连线弧度调温和；同时优化构建与预渲染流水线（移除随机构建前缀恢复内容 hash 缓存，预渲染拦截非必要资源，214 页预渲染耗时由 ~45s 降至 ~21s）
- 2026-10-26 新增 SVG转JPG/PNG 工具：上传 SVG 文件或粘贴 SVG 代码转换为位图，支持 PNG（可透明背景）与 JPG（质量调节 + 自定义底色）两种输出，尺寸自动识别（width/height → viewBox → 默认 512），支持 0.5~4 倍缩放与自定义宽度，纯前端 Canvas 处理保护隐私
- 2026-10-01 旅游地图：行程点位支持拖拽 / 键盘自定义排序（改动自动保存）；当日点位自动生成 S 弯行程连线（弯度随间距自然缩放）；新增「仅名称」简洁模式；修复拖动地图时点位消失、保存期间改动丢失等问题，视野保存改为节流
- 2026-10-01 我的 AI 创作新增下载能力：单图 / 合集（多图打包 ZIP）一键下载
- 2026-10-01 AI 媒体作品详情改为居中弹窗大图预览，提示词等信息移至媒体下方
- 2026-10-01 部署优化：不再生成 .gz/.br 预压缩文件、部署前剔除 dist/functions，部署上传文件数减少约一半；修复构建警告（AiOutfit 历史页组件重命名、favicon 路径、button 嵌套）并更新 browserslist 数据
- 2026-08-25 新增音乐播放列表工具：登录后上传 MP3 / M4A / WAV 音频至 Cloudflare R2（浏览器直传、预签名 URL 15 分钟有效），歌曲与歌单相互独立、可任意归属多份；每首歌与每个歌单都有独立公开分享链接（8 位随机短码），无需登录即可播放，播放次数每次点击 +1
- 2026-08-24 新增物品比价工具：登录后记录同一商品在淘宝、京东、拼多多、1688、官网、线下等不同平台的售价与最终实付价（单价×数量+运费-优惠自动计算），自动 👑 高亮最低价、一键标记最终购买平台（同步把物品标记为已购买）、每个平台独立备注/链接/卖家/购买日期/状态、累计花费 + 比价节省金额 + 分类汇总 + 价差 TOP5 + JSON 导出
- 2026-08-23 新增在线涂鸦画板工具：纯前端 HTML5 Canvas，支持画笔/橡皮切换、10 种预设颜色 + 自定义拾色器、可调画笔粗细（1~60px）与橡皮大小（4~80px）、撤销/重做最多 30 步历史、画布尺寸与背景色可设置（含透明背景）、内置 5 种常用尺寸预设（640×480 ~ 1920×1080）、一键下载 PNG 或复制到剪贴板，支持鼠标与触摸操作
- 2026-08-23 新增高亮代码生成图片工具：左侧编辑代码、选择 190+ 语言与 8 套高亮主题（GitHub/Night/Atom One Dark/Monokai 等），右侧实时预览；可调字体、字号、行高、内边距、圆角、窗口控件、行号与水印；一键 html2canvas 截图下载 PNG / 复制到剪贴板 / 复制高亮 HTML，纯前端本地处理保护隐私
- 2026-08-23 新增在线计算器：集成科学计算（三角函数/对数/指数/阶乘/幂/常量/DEG-RAD 角度切换/历史记录/MC-MR-M+/M- 记忆）与 2/8/10/16 进制互转，Tab 切换两种模式，纯前端运算，键盘可直接输入
- 2026-08-21 新增每月固定开销工具：单用户记录房租/订阅/贷款/保险等周期性开销，支持分类饼图汇总、月度+年度金额、扣款日提醒、启用/停用切换、起止日期（适合分期）、分享与导出
- 2026-08-21 优化图片拼图工具：上传区与画布统一强制 1:1 正方形，cell 按 gridCols/gridRows 拉伸，去掉间隙调整 UI，缩略图与预览保持一致；上传后文件名带时间戳避免重复
- 2026-08-21 图片拼图工具支持拖动图片调整显示位置（鼠标悬停按钮：重置位置 / 替换 / 删除）
- 2026-08-21 图片拼图工具新增拼贴卡片模板：错位叠加、旋转角度、拍立得白边、阴影等效果
- 2026-08-21 图片拼图工具新增拼贴/网格分类 tab 切换，拼贴分类下含杂志风、L 形、三角堆叠、海报、X 形等 13 种模板
- 2026-08-21 图片拼图工具槽位操作面板独立于画布，避免叠加卡片遮挡 hover 按钮；下载按钮移至画布上方
- 2026-08-21 图片拼图工具下载图与画布位置一致（修复 canvas 旋转中心点计算 bug）
- 2026-08-20 图片拼图工具新增 13/14/15 槽位模板，按槽位数分组显示与 push 数严格一致
- 2026-08-19 新增图片拼图工具：支持宫格（四/九/十六宫格）、横版/竖版长条、阶梯递增/递减、电影海报、大图居中、心形/圆形异形遮罩等多种拼图模板，一键合成多图排版，可下载合并图或打包 ZIP
- 2026-07-19 新增 24 点（算 24）游戏：系统随机发 4 张牌，玩家用 +、-、×、÷ 和括号算出 24，内置求解器可一键提示，包含三档难度、连击、本局历史与实时表达式求值
- 2026-07-18 新增点灯小游戏（Lights Out）：5×5 灯泡棋盘，点击一盏灯切换自身和上下左右四盏邻居灯的状态，挑战把所有灯都熄灭，支持多种难度、撤销、提示与最佳纪录
- 2026-07-11 新增人生轨迹：登录后用一句文字 + 一个 emoji 记录此刻，公开可见最新优先，数据存储于 Cloudflare D1
- 2026-07-05 新增匿名告白墙
- 2025年8月2日 新增文生图
- 2025年8月5日 新增cron表达式生成器
- 2025年8月6日 新增二维码识别、文件大小转换、贪吃蛇小游戏、记忆力翻牌、俄罗斯方块小游戏、打地鼠小游戏功能
- 2025-08-07 新增数独小游戏
- 2025-08-08 新增AI工具导航、postman lite功能
- 2025-08-10 新增哈希校验功能
- 2025-08-11 新增CSV/TSV互转JSON、命名风格转换、AI起变量名、AI起名功能
- 2025-08-12 新增AI翻译、AI小学作文功能
- 2025-08-12 新增 AI每日励志鸡汤文 功能
- 2025-08-14 新增 图片在线压缩 功能
- 2025-08-15 新增AI五子棋功能
- 2025-08-15 新增好物网站导航功能
- 2025-08-16 新增用户登录功能
- 2025-08-20 新增谷歌登录方式
- 2025-08-21 新增笔记备忘录功能，支持在线创建、编辑、删除笔记，数据安全存储在D1数据库
- 2025-08-28 新增物品辐射量示例功能、Cookie解析功能
- 2025-08-19 新增猜数字游戏
- 2025-08-30 点击功能时，增加loading效果、新增3D数学方程式、算法可视化功能
- 2025-08-31 新增假如你有100亿、AI提示词仓库功能、接入linux.do（https://connect.linux.do/dash/sso）登录方式
 - 2025-09-01 新增pdf转图片功能
 - 2025-09-02 接入gitee（https://gitee.com/oauth/applications）、github（https://github.com/settings/developers）登录方式
 - 2025-09-02 接入QQ（https://connect.qq.com/manage.html#/）登录方式
 - 2025-09-06 新增MySQL转Go结构体功能
 - 2025-09-07 新增数字序号记忆小游戏
 - 2025-09-08 新增个人简历功能
 - 2025-09-09 新增公司对比功能，支持多维度对比公司薪资、福利、工作时间等信息，历史记录存储
- 2025-09-10 新增AI面试功能，模拟真实面试场景，支持前端、后端、产品等多种岗位类型，提升面试表现
- 2025-09-14: 新增最低工资标准查询功能，支持全国31个省市最低工资标准查询
- 2025-09-14: 新增QA问答页面制作功能，支持创建个性化问答页面，可生成公开链接
- 2025-01-13: 新增字符串去空格功能，支持去除所有空格、去除首尾空格、去除多余空格、去除空行等多种模式
- 2025-01-13: 新增Base64编码/解码功能，支持文本的Base64编码与解码，双向实时转换
- 2025-01-13: 图片转Base64功能升级，支持Base64转图片，实现图片与Base64双向互转
- 2025-03-20: 新增逻辑思维训练功能，包含真话谎话题、逻辑推理题、数学思维题、序列推理题等多种题型
- 2025-03-28: 新增证件照生成功能，支持一寸、二寸、护照、身份证等预设尺寸，支持矩形和四边形透视裁剪，可导出JPG和PNG格式
- 2026-04-25: 新增MongoDB JSON转SQLite功能，支持JSON数组和NDJSON格式导入，自动推断表结构，支持嵌套对象展开和下载SQLite数据库文件
- 2026-05-02: 新增PNG/JPG格式互转功能
- 2026-05-03: 新增短链接生成器功能，支持自定义后缀和访问统计
- 2026-06-06: 新增 Mock 数据生成器，可视化定义字段 Schema 生成测试用假数据，预置用户/文章/商品示例，登录后自动同步配方至云端（Cloudflare D1）
- 2026-06-10: 新增在线写信工具，支持多种信纸风格（正式商务/友好随意/浪漫温馨/复古怀旧/简约现代），生成永久分享链接，登录用户云端保存
- 2026-06-10: 新增邮箱注册登录功能，支持邮箱验证码登录、注册和找回密码，使用 Resend 发送验证码邮件，密码采用 SHA-256 + 随机盐加密
- 2026-06-27: 新增老照片加字工具，上传图片添加「2026年春，xx同志在xx地方留影」风格题字条带，支持黑金/红金/黄黑三种预设样式和自由配色
- 2026-07-01: 新增阿里云 OSS 在线管理器，支持多 Bucket 配置、AccessKey AES-GCM 加密存入 Cloudflare D1、阿里云 STS 临时凭证签发、文件浏览/上传/下载/删除、多 Tab 在线编辑器（HTML/Markdown/JSON/CSS/JS 实时预览）；登录后才能保存 AccessKey 等敏感凭证
- 2026-07-14: 新增退休倒计时工具，按出生日期/性别/目标退休年龄实时计算剩余天/时/分/秒，拆解为 X 年 Y 个月 Z 天，并展示工作日/工作小时/周末天数等统计，数据本地保存
- 2026-07-14: 新增辈分称谓计算工具，以「我」为根的交互式家谱树，点击节点长出父母/兄弟/子女等分支，自动推导中国式亲戚称谓、辈分（长N辈/平辈/晚N辈）、直系/旁系/姻亲与父系母系，支持堂表区分及对方对我的反向称呼，附辈分速查表
- 2026-07-18: 新增图片转线稿图工具，采用铅笔素描算法（灰度反相+高斯模糊+颜色减淡）一键把照片、插画转为黑白线稿，支持批量上传、拖拽、Ctrl+V 剪贴板粘贴，可调线条强度与粗细及反色输出，纯前端本地处理不上传服务器

### 近期更新汇总（2026-08-27 ~ 2026-09-04）

- 创作结果认领：每张 AI 作品可标记"已发布到哪些平台"（小红书 / 公众号 / B站...），认领 tag 在合集卡片上直观可见
- AI 图片编辑可从「我的创作」库直接选素材、生成结果可一键回传至上传区作为参考图，编辑与创作两条工作流互通
- 视频转 GIF 换库实现（替换底层依赖，性能更好）
- AI 作品页：完整管理页支持分类、缩略图堆叠、删除 / 认领 / 查看弹窗等
- 工具可收藏：任意工具页右上角 ⭐ 收藏，悬浮按钮 RecentToolsFab 同时展示最近使用和收藏列表
- 后台数据统计 + 慢 SQL 日志：管理员可看积分流水、生成记录、错误日志
- 后台用户列表显示 IP、积分流水页码兼容手机端
- 旅游地图刷新后保留上次的缩放和位置
- 「今日吃啥」工具：随机决定今天吃什么
- 修复旅游地图打开报错、ai 编辑页手机端无法滑动

### 近期更新汇总（2026-09-05 ~ 2026-10-01）

- 旅游地图大更新：行程点位支持拖拽 / 键盘自定义排序（改动自动保存），当日点位自动生成 S 弯行程连线，新增「仅名称」简洁模式（隐藏图标框只留名称，连线保留）
- 旅游地图保存体验：头部新增保存状态条（保存中 / ✓ 已保存 时间 / 失败自动重试），保存时列表显示 loading；修复保存期间改动丢失、拖动地图时点位消失、拖动地图误触发保存等问题，视野保存改为节流（停稳 4s + 最小间隔 15s）
- 我的 AI 创作：点位与合集新增下载按钮，多图合集可打包 ZIP
- AI 媒体作品：详情改为居中弹窗大图预览，说明信息移至媒体下方
- 全站新增暗色模式（后台已兼容）
- 主站支持 OAuth 协议登录；新增自建评论系统（后台管理员可评价）；待办支持批量生成；新增友链功能、井字棋游戏
- AI 编辑 / 创作页持续优化：创作结果可分割、复制 URL，支持从创作库选素材，历史改用 R2 存储地址，视频可拖拽或粘贴上传
- 部署优化：不再生成 .gz/.br 预压缩文件（Cloudflare Pages 边缘自动压缩）、部署时剔除 dist/functions 本地副本，部署上传文件数减少约一半；修复构建警告（同名组件、favicon 路径、button 嵌套）并更新浏览器兼容数据

## 工具列表

> 共收录 212 个站内工具，与 src/components/Tools/tools.ts 保持同步。

### 用户管理
- 用户登录（Google / GitHub / Gitee / QQ / Linux.do OAuth）
- 用户信息管理
- 个人简历

### 开发运维（39）

- JSON Schema 校验
- UUID生成器
- 时间戳转换
- MD5在线加密
- JSON 格式化与校验
- CSV/TSV ↔ JSON 互转
- JSON/YAML 格式化对比
- 正则测试工具
- 正则表达式可视化
- HTTP状态码
- JWT解析
- 文件大小转换
- Cron表达式生成器
- html实体转义
- 在线请求调试
- js代码格式化/压缩
- Html代码格式化
- Css代码格式化/压缩
- URL 参数解析/构造
- 命名风格转换
- 哈希校验/HMAC
- Cookie解析/构造
- MySQL转Go结构体
- JSON 转代码类型
- cURL 转代码
- CSS 阴影与玻璃拟态
- HTML 颜色表
- Nginx 配置生成器
- Docker Compose 生成器
- JSONPath 在线查询
- GJSON 在线查询
- MongoDB JSON 转 SQLite SQL
- 短链接生成器
- Mock 数据生成器
- 阿里云 OSS 管理
- 高亮代码生成图片
- XML 格式化
- SQL 格式化
- CSS 渐变生成器
- Chmod权限计算器
- 数字进制转换
- 子网掩码/IP计算器

### 编码与加密（6）
- 编码与加密
- Unicode转中文
- Base64编码/解码
- 字符编码/解码
- 文本加密/解密
- 零宽字符盲水印

### 文本处理（17）

- Excel 两表核对
- 文本处理
- markdown编辑器
- 字数统计
- 文本去重
- 字符串去空格
- ASCII字形生成器
- 在线文本编辑/HTML获取
- PDF页眉页脚编辑器
- 文本转 PDF
- Excel/CSV 多格式转换
- 文本信息批量提取
- 公众号排版
- 词频统计分析
- 简繁体转换
- 汉字转拼音
- 文本排序
- 假文生成器

### 教育学术（37）
- 教育学术
- 物理公式查询
- 数学公式查询
- 摩斯电码
- 常用进制转换
- ASCII码表
- 长度单位转换
- 面积单位转换
- 重量单位转换
- 时间单位转换
- 温度单位转换
- 压力单位转换
- 热量单位转换
- 功率单位转换
- 物品辐射量示例
- 3D数学方程式
- 算法可视化
- 土地亩数计算器
- 后端技能文档
- 逻辑思维训练
- 倒计时计时器
- 番茄工作法
- 小学加减法练习
- 星座运势查询
- 命理八卦工具
- 毛选名句
- 世界之最
- 在线计算器
- 复利计算器
- 房贷计算器
- 个税计算器
- 日期计算器
- 世界时区转换器
- 农历/万年历
- BMI 计算器
- 年龄计算器
- 毛利率计算器

### AI工具（15）
- 闪卡复习
- AI工具
- AI起变量名
- AI起名
- AI翻译
- AI小学作文
- AI每日励志鸡汤文
- AI对话
- AI面试
- AI提示词仓库
- AI文生视频
- AI图片编辑
- AI 媒体作品
- 我的 AI 创作
- AI 穿搭建议

### 图片处理（31）

- 图片文字识别 OCR

- 截图隐私遮挡
- 图片处理
- 二维码生成
- 二维码识别
- 文本转图片
- 图片分割
- 图片拼图
- 图片、Base64互转
- 图片压缩
- 闲鱼技能海报生成器
- 视频转GIF动图
- 屏幕录制
- 证件照生成
- PNG/JPG格式互转
- 图片水印
- 老照片加字
- 图片转线稿图
- 图片颜色数统计
- 在线涂鸦画板
- Favicon 生成器
- 图片 EXIF 查看/清除
- 图片取色板
- 九宫格切图
- SVG转JPG/PNG
- PDF 合并与拆分
- SVG 压缩与优化
- 条形码生成器
- PDF 文字水印
- 电子手写签名板
- 截图套壳美化
- WCAG 颜色对比度
- 视频帧高清截取
- 在线视频裁剪
- 图片转 ASCII 字符画
- 像素画编辑器

### 数据图表（5）
- 数据图表
- 折线图
- 饼图
- 散点图
- Mermaid 流程图编辑

### 趣味互动（24）
- 趣味互动
- 记忆力翻牌
- 俄罗斯方块
- 打地鼠
- 2048
- 扫雷
- 数字华容道
- 数独游戏
- AI五子棋
- 双人对战五子棋
- 猜数字游戏
- 数字序号记忆
- 假如你有100亿
- 临时聊天室
- 翻页时钟
- LED 显示屏
- 匿名告白墙
- 人生轨迹
- 退休倒计时
- 辈分称谓计算
- 点灯小游戏
- 24 点（算 24）
- 井字棋
- 抽奖转盘
- 电子木鱼
- 专注白噪音混音台
- 落沙物理沙盒
- 人类极限反应测试
- 屏幕摸鱼伪装器
- 人生格子
- 无限捏泡泡纸
- 夜空烟花模拟器
- 康威生命游戏

### 选择随机（6）
- 选择随机
- 帮我决定
- 抛硬币
- 投骰子
- 随机中文人名生成
- 随机点名器

### 查询相关（2）
- 查询相关
- 网站favicon获取

### 其他工具（14）

- 日历邀请生成器

- 批量文件重命名
- 其他工具
- 手持弹幕
- 色板
- Color选择器
- 公司对比
- 最低工资标准查询
- 号码一览
- VIP视频解析
- 旅游地图
- 音乐播放列表
- 音频剪辑器
- 视频提取音频
- AA 分账结算器
- 屏幕坏点与刷新率检测
- 键盘测试与打字测速

### 好物网站（1）
- 好物网站

### 内容管理（15）
- 内容管理
- 待办事项
- 简历管理
- 笔记备忘录
- QA问答页面制作
- 体重记录
- 习惯打卡
- 收藏夹/稍后读
- 在线写信工具
- 四季景色
- 身高记录
- 工资变化记录
- 每月固定开销
- 物品比价
- 购物清单
- 今日吃啥

## 环境变量配置

项目使用 `.env.development` 和 `.env.production` 管理环境变量。复制 `.env.example` 文件并重命名后按需修改。主要配置项：

```env
# 站点信息
VITE_APP_TITLE=一方工具箱
VITE_SITE_URL=https://your-domain.com

# Google OAuth（用户登录功能需要）
VITE_GOOGLE_CLIENT_ID=your-google-client-id
VITE_GOOGLE_CLIENT_SECRET=your-google-client-secret

# Supabase（临时聊天室功能需要）
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key

# AI 工具配置（AI 语音 / 文本类工具需要）
VITE_POLLINATIONS_API_KEY=your-api-key
VITE_POLLINATIONS_PROXY_URL=https://your-domain.com/proxy
```

### Google OAuth 登录配置

1. 访问 [Google Cloud Console](https://console.cloud.google.com/)
2. 创建项目并启用 Google+ API
3. 创建 OAuth 2.0 凭据，设置授权重定向 URI：`https://your-domain.com/login`
4. 将 Client ID 和 Client Secret 填入环境变量

### Resend 邮件服务配置（邮箱注册登录功能需要）

1. 访问 [Resend](https://resend.com/signup) 注册账号
2. 在 Settings > Domains 中添加并验证你的域名
3. 在 API Keys 中创建 API Key
4. 在 Cloudflare Pages 环境变量中添加：
   - `RESEND_API_KEY`：你的 API Key
   - `RESEND_FROM_EMAIL`：发件邮箱，格式如 `网站名 <noreply@your-domain.com>`

**邮件功能说明：**
- 支持邮箱验证码登录、注册、找回密码
- 验证码 5 分钟有效
- 密码采用 SHA-256 + 随机盐加密

### Supabase 临时聊天室配置

1. **创建 Supabase 项目**：访问 https://supabase.com 创建免费项目

2. **创建数据表**：在 Supabase SQL Editor 中执行以下 SQL：
```sql
CREATE TABLE chat_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id TEXT NOT NULL,
  nickname TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 启用 Realtime 功能
ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
```

3. **获取密钥**：在 Project Settings > API 中复制 URL 和 anon key，填入环境变量

### Cloudflare D1 数据库配置（需要部署到 Cloudflare Pages）

本项目使用 Cloudflare D1 数据库存储用户数据（笔记、简历、公司对比、QA问答、在线写信、Mock数据配方、短链接等）。

1. 创建 D1 数据库：
```bash
wrangler d1 create tools-web-db
```

2. 将返回的 database_id 填入 `wrangler.toml`：
```toml
[[d1_databases]]
binding = "DB"
database_name = "tools-web-db"
database_id = "your-database-id"
```

3. 执行数据库初始化（项目根目录下应该有 SQL 初始化脚本）

4. 部署到 Cloudflare Pages 后，D1 数据库会自动绑定到 Functions

## 其他

Q: 我应该如何添加新功能？

A: 
  - 在`components/Tools/tools.ts`文件中添加工具信息
  - 在`router/router.ts`中添加路由
  - 拷贝示例目录`components/Tools/Example`修改名称，在这个拷贝出来的目录中开发工具即可

<br/>

Q: 我可以参与开发 `Tools-Web` 吗？

A: 当然可以，随时欢迎提交 `PR`

Q：有问题怎么反馈呢？

A：可以提issue，或者加入微信群，如果群满或者二维码链接过期，则联系开发者，微信：yifang_self，微信群二维码：
<img src="https://github.com/user-attachments/assets/7cba19dd-eba6-4458-aef3-e8169ef4fc45" width="300">




  
