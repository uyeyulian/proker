import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'

const PERAN = { sekretariat: 'Sekretariat', ketua_departemen: 'Ketua departemen' }
const KOSONG = { email: '', nama: '', peran: 'ketua_departemen', departemen_id: '' }

export default function Pengguna({ profil }) {
  const emailSaya = profil.email.toLowerCase()
  const saya = (u) => u.email.toLowerCase() === emailSaya
  const [mode, setMode] = useState('daftar') // 'daftar' | 'form'
  const [edit, setEdit] = useState(null)
  const [memuat, setMemuat] = useState(true)
  const [daftar, setDaftar] = useState([])
  const [dept, setDept] = useState([])
  const [form, setForm] = useState(KOSONG)
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [simpan, setSimpan] = useState(false)

  async function muat() {
    const [u, d] = await Promise.all([
      supabase.from('pengguna').select('id, email, nama, peran, departemen_id, aktif, departemen(nama)').order('email'),
      supabase.from('departemen').select('id, nama').eq('aktif', true).order('nama'),
    ])
    const e = u.error || d.error
    if (e) setGalat('Data gagal dimuat: ' + e.message)
    else { setDaftar(u.data); setDept(d.data) }
    setMemuat(false)
  }
  useEffect(() => { muat() }, [])

  const ubah = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  function bukaTambah() {
    setGalat(''); setInfo(''); setEdit(null); setForm(KOSONG); setMode('form')
  }
  function bukaUbah(u) {
    setGalat(''); setInfo(''); setEdit(u)
    setForm({ email: u.email, nama: u.nama ?? '', peran: u.peran, departemen_id: u.departemen_id ?? '' })
    setMode('form')
  }

  async function kirim(e) {
    e.preventDefault()
    setGalat(''); setInfo(''); setSimpan(true)
    const ketua = form.peran === 'ketua_departemen'
    const data = { nama: form.nama.trim(), peran: form.peran, departemen_id: ketua ? form.departemen_id : null }
    const { error } = edit
      ? await supabase.from('pengguna').update(data).eq('id', edit.id)
      : await supabase.from('pengguna').insert({ ...data, email: form.email.trim().toLowerCase() })
    setSimpan(false)
    if (error) {
      setGalat(error.code === '23505' ? 'Email ini sudah terdaftar sebagai pengguna.' : 'Gagal menyimpan: ' + error.message)
      return
    }
    setInfo(edit
      ? 'Perubahan tersimpan.'
      : 'Pengguna ditambahkan. Pastikan akun login dengan email yang sama sudah dibuat di Supabase (Authentication → Users).')
    setMode('daftar')
    muat()
  }

  async function ubahAktif(u) {
    setGalat(''); setInfo('')
    const { error } = await supabase.from('pengguna').update({ aktif: !u.aktif }).eq('id', u.id)
    if (error) setGalat('Gagal mengubah: ' + error.message); else muat()
  }

  if (mode === 'form') {
    const ketua = form.peran === 'ketua_departemen'
    const diriSendiri = edit && saya(edit)
    return (
      <form className="card-base kartu" onSubmit={kirim}>
        <div className="kepala-halaman">
          <h2>{edit ? 'Ubah pengguna' : 'Tambah pengguna'}</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMode('daftar')}>Batal</button>
        </div>
        <p className="muted kecil">Halaman ini hanya menentukan peran dan departemen. Akun login dan password dibuat terpisah di Supabase (Authentication → Users), dengan email yang sama.</p>
        <div className="form-row">
          <label htmlFor="uemail">Email</label>
          <input id="uemail" type="email" required disabled={!!edit} value={form.email} onChange={ubah('email')} />
          {edit && <p className="muted kecil">Email tidak bisa diubah. Untuk email lain, tambahkan pengguna baru.</p>}
        </div>
        <div className="form-row">
          <label htmlFor="unama">Nama</label>
          <input id="unama" required value={form.nama} onChange={ubah('nama')} />
        </div>
        <div className="form-row">
          <label htmlFor="uperan">Peran</label>
          <select id="uperan" value={form.peran} onChange={ubah('peran')} disabled={diriSendiri}>
            <option value="ketua_departemen">Ketua departemen</option>
            <option value="sekretariat">Sekretariat</option>
          </select>
          {diriSendiri && <p className="muted kecil">Peran akun Anda sendiri tidak bisa diubah dari sini.</p>}
        </div>
        {ketua && (
          <div className="form-row">
            <label htmlFor="udept">Departemen</label>
            <select id="udept" required value={form.departemen_id} onChange={ubah('departemen_id')}>
              <option value="">Pilih departemen</option>
              {dept.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
            </select>
          </div>
        )}
        {galat && <p className="galat" role="alert">{galat}</p>}
        <button className="btn btn-primary" type="submit" disabled={simpan}>{simpan ? 'Menyimpan…' : 'Simpan'}</button>
      </form>
    )
  }

  return (
    <>
      <div className="kepala-halaman">
        <h2>Daftar pengguna</h2>
        <button className="btn btn-primary btn-sm" onClick={bukaTambah}>+ Tambah pengguna</button>
      </div>
      {info && <p className="info" role="status">{info}</p>}
      {galat && <p className="galat" role="alert">{galat}</p>}
      {memuat ? <p className="muted">Memuat…</p> : daftar.length === 0 ? (
        <div className="card-base kosong"><p className="muted">Belum ada pengguna.</p></div>
      ) : (
        <div className="card-base tabel-wrap">
          <table className="grid">
            <thead>
              <tr><th>Nama</th><th>Email</th><th>Peran</th><th>Departemen</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {daftar.map((u) => (
                <tr key={u.id} className={u.aktif ? '' : 'redup'}>
                  <td><strong>{u.nama || '-'}</strong>{saya(u) && <div className="muted kecil">Akun Anda</div>}</td>
                  <td>{u.email}</td>
                  <td>{PERAN[u.peran]}</td>
                  <td>{u.departemen?.nama ?? '-'}</td>
                  <td>{u.aktif ? 'Aktif' : 'Nonaktif'}</td>
                  <td className="aksi">
                    <button className="btn btn-secondary btn-sm" onClick={() => bukaUbah(u)}>Ubah</button>
                    {!saya(u) && (
                      <button className="btn btn-secondary btn-sm" onClick={() => ubahAktif(u)}>{u.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
