import { useNavigate } from 'react-router-dom';
import { errMsg } from '../api';
import { getUser } from '../auth';
import { toggleWishlist, useWishlistIds } from '../wishlist';
import { useToast } from './Feedback';

/** Tombol hati untuk menyimpan produk ke wishlist (perlu login pasien) */
export default function WishButton({ id }) {
  const toast = useToast();
  const navigate = useNavigate();
  const aktif = useWishlistIds().has(id);
  const klik = async () => {
    if (getUser()?.role !== 'pasien') { navigate(`/masuk?next=${encodeURIComponent('/skincare')}`); return; }
    try { toast.success((await toggleWishlist(id)) ? 'Disimpan ke wishlist.' : 'Dihapus dari wishlist.'); } catch (err) { toast.error(errMsg(err)); }
  };
  return (
    <button type="button" className="btn p-0 border-0 fs-5" style={{ color: 'var(--rose)' }} onClick={klik} title={aktif ? 'Hapus dari wishlist' : 'Simpan ke wishlist'} aria-label="Wishlist">
      <i className={`bi ${aktif ? 'bi-heart-fill' : 'bi-heart'}`} />
    </button>
  );
}
