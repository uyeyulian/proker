import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { Capaian, Uang, Th, useUrut, urutkan } from '../komponen.jsx'

export default function Program({ profil }) {
  const sekretariat = profil.peran === 'sekretariat'
  const [mode, setMode] = useState('daftar') // 'daftar' | 'form'
  const [memuat, setMemuat] = useState(true)
  const [daftar, setDaftar] = useState([])
  const [tahun, setTahun] = useState([])
  const [dept, setDept] = useState([])
  const [form, setForm] = useState({ nama: '', deskripsi: '', departemen_id: profil.departemen_id ?? '', tahun_kerja_id: '' })
  const [filterDept, setFilterDept] = useState('')
  const [filterTahun, setFilterTahun] = useState(null)
  const [rg, setRg] = useState({})
  const urut = useUrut('nama')
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [simpan, setSimpan] = useState(false)

  async function muat() {
    const [p, t, d, g] = await Promise.all([
      supabase.from('program_kerja').select('id, nama, deskripsi, diarsipkan, departemen_id, tahun_kerja_id, departemen(nama), tahun_kerja(tahun)').order('dibuat_pada', { ascending: false }),
      supabase.from('tahun_kerja').select('id, tahun').eq('aktif', true).order('tahun'),
      supabase.from('departemen').select('id, nama').eq('aktif', true).order('nama'),
      supabase.from('ringkasan_program').select('program_id, jumlah_kegiatan, kegiatan_bertarget, capaian, rencana_pendapatan, rencana_belanja, realisasi_pendapatan, realisasi_belanja'),
    ])
    const e = p.error || t.error || d.error || g.error
    if (e) setGalat('Data gagal dimuat: ' + e.message)
    else {
      setDaftar(p.data); setTahun(t.data); setDept(d.data)
      setRg(Object.fromEntries(g.data.map((x) => [x.program_id, x])))
      setFilterTahun((f) => (f === null ? (t.data[t.data.length - 1]?.id ?? '') : f))
      setForm((f) => ({ ...f, tahun_kerja_id: f.tahun_kerja_id || t.data[0]?.id || '' }))
    }
    setMemuat(false)
  }
  useEffect(() => { muat() }, [])

  const ubah = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const tersaring = daftar.filter((p) => (!filterTahun || p.tahun_kerja_id === filterTahun) && (!filterDept || p.departemen_id === filterDept))
  const tampil = urutkan(tersaring, urut.kolom, urut.arah, {
    nama: (p) => p.nama,
    departemen: (p) => p.departemen?.nama,
    tahun: (p) => p.tahun_kerja?.tahun,
    kegiatan: (p) => rg[p.id]?.jumlah_kegiatan ?? 0,
    capaian: (p) => { const v = rg[p.id]?.capaian; return v === null || v === undefined ? null : Number(v) },
    pendapatan: (p) => Number(rg[p.id]?.realisasi_pendapatan ?? 0),
    belanja: (p) => Number(rg[p.id]?.realisasi_belanja ?? 0),
    status: (p) => (p.diarsipkan ? 1 : 0),
  })
  const bukaForm = () => { setGalat(''); setInfo(''); setMode('form') }

  async function tambah(e) {
    e.preventDefault()
    setGalat(''); setInfo(''); setSimpan(true)
    const { error } = await supabase.from('program_kerja').insert({
      nama: form.nama.trim(),
      deskripsi: form.deskripsi.trim() || null,
      departemen_id: form.departemen_id,
      tahun_kerja_id: form.tahun_kerja_id,
    })
    setSimpan(false)
    if (error) { setGalat('Gagal menyimpan: ' + error.message); return }
    setForm((f) => ({ ...f, nama: '', deskripsi: '' }))
    setInfo('Program tersimpan.')
    setMode('daftar')
    muat()
  }

  async function arsip(p) {
    setGalat(''); setInfo('')
    const { error } = await supabase.from('program_kerja').update({ diarsipkan: !p.diarsipkan }).eq('id', p.id)
    if (error) setGalat('Gagal mengubah: ' + error.message); else muat()
  }

  if (mode === 'form') {
    return (
      <form className="card-base kartu" onSubmit={tambah}>
        <div className="kepala-halaman">
          <h2>Tambah program kerja</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMode('daftar')}>Batal</button>
        </div>
        <div className="form-row">
          <label htmlFor="pnama">Nama program</label>
          <input id="pnama" required value={form.nama} onChange={ubah('nama')} />
        </div>
        <div className="form-row">
          <label htmlFor="pdesk">Deskripsi (boleh kosong)</label>
          <textarea id="pdesk" rows="2" value={form.deskripsi} onChange={ubah('deskripsi')} />
        </div>
        {sekretariat && (
          <div className="form-row">
            <label htmlFor="pdept">Departemen</label>
            <select id="pdept" required value={form.departemen_id} onChange={ubah('departemen_id')}>
              <option value="">Pilih departemen</option>
              {dept.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
            </select>
          </div>
        )}
        <div className="form-row">
          <label htmlFor="pthn">Tahun kerja</label>
          <select id="pthn" required value={form.tahun_kerja_id} onChange={ubah('tahun_kerja_id')}>
            {tahun.map((t) => <option key={t.id} value={t.id}>{t.tahun}</option>)}
          </select>
        </div>
        {(tahun.length === 0 || (sekretariat && dept.length === 0)) && (
          <p className="galat" role="alert">
            {tahun.length === 0 ? 'Belum ada tahun kerja aktif.' : 'Belum ada departemen aktif.'} Tambahkan lewat menu {tahun.length === 0 ? 'Tahun kerja' : 'Departemen'} (khusus sekretariat).
          </p>
        )}
        {galat && <p className="galat" role="alert">{galat}</p>}
        <button className="btn btn-primary" type="submit" disabled={simpan}>{simpan ? 'Menyimpan…' : 'Simpan program'}</button>
      </form>
    )
  }

  return (
    <>
      <div className="kepala-halaman">
        <h2>Daftar program</h2>
        <button className="btn btn-primary btn-sm" onClick={bukaForm}>+ Tambah program</button>
      </div>
      {info && <p className="info" role="status">{info}</p>}
      {galat && <p className="galat" role="alert">{galat}</p>}
      {daftar.length > 0 && (
        <div className="filter-baris">
          {tahun.length > 0 && (
            <>
              <label htmlFor="fthn">Tahun kerja</label>
              <select id="fthn" className="pilih-status" value={filterTahun ?? ''} onChange={(e) => setFilterTahun(e.target.value)}>
                <option value="">Semua tahun</option>
                {tahun.map((t) => <option key={t.id} value={t.id}>{t.tahun}</option>)}
              </select>
            </>
          )}
          {dept.length > 1 && (
            <>
              <label htmlFor="fdept">Departemen</label>
              <select id="fdept" className="pilih-status" value={filterDept} onChange={(e) => setFilterDept(e.target.value)}>
                <option value="">Semua departemen</option>
                {dept.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
              </select>
            </>
          )}
          <span className="muted kecil">{tampil.length} dari {daftar.length} program</span>
        </div>
      )}
      {memuat ? <p className="muted">Memuat…</p> : daftar.length === 0 ? (
        <div className="card-base kosong">
          <p className="muted">Belum ada program kerja. Klik “Tambah program” untuk memulai.</p>
        </div>
      ) : tampil.length === 0 ? (
        <div className="card-base kosong">
          <p className="muted">Tidak ada program untuk filter yang dipilih.</p>
        </div>
      ) : (
        <div className="card-base tabel-wrap">
          <table className="grid">
            <thead>
              <tr>
                <Th id="nama" urut={urut}>Program</Th>
                <Th id="departemen" urut={urut}>Departemen</Th>
                <Th id="tahun" urut={urut}>Tahun</Th>
                <Th id="kegiatan" urut={urut}>Kegiatan</Th>
                <Th id="capaian" urut={urut}>Capaian</Th>
                <Th id="pendapatan" urut={urut} kelas="angka">Pendapatan</Th>
                <Th id="belanja" urut={urut} kelas="angka">Belanja</Th>
                <Th id="status" urut={urut}>Status</Th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((p) => (
                <tr key={p.id} className={p.diarsipkan ? 'redup' : ''}>
                  <td><strong>{p.nama}</strong>{p.deskripsi && <div className="muted kecil">{p.deskripsi}</div>}</td>
                  <td>{p.departemen?.nama}</td>
                  <td>{p.tahun_kerja?.tahun}</td>
                  <td>{rg[p.id]?.jumlah_kegiatan ?? 0}<div className="muted kecil">{rg[p.id]?.kegiatan_bertarget ?? 0} bertarget</div></td>
                  <td><Capaian v={rg[p.id]?.capaian} /></td>
                  <td className="angka"><Uang rencana={rg[p.id]?.rencana_pendapatan} realisasi={rg[p.id]?.realisasi_pendapatan} /></td>
                  <td className="angka"><Uang rencana={rg[p.id]?.rencana_belanja} realisasi={rg[p.id]?.realisasi_belanja} /></td>
                  <td>{p.diarsipkan ? 'Diarsipkan' : 'Aktif'}</td>
                  <td><button className="btn btn-secondary btn-sm" onClick={() => arsip(p)}>{p.diarsipkan ? 'Aktifkan' : 'Arsipkan'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
