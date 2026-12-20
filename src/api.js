// Talks to the Rasoi FastAPI backend (all customer routes live under /api/v1).
// VITE_API_URL empty = the backend that serves this site (same origin).
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const V1 = `${API_URL}/api/v1`;

// Cloudinary photos are resized / re-encoded by Cloudinary; relative paths load from the API server.
export const imageSrc = (path, width = 600) => {
  if (!path) return '';
  if (/^https:\/\/res\.cloudinary\.com\/.+\/image\/upload\//.test(path)) return path.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${width}/`);
  return path.startsWith('/') ? API_URL + path : path;
};

// Same normalisation as the backend: digits only, without +91 / 0. Returns '' when it is not a valid 10-digit number.
export const normalisePhone = p => {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d.length === 10 ? d : '';
};

// One key per checkout attempt: if the same order is sent twice (double tap, retry) the server saves it once.
export const newIdempotencyKey = () => {
  try { if (crypto.randomUUID) return crypto.randomUUID(); } catch { /* old browser */ }
  return 'rx-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
};

const FIELD_LABELS = {
  name: 'name', phone: 'phone number (10 digits)', address: 'address', delivery_contact: 'delivery contact number',
  items: 'cart', mode: 'order option', payment_method: 'payment method',
};

// Turns the server's answer into { message, unavailable?, code? }. `detail` is a string, a list (validation) or an object.
function parseError(status, body) {
  if (status === 429) return { message: 'Too many requests. Please wait a minute and try again.' };
  const d = body && body.detail;
  if (typeof d === 'string') return { message: d };
  if (d && !Array.isArray(d) && typeof d === 'object') return { message: d.message || 'Could not place the order.', code: d.code, unavailable: d.items };
  if (Array.isArray(d) && d.length) {
    const key = (d[0].loc || []).find((p, i) => i > 0 && typeof p === 'string');
    if (FIELD_LABELS[key]) return { message: `Please check your ${FIELD_LABELS[key]}.` };
  }
  return { message: 'Could not place the order. Please check your details.' };
}

// GET /api/v1/menu -> site content + categories + dishes (+ featuredDishIds). Browsers keep it for 30 s and revalidate by ETag.
export async function fetchMenu() {
  const r = await fetch(`${V1}/menu`);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

// POST /api/v1/orders (prices are recalculated on the server) -> the saved order, or { error: {message, code, unavailable} }.
export async function createOrder(payload, idempotencyKey) {
  let r;
  try {
    r = await fetch(`${V1}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) },
      body: JSON.stringify(payload),
    });
  } catch {
    return { error: { message: 'Could not reach the server. Check your connection and try again.' } };
  }
  const body = await r.json().catch(() => null);
  if (!r.ok) return { error: parseError(r.status, body) };
  return body; // 201 = saved, 200 = this checkout was already saved (retry) - same shape
}

// The last order placed on this device, so the Orders tab can show its live status (only the code and the number).
export const saveLastOrder = (code, phone) => {
  try { localStorage.setItem('rasoi-last-order', JSON.stringify({ code, phone: normalisePhone(phone) })); } catch { /* storage blocked */ }
};
export const getLastOrder = () => {
  try { return JSON.parse(localStorage.getItem('rasoi-last-order') || 'null'); } catch { return null; }
};

// GET /api/v1/orders/{code}?phone=  -> { order } | { error, notFound? }. The server answers 304 when nothing changed.
export async function trackOrder(code, phone) {
  const c = String(code || '').trim().toUpperCase();
  try {
    const r = await fetch(`${V1}/orders/${encodeURIComponent(c)}?phone=${encodeURIComponent(normalisePhone(phone))}`, { cache: 'no-cache' });
    if (r.status === 404) return { error: "We couldn't find an order with that code and phone number.", notFound: true };
    if (!r.ok) return { error: r.status === 429 ? 'Too many requests. Please wait a moment.' : 'Could not load the order status.' };
    return { order: await r.json() };
  } catch {
    return { error: 'Could not reach the server.' };
  }
}

// ---- order SMS and UPI payment links (both open an app on the customer's phone) ----

// The kitchen is told about a new order by an SMS that the customer's own phone sends (no WhatsApp, no SMS gateway).
// Goes to the "order SMS number" from Admin > Website > Contact, or the primary phone when that is empty.
export function smsLink(contact, text) {
  const number = String((contact && (contact.orderSmsNumber || contact.primary)) || '').replace(/[^\d+]/g, '');
  if (!number) return '';
  const separator = /iPad|iPhone|iPod/i.test(navigator.userAgent) ? '&' : '?'; // iOS wants "&body=", Android "?body="
  return `sms:${number}${separator}body=${encodeURIComponent(text)}`;
}

export function orderSmsText({ brand, order, name, phone, address, isDelivery, deliveryContact }) {
  return [
    `${(brand?.name || 'New').toUpperCase()} ORDER #${order.code}`,
    ...order.items.map(i => `${i.name} x ${i.qty} = \u20B9${i.price_at_order * i.qty}`),
    `Total \u20B9${order.total}`,
    `Name ${name}`,
    `Phone ${phone}`,
    order.mode,
    ...(isDelivery ? [`Address ${address}`] : address ? [`Note ${address}`] : []),
    `Delivery person contact ${deliveryContact || 'Not assigned'}`,
    `Payment ${order.payment_method}`,
  ].join('\n');
}

// Online payment methods are named by the owner, so match the common wordings.
export const isOnlinePayment = method => /upi|online|gpay|google\s?pay|phone\s?pe|paytm|bhim/i.test(method || '');

// upi://pay opens the customer's UPI app (GPay, PhonePe, Paytm...) with the amount and payee already filled in.
export function upiLink({ upiId, payee, amount, code }) {
  if (!upiId) return '';
  const q = [
    ['pa', upiId.trim()], ['pn', payee || 'Rasoi Express'], ['am', Number(amount).toFixed(2)], ['cu', 'INR'], ['tn', `Order ${code}`],
  ].map(([k, v]) => `${k}=${k === 'pa' ? v : encodeURIComponent(v)}`).join('&');
  return `upi://pay?${q}`;
}
