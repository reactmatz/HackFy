import type { Lab, MockRequest, MockResponse } from "../types";
import { signJwt, verifyJwt } from "../crypto";

const SECRET = "s3cret"; // weak HS256 secret (leaked in whitebox source)
const F1 = "HACKFY{cl13nt_s1d3_pr1c3_tru5t}";
const F2 = "HACKFY{jwt_w34k_s3cr3t_f0rg3d}";

const PRODUCTS: Record<string, { name: string; price: number }> = {
  sticker: { name: "Sticker pack", price: 5 },
  tshirt: { name: "ShopFlow T-shirt", price: 40 },
  "pro-plan": { name: "Pro plan (1 year)", price: 1200 },
};

const bearer = (h: Record<string, string>) => {
  const a = h["authorization"] || h["Authorization"] || "";
  const m = /^Bearer\s+(.+)$/i.exec(a.trim());
  return m ? m[1] : "";
};

function handle(req: MockRequest, _store: Record<string, unknown>): MockResponse {
  const { method, path, body } = req;

  if (method === "POST" && path === "/api/login") {
    const b = (body ?? {}) as { email?: string; password?: string };
    if (b.email === "customer@shopflow.test" && b.password === "shopme") {
      return { status: 200, body: { token: signJwt({ uid: "c-42", role: "customer" }, SECRET), note: "HS256 JWT. Decode the payload." } };
    }
    return { status: 401, body: { error: "invalid credentials" } };
  }

  if (method === "GET" && path === "/api/products") {
    return { status: 200, body: Object.entries(PRODUCTS).map(([id, p]) => ({ id, ...p })) };
  }

  if (method === "POST" && path === "/api/checkout") {
    const b = (body ?? {}) as { items?: Array<{ id?: string; price?: number; qty?: number }> };
    const items = Array.isArray(b.items) ? b.items : [];
    if (!items.length) return { status: 400, body: { error: "cart is empty" } };
    // BUG: the server trusts the price the client sends instead of looking it up.
    let total = 0;
    let gotPro = false;
    for (const it of items) {
      const price = Number(it.price);
      const qty = Number(it.qty || 1);
      if (!PRODUCTS[it.id || ""]) return { status: 400, body: { error: `unknown product ${it.id}` } };
      if (!Number.isFinite(price) || price < 0) return { status: 400, body: { error: "bad price" } };
      total += price * qty;
      if (it.id === "pro-plan") gotPro = true;
    }
    const realPro = PRODUCTS["pro-plan"].price;
    if (gotPro && total < realPro) {
      return { status: 200, body: { ok: true, charged: `R$ ${total.toFixed(2)}`, message: "Order confirmed — Pro plan unlocked.", flag: F1 } };
    }
    return { status: 200, body: { ok: true, charged: `R$ ${total.toFixed(2)}`, message: "Order confirmed." } };
  }

  if (method === "GET" && path === "/api/admin/orders") {
    const payload = verifyJwt(bearer(req.headers), SECRET);
    if (!payload) return { status: 401, body: { error: "invalid or missing token" } };
    if (payload.role !== "admin") return { status: 403, body: { error: "admin role required" } };
    return { status: 200, body: { orders: 128, mrr: "R$ 92.400,00", flag: F2 } };
  }

  return { status: 404, body: { error: "no such route", tried: `${method} ${path}` } };
}

export const shopflow: Lab = {
  id: "shopflow",
  title: "ShopFlow Checkout",
  company: "ShopFlow — e-commerce",
  level: "Medium",
  categories: ["Business Logic", "JWT"],
  blurb: "An online store that trusts the client a little too much. Tamper a price, then forge a token.",
  estMinutes: 30,
  modes: ["blackbox", "whitebox"],
  surface: ["POST /api/login", "GET /api/products", "POST /api/checkout", "GET /api/admin/orders"],
  briefing: `**Client:** ShopFlow, a small e-commerce shop. Two things to break.

**Your account:** \`customer@shopflow.test\` / \`shopme\`

1. **Business logic:** buy the **Pro plan** (R$ 1.200) for less than it costs.
2. **JWT:** reach \`GET /api/admin/orders\`, which only admins can see.

Tip: look closely at what the checkout request contains, and at the shape of your login token.`,
  whitebox: {
    credentials: "customer@shopflow.test / shopme · JWT secret: s3cret",
    source: `Leaked source (whitebox):

\`\`\`js
const SECRET = "s3cret";                 // HS256
app.post("/api/checkout", auth, (req, res) => {
  let total = 0;
  for (const it of req.body.items) total += it.price * (it.qty||1);  // trusts client price!
  // ...confirm order for 'total'...
});
app.get("/api/admin/orders", auth, (req, res) => {
  const p = jwt.verify(req.headers.authorization, SECRET); // HS256
  if (p.role !== "admin") return res.sendStatus(403);
});
\`\`\`

Login returns \`jwt.sign({uid, role:"customer"}, "s3cret")\`.`,
  },
  flags: [
    { id: "shop-1", title: "Buy Pro plan for pennies", points: 150, category: "Business Logic", sha256: "477780d38785ceb7e5c0c941a4deee73a05a2f02267e94c105d21119195516ba", hints: [
      "POST /api/checkout with your cart. What field does the server read for the amount?",
      "The server adds up item.price from YOUR request — it never looks up the real price.",
      'POST /api/checkout body {"items":[{"id":"pro-plan","price":1,"qty":1}]}.',
    ] },
    { id: "shop-2", title: "Forge an admin token", points: 200, category: "JWT", sha256: "917be36e41c114e86c70c6ae8700583b76482dec7496ba5a43a27994648882ce", hints: [
      "Decode your JWT payload (base64url). It says role:customer. The server verifies HS256.",
      "The secret is weak/leaked (s3cret). With the secret you can sign a new token with role:admin.",
      'Mint HS256 JWT {"uid":"c-42","role":"admin"} signed with "s3cret" (jwt.io works), send it as Bearer to GET /api/admin/orders.',
    ] },
  ],
  handle,
  writeup: `### How it falls

**Flag 1 — price tampering (business logic).** \`/api/checkout\` sums \`item.price\` straight from the request body, so a client can pay R$ 1 for a R$ 1.200 plan. Fix: never trust client-side prices — look up the price server-side by product id.

**Flag 2 — weak JWT secret.** The token is a real HS256 JWT, but the secret (\`s3cret\`) is guessable/leaked, so an attacker can sign their own token with \`role:"admin"\`. Fix: a long random secret (or asymmetric RS256), rotate it, and never ship it to the client. Note the server here correctly rejects \`alg:none\` — a common sibling bug.`,
};
