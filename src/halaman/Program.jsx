import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'

export default function Program({ profil }) {
  const sekretariat = profil.peran === 'sekretariat'
  const [daftar, setDaftar] = useState([])
  const [tahun, setTahun] = useState([])
  const [dept, setDept] = useState([])
  const [form, setForm] = useState({ nama: '', deskripsi: '', departemen_id: profil.departemen_id ?? '', tahun_kerja_id: '' })
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [simpan, setSimpan] = useState(false)

  async function muat() {
    const [p, t, d] = await Promise.all([
      supabase.from('program_kerja').select('id, nama, deskripsi, diarsipkan, departemen(nama), tahun_kerja(tahun)').order('dibuat_pada', { ascending: false }),
      supabase.from('tahun_kerja').select('id, tahun').eq('aktif', true).order('tahun'),
      supabase.from('departemen').select('id, nama').eq('aktif', true).order('nama'),
    ])
    const e = p.error || t.error || d.error
    if (e) { setGalat('Data gagal dimuat: ' + e.message); return }
    setDaftar(p.data); setTahun(t.data); setDept(d.data)
    setForm((f) => ({ ...f, tahun_kerja_id: f.tahun_kerja_id || t.data[0]?.id || '' }))
  }
  useEffect(() => { muat() }, [])

  const ubah = (k) => (e) => setForm({ ...form, [k]: e.target.value })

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
    setInfo('Program tersimpan.')
    setForm((f) => ({ ...f, nama: '', deskripsi: '' }))
    muat()
  }

  async function arsip(p) {
    const { error } = await supabase.from('program_kerja').update({ diarsipkan: !p.diarsipkan }).eq('id', p.id)
    if (error) setGalat('Gagal mengubah: ' + error.message); else muat()
  }

  return (
    <>
      <form className="card-base kartu" onSubmit={tambah}>
        <h2>Tambah program kerja</h2>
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
        {info && <p className="info" role="status">{info}</p>}
        <button className="btn btn-primary" type="submit" disabled={simpan}>{simpan ? 'Menyimpan…' : 'Simpan program'}</button>
      </form>

      <section className="daftar">
        <h2>Daftar program</h2>
        {daftar.length === 0 && <p className="muted">Belum ada program kerja. Tambahkan lewat form di atas.</p>}
        {daftar.map((p) => (
          <div key={p.id} className={'card-base item' + (p.diarsipkan ? ' redup' : '')}>
            <div>
              <strong>{p.nama}</strong>
              <div className="muted">{p.departemen?.nama} · {p.tahun_kerja?.tahun}{p.diarsipkan ? ' · diarsipkan' : ''}</div>
              {p.deskripsi && <div className="muted">{p.deskripsi}</div>}
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => arsip(p)}>{p.diarsipkan ? 'Aktifkan' : 'Arsipkan'}</button>
          </div>
        ))}
      </section>
    </>
  )
}
