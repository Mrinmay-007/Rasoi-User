import { useEffect, useState } from 'react';
import { LuClipboardList, LuHouse, LuShoppingCart, LuStore, LuUser } from 'react-icons/lu';
import useRasoiData from './hooks/useRasoiData.js';
import useLocalStorage from './hooks/useLocalStorage.js';
import Header from './components/Header.jsx';
import Home from './components/Home.jsx';
import Menu from './components/Menu.jsx';
import Cart from './components/Cart.jsx';
import Orders from './components/Orders.jsx';
import Profile from './components/Profile.jsx';
import BottomNav from './components/BottomNav.jsx';

// Navigation is layout, so it lives with the design (labels and icons only).
const NAV = [
  { page: 'home', label: 'Home', Icon: LuHouse },
  { page: 'menu', label: 'Menu', Icon: LuStore },
  { page: 'cart', label: 'Cart', Icon: LuShoppingCart },
  { page: 'orders', label: 'Orders', Icon: LuClipboardList },
  { page: 'profile', label: 'Profile', Icon: LuUser },
];

export default function App() {
  const { data, error, reload } = useRasoiData();
  const [bag, setBag] = useLocalStorage('rasoi-bag', {});
  const [page, setPage] = useState('home');
  const [placed, setPlaced] = useState(null); // { code, sms } of the order just placed, for the SMS / Pay buttons

  useEffect(() => { if (data?.brand?.name) document.title = data.brand.name; }, [data]);

  // Dishes the kitchen has since hidden / sold out / archived can no longer be ordered: drop them from the saved cart.
  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.dishes.map(d => String(d.id)));
    setBag(prev => {
      const stale = Object.keys(prev).filter(id => !ids.has(id));
      if (!stale.length) return prev;
      const next = { ...prev };
      stale.forEach(id => delete next[id]);
      return next;
    });
  }, [data, setBag]);

  const change = (id, delta) =>
    setBag(prev => {
      const next = { ...prev, [id]: (prev[id] || 0) + delta };
      if (next[id] <= 0) delete next[id];
      return next;
    });

  const go = p => { setPage(p); window.scrollTo(0, 0); };

  if (error) {
    return (
      <main className="wrap">
        <div className="panel">
          <h2>We could not load the menu</h2>
          <p className="muted">Please check your connection and try again.</p>
          <button className="primary" onClick={reload}>Try again</button>
        </div>
      </main>
    );
  }
  if (!data) return <main className="wrap" aria-busy="true"><div className="skeleton" style={{ height: 170, borderRadius: 20 }} /><div className="grid" style={{ marginTop: 14 }}>{[0, 1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 230, borderRadius: 17 }} />)}</div></main>;

  const closed = data.store && data.store.accepting_orders === false;
  const cartCount = Object.values(bag).reduce((a, b) => a + b, 0);

  return (
    <>
      <Header brand={data.brand} />
      {closed && <div className="closed-bar" role="status">{data.store.closed_message || 'We are not taking orders right now.'}</div>}
      <main className="wrap">
        <Home data={data} hidden={page !== 'home'} bag={bag} onChange={change} onGo={go} />
        <Menu dishes={data.dishes} categories={data.categories} hidden={page !== 'menu'} bag={bag} onChange={change} />
        <Cart
          data={data}
          hidden={page !== 'cart'}
          bag={bag}
          onChange={change}
          onMenuStale={reload}
          onPlaced={info => { setBag({}); setPlaced(info || null); go('orders'); }}
        />
        <Orders hidden={page !== 'orders'} brand={data.brand} contact={data.contact} placed={placed} />
        <Profile brand={data.brand} contact={data.contact} hidden={page !== 'profile'} />
      </main>
      <BottomNav items={NAV} page={page} onGo={go} cartCount={cartCount} />
    </>
  );
}
