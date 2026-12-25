import { CATEGORY_STYLE } from '../config';

/** Blok visual berwarna + ikon sebagai pengganti foto (berdasarkan kategori) */
export default function ArtTile({ kategori, className = '', size }) {
  const st = CATEGORY_STYLE[kategori] || CATEGORY_STYLE.Lainnya;
  return (
    <div className={`art art-${st.tone} ${className}`} style={size ? { fontSize: size } : undefined}>
      <i className={`bi ${st.icon}`} />
    </div>
  );
}
