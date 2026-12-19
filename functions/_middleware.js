// Password gate for the old blog (archive/posts/pages/images/avatar index).
// Homepage and /api/chat stay public; chat itself restricts answers without cookie.
const PROTECTED = [/^\/archive(\.html)?$/, /^\/posts\//, /^\/pages\//, /^\/images\//, /^\/avatar-index(\.json)?$/];

async function token(pw) {
  const data = new TextEncoder().encode('cnl-blog-v1:' + pw);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function cookieVal(req, name) {
  const c = req.headers.get('cookie') || '';
  for (const part of c.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
}

async function isAuthed(request, env) {
  if (!env.BLOG_PASSWORD) return false;
  // internal fetch from chat function
  if (request.headers.get('x-cnl-internal') === env.BLOG_PASSWORD) return true;
  const t = await token(env.BLOG_PASSWORD);
  return cookieVal(request, 'cnl_blog') === t;
}

function loginPage(next, err) {
  return new Response(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>素錦齋 · 需要密码</title>
<style>body{margin:0;font-family:Georgia,"Songti SC","PingFang SC",serif;background:#faf7f2;color:#2b2620;display:grid;place-items:center;min-height:100dvh}
.box{max-width:380px;width:90%;background:#fffdf9;border:1px solid #e8e0d4;border-radius:18px;padding:34px 30px}
h1{font-size:22px;margin:0 0 8px}p{color:#6f6455;line-height:1.7;font-size:14px}
input{width:100%;box-sizing:border-box;padding:14px 16px;border:1px solid #ddd2bf;border-radius:12px;font-size:16px;margin:14px 0}
button{width:100%;padding:14px;border:0;border-radius:12px;background:#b07d4f;color:#fff;font-size:16px;font-weight:700;cursor:pointer}
.err{color:#b03a2e;font-size:13px}a{color:#b07d4f}</style></head><body>
<div class="box"><h1>素錦齋 · 旧博客</h1>
<p>这些是早年写下的生活记录，只给熟人看。请输入密码，密码向郑旭锦本人要。</p>
${err ? '<p class="err">密码不对，再试一次。</p>' : ''}
<form method="POST" action="/login">
<input type="hidden" name="next" value="${next.replace(/"/g, '&quot;')}">
<input type="password" name="password" placeholder="密码" autofocus autocomplete="current-password">
<button type="submit">进去看看</button></form>
<p><a href="/">← 回首页</a></p></div></body></html>`,
    { status: err ? 401 : 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === '/login') {
    if (request.method === 'POST') {
      const form = await request.formData();
      const pw = String(form.get('password') || '');
      let dest = String(form.get('next') || '/archive.html');
      if (!dest.startsWith('/') || dest.startsWith('//')) dest = '/archive.html';
      if (env.BLOG_PASSWORD && pw === env.BLOG_PASSWORD) {
        const t = await token(env.BLOG_PASSWORD);
        return new Response(null, {
          status: 303,
          headers: {
            location: dest,
            'set-cookie': `cnl_blog=${t}; Path=/; Max-Age=${30 * 24 * 3600}; HttpOnly; Secure; SameSite=Lax`,
          },
        });
      }
      return loginPage(dest, true);
    }
    if (await isAuthed(request, env)) {
      return Response.redirect(new URL(url.searchParams.get('next') || '/archive.html', url), 303);
    }
    return loginPage(url.searchParams.get('next') || '/archive.html', false);
  }

  if (PROTECTED.some((re) => re.test(path))) {
    if (await isAuthed(request, env)) return next();
    if (path === '/avatar-index.json') {
      return new Response(JSON.stringify({ error: 'password required' }),
        { status: 401, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    return Response.redirect(new URL('/login?next=' + encodeURIComponent(path), url), 303);
  }
  return next();
}
