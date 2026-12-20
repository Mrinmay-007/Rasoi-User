export default function BottomNav({ items, page, onGo, cartCount }) {
  return (
    <nav>
      {items.map(({ page: id, label, Icon }) => (
        <button key={id} className={page === id ? 'active' : ''} onClick={() => onGo(id)} aria-label={label}>
          <b><Icon aria-hidden="true" size={22} /></b>{label}{id === 'cart' && cartCount > 0 && <span id="navqty"> ({cartCount})</span>}
        </button>
      ))}
    </nav>
  );
}
