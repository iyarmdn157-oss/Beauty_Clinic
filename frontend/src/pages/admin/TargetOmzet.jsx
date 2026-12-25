import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useToast } from '../../components/Feedback';
import { formatMonth, rupiah } from '../../utils';

export default function TargetOmzet() {
  const toast = useToast();
  const [data, setData] = useState({ bulanIni: '', items: [] });
  const [bulan, setBulan] = useState('');
  const [target, setTarget] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/admin/target');
      setData(r.data);
      setBulan((prev) => prev || r.data.bulanIni);
      const cur = r.data.items.find((x) => x.bulan === r.data.bulanIni);
      if (cur && target === '') setTarget(cur.target_omzet || '');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  const simpan = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await api.put('/admin/target', { bulan, target_omzet: Number(target || 0) });
      toast.success(r.data.message);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const pilihBulan = (b) => {
    setBulan(b);
    const found = data.items.find((x) => x.bulan === b);
    setTarget(found ? found.target_omzet : '');
  };

  const ini = data.items.find((x) => x.bulan === data.bulanIni);

  return (
    <div>
      <div className="page-header">
        <div>
          <h3 className="font-serif">Target Omzet Bulanan</h3>
          <p>Pantau capaian omzet transaksi selesai dibandingkan target bulanan.</p>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-5">
          <form onSubmit={simpan} className="card-clinic h-100">
            <div className="card-head"><h6>Atur Target Bulanan</h6></div>
            <div className="card-body-pad">
              <div className="mb-3">
                <label className="form-label">Bulan</label>
                <input type="month" className="form-control" value={bulan} onChange={(e) => pilihBulan(e.target.value)} required />
              </div>
              <div className="mb-3">
                <label className="form-label">Target Omzet (Rp)</label>
                <input type="number" min="0" className="form-control" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Contoh: 25000000" required />
              </div>
              <button className="btn btn-clinic w-100" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Target'}
              </button>
            </div>
          </form>
        </div>

        <div className="col-lg-7">
          <div className="card-clinic h-100">
            <div className="card-head"><h6>Capaian Bulan Ini {data.bulanIni ? `(${formatMonth(data.bulanIni)})` : ''}</h6></div>
            <div className="card-body-pad">
              {loading ? (
                <div className="text-muted">Memuat...</div>
              ) : ini ? (
                <>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-muted">Realisasi (Selesai)</span>
                    <strong>{rupiah(ini.realisasi)}</strong>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-muted">Target</span>
                    <strong>{ini.target_omzet > 0 ? rupiah(ini.target_omzet) : 'Belum diatur'}</strong>
                  </div>
                  <div className="hbar-track mb-2" style={{ height: 14 }}>
                    <div className="hbar-fill" style={{ width: `${Math.min(100, ini.persen)}%` }} />
                  </div>
                  <div className="d-flex justify-content-between small">
                    <span className="text-muted">{ini.jumlah_transaksi} transaksi selesai</span>
                    <span className={`chip ${ini.persen >= 100 ? 'st-success' : ini.persen >= 50 ? 'st-warning' : 'st-muted'}`}>
                      {ini.target_omzet > 0 ? `${ini.persen}% tercapai` : '-'}
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-muted">Belum ada data.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card-clinic">
        <div className="card-head"><h6>Perbandingan 6 Bulan Terakhir</h6></div>
        <div className="card-body-pad">
          {data.items.map((x) => (
            <div className="hbar-row" key={x.bulan}>
              <div className="d-flex justify-content-between mb-1 flex-wrap gap-2">
                <span className="fw-semibold">{formatMonth(x.bulan)}</span>
                <span className="small">
                  {rupiah(x.realisasi)} / {x.target_omzet > 0 ? rupiah(x.target_omzet) : 'Belum diatur'}
                  {x.target_omzet > 0 && <strong className="ms-2">({x.persen}%)</strong>}
                </span>
              </div>
              <div className="hbar-track">
                <div className="hbar-fill" style={{ width: `${Math.min(100, x.persen)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
