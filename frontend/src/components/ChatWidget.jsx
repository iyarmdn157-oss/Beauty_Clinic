import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import { CLINIC } from '../config';
import { rupiah } from '../utils';

const STORE = 'chat_history';
const SUGGESTIONS = [
  'Kulit saya berjerawat, treatment apa yang cocok?',
  'Promo atau voucher aktif apa saja?',
  'Jam buka & cara booking gimana?',
  'Daftar ongkir & produk skincare ready',
];
const jam = new Date().getHours();
const SALAM = jam >= 4 && jam < 11 ? 'Selamat pagi' : jam >= 11 && jam < 15 ? 'Selamat siang' : jam >= 15 && jam < 18 ? 'Selamat sore' : 'Selamat malam';
const WELCOME = { role: 'assistant', content: `${SALAM}! Saya asisten ${CLINIC.tagline}.\nTanyakan keluhan kulit, harga, stok skincare, promo aktif, jadwal dokter, ongkir, atau cara booking.` };

/** Render teks jawaban rapi: baris diawali "- " tampil sebagai poin terstruktur */
function ChatText({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="chat-text">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="chat-gap" />;
        if (trimmed.startsWith('- ')) {
          return (
            <div key={idx} className="chat-bullet">
              <i className="bi bi-dot" />
              <span>{trimmed.slice(2)}</span>
            </div>
          );
        }
        return <div key={idx}>{line}</div>;
      })}
    </div>
  );
}

function load() {
  try { const v = JSON.parse(sessionStorage.getItem(STORE)); return Array.isArray(v) && v.length ? v : [WELCOME]; } catch { return [WELCOME]; }
}

/** Chatbot konsultasi kulit (melayang di pojok kanan bawah website pasien) */
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [enabled, setEnabled] = useState(null);
  const [msgs, setMsgs] = useState(load);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);

  useEffect(() => { api.get('/public/chat-config').then((r) => setEnabled(r.data.enabled)).catch(() => setEnabled(false)); }, []);
  useEffect(() => { try { sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-30))); } catch { /* abaikan */ } }, [msgs]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy, open]);

  const send = async (text) => {
    const t = (text ?? input).trim();
    if (!t || busy) return;
    const next = [...msgs, { role: 'user', content: t }];
    setMsgs(next); setInput(''); setBusy(true);
    try {
      // kirim hanya teks (tanpa kartu rekomendasi), dan tanpa sapaan awal
      const payload = next.filter((m) => m !== WELCOME && m.content !== WELCOME.content).map(({ role, content }) => ({ role, content }));
      const { data } = await api.post('/public/chat', { messages: payload });
      setMsgs([...next, { role: 'assistant', content: data.reply, rekomendasi: data.rekomendasi, wa: data.wa }]);
    } catch (err) {
      setMsgs([...next, { role: 'assistant', error: true, content: errMsg(err, 'Maaf, terjadi gangguan. Silakan coba lagi.') }]);
    } finally {
      setBusy(false);
    }
  };
  const reset = () => { setMsgs([WELCOME]); try { sessionStorage.removeItem(STORE); } catch { /* abaikan */ } };

  if (enabled === null) return null;
  return (
    <div className="no-print">
      {open && (
        <div className={`chat-panel ${expanded ? 'expanded' : ''}`} role="dialog" aria-label="Asisten virtual">
          <div className="chat-head">
            <div><strong><i className="bi bi-stars me-1" />Asisten Kulit</strong><small className="d-block">Tanya treatment, stok, promo &amp; info klinik</small></div>
            <div className="d-flex gap-2">
              <button className="chat-icon d-none d-sm-inline-flex align-items-center justify-content-center" title={expanded ? 'Perkecil' : 'Perbesar'} onClick={() => setExpanded((v) => !v)}>
                <i className={`bi ${expanded ? 'bi-arrows-angle-contract' : 'bi-arrows-angle-expand'}`} />
              </button>
              {enabled && msgs.length > 1 && <button className="chat-icon" title="Mulai ulang" onClick={reset}><i className="bi bi-arrow-counterclockwise" /></button>}
              <button className="chat-icon" title="Tutup" onClick={() => setOpen(false)}><i className="bi bi-x-lg" /></button>
            </div>
          </div>
          {!enabled ? (
            <div className="chat-body"><div className="chat-msg bot">Asisten virtual sedang belum aktif. Silakan hubungi kami lewat WhatsApp untuk konsultasi.
              <div className="mt-2"><a className="btn btn-sm btn-clinic" href={`https://wa.me/${CLINIC.whatsapp}`} target="_blank" rel="noreferrer"><i className="bi bi-whatsapp me-1" />Chat WhatsApp</a></div></div></div>
          ) : <>
            <div className="chat-body">
              {msgs.map((m, i) => (
                <div key={i} className={`chat-row ${m.role === 'user' ? 'me' : ''}`}>
                  <div className={`chat-msg ${m.role === 'user' ? 'me' : 'bot'} ${m.error ? 'err' : ''}`}>
                    {m.role === 'user' ? m.content : <ChatText text={m.content} />}
                    {m.wa && (
                      <div className="mt-2">
                        <a className="btn btn-sm btn-soft" href={`https://wa.me/${CLINIC.whatsapp}`} target="_blank" rel="noreferrer">
                          <i className="bi bi-whatsapp me-1 text-success" />Tanya Admin via WhatsApp
                        </a>
                      </div>
                    )}
                  </div>
                  {m.rekomendasi?.length > 0 && (
                    <div className="chat-recs">
                      {m.rekomendasi.map((r) => (
                        <div key={`${r.tipe}${r.id}`} className="chat-rec">
                          <div><strong>{r.nama}</strong><small className="d-block text-muted">{r.tipe === 'treatment' ? 'Treatment' : 'Skincare'} · {rupiah(r.harga)}</small></div>
                          <div className="d-flex gap-1">
                            <Link className="btn btn-sm btn-ghost" to={r.tipe === 'treatment' ? `/treatment/${r.id}` : `/skincare/${r.id}`} onClick={() => setOpen(false)}>Detail</Link>
                            <Link className="btn btn-sm btn-clinic" to={r.tipe === 'treatment' ? `/booking?treatment=${r.id}` : `/pesan?produk=${r.id}`} onClick={() => setOpen(false)}>{r.tipe === 'treatment' ? 'Booking' : 'Pesan'}</Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {busy && <div className="chat-row"><div className="chat-msg bot"><span className="chat-dots"><i /><i /><i /></span></div></div>}
              {msgs.length === 1 && !busy && (
                <div className="chat-chips">{SUGGESTIONS.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
              )}
              <div ref={end} />
            </div>
            <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <input value={input} maxLength={800} onChange={(e) => setInput(e.target.value)} placeholder="Tulis keluhan kulit Anda..." disabled={busy} />
              <button className="btn btn-clinic" disabled={busy || !input.trim()} aria-label="Kirim"><i className="bi bi-send" /></button>
            </form>
            <div className="chat-foot">Jawaban bersifat informasi umum, bukan diagnosis medis.</div>
          </>}
        </div>
      )}
      {!open && <button className="chat-fab" onClick={() => setOpen(true)} aria-label="Buka asisten virtual"><i className="bi bi-chat-heart-fill" /><span>Tanya Kulit</span></button>}
    </div>
  );
}
