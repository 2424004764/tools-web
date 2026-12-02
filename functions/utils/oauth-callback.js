// OAuth 回调页响应构造器（github / gitee / linuxdo / qq 认证共用）
// 1. 桌面弹窗场景：window.opener 存在时 postMessage 回传给发起页并关闭弹窗；
// 2. 微信内置浏览器 / 移动端 WebView / 丢失 opener 场景：
//    - 登录成功：直接写入 localStorage.TOKEN + lastLoginProvider，并跳转到登录前保存的 redirect 目标页（默认 /userinfo）
//    - 登录失败：展示可读的错误提示与「返回登录页」按钮，避免停留在空白页。
export function createOAuthCallbackResponse(type, data, targetOrigin, provider = '') {
    // JSON 嵌入 <script> 前必须转义 <（写成等价的 \u003c）：HTML 解析器不认识
    // JS 字符串边界，内容中出现字面量 </script> 会提前闭合标签注入脚本。
    // U+2028/U+2029 是 JS 行终止符，一并转义。nonce + CSP 为纵深防御。
    const safeJson = (val) => JSON.stringify(val)
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');

    const payloadJson = safeJson({ type, ...data });
    const originJson = safeJson(targetOrigin);
    const providerJson = safeJson(provider);
    const nonce = crypto.randomUUID().replace(/-/g, '');

    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>登录处理中</title>
<style nonce="${nonce}">
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;background:#f5f7fa;color:#303133}
.card{width:100%;max-width:360px;padding:28px 24px;border-radius:12px;background:#fff;box-shadow:0 4px 16px rgba(0,0,0,.08);text-align:center}
.title{margin:0 0 8px;font-size:18px;font-weight:600}
.msg{margin:0;font-size:14px;color:#606266;line-height:1.6;word-break:break-word}
.btn{display:inline-block;margin-top:20px;padding:10px 24px;border-radius:8px;background:#409eff;color:#fff;text-decoration:none;font-size:14px;font-weight:500}
.hidden{display:none}
</style>
</head>
<body>
<div class="card">
  <h1 id="title" class="title">正在完成登录...</h1>
  <p id="msg" class="msg">请稍候，即将自动跳转</p>
  <a id="back" class="btn hidden" href="/login">返回登录页</a>
</div>
<script nonce="${nonce}">
(function () {
  var payload = ${payloadJson};
  var targetOrigin = ${originJson};
  var provider = ${providerJson};

  // 1. 正常弹窗模式：回传给发起页并关闭弹窗
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(payload, targetOrigin);
      window.close();
      return;
    }
  } catch (e) {}

  // 2. 微信内置浏览器等无 opener 场景：直接在当前页完成登录态写入与跳转
  if (payload && payload.type === 'success' && payload.success && payload.data && payload.data.token) {
    var redirect = '/userinfo';
    try {
      localStorage.setItem('TOKEN', payload.data.token);
      if (provider) {
        localStorage.setItem('lastLoginProvider', provider);
      }
      var saved = localStorage.getItem('oauth_redirect');
      localStorage.removeItem('oauth_redirect');
      if (saved && saved.charAt(0) === '/' && saved.indexOf('//') !== 0 && saved.indexOf('/\\\\') !== 0) {
        redirect = saved;
      }
    } catch (e) {}
    window.location.replace(redirect);
    return;
  }

  // 3. 登录失败：展示错误提示与返回入口
  var titleEl = document.getElementById('title');
  var msgEl = document.getElementById('msg');
  var backEl = document.getElementById('back');
  if (titleEl) titleEl.textContent = '登录失败';
  if (msgEl) msgEl.textContent = (payload && payload.message) ? String(payload.message) : '登录失败，请返回重试';
  if (backEl) backEl.classList.remove('hidden');
})();
</script>
</body>
</html>`;

    return new Response(html, {
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'`
        }
    });
}
