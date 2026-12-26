import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pg from "pg";
import crypto from "node:crypto";

const { Pool } = pg;
const app = express();
const PORT = Number(process.env.PORT || 10000);
const FRONTEND_URL = process.env.FRONTEND_URL || "https://five0-centavos.onrender.com";
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost") ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.use("/api/checkout", rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false }));

const packs = {
  starter: { id: "starter", name: "10 créditos", credits: 10, amount: 5.00 },
  popular: { id: "popular", name: "20 créditos", credits: 20, amount: 10.00 },
  explorer: { id: "explorer", name: "50 créditos", credits: 50, amount: 25.00 }
};

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      email_verified BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS signup_codes (
      email TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS wallet_orders (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id),
      pack_id TEXT NOT NULL,
      credits INTEGER NOT NULL CHECK (credits > 0),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      status TEXT NOT NULL DEFAULT 'pending',
      preference_id TEXT,
      payment_id TEXT UNIQUE,
      checkout_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      paid_at TIMESTAMPTZ
    );
    CREATE TABLE IF NOT EXISTS wallet_ledger (
      id BIGSERIAL PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id),
      order_id UUID UNIQUE REFERENCES wallet_orders(id),
      credits INTEGER NOT NULL,
      reason TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS wallet_orders_user_created ON wallet_orders(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS signup_codes_expiry ON signup_codes(expires_at);
  `);
}

function makeToken(user) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET precisa ter pelo menos 32 caracteres.");
  return jwt.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: "30d" });
}
function setSession(res, user) {
  res.cookie("fc_session", makeToken(user), {
    httpOnly: true, secure: true, sameSite: "none", path: "/", maxAge: 30 * 24 * 60 * 60 * 1000
  });
}
async function auth(req, res, next) {
  try {
    const token = req.cookies.fc_session;
    if (!token) return res.status(401).json({ error: "Entre na sua conta para continuar." });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await pool.query("SELECT id,email,email_verified FROM users WHERE id=$1", [payload.sub]);
    if (!rows[0] || !rows[0].email_verified) return res.status(401).json({ error: "Sessão inválida. Entre novamente." });
    req.user = rows[0];
    next();
  } catch {
    return res.status(401).json({ error: "Sessão expirada. Entre novamente." });
  }
}
function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase().slice(0, 254);
}
async function sendCode(email, code) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) throw new Error("O envio de e-mail ainda não foi configurado no servidor.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [email],
      subject: "Seu código de acesso ao 50 Centavos",
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px"><h1>50 Centavos ✨</h1><p>Use este código para confirmar seu e-mail:</p><div style="font-size:32px;font-weight:bold;letter-spacing:8px;padding:18px;background:#f2efff;border-radius:12px;text-align:center">${code}</div><p>O código expira em 10 minutos. Se você não solicitou, ignore esta mensagem.</p></div>`
    })
  });
  if (!response.ok) throw new Error("Não foi possível enviar o e-mail de confirmação.");
}

app.get("/healthz", async (_req, res) => {
  try { await pool.query("SELECT 1"); res.json({ ok: true, service: "50-centavos-api" }); }
  catch { res.status(503).json({ ok: false }); }
});
app.get("/api/packs", (_req, res) => res.json(Object.values(packs).map(({id,name,credits,amount}) => ({id,name,credits,amount}))));

app.post("/api/auth/register", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Informe um e-mail válido." });
    if (password.length < 8 || password.length > 72) return res.status(400).json({ error: "A senha precisa ter entre 8 e 72 caracteres." });
    const existing = await pool.query("SELECT id FROM users WHERE email=$1", [email]);
    if (existing.rowCount) return res.status(409).json({ error: "Este e-mail já possui conta. Entre nela." });
    const code = String(crypto.randomInt(100000, 1000000));
    const passwordHash = await bcrypt.hash(password, 12);
    const codeHash = await bcrypt.hash(code, 10);
    await pool.query(`INSERT INTO signup_codes(email,password_hash,code_hash,expires_at,attempts)
      VALUES($1,$2,$3,NOW()+INTERVAL '10 minutes',0)
      ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash,code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at,attempts=0,created_at=NOW()`,
      [email, passwordHash, codeHash]);
    await sendCode(email, code);
    res.json({ ok: true, message: "Enviamos um código de confirmação para seu e-mail." });
  } catch (error) { res.status(503).json({ error: error.message || "Não foi possível criar a conta agora." }); }
});
app.post("/api/auth/verify", async (req, res) => {
  const email = normalizeEmail(req.body.email), code = String(req.body.code || "").trim();
  if (!email || !/^\d{6}$/.test(code)) return res.status(400).json({ error: "Confira o e-mail e o código de seis dígitos." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query("SELECT * FROM signup_codes WHERE email=$1 FOR UPDATE", [email]);
    const pending = result.rows[0];
    if (!pending || new Date(pending.expires_at) < new Date() || pending.attempts >= 5) {
      await client.query("DELETE FROM signup_codes WHERE email=$1", [email]);
      await client.query("COMMIT");
      return res.status(400).json({ error: "Código expirado ou inválido. Faça o cadastro novamente." });
    }
    if (!await bcrypt.compare(code, pending.code_hash)) {
      await client.query("UPDATE signup_codes SET attempts=attempts+1 WHERE email=$1", [email]);
      await client.query("COMMIT");
      return res.status(400).json({ error: "Código incorreto." });
    }
    const userId = crypto.randomUUID();
    const created = await client.query("INSERT INTO users(id,email,password_hash,email_verified) VALUES($1,$2,$3,TRUE) RETURNING id,email,email_verified", [userId,email,pending.password_hash]);
    await client.query("DELETE FROM signup_codes WHERE email=$1", [email]);
    await client.query("COMMIT");
    setSession(res, created.rows[0]);
    res.json({ ok: true, user: { email, credits: 0 } });
  } catch (error) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: "Não foi possível confirmar a conta." });
  } finally { client.release(); }
});
app.post("/api/auth/login", async (req, res) => {
  const email = normalizeEmail(req.body.email), password = String(req.body.password || "");
  const result = await pool.query("SELECT id,email,password_hash,email_verified FROM users WHERE email=$1", [email]);
  const user = result.rows[0];
  if (!user || !user.email_verified || !await bcrypt.compare(password, user.password_hash)) return res.status(401).json({ error: "E-mail ou senha incorretos." });
  setSession(res, user);
  res.json({ ok: true, user: { email: user.email } });
});
app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie("fc_session", { httpOnly: true, secure: true, sameSite: "none", path: "/" });
  res.json({ ok: true });
});
app.get("/api/me", auth, async (req, res) => {
  const result = await pool.query(`SELECT COALESCE(SUM(credits),0)::int AS credits FROM wallet_ledger WHERE user_id=$1`, [req.user.id]);
  res.json({ user: { email: req.user.email }, credits: result.rows[0].credits });
});
app.get("/api/orders", auth, async (req, res) => {
  const result = await pool.query("SELECT id,pack_id,credits,amount_cents,status,created_at,paid_at FROM wallet_orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20", [req.user.id]);
  res.json({ orders: result.rows });
});
app.post("/api/checkout", auth, async (req, res) => {
  try {
    if (!process.env.MP_ACCESS_TOKEN) return res.status(503).json({ error: "A conta Mercado Pago ainda não foi conectada ao servidor." });
    const pack = packs[String(req.body.packId || "")];
    if (!pack) return res.status(400).json({ error: "Pacote inválido." });
    const orderId = crypto.randomUUID();
    const amountCents = Math.round(pack.amount * 100);
    await pool.query("INSERT INTO wallet_orders(id,user_id,pack_id,credits,amount_cents) VALUES($1,$2,$3,$4,$5)", [orderId,req.user.id,pack.id,pack.credits,amountCents]);
    const preference = {
      items: [{ id: pack.id, title: `50 Centavos — ${pack.name}`, description: `${pack.credits} créditos para desbloquear experiências`, quantity: 1, currency_id: "BRL", unit_price: pack.amount }],
      external_reference: orderId,
      metadata: { order_id: orderId, user_id: req.user.id },
      notification_url: `${process.env.API_PUBLIC_URL || ""}/api/payments/webhook`,
      back_urls: { success: `${FRONTEND_URL}/?payment=success&order=${orderId}`, pending: `${FRONTEND_URL}/?payment=pending&order=${orderId}`, failure: `${FRONTEND_URL}/?payment=failure&order=${orderId}` },
      auto_return: "approved"
    };
    if (!preference.notification_url.startsWith("https://")) delete preference.notification_url;
    const mp = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(preference)
    });
    const data = await mp.json();
    if (!mp.ok || !data.init_point) throw new Error(data.message || "O Mercado Pago não conseguiu criar o checkout.");
    await pool.query("UPDATE wallet_orders SET preference_id=$1,checkout_url=$2 WHERE id=$3", [data.id,data.init_point,orderId]);
    res.json({ orderId, checkoutUrl: data.init_point });
  } catch (error) { res.status(502).json({ error: error.message || "Falha ao iniciar pagamento." }); }
});
app.get("/api/orders/:id", auth, async (req, res) => {
  const result = await pool.query("SELECT id,credits,amount_cents,status,paid_at FROM wallet_orders WHERE id=$1 AND user_id=$2", [req.params.id,req.user.id]);
  if (!result.rowCount) return res.status(404).json({ error: "Pedido não encontrado." });
  res.json({ order: result.rows[0] });
});

function validWebhookSignature(req) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return true;
  const signature = req.get("x-signature") || "";
  const requestId = req.get("x-request-id") || "";
  const dataId = String(req.query["data.id"] || req.body?.data?.id || "").toLowerCase();
  const ts = signature.match(/ts=([^,]+)/)?.[1];
  const v1 = signature.match(/v1=([a-f0-9]+)/i)?.[1];
  if (!ts || !v1 || !requestId || !dataId) return false;
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const expected = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  return v1.length === expected.length && crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
}
app.post("/api/payments/webhook", async (req, res) => {
  try {
    if (!validWebhookSignature(req)) return res.sendStatus(401);
    const paymentId = String(req.query["data.id"] || req.body?.data?.id || "");
    if (!paymentId || !process.env.MP_ACCESS_TOKEN) return res.sendStatus(200);
    const response = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` }
    });
    if (!response.ok) return res.sendStatus(502);
    const payment = await response.json();
    if (payment.status !== "approved") return res.sendStatus(200);
    const orderId = String(payment.external_reference || "");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query("SELECT * FROM wallet_orders WHERE id=$1 FOR UPDATE", [orderId]);
      const order = found.rows[0];
      if (!order) { await client.query("ROLLBACK"); return res.sendStatus(200); }
      if (order.status !== "paid" && Math.round(Number(payment.transaction_amount) * 100) === order.amount_cents && String(payment.currency_id) === "BRL") {
        await client.query("UPDATE wallet_orders SET status='paid',payment_id=$1,paid_at=NOW() WHERE id=$2", [String(payment.id),order.id]);
        await client.query("INSERT INTO wallet_ledger(user_id,order_id,credits,reason) VALUES($1,$2,$3,'purchase') ON CONFLICT(order_id) DO NOTHING", [order.user_id,order.id,order.credits]);
      }
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
    res.sendStatus(200);
  } catch { res.sendStatus(500); }
});

app.use((err, _req, res, _next) => {
  res.status(500).json({ error: "Erro interno. Tente novamente." });
});
initDb().then(() => app.listen(PORT, "0.0.0.0", () => console.log(`50 Centavos API listening on ${PORT}`)))
  .catch(error => { console.error("Database initialization failed", error.message); process.exit(1); });
