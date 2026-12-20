import { LuChefHat } from 'react-icons/lu';

export default function Header({ brand }) {
  return (
    <header>
      <div className="mark"><LuChefHat aria-hidden="true" size={24} /></div>
      <div>
        <h1>{brand.name}</h1>
        {brand.tagline && <small>{brand.tagline}</small>}
      </div>
    </header>
  );
}
