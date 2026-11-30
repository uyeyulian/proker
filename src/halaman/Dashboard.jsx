import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { rupiah } from '../util.js'
import { Capaian, Uang, persen } from '../komponen.jsx'

const NOL = {
  jumlah_program: 0, jumlah_kegiatan: 0, kegiatan_bertarget: 0, capaian: null,
  rencana_pendapatan: 0, rencana_belanja: 0, realisasi_pendapatan: 0, realisasi_belanja: 0,
}

export default function Dashboard({ profil }) {
  const sekretariat = profil.peran === 'sekretariat'
  const [tahun, setTahun] = useState([])
  const [idTahun, setIdTahun] = useState('')
  const [dept, setDept] = useState([])
  const [filterDept, setFilterDept] = useState('')
  const [org, setOrg] = useState(null)
  const [rd, setRd] = useState([])
  const [rp, setRp] = useState([])
  const [galat, setGalat] = useState('')
  const [memuat, setMemuat] = useState(true)

  useEffect(() => {
    Promise.all([
      supabase.from('tahun_kerja').select('id, tahun').eq('aktif', true).order('tahun'),
      supabase.from('departemen').select('id, nama').eq('aktif', true).order('nama'),
    ]).then(([t, d]) => {
      const e = t.error || d.error
      if (e) { setGalat('Data gagal dimuat: ' + e.message); setMemuat(false); return }
      setTahun(t.data); setDept(d.data)
      setIdTahun(t.data[t.data.length - 1]?.id ?? '')
      if (t.data.length === 0) setMemuat(false)
    })
  }, [])

  useEffect(() => {
    if (!idTahun) return
    setMemuat(true)
    Promise.all([
      supabase.from('ringkasan_organisasi').select('*').eq('tahun_kerja_id', idTahun).maybeSingle(),
      supabase.from('ringkasan_departemen').select('*').eq('tahun_kerja_id', idTahun).order('nama'),
      supabase.from('ringkasan_program').select('*').eq('tahun_kerja_id', idTahun).eq('diarsipkan', false).order('nama'),
    ]).then(([o, d, p]) => {
      const e = o.error || d.error || p.error
      if (e) setGalat('Data gagal dimuat: ' + e.message)
      else { setGalat(''); setOrg(o.data); setRd(d.data); setRp(p.data) }
      setMemuat(false)
    })
  }, [idTahun])

  const namaDept = Object.fromEntries(dept.map((d) => [d.id, d.nama]))
  const rowDept = Object.fromEntries(rd.map((x) => [x.departemen_id, x]))
  const R = (filterDept ? rowDept[filterDept] : org) ?? NOL
  const programTampil = filterDept ? rp.filter((p) => p.departemen_id === filterDept) : rp
  const cp = persen(R.capaian)
  const judul = filterDept
    ? namaDept[filterDept]
    : sekretariat ? 'Seluruh departemen' : (namaDept[profil.departemen_id] ?? 'Departemen Anda')

  if (!memuat && tahun.length === 0 && !galat) {
    return <p className="muted">Belum ada tahun kerja aktif.</p>
  }

  return (
    <>
      <div className="filter-baris">
        <label htmlFor="dthn">Tahun kerja</label>
        <select id="dthn" className="pilih-status" value={idTahun} onChange={(e) => setIdTahun(e.target.value)}>
          {tahun.map((t) => <option key={t.id} value={t.id}>{t.tahun}</option>)}
        </select>
        {sekretariat && (
          <>
            <label htmlFor="ddept">Departemen</label>
            <select id="ddept" className="pilih-status" value={filterDept} onChange={(e) => setFilterDept(e.target.value)}>
              <option value="">Semua departemen</option>
              {dept.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
            </select>
          </>
        )}
      </div>

      {galat && <p className="galat" role="alert">{galat}</p>}
      {memuat ? <p className="muted">Memuat…</p> : (
        <>
          <h2>{judul}</h2>
          <div className="summary-grid">
            <div className="card-base summary-card">
              <div className="value">{cp === null ? '-' : cp + '%'}</div>
              <div className="label">Capaian rata-rata</div>
              <div className="muted kecil">{R.kegiatan_bertarget} dari {R.jumlah_kegiatan} kegiatan sudah bertarget</div>
            </div>
            <div className="card-base summary-card">
              <div className="value">{R.jumlah_program}</div>
              <div className="label">Program kerja</div>
            </div>
            <div className="card-base summary-card">
              <div className="value">{R.jumlah_kegiatan}</div>
              <div className="label">Kegiatan</div>
            </div>
            <div className="card-base summary-card">
              <div className="value uang">{rupiah(R.realisasi_pendapatan)}</div>
              <div className="label">Pendapatan (realisasi)</div>
              <div className="muted kecil">dari rencana {rupiah(R.rencana_pendapatan)}</div>
            </div>
            <div className="card-base summary-card">
              <div className="value uang">{rupiah(R.realisasi_belanja)}</div>
              <div className="label">Belanja (realisasi)</div>
              <div className="muted kecil">dari rencana {rupiah(R.rencana_belanja)}</div>
            </div>
          </div>

          {sekretariat && !filterDept && (
            <>
              <h2 className="judul-bagian">Per departemen</h2>
              <div className="card-base tabel-wrap">
                <table className="grid">
                  <thead>
                    <tr><th>Departemen</th><th>Program</th><th>Kegiatan</th><th>Capaian</th><th className="angka">Pendapatan</th><th className="angka">Belanja</th></tr>
                  </thead>
                  <tbody>
                    {dept.map((d) => {
                      const r = rowDept[d.id]
                      return (
                        <tr key={d.id}>
                          <td><button type="button" className="tautan" onClick={() => setFilterDept(d.id)}>{d.nama}</button></td>
                          <td>{r?.jumlah_program ?? 0}</td>
                          <td>{r?.jumlah_kegiatan ?? 0}<div className="muted kecil">{r?.kegiatan_bertarget ?? 0} bertarget</div></td>
                          <td><Capaian v={r?.capaian} /></td>
                          <td className="angka"><Uang rencana={r?.rencana_pendapatan} realisasi={r?.realisasi_pendapatan} /></td>
                          <td className="angka"><Uang rencana={r?.rencana_belanja} realisasi={r?.realisasi_belanja} /></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <h2 className="judul-bagian">Capaian per program</h2>
          {programTampil.length === 0 ? (
            <div className="card-base kosong"><p className="muted">Belum ada program kerja pada tahun kerja ini.</p></div>
          ) : (
            <div className="card-base tabel-wrap">
              <table className="grid">
                <thead>
                  <tr>
                    <th>Program</th>
                    {sekretariat && !filterDept && <th>Departemen</th>}
                    <th>Kegiatan</th><th>Capaian</th><th className="angka">Pendapatan</th><th className="angka">Belanja</th>
                  </tr>
                </thead>
                <tbody>
                  {programTampil.map((p) => (
                    <tr key={p.program_id}>
                      <td><strong>{p.nama}</strong></td>
                      {sekretariat && !filterDept && <td>{namaDept[p.departemen_id]}</td>}
                      <td>{p.jumlah_kegiatan}<div className="muted kecil">{p.kegiatan_bertarget} bertarget</div></td>
                      <td><Capaian v={p.capaian} /></td>
                      <td className="angka"><Uang rencana={p.rencana_pendapatan} realisasi={p.realisasi_pendapatan} /></td>
                      <td className="angka"><Uang rencana={p.rencana_belanja} realisasi={p.realisasi_belanja} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  )
}
