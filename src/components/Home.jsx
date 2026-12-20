import { LuArrowRight, LuCircleCheck } from 'react-icons/lu';
import DishCard from './DishCard.jsx';

export default function Home({ data, hidden, bag, onChange, onGo }) {
  const { hero, benefits, banner, dishes, featuredDishIds } = data;
  const featured = featuredDishIds.map(id => dishes.find(d => d.id === id)).filter(Boolean);
  const hasHero = hero.titleLines.length > 0 || hero.eyebrow || hero.subtitle;
  return (
    <section id="home" className={hidden ? 'hidden' : ''}>
      {hasHero && (
        <div className="hero">
          <div>
            <small>{hero.eyebrow}</small>
            <h2>
              {hero.titleLines.map((line, i) => (
                <span key={i}>{i > 0 && <br />}{line}</span>
              ))}
            </h2>
            <p>{hero.subtitle}</p>
          </div>
        </div>
      )}
      {benefits.length > 0 && (
        <div className="benefits">
          {benefits.map(b => <span key={b}><LuCircleCheck aria-hidden="true" /> {b}</span>)}
        </div>
      )}
      {banner && <div className="banner2">{banner}</div>}
      <div className="title">
        <h2>Our favourites</h2>
        <button className="add" onClick={() => onGo('menu')}>View menu <LuArrowRight aria-hidden="true" /></button>
      </div>
      <div id="feature" className="grid">
        {featured.map(d => <DishCard key={d.id} dish={d} qty={bag[d.id] || 0} onChange={onChange} />)}
      </div>
      {!dishes.length && <p className="muted">The menu is being prepared. Please check back soon.</p>}
    </section>
  );
}
