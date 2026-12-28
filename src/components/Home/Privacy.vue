<script setup lang="ts">
// 隐私政策页面（/privacy）
// 文案与站点真实数据实践保持一致：认证（PBKDF2 / JWT / DPoP）、存储（D1/KV/R2）、
// 第三方（Google 登录、Resend 邮件、AI 网关转发）。同时覆盖 Google OAuth 应用
// 验证对隐私政策的要求（有限披露：访问哪些数据/如何使用/与谁共享；数据保留与删除；
// 禁止用途声明）。修改数据流向时请同步更新本文案。
import { ref } from 'vue'
import { useLocale } from '@/i18n'
const { isEn } = useLocale()
const appTitle = import.meta.env.VITE_APP_TITLE || '一方工具箱'
const siteAddr = ref(import.meta.env.VITE_MY_SITE_ADDR || '')
const gitUrl = ref(import.meta.env.VITE_GIT_URL || '')
const updatedDate = '2026-12-27'
</script>

<template>
  <div class="flex flex-col mt-8 flex-1 items-center bg-white rounded-md p-4 md:p-10">
    <div v-if="!isEn" class="p-1 w-full md:p-5 md:w-2/3">
      <h1 class="text-h2 font-bold">隐私政策</h1>
      <p class="mt-2 text-caption text-gray-500">最后更新：{{ updatedDate }} ｜ 本政策适用于 {{ appTitle }}（tool.fologde.com）及其所有子页面</p>

      <h2 class="text-h3 font-bold mt-8 mb-3">一、关于本政策</h2>
      <el-text class="leading-7">
        <p>本隐私政策由 {{ appTitle }}（tool.fologde.com，下称"本站"）的维护者制定并对其负责，说明本站在您访问与使用过程中收集、使用、存储和共享信息的方式，以及您对自己的数据享有的权利。</p>
        <p class="mt-3">本政策同时专门说明本站在您使用「使用 Google 登录」功能时，对 Google 用户数据的处理方式（见第四、五章）。本站不会因为您不使用 Google 登录而额外收集任何 Google 账户数据。</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">二、我们收集哪些信息</h2>
      <el-text class="leading-7">
        <p>我们仅收集运行本站服务所必需的信息。具体包括：</p>

        <p class="mt-4 font-medium">1. 账号信息（邮箱注册）</p>
        <p>您使用邮箱验证码注册或登录时，我们收集您的邮箱地址、由您设置或系统生成的用户名。未填写头像时使用系统默认头像。</p>

        <p class="mt-3 font-medium">2. 通过 Google 登录获取的信息</p>
        <p>当您点击「使用 Google 登录」时，本站通过 Google 官方登录组件（Google Identity Services）接收 Google 在您授权后返回的以下基本信息：</p>
        <ul class="list-disc list-inside ml-4 mt-1">
          <li><b>您的 Google 账户邮箱地址</b>（仅当该邮箱已在 Google 侧完成验证时才会被接受）；</li>
          <li><b>您的姓名或昵称</b>（Google 账户资料中的名称）；</li>
          <li><b>您的头像图片地址</b>；</li>
          <li><b>Google 账户的唯一用户标识（ID）</b>，用于在 Google 侧唯一对应您的账号。</li>
        </ul>
        <p class="mt-2">本站<b>不请求</b>读取您的 Gmail 邮件、云端硬盘文件、通讯录、相册、日历等任何其他 Google 服务数据的权限，也不代表您向 Google 发起任何操作。上述信息仅用于：在本站创建新账号或匹配您已有的账号、展示您的昵称与头像、为您签发本站登录凭证。</p>

        <p class="mt-3 font-medium">3. 其他第三方登录信息</p>
        <p>使用 GitHub / LinuxDo / QQ / Gitee 登录时，会接收相应提供方返回的昵称、头像及第三方用户标识，用于建立与匹配您的账号，处理方式与 Google 登录相同。</p>

        <p class="mt-3 font-medium">4. 认证凭据</p>
        <p>密码使用 PBKDF2 算法加盐哈希后存储，任何人（包括站长）都无法还原明文。登录凭证（JWT）与设备公钥仅保存在您浏览器的本地存储中。</p>

        <p class="mt-3 font-medium">5. 您主动保存的工具数据</p>
        <p>您在使用笔记、密码管理器、体重记录、薪资记录、收藏夹等工具时主动保存的内容。其中密码管理器条目采用 AES-GCM 加密存储，数据库中不落明文。</p>

        <p class="mt-3 font-medium">6. 日志与统计</p>
        <p>站点访问统计（PV）、工具使用统计、运行错误日志（含请求上下文，用于排查故障）。登录场景会读取访问 IP（Cloudflare 注入的 CF-Connecting-IP），仅用于登录限流与防爆破，不与其他数据关联分析，不用于识别您的日常上网行为。</p>

        <p class="mt-3 font-medium">7. Cookie 与本地存储</p>
        <p>本站使用浏览器本地存储保存登录态、偏好设置与收藏数据；后台管理页面使用一个 HttpOnly Cookie（adm_assets）做资源访问鉴权。在线客服由 Crisp 提供，仅在您打开客服窗口时加载。Crisp 可能使用 Cookie 或浏览器存储维持客服会话。您主动发送的消息、附件、联系方式及连接所需的技术信息将由 Crisp 处理。本站不自动向客服传递账号资料或工具输入内容。</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">三、我们如何使用这些信息</h2>
      <el-text class="leading-7">
        <p>收集的信息仅用于以下目的：</p>
        <ul class="list-disc list-inside ml-4 mt-1">
          <li>创建与维护您的账号，提供登录、找回密码等账号功能；</li>
          <li>保存您主动创建与编辑的工具数据，实现跨设备同步；</li>
          <li>保障账号与站点安全（登录限流、防爆破、防重放、异常排查）；</li>
          <li>发送必要的邮件通知（如登录/注册验证码邮件）；</li>
          <li>统计工具使用情况以改进功能与稳定性。</li>
        </ul>
        <p class="mt-3">我们不进行用户画像，不基于您的数据向您投放任何广告。</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">四、Google 用户数据的使用与共享</h2>
      <el-text class="leading-7">
        <p>针对通过 Google 登录获取的信息（邮箱、姓名、头像、用户标识），本站承诺遵循有限使用原则：</p>
        <ul class="list-disc list-inside ml-4 mt-1">
          <li>仅将上述数据用于实现登录与账号展示这一核心功能，不用于任何其他目的；</li>
          <li><b>不</b>将其用于投放广告，包括个性化广告、再营销广告或基于兴趣的广告；</li>
          <li><b>不</b>向数据经纪商或信息经销商出售、许可、共享或转移这些数据；</li>
          <li><b>不</b>将其用于信用评估、信贷审批等放贷相关用途；</li>
          <li><b>不</b>将其用于建立针对个人用户的档案数据库或对外提供查询；</li>
          <li><b>不</b>将其用于开发、改进或训练通用化的机器学习 / 人工智能模型。</li>
        </ul>
        <p class="mt-3">除第四章列出的基础设施服务商外，我们不会将 Google 用户数据提供给任何其他第三方。您可以随时在 Google 账户的「安全性 → 有权访问您数据的第三方应用」设置中移除对本站的授权；移除后如需删除本站账号及数据，请参考第七章。</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">五、数据的共享与披露</h2>
      <el-text class="leading-7">
        <p>本站不出售、不出租、不交易您的任何个人信息。数据仅在以下范围内流转：</p>
        <ul class="list-disc list-inside ml-4 mt-1">
          <li>Cloudflare：页面托管、D1 数据库、KV 存储、R2 对象存储，数据由其按其隐私政策进行基础设施层面的处理；</li>
          <li>Resend：仅在发送登录/注册验证码邮件时接收您的收件邮箱地址；</li>
          <li>第三方登录提供方（Google / GitHub / LinuxDo / QQ / Gitee）：仅处理登录授权本身；</li>
          <li>AI 服务提供方：仅当您主动调用 AI 类工具时，您的请求内容会经本站转发至相应 AI 服务提供方以生成结果，本站不将其用于其他用途。本站 AI 功能严禁用于生成未经当事人同意的私密图像（NCII / AI NCII），滥用账号将被封禁。</li>
        </ul>
        <p class="mt-3">除上述情形外，仅在法律法规要求或司法机关、行政机关依法定程序要求时，我们才可能披露必要的数据。</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">六、数据保留期限</h2>
      <el-text class="leading-7">
        <p>不同类别的数据按以下期限保留：</p>
        <ul class="list-disc list-inside ml-4 mt-1">
          <li><b>账号信息与工具数据</b>：在您的账号存续期间保留，直到您注销账号或请求删除；</li>
          <li><b>邮箱验证码</b>：发送后 5 分钟内有效，过期自动失效，错误尝试达到上限即作废；</li>
          <li><b>运行错误日志</b>：仅为故障排查目的保留有限时间，到期定期清理；</li>
          <li><b>临时性内容</b>（如临时聊天等短生命周期工具的内容）：到期后自动清除；</li>
          <li><b>账号注销后</b>：我们会在合理期限内删除或匿名化您的账号信息及关联数据；基于安全审计需要必须短期留存的记录，仅在必要期限内保留。</li>
        </ul>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">七、您的权利与数据删除</h2>
      <el-text class="leading-7">
        <p>您可以随时：</p>
        <ul class="list-disc list-inside ml-4 mt-1">
          <li>在个人中心修改用户名与头像；</li>
          <li>通过重新设置密码使所有旧登录态立即失效；</li>
          <li>清除浏览器本地数据以移除本站保存在您设备上的登录态；</li>
          <li>在 Google 账户设置中移除对本站的授权（见第四章）。</li>
        </ul>
        <p class="mt-3">如需查询、导出、更正或删除您的账号及其全部数据，请通过页脚「反馈建议」或 GitHub issues 联系站长，并注明您的账号邮箱。我们会在收到请求后的合理期限（通常不超过 15 个工作日）内完成处理并向您确认。删除账号即意味着您的账号信息与关联的工具数据将被删除，且该操作不可恢复。</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">八、数据安全措施</h2>
      <el-text class="leading-7">
        <p>全站强制 HTTPS 加密传输；密码 PBKDF2 加盐哈希存储；密码管理器等敏感条目 AES-GCM 加密，数据库不落明文；登录凭证与设备密钥（DPoP）绑定，即使凭证被截获也无法在其他设备使用；登录接口设有 IP / 账号两级限流与锁定机制。我们会持续跟进安全修复，但互联网环境不存在绝对安全，也请您妥善保管自己的账号密码。</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">九、未成年人</h2>
      <el-text class="leading-7">
        <p>本站面向普通开发者与用户，不针对未满 14 周岁的儿童，也不会主动收集儿童的个人信息。若发现未成年人在未经监护人同意的情况下注册使用，我们将删除相关账号数据。</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">十、政策更新</h2>
      <el-text class="leading-7">
        <p>本政策如有重大变更，会在本页面更新日期并尽量在站内公告。继续使用本站即表示接受更新后的政策；如变更涉及对您数据使用方式的实质改变，我们会以更醒目的方式提示您。</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">十一、联系我们</h2>
      <el-text class="leading-7">
        <p>如您对本政策或数据处理有任何疑问、意见或请求，可通过以下方式联系站长：</p>
        <p class="mt-3">站长主页：<el-link v-if="siteAddr" :href="siteAddr" target="_blank" type="primary">{{ siteAddr }}</el-link>　反馈 / 删除数据：<el-link :href="gitUrl + '/issues/new'" target="_blank" type="primary">GitHub issues</el-link></p>
      </el-text>
    </div>

    <div v-else class="p-1 w-full md:p-5 md:w-2/3">
      <h1 class="text-h2 font-bold">Privacy Policy</h1><p class="mt-3">Customer support is provided by Crisp and loads when you open chat. Crisp processes messages, attachments and contact details you submit, and connection information. It may use cookies or browser storage to maintain your chat. We do not automatically share your account profile or tool inputs with Crisp.</p>
      <p class="mt-2 text-caption text-gray-500">Last updated: {{ updatedDate }} | Applies to {{ appTitle }} (tool.fologde.com) and all its subpages</p>

      <h2 class="text-h3 font-bold mt-8 mb-3">1. About This Policy</h2>
      <el-text class="leading-7">
        <p>This Privacy Policy is maintained by the operator of {{ appTitle }} (tool.fologde.com, "this site"). It explains how we collect, use, store, and share information when you visit and use our services, as well as your rights regarding your data.</p>
        <p class="mt-3">This policy also specifically describes how Google user data is handled when you use "Continue with Google" (Sections 4 &amp; 5). We do not collect any Google account data if you do not use Google Sign-In.</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">2. Information We Collect</h2>
      <el-text class="leading-7">
        <p>We only collect information necessary to operate the service:</p>
        <ul class="list-disc list-inside ml-4 mt-2 space-y-1">
          <li><b>Email Account Info</b>: Email address and username provided during registration/sign-in.</li>
          <li><b>Google Sign-In Info</b>: Verified Google email address, display name, profile picture URL, and unique Google user ID. We do <b>not</b> request access to Gmail, Drive, Contacts, Photos, or Calendar.</li>
          <li><b>Other OAuth Providers</b>: Nickname, avatar, and provider user ID from GitHub / LinuxDo / QQ / Gitee.</li>
          <li><b>Authentication Credentials</b>: Passwords are salted and hashed with PBKDF2 (never stored in plaintext). JWTs and device keys are stored only in your browser's local storage.</li>
          <li><b>User-Saved Tool Data</b>: Notes, password vault entries (AES-GCM encrypted), logs, and favorites that you explicitly save.</li>
          <li><b>Logs &amp; Analytics</b>: Page views, tool usage counts, error logs, and IP address (CF-Connecting-IP) solely for login rate-limiting and abuse prevention.</li>
          <li><b>Cookies &amp; Local Storage</b>: Used for login state, preferences, and favorites. No third-party tracking or advertising cookies are used.</li>
        </ul>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">3. How We Use Information</h2>
      <el-text class="leading-7">
        <ul class="list-disc list-inside ml-4 mt-1 space-y-1">
          <li>Create and maintain your account and authentication features;</li>
          <li>Store and sync tool data you explicitly create;</li>
          <li>Protect account and site security (rate limiting, brute-force protection, debugging);</li>
          <li>Send necessary transactional emails (verification codes);</li>
          <li>Analyze aggregated tool usage to improve reliability and features.</li>
        </ul>
        <p class="mt-3">We do not build user profiles or serve personalized advertising.</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">4. Google User Data (Limited Use)</h2>
      <el-text class="leading-7">
        <p>Google user data (email, name, avatar, user ID) is strictly used for sign-in and account display. We do <b>not</b> use it for advertising, sell or transfer it to data brokers, use it for creditworthiness/lending, build public people-search databases, or train general-purpose AI/ML models. You may revoke access anytime in your Google Account security settings.</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">5. Data Sharing &amp; Disclosure</h2>
      <el-text class="leading-7">
        <p>We do not sell, rent, or trade your personal information. Data is only processed by essential infrastructure providers: Cloudflare (hosting, D1, KV, R2), Resend (verification emails), OAuth providers (sign-in only), and AI providers when you explicitly invoke AI tools (generating NCII / AI NCII is strictly prohibited and results in account ban).</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">6. Data Retention</h2>
      <el-text class="leading-7">
        <p>Account and tool data are retained while your account is active until you request deletion. Email verification codes expire after 5 minutes. Error logs and temporary tool content are purged periodically.</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">7. Your Rights &amp; Data Deletion</h2>
      <el-text class="leading-7">
        <p>You may update your profile, reset your password to invalidate old sessions, clear local browser storage, or revoke Google OAuth access at any time. To request data export or permanent account deletion, contact us via Footer Feedback or GitHub issues with your account email (processed within 15 business days).</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">8. Security Measures</h2>
      <el-text class="leading-7">
        <p>All traffic is encrypted via HTTPS; passwords use PBKDF2 salted hashes; sensitive vault data is encrypted with AES-GCM; tokens are bound to device keys (DPoP); login endpoints enforce IP and account rate limiting.</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">9. Minors</h2>
      <el-text class="leading-7">
        <p>This site is not directed at children under 14 and does not knowingly collect their personal information.</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">10. Policy Updates</h2>
      <el-text class="leading-7">
        <p>Material changes will be posted on this page with an updated date. Continued use of the site indicates acceptance of the updated policy.</p>
      </el-text>

      <h2 class="text-h3 font-bold mt-8 mb-3">11. Contact Us</h2>
      <el-text class="leading-7">
        <p>If you have any questions or data requests, please reach out:</p>
        <p class="mt-3">Website: <el-link v-if="siteAddr" :href="siteAddr" target="_blank" type="primary">{{ siteAddr }}</el-link> | Feedback / Data Deletion: <el-link :href="gitUrl + '/issues/new'" target="_blank" type="primary">GitHub issues</el-link></p>
      </el-text>
    </div>
  </div>
</template>

<style scoped>
/* 排版细节：段落间距由 el-text 与 mt 类控制 */
</style>
