import { rupiah } from './util.js'

export const persen = (v) => (v === null || v === undefined ? null : Math.round(Number(v) * 100))

// Bilah capaian kecil untuk sel tabel. null = belum ada target yang bisa dirata-rata.
export function Capaian({ v }) {
  const p = persen(v)
  if (p === null) return <span className="muted">-</span>
  return (
    <div className="capaian-sel">
      <div className="bar" role="progressbar" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100">
        <div style={{ width: Math.min(p, 100) + '%' }} />
      </div>
      <strong>{p}%</strong>
    </div>
  )
}

// Realisasi dengan rencananya di bawah.
export function Uang({ rencana, realisasi }) {
  return (
    <div>
      <strong>{rupiah(realisasi)}</strong>
      <div className="muted kecil">dari {rupiah(rencana)}</div>
    </div>
  )
}
