import { PAYMENT_OPTIONS } from '../config';

/** Pilihan metode pembayaran (kartu radio). options = metode yang ditampilkan; disabled = { Metode: 'alasan' } */
export default function PaymentPicker({ value, onChange, options, disabled = {} }) {
  return (
    <div className="row g-2">
      {options.map((m) => {
        const o = PAYMENT_OPTIONS[m];
        const off = disabled[m];
        return (
          <div className="col-sm-6" key={m}>
            <label className={`doc-pick ${value === m && !off ? 'selected' : ''}`} style={{ cursor: off ? 'not-allowed' : 'pointer', opacity: off ? 0.6 : 1 }}>
              <input type="radio" name="metode_bayar" className="form-check-input mt-0" checked={value === m && !off} disabled={!!off} onChange={() => onChange(m)} />
              <i className={`bi ${o.icon} fs-4 text-rose`} />
              <span><strong className="d-block lh-sm">{o.judul}</strong><small className="text-muted">{off || o.teks}</small></span>
            </label>
          </div>
        );
      })}
    </div>
  );
}
