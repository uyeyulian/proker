import { useState } from 'react'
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

// Pengurutan kolom tabel. Klik kolom yang sama untuk membalik arah.
export function useUrut(kolomAwal, arahAwal = 'asc') {
  const [kolom, setKolom] = useState(kolomAwal)
  const [arah, setArah] = useState(arahAwal)
  const ubah = (k) => {
    if (k === kolom) setArah(arah === 'asc' ? 'desc' : 'asc')
    else { setKolom(k); setArah('asc') }
  }
  return { kolom, arah, ubah }
}

// ambil = { idKolom: (baris) => nilai }. Nilai kosong selalu di akhir.
export function urutkan(baris, kolom, arah, ambil) {
  const f = ambil[kolom]
  if (!f) return baris
  const kali = arah === 'asc' ? 1 : -1
  const kosong = (v) => v === null || v === undefined || v === ''
  return [...baris].sort((a, b) => {
    const x = f(a)
    const y = f(b)
    if (kosong(x) && kosong(y)) return 0
    if (kosong(x)) return 1
    if (kosong(y)) return -1
    const h = typeof x === 'string' || typeof y === 'string'
      ? String(x).localeCompare(String(y), 'id', { sensitivity: 'base', numeric: true })
      : x - y
    return h * kali
  })
}

export function Th({ id, urut, kelas, children }) {
  const aktif = urut.kolom === id
  return (
    <th className={kelas} aria-sort={aktif ? (urut.arah === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="urut" onClick={() => urut.ubah(id)}>
        {children}
        <span className="panah" aria-hidden="true">{aktif ? (urut.arah === 'asc' ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  )
}
