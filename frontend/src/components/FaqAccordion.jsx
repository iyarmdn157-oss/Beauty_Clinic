import { useState } from 'react';

/** Daftar FAQ akordeon yang ringkas (dipakai di Beranda dan halaman /faq) */
export default function FaqAccordion({ items = [] }) {
  const [openId, setOpenId] = useState(null);

  return (
    <div className="kfaq-list">
      {items.map((item) => {
        const terbuka = openId === item.id_faq;
        return (
          <div key={item.id_faq} className={`kfaq-item ${terbuka ? 'open' : ''}`}>
            <button
              type="button"
              className="kfaq-trigger"
              onClick={() => setOpenId(terbuka ? null : item.id_faq)}
              aria-expanded={terbuka}
            >
              <span>{item.pertanyaan}</span>
              <span className="kfaq-ico"><i className="bi bi-chevron-down" /></span>
            </button>
            {terbuka && <div className="kfaq-answer">{item.jawaban}</div>}
          </div>
        );
      })}
    </div>
  );
}
