import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'

export default function Program({ profil }) {
  const sekretariat = profil.peran === 'sekretariat'
  const [mode, setMode] = useState('daftar') // 'daftar' | 'form'
  const [memuat, setMemuat] = useState(true)
  const [daftar, setDaftar] = useState([])
  const [tahun, setTahun] = useState([])
  const [dept, setDept] = useState([])
  const [form, setForm] = useState({ nama: '', deskripsi: '', departemen_id: profil.departemen_id ?? '', tahun_kerja_id: '' })
  const [filterDept, setFilterDept] = useState('')
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [simpan, setSimpan] = useState(false)

  async function muat() {
    const [p, t, d] = await Promise.all([
      supabase.from('program_kerja').select('id, nama, deskripsi, diarsipkan, departemen_id, departemen(nama), tahun_kerja(tahun)').order('dibuat_pada', { ascending: false }),
      supabase.from('tahun_kerja').select('id, tahun').eq('aktif', true).order('tahun'),
      supabase.from('departemen').select('id, nama').eq('aktif', true).order('nama'),
    ])
    const e = p.error || t.error || d.error
    if (e) setGalat('Data gagal dimuat: ' + e.message)
    else {
      setDaftar(p.data); setTahun(t.data); setDept(d.data)
      setForm((f) => ({ ...f, tahun_kerja_id: f.tahun_kerja_id || t.data[0]?.id || '' }))
    }
    setMemuat(false)
  }
  useEffect(() => { muat() }, [])

  const ubah = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const tampil = filterDept ? daftar.filter((p) => p.departemen_id === filterDept) : daftar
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
      {dept.length > 1 && daftar.length > 0 && (
        <div className="filter-baris">
          <label htmlFor="fdept">Departemen</label>
          <select id="fdept" className="pilih-status" value={filterDept} onChange={(e) => setFilterDept(e.target.value)}>
            <option value="">Semua departemen</option>
            {dept.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
          </select>
          <span className="muted kecil">{tampil.length} dari {daftar.length} program</span>
        </div>
      )}
      {memuat ? <p className="muted">Memuat…</p> : daftar.length === 0 ? (
        <div className="card-base kosong">
          <p className="muted">Belum ada program kerja. Klik “Tambah program” untuk memulai.</p>
        </div>
      ) : tampil.length === 0 ? (
        <div className="card-base kosong">
          <p className="muted">Tidak ada program untuk departemen ini.</p>
        </div>
      ) : (
        <div className="card-base tabel-wrap">
          <table className="grid">
            <thead>
              <tr><th>Program</th><th>Departemen</th><th>Tahun</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {tampil.map((p) => (
                <tr key={p.id} className={p.diarsipkan ? 'redup' : ''}>
                  <td><strong>{p.nama}</strong>{p.deskripsi && <div className="muted kecil">{p.deskripsi}</div>}</td>
                  <td>{p.departemen?.nama}</td>
                  <td>{p.tahun_kerja?.tahun}</td>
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
