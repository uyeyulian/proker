import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'

export default function TahunKerja() {
  const [mode, setMode] = useState('daftar') // 'daftar' | 'form'
  const [memuat, setMemuat] = useState(true)
  const [daftar, setDaftar] = useState([])
  const [tahun, setTahun] = useState(String(new Date().getFullYear() + 1))
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [simpan, setSimpan] = useState(false)

  async function muat() {
    const { data, error } = await supabase.from('tahun_kerja').select('id, tahun, aktif').order('tahun', { ascending: false })
    if (error) setGalat('Data gagal dimuat: ' + error.message); else setDaftar(data)
    setMemuat(false)
  }
  useEffect(() => { muat() }, [])

  async function kirim(e) {
    e.preventDefault()
    setGalat(''); setInfo(''); setSimpan(true)
    const { error } = await supabase.from('tahun_kerja').insert({ tahun: Number(tahun) })
    setSimpan(false)
    if (error) {
      setGalat(error.code === '23505' ? 'Tahun kerja ini sudah ada.' : 'Gagal menyimpan: ' + error.message)
      return
    }
    setInfo('Tahun kerja ditambahkan.')
    setMode('daftar')
    muat()
  }

  async function ubahAktif(t) {
    setGalat(''); setInfo('')
    const { error } = await supabase.from('tahun_kerja').update({ aktif: !t.aktif }).eq('id', t.id)
    if (error) setGalat('Gagal mengubah: ' + error.message); else muat()
  }

  if (mode === 'form') {
    return (
      <form className="card-base kartu" onSubmit={kirim}>
        <div className="kepala-halaman">
          <h2>Tambah tahun kerja</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMode('daftar')}>Batal</button>
        </div>
        <div className="form-row">
          <label htmlFor="thn">Tahun</label>
          <input id="thn" type="number" min="2000" max="2100" step="1" required value={tahun} onChange={(e) => setTahun(e.target.value)} />
        </div>
        {galat && <p className="galat" role="alert">{galat}</p>}
        <button className="btn btn-primary" type="submit" disabled={simpan}>{simpan ? 'Menyimpan…' : 'Simpan'}</button>
      </form>
    )
  }

  return (
    <>
      <div className="kepala-halaman">
        <h2>Daftar tahun kerja</h2>
        <button className="btn btn-primary btn-sm" onClick={() => { setGalat(''); setInfo(''); setMode('form') }}>+ Tambah tahun kerja</button>
      </div>
      {info && <p className="info" role="status">{info}</p>}
      {galat && <p className="galat" role="alert">{galat}</p>}
      <p className="muted kecil">Tahun kerja tidak dihapus, hanya dinonaktifkan. Tahun nonaktif tidak muncul di filter dan form baru, tetapi datanya tetap tersimpan. Angka tahun tidak bisa diubah setelah dibuat.</p>
      {memuat ? <p className="muted">Memuat…</p> : daftar.length === 0 ? (
        <div className="card-base kosong"><p className="muted">Belum ada tahun kerja. Klik “Tambah tahun kerja” untuk memulai.</p></div>
      ) : (
        <div className="card-base tabel-wrap">
          <table className="grid">
            <thead><tr><th>Tahun kerja</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {daftar.map((t) => (
                <tr key={t.id} className={t.aktif ? '' : 'redup'}>
                  <td><strong>{t.tahun}</strong></td>
                  <td>{t.aktif ? 'Aktif' : 'Nonaktif'}</td>
                  <td className="aksi">
                    <button className="btn btn-secondary btn-sm" onClick={() => ubahAktif(t)}>{t.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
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
