import { useState } from 'react';
import DishCard from './DishCard.jsx';

export default function Menu({ dishes, categories = [], hidden, bag, onChange }) {
  const [cat, setCat] = useState('all'); // 'all' | category id | 'other'

  // Dishes of a deactivated category come without a category: keep them reachable under "Other".
  const hasOther = categories.length > 0 && dishes.some(d => d.category_id == null);
  const valid = cat === 'all' || (cat === 'other' ? hasOther : categories.some(c => c.id === cat));
  const active = valid ? cat : 'all';
  const shown = dishes.filter(d =>
    active === 'all' ? true : active === 'other' ? d.category_id == null : d.category_id === active);

  const chip = (key, label) => (
    <button key={key} type="button" className={'chip' + (active === key ? ' active' : '')} onClick={() => setCat(key)}>
      {label}
    </button>
  );

  return (
    <section id="menu" className={hidden ? 'hidden' : ''}>
      <div className="title">
        <h2>Menu selection</h2>
        <span className="muted">Tap Add to choose quantity</span>
      </div>
      {categories.length > 0 && (
        <div className="chips">
          {chip('all', 'All')}
          {categories.map(c => chip(c.id, c.name))}
          {hasOther && chip('other', 'Other')}
        </div>
      )}
      <div className="grid" id="list">
        {shown.map(d => <DishCard key={d.id} dish={d} qty={bag[d.id] || 0} onChange={onChange} />)}
      </div>
    </section>
  );
}
