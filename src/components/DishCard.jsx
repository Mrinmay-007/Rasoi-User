import { useEffect, useState } from 'react';
import { LuImage, LuMinus, LuPlus } from 'react-icons/lu';
import { imageSrc } from '../api.js';

export default function DishCard({ dish, qty, onChange }) {
  // Dishes without a photo (or with a broken link) show an icon instead.
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [dish.image]);

  return (
    <article className="card">
      <div className="foodpic">
        {dish.image && !broken ? (
          <img loading="lazy" decoding="async" width="400" height="300" src={imageSrc(dish.image, 500)} alt={dish.name} onError={() => setBroken(true)} />
        ) : (
          <div className="noimg" aria-label={dish.name}><LuImage aria-hidden="true" /></div>
        )}
      </div>
      <div className="cardbody">
        <h3>{dish.name}</h3>
        <div className="desc">{dish.description || 'Kitchen special'}</div>
        <div className="foot">
          <span className="price">₹{dish.price}</span>
          {qty ? (
            <div className="qty">
              <button onClick={() => onChange(dish.id, -1)} aria-label={`Remove one ${dish.name}`}><LuMinus aria-hidden="true" /></button>
              <b>{qty}</b>
              <button onClick={() => onChange(dish.id, 1)} aria-label={`Add one ${dish.name}`}><LuPlus aria-hidden="true" /></button>
            </div>
          ) : (
            <button className="add" onClick={() => onChange(dish.id, 1)}><LuPlus aria-hidden="true" /> Add</button>
          )}
        </div>
      </div>
    </article>
  );
}
