import { useState } from 'react';

/** Hook paginasi sisi-klien: const { pageItems, pagerProps } = usePagination(items, 8) */
export function usePagination(items, perPage = 8) {
  const [rawPage, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const page = Math.min(rawPage, totalPages); // otomatis mundur jika data berkurang
  const start = (page - 1) * perPage;
  return {
    pageItems: items.slice(start, start + perPage),
    offset: start,
    resetPage: () => setPage(1),
    pagerProps: { page, totalPages, total: items.length, from: items.length ? start + 1 : 0, to: Math.min(start + perPage, items.length), onChange: setPage },
  };
}

export default function Pagination({ page, totalPages, total, from, to, onChange }) {
  if (total === 0) return null;
  const nums = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return (
    <div className="pagination-clinic no-print">
      <small className="text-muted">Menampilkan {from}–{to} dari {total} data</small>
      <div className="pages">
        <button disabled={page === 1} onClick={() => onChange(page - 1)}><i className="bi bi-chevron-left" /></button>
        {nums.map((n, i) => n === '…'
          ? <span key={`e${i}`} className="px-1 text-muted align-self-center">…</span>
          : <button key={n} className={n === page ? 'active' : ''} onClick={() => onChange(n)}>{n}</button>)}
        <button disabled={page === totalPages} onClick={() => onChange(page + 1)}><i className="bi bi-chevron-right" /></button>
      </div>
    </div>
  );
}
