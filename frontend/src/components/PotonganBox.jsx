import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import { rupiah } from '../utils';

/** Kode voucher + pakai poin. Angka potongan dihitung server; hasilnya dikirim ke induk lewat onChange. */
export default function PotonganBox({ subtotal, onChange }) {
  const [input, setInput] = useState('');
  const [kode, setKode] = useState('');
  const [pakaiPoin, setPakaiPoin] = useState(false);
  const [info, setInfo] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [error, setError] = useState('');
  const [promo, setPromo] = useState([]);
  useEffect(() => { api.get('/public/promo').then((r) => setPromo(r.data)).catch(() => {}); }, []);

  useEffect(() => { api.get('/patient/poin').then((r) => setInfo(r.data)).catch(() => {}); }, []);

  useEffect(() => {
    let batal = false;
    const kosong = { kode: '', pakaiPoin: false, diskon: 0 };
    if (!subtotal || (!kode && !pakaiPoin)) { setHasil(null); onChange(kosong); return undefined; }
    onChange(kosong);
    api.post('/patient/cek-potongan', { subtotal, kode_voucher: kode, pakai_poin: pakaiPoin })
      .then((r) => { if (batal) return; setHasil(r.data); onChange({ kode, pakaiPoin, diskon: r.data.diskon }); })
      .catch((err) => { if (batal) return; setHasil(null); setError(errMsg(err)); setKode(''); });
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal, kode, pakaiPoin]);

  const pakai = () => { setError(''); setKode(input.trim().toUpperCase()); };

  return (
    <div className="card-clinic card-body-pad mb-3">
      <div className="step-title"><span className="n"><i className="bi bi-ticket-perforated" /></span>Voucher &amp; Poin</div>
      <div className="input-group">
        <input className="form-control" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Kode voucher"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); pakai(); } }} />
        <button type="button" className="btn btn-soft" onClick={pakai} disabled={!subtotal}>Pakai</button>
      </div>
      {promo.length > 0 && (
        <div className="mt-2 d-flex flex-wrap gap-2">
          {promo.map((v) => (
            <button key={v.kode} type="button" className="btn btn-sm btn-ghost text-start" disabled={!subtotal}
              onClick={() => { setInput(v.kode); setError(''); setKode(v.kode); }}>
              <strong>{v.kode}</strong> <span className="text-muted">· {v.tipe === 'persen' ? `${Number(v.nilai)}%` : rupiah(v.nilai)}{Number(v.min_belanja) > 0 ? ` (min ${rupiah(v.min_belanja)})` : ''}</span>
            </button>
          ))}
        </div>
      )}
      {error && <div className="small text-danger mt-1">{error}</div>}
      {hasil?.voucher && <div className="small text-success mt-1">Voucher {hasil.voucher}: potongan {rupiah(hasil.diskonVoucher)} <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => { setKode(''); setInput(''); }}>Hapus</button></div>}
      {info && (
        <label className="d-flex gap-2 align-items-center mt-3">
          <input type="checkbox" className="form-check-input mt-0" checked={pakaiPoin} disabled={!info.poin} onChange={(e) => setPakaiPoin(e.target.checked)} />
          <span className="small">Pakai poin member (saldo <strong>{info.poin} poin</strong>, 1 poin = {rupiah(info.nilai)})
            {hasil?.poinDipakai > 0 && <span className="text-success d-block">{hasil.poinDipakai} poin dipakai: potongan {rupiah(hasil.diskonPoin)}</span>}
          </span>
        </label>
      )}
    </div>
  );
}
