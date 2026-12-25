/** Tampilan / pemilih bintang 1-5 */
export default function Bintang({ nilai = 0, onPilih }) {
  return (
    <span style={{ color: '#f5a623', whiteSpace: 'nowrap' }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const ikon = <i className={`bi ${n <= Math.round(nilai) ? 'bi-star-fill' : 'bi-star'}`} />;
        return onPilih
          ? <button key={n} type="button" className="btn p-0 border-0 me-1 fs-3" style={{ color: 'inherit' }} onClick={() => onPilih(n)} aria-label={`${n} bintang`}>{ikon}</button>
          : <span key={n} className="me-1">{ikon}</span>;
      })}
    </span>
  );
}
