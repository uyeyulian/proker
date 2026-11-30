import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'

export default function Departemen() {
  const [mode, setMode] = useState('daftar') // 'daftar' | 'form'
  const [edit, setEdit] = useState(null)
  const [memuat, setMemuat] = useState(true)
  const [daftar, setDaftar] = useState([])
  const [nama, setNama] = useState('')
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [simpan, setSimpan] = useState(false)

  async function muat() {
    const { data, error } = await supabase.from('departemen').select('id, nama, aktif').order('nama')
    if (error) setGalat('Data gagal dimuat: ' + error.message); else setDaftar(data)
    setMemuat(false)
  }
  useEffect(() => { muat() }, [])

  function buka(d) {
    setGalat(''); setInfo(''); setEdit(d); setNama(d ? d.nama : ''); setMode('form')
  }

  async function kirim(e) {
    e.preventDefault()
    setGalat(''); setInfo(''); setSimpan(true)
    const n = nama.trim()
    const { error } = edit
      ? await supabase.from('departemen').update({ nama: n }).eq('id', edit.id)
      : await supabase.from('departemen').insert({ nama: n })
    setSimpan(false)
    if (error) {
      setGalat(error.code === '23505' ? 'Nama departemen ini sudah ada.' : 'Gagal menyimpan: ' + error.message)
      return
    }
    setInfo(edit ? 'Perubahan tersimpan.' : 'Departemen ditambahkan.')
    setMode('daftar')
    muat()
  }

  async function ubahAktif(d) {
    setGalat(''); setInfo('')
    const { error } = await supabase.from('departemen').update({ aktif: !d.aktif }).eq('id', d.id)
    if (error) setGalat('Gagal mengubah: ' + error.message); else muat()
  }

  if (mode === 'form') {
    return (
      <form className="card-base kartu" onSubmit={kirim}>
        <div className="kepala-halaman">
          <h2>{edit ? 'Ubah departemen' : 'Tambah departemen'}</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMode('daftar')}>Batal</button>
        </div>
        <div className="form-row">
          <label htmlFor="dnama">Nama departemen</label>
          <input id="dnama" required value={nama} onChange={(e) => setNama(e.target.value)} />
        </div>
        {galat && <p className="galat" role="alert">{galat}</p>}
        <button className="btn btn-primary" type="submit" disabled={simpan}>{simpan ? 'Menyimpan…' : 'Simpan'}</button>
      </form>
    )
  }

  return (
    <>
      <div className="kepala-halaman">
        <h2>Daftar departemen</h2>
        <button className="btn btn-primary btn-sm" onClick={() => buka(null)}>+ Tambah departemen</button>
      </div>
      {info && <p className="info" role="status">{info}</p>}
      {galat && <p className="galat" role="alert">{galat}</p>}
      <p className="muted kecil">Departemen tidak dihapus, hanya dinonaktifkan. Departemen nonaktif tidak muncul di pilihan form baru, tetapi datanya tetap tersimpan.</p>
      {memuat ? <p className="muted">Memuat…</p> : daftar.length === 0 ? (
        <div className="card-base kosong"><p className="muted">Belum ada departemen. Klik “Tambah departemen” untuk memulai.</p></div>
      ) : (
        <div className="card-base tabel-wrap">
          <table className="grid">
            <thead><tr><th>Departemen</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {daftar.map((d) => (
                <tr key={d.id} className={d.aktif ? '' : 'redup'}>
                  <td><strong>{d.nama}</strong></td>
                  <td>{d.aktif ? 'Aktif' : 'Nonaktif'}</td>
                  <td className="aksi">
                    <button className="btn btn-secondary btn-sm" onClick={() => buka(d)}>Ubah nama</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => ubahAktif(d)}>{d.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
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
