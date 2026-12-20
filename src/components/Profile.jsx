import { LuPhone } from 'react-icons/lu';

export default function Profile({ brand, contact, hidden }) {
  return (
    <section id="profile" className={hidden ? 'hidden' : ''}>
      <h2>About us</h2>
      <div className="panel">
        {brand.name && <div className="row"><span>Kitchen</span><b>{brand.name}</b></div>}
        {contact.primary && <div className="row"><span>Contact</span><a href={`tel:${contact.primary}`}><LuPhone aria-hidden="true" /> {contact.primary}</a></div>}
        {contact.alternate && <div className="row"><span>Alternate</span><a href={`tel:${contact.alternate}`}><LuPhone aria-hidden="true" /> {contact.alternate}</a></div>}
        {brand.themeLabel && <div className="row"><span>Theme</span><span>{brand.themeLabel}</span></div>}
      </div>
    </section>
  );
}
