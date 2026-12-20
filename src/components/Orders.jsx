import { useEffect, useState } from 'react';
import { LuBike, LuMessageSquare, LuPhone, LuWallet } from 'react-icons/lu';
import { getLastOrder, isOnlinePayment, normalisePhone, saveLastOrder, trackOrder, upiLink } from '../api.js';

const FINAL = ['Delivered', 'Cancelled'];
const POLL_MS = 15000; // the tracking endpoint allows 20 requests a minute per customer

const when = iso => {
  try { return new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch { return ''; }
};

function OrderCard({ order, brand, contact, sms }) {
  const cancelled = order.status === 'Cancelled';
  const isDelivery = order.is_delivery; // decided when the order was placed, so renaming options later changes nothing
  const steps = order.steps; // the server lists the steps for this kind of order
  const at = steps.indexOf(order.status);
  const hasRider = order.rider_name || order.rider_phone;
  // Pay button: only for online-payment orders that are not paid or cancelled yet; it opens the customer's UPI app
  // with the admin's UPI ID, the exact amount and the order code already filled in.
  const unpaid = order.payment_status !== 'paid' && order.payment_status !== 'refunded' && !cancelled;
  const pay = unpaid && isOnlinePayment(order.payment_method)
    ? upiLink({ upiId: contact?.upiId, payee: brand?.name, amount: order.total, code: order.code }) : '';

  return (
    <div className="panel">
      <div className="row">
        <span><b>Order #{order.code}</b><br /><span className="muted">{when(order.created_at)}</span></span>
        <span className={'badge' + (cancelled ? ' bad' : order.status === 'Delivered' ? ' good' : '')}>{order.status}</span>
      </div>

      {!cancelled && at >= 0 && (
        <ol className="steps">
          {steps.map((s, i) => <li key={s} className={i < at ? 'done' : i === at ? 'now' : ''}>{s}</li>)}
        </ol>
      )}
      {sms && !cancelled && (
        <a className="primary" href={sms}><LuMessageSquare aria-hidden="true" /> Send order to kitchen by SMS</a>
      )}
      {pay && (
        <div className="upi-pay">
          <b>Pay ₹{order.total} by UPI</b>
          <p className="muted">Opens your UPI app (GPay, PhonePe, Paytm…) with the amount filled in. Paying to {contact.upiId}.</p>
          <a className="primary" href={pay}><LuWallet aria-hidden="true" /> Pay ₹{order.total} with UPI</a>
        </div>
      )}
      {order.payment_status === 'paid' && isOnlinePayment(order.payment_method) && <p className="muted">Payment received. Thank you!</p>}
      {cancelled && <p className="muted">This order was cancelled. Please contact the kitchen if you have questions.</p>}

      {order.eta && !cancelled && order.status !== 'Delivered' && (
        <div className="row"><span>Estimated arrival</span><b>{order.eta}</b></div>
      )}

      {isDelivery && !cancelled && (
        hasRider ? (
          <>
            <h3><LuBike aria-hidden="true" /> Your delivery partner</h3>
            {order.rider_name && <div className="row"><span>Name</span><b>{order.rider_name}</b></div>}
            {order.rider_phone && (
              <>
                <div className="row"><span>Contact</span><b>{order.rider_phone}</b></div>
                <a className="primary" href={'tel:' + order.rider_phone}><LuPhone aria-hidden="true" /> Call delivery person</a>
              </>
            )}
          </>
        ) : order.status !== 'Delivered' && (
          <p className="muted">Delivery details will be shown here when the kitchen assigns a delivery person.</p>
        )
      )}

      <h3>Items</h3>
      {order.items.map((i, k) => (
        <div className="row" key={k}>
          <span>{i.name} × {i.qty}</span><span className="price">₹{i.price_at_order * i.qty}</span>
        </div>
      ))}
      <div className="row"><b>Total</b><strong>₹{order.total}</strong></div>
      <p className="muted">{order.mode} · {order.payment_method} · Payment {order.payment_status}</p>
    </div>
  );
}

export default function Orders({ hidden, brand, contact, placed }) {
  const [order, setOrder] = useState(null);
  const [note, setNote] = useState('');
  const [tick, setTick] = useState(0); // bumped after a manual lookup so polling restarts for that order
  const [form, setForm] = useState({ code: '', phone: '' });
  const [formErr, setFormErr] = useState('');
  const [busy, setBusy] = useState(false);

  // Show the last order placed on this device and keep its status fresh while this tab is open.
  useEffect(() => {
    if (hidden) return;
    const last = getLastOrder();
    if (!last) { setOrder(null); return; }
    setOrder(o => (o && o.code === last.code ? o : null));

    let alive = true;
    let timer;
    const poll = async () => {
      if (!alive) return;
      if (document.hidden) { timer = setTimeout(poll, POLL_MS); return; }
      const r = await trackOrder(last.code, last.phone);
      if (!alive) return;
      if (r.order) {
        setOrder(r.order);
        setNote('');
        if (FINAL.includes(r.order.status)) return; // nothing more will change
      } else if (r.notFound) {
        setOrder(null);
        setNote("We couldn't find your last order any more.");
        return;
      } else {
        setNote('Could not refresh just now. Retrying…');
      }
      timer = setTimeout(poll, POLL_MS);
    };
    poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [hidden, tick]);

  const lookup = async e => {
    e.preventDefault();
    const code = form.code.trim().toUpperCase();
    if (!code) { setFormErr('Enter the order code (for example RXAB12CD).'); return; }
    if (!normalisePhone(form.phone)) { setFormErr('Enter the 10-digit phone number used for the order.'); return; }
    setBusy(true);
    setFormErr('');
    const r = await trackOrder(code, form.phone);
    setBusy(false);
    if (!r.order) { setFormErr(r.error); return; }
    saveLastOrder(r.order.code, form.phone);
    setOrder(r.order);
    setNote('');
    setTick(t => t + 1);
  };

  return (
    <section id="orders" className={hidden ? 'hidden' : ''}>
      <h2>Order updates</h2>

      {order && <OrderCard order={order} brand={brand} contact={contact} sms={placed && placed.code === order.code ? placed.sms : ''} />}
      {!order && !note && (
        <div className="panel">
          <p className="muted">No orders yet. Place an order and its live status will appear here.</p>
        </div>
      )}
      {note && <p className="muted">{note}</p>}

      <form className="panel" onSubmit={lookup}>
          <h3>Track an order</h3>
          <label>Order code
            <input className="field" placeholder="e.g. RXAB12CD" autoCapitalize="characters" value={form.code}
              onChange={e => setForm(f => ({ ...f, code: e.target.value }))} />
          </label>
          <label>Phone used for the order
            <input className="field" type="tel" maxLength={17} placeholder="10-digit phone number" value={form.phone}
              onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
          </label>
          {formErr && <p className="err">{formErr}</p>}
          <button className="primary" disabled={busy}>{busy ? 'Checking…' : 'Track order'}</button>
      </form>
    </section>
  );
}
