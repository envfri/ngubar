// Penyedia login tiruan untuk pengembangan. Aplikasi hanya mau memakainya bila ORIGIN adalah localhost.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
const codes = new Map(), port = Number(process.env.OIDC_PORT || 9099);
const h = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
createServer(async (req, res) => {
	const u = new URL(req.url, `http://localhost:${port}`), [, p, act] = u.pathname.split('/');
	let body = ''; for await (const c of req) body += c;
	if (act === 'auth' && !u.searchParams.has('name')) {
		res.setHeader('content-type', 'text/html; charset=utf-8');
		return res.end(`<!doctype html><title>${h(p)} tiruan</title><body style="font:16px system-ui;max-width:360px;margin:60px auto"><h1>${h(p)} (tiruan)</h1><form>${[...u.searchParams].map(([k, v]) => `<input type=hidden name="${h(k)}" value="${h(v)}">`).join('')}<p><label>Nama<br><input name=name required value="Raka Surya"></label><p><label>Email<br><input name=email value="raka@contoh.test"></label><p><button>Masuk</button></form>`);
	}
	if (act === 'auth') {
		const code = randomBytes(12).toString('hex'), email = u.searchParams.get('email');
		codes.set(code, { sub: `${p}-${email || u.searchParams.get('name')}`, name: u.searchParams.get('name'), ...(email ? { email, email_verified: true } : {}) });
		const back = new URL(u.searchParams.get('redirect_uri')); back.searchParams.set('code', code); back.searchParams.set('state', u.searchParams.get('state'));
		res.writeHead(302, { location: back.href }); return res.end();
	}
	res.setHeader('content-type', 'application/json');
	if (act === 'token') { const c = new URLSearchParams(body).get('code'); if (!codes.has(c)) { res.statusCode = 400; return res.end('{}'); } return res.end(JSON.stringify({ access_token: c, token_type: 'Bearer' })); }
	if (act === 'userinfo') { const c = req.headers.authorization?.slice(7), v = codes.get(c); codes.delete(c); if (!v) { res.statusCode = 401; return res.end('{}'); } return res.end(JSON.stringify(v)); }
	res.statusCode = 404; res.end('{}');
}).listen(port, () => console.log(`Login tiruan di http://localhost:${port}`));
