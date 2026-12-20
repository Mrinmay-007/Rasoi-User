import { useRef, useState } from 'react';
import { LuMinus, LuPlus, LuSend } from 'react-icons/lu';
import { createOrder, newIdempotencyKey, normalisePhone, saveLastOrder } from '../api.js';

export default function Cart({ data, hidden, bag, onChange, onMenuStale, onPlaced }) {
  const { dishes, orderModes, paymentMethods, contact, brand, store } = data;
  const [form, setForm] = useState({ nm: '', ph: '', mode: '', addr: '', deliveryContact: '', payment: '' });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [upiPayment, setUpiPayment] = useState(null);
  const attempt = useRef({ sig: '', key: '' }); // idempotency key of the current checkout
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));

  // The admin can rename or remove options at any time: never submit one the server no longer knows.
  const mode = orderModes.find(m => m.key === form.mode) || orderModes[0];
  const payment = paymentMethods.includes(form.payment) ? form.payment : paymentMethods[0];
  const isDelivery = mode?.key === 'delivery'; // the option's type decides, never its position or wording

  const items = dishes.filter(d => bag[d.id]);
  const total = items.reduce((s, d) => s + d.price * bag[d.id], 0);
  const n = items.reduce((s, d) => s + bag[d.id], 0);
  const closed = store && store.accepting_orders === false;
  const minOrder = store?.min_order || 0;
  const ready = mode && payment && !closed;

  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    setProblem('');
    if (!items.length) return setProblem('Please add an item first.');
    const name = form.nm.trim();
    const addr = form.addr.trim();
    const phone = normalisePhone(form.ph);
    if (!name) return setProblem('Please enter your name.');
    if (!phone) return setProblem('Please enter a valid 10-digit phone number.');
    if (form.deliveryContact.trim() && !normalisePhone(form.deliveryContact)) return setProblem('The delivery contact number must be 10 digits.');
    if (isDelivery && addr.length < 5) return setProblem('Please enter your delivery address.');
    if (total < minOrder) return setProblem(`The minimum order is ₹${minOrder}.`);

    setBusy(true);
    const payload = {
      name, phone, mode: mode.key, address: addr,
      delivery_contact: normalisePhone(form.deliveryContact), payment_method: payment,
      items: items.map(d => ({ dish_id: d.id, qty: bag[d.id] })),
    };
    // same checkout sent again (retry / double tap) = same key; any change to the order = a new key
    const sig = JSON.stringify(payload);
    if (attempt.current.sig !== sig) attempt.current = { sig, key: newIdempotencyKey() };

    const saved = await createOrder(payload, attempt.current.key);
    if (saved.error) {
      setBusy(false);
      const { message, unavailable } = saved.error;
      if (unavailable) {
        const names = unavailable.map(u => dishes.find(d => d.id === u.dish_id)?.name || u.name).filter(Boolean);
        onMenuStale && onMenuStale(); // refresh the menu; unavailable dishes are removed from the cart
        setProblem(`${names.length ? names.join(', ') : 'An item'} ${names.length > 1 ? 'are' : 'is'} no longer available and has been removed from your cart.`);
      } else {
        setProblem(message);
        if (saved.error.code === 'store_closed') onMenuStale && onMenuStale();
      }
      return;
    }
    saveLastOrder(saved.code, phone);
    attempt.current = { sig: '', key: '' };

    // notify the kitchen by opening the customer's SMS app
    const text = [
      `${(brand.name || 'New').toUpperCase()} ORDER #${saved.code}`,
      ...saved.items.map(i => `${i.name} x ${i.qty} = ₹${i.price_at_order * i.qty}`),
      `Total ₹${saved.total}`,
      `Name ${name}`,
      `Phone ${phone}`,
      saved.mode,
      ...(isDelivery ? [`Address ${addr}`] : addr ? [`Note ${addr}`] : []),
      `Delivery person contact ${normalisePhone(form.deliveryContact) || 'Not assigned'}`,
      `Payment ${payment}`,
    ].join('\n');
    const smsNumber = String(contact.primary || '').replace(/\D/g, '');
    if (smsNumber) {
      const separator = /iPad|iPhone|iPod/i.test(navigator.userAgent) ? '&' : '?';
      window.location.href = `sms:${smsNumber}${separator}body=${encodeURIComponent(text)}`;
    }

    if (/upi/i.test(payment) && contact.upiId) {
      const params = new URLSearchParams({
        pa: contact.upiId,
        pn: brand.name || 'Rasoi Express',
        am: String(saved.total),
        cu: 'INR',
        tn: `Order ${saved.code}`,
      });
      setUpiPayment({ url: `upi://pay?${params}`, code: saved.code, total: saved.total });
    }

    setBusy(false);
    onPlaced && onPlaced(); // empty the cart and show the order's live status
  };

  return (
    <section id="cart" className={hidden ? 'hidden' : ''}>
      <div className="title">
        <h2>My Cart</h2>
        <span id="count" className="muted">{n ? `${n} item(s)` : ''}</span>
      </div>
      <div className="panel" id="cartcontents">
        {items.length ? (
          <>
            {items.map(d => (
              <div className="row" key={d.id}>
                <span>
                  <b>{d.name}</b><br />
                  <span className="price">₹{d.price} × {bag[d.id]}</span>
                </span>
                <div className="qty">
                  <button onClick={() => onChange(d.id, -1)} aria-label={`Remove one ${d.name}`}><LuMinus aria-hidden="true" /></button>
                  <b>{bag[d.id]}</b>
                  <button onClick={() => onChange(d.id, 1)} aria-label={`Add one ${d.name}`}><LuPlus aria-hidden="true" /></button>
                </div>
              </div>
            ))}
            <div className="row"><b>Subtotal</b><strong>₹{total}</strong></div>
            {minOrder > 0 && total < minOrder && <p className="muted">Minimum order ₹{minOrder}</p>}
          </>
        ) : 'Cart is empty. Go to Menu and add a dish.'}
      </div>
      <h3>Delivery / Pickup details</h3>
      {upiPayment && (
        <div className="panel upi-pay">
          <b>Pay for order {upiPayment.code}</b>
          <p className="muted">Amount: ₹{upiPayment.total}</p>
          <a className="primary" href={upiPayment.url}>Pay with UPI</a>
        </div>
      )}
      {closed && <p className="err">{store.closed_message || 'We are not taking orders right now.'}</p>}
      <form id="form" onSubmit={submit} noValidate>
        <label>Name
          <input className="field" required maxLength={100} placeholder="Customer name" value={form.nm} onChange={set('nm')} />
        </label>
        <label>Phone
          <input
            className="field" required type="tel" inputMode="tel" autoComplete="tel" placeholder="10-digit mobile number" value={form.ph} onChange={set('ph')}
            maxLength={17}
          />
        </label>
        <label>Option
          <select className="field" value={mode?.key || ''} onChange={set('mode')}>
            {orderModes.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </label>
        <label>{isDelivery ? 'Delivery address' : 'Pickup note (optional)'}
          <textarea
            className="field" rows="3" maxLength={500} value={form.addr} onChange={set('addr')}
            placeholder={isDelivery ? 'House / flat, street, landmark' : 'Anything we should know for pickup'}
          />
        </label>
        <label>Delivery person contact number (optional)
          <input className="field" type="tel" inputMode="tel" maxLength={17} placeholder="Delivery person phone number" value={form.deliveryContact} onChange={set('deliveryContact')} />
        </label>
        <label>Payment method
          <select className="field" value={payment || ''} onChange={set('payment')}>
            {paymentMethods.map(m => <option key={m}>{m}</option>)}
          </select>
        </label>
        {problem && <p className="err" role="alert">{problem}</p>}
        <button className="primary" disabled={busy || !ready}><LuSend aria-hidden="true" /> {busy ? 'Placing order…' : 'Place order'}</button>
        <p className="muted">Your order is saved and sent to the kitchen by SMS. Online payments can be completed with the Pay with UPI button.</p>
      </form>
    </section>
  );
}
