import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { format } from '../util.js'

const SUMBER = { pelaksanaan: 'Jumlah pertemuan yang selesai', diisi: 'Jumlah nilai yang diisi pada tiap pertemuan' }
const KUAL = { belum: 'Belum', proses: 'Proses', tercapai: 'Tercapai' }
const statusDari = (p) => (p <= 0 ? 'belum' : p >= 100 ? 'tercapai' : 'proses')
const KOLOM = {
  status: 'Status', nilai_realisasi: 'Nilai realisasi', tanggal: 'Tanggal', tanggal_asal: 'Tanggal asal', catatan: 'Catatan',
  angka_target: 'Angka target', status_kualitatif: 'Status', persen: 'Progres (%)', nama: 'Nama', satuan: 'Satuan',
  sumber_realisasi: 'Sumber realisasi', jenis: 'Jenis', link_bukti: 'Link bukti',
}
const teks = (v) => (v === null || v === undefined || v === '' ? '(kosong)' : String(v))
const KOSONG = { jenis: 'kuantitatif', nama: '', satuan: '', angka_target: '', sumber_realisasi: 'pelaksanaan', persen: 0, catatan: '' }

function ItemRiwayat({ r, tglPert }) {
  const label = r.tabel === 'target' ? 'Target' : `Pertemuan ${tglPert[r.baris_id] ? format(tglPert[r.baris_id]) : ''}`
  const entri = Object.entries(r.perubahan).filter(([, v]) => r.aksi === 'update' || (v.ke !== null && v.ke !== ''))
  return (
    <li className="riwayat-item">
      <div className="muted kecil">{new Date(r.dibuat_pada).toLocaleString('id-ID')} · {r.oleh_email}</div>
      <div><strong>{label}</strong>{r.aksi === 'insert' ? ' dibuat' : ' diubah'}</div>
      <ul>
        {entri.map(([kol, v]) => (
          <li key={kol}>{KOLOM[kol] ?? kol}: {r.aksi === 'insert' ? teks(v.ke) : `${teks(v.dari)} → ${teks(v.ke)}`}</li>
        ))}
      </ul>
    </li>
  )
}

export default function DetailKegiatan({ id, kembali }) {
  const [memuat, setMemuat] = useState(true)
  const [keg, setKeg] = useState(null)
  const [target, setTarget] = useState(null)
  const [cap, setCap] = useState(null)
  const [riwayat, setRiwayat] = useState([])
  const [tglPert, setTglPert] = useState({})
  const [form, setForm] = useState(KOSONG)
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [simpan, setSimpan] = useState(false)

  async function muat() {
    const [k, t, c, r, p] = await Promise.all([
      supabase.from('kegiatan').select('id, nama, program_kerja(nama), departemen(nama)').eq('id', id).maybeSingle(),
      supabase.from('target').select('*').eq('kegiatan_id', id).maybeSingle(),
      supabase.from('capaian_kegiatan').select('*').eq('kegiatan_id', id).maybeSingle(),
      supabase.from('riwayat_progres').select('id, tabel, baris_id, aksi, perubahan, oleh_email, dibuat_pada')
        .eq('kegiatan_id', id).order('dibuat_pada', { ascending: false }).limit(100),
      supabase.from('pelaksanaan').select('id, tanggal_asal').eq('kegiatan_id', id),
    ])
    const e = k.error || t.error || c.error || r.error || p.error
    if (e) setGalat('Data gagal dimuat: ' + e.message)
    else {
      setKeg(k.data); setTarget(t.data); setCap(c.data); setRiwayat(r.data)
      setTglPert(Object.fromEntries(p.data.map((x) => [x.id, x.tanggal_asal])))
      if (t.data) {
        setForm({
          jenis: t.data.jenis, nama: t.data.nama, satuan: t.data.satuan ?? '', angka_target: t.data.angka_target ?? '',
          sumber_realisasi: t.data.sumber_realisasi ?? 'pelaksanaan', persen: t.data.persen ?? 0,
          catatan: t.data.catatan ?? '',
        })
      }
    }
    setMemuat(false)
  }
  useEffect(() => { muat() }, [id])

  const ubah = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function simpanTarget(e) {
    e.preventDefault()
    setGalat(''); setInfo(''); setSimpan(true)
    const kuant = form.jenis === 'kuantitatif'
    const baris = {
      jenis: form.jenis,
      nama: form.nama.trim(),
      satuan: kuant ? form.satuan.trim() : null,
      angka_target: kuant ? Number(form.angka_target) : null,
      sumber_realisasi: kuant ? form.sumber_realisasi : null,
      persen: kuant ? null : Number(form.persen),
      catatan: kuant ? null : (form.catatan.trim() || null),
    }
    const { error } = target
      ? await supabase.from('target').update(baris).eq('id', target.id)
      : await supabase.from('target').insert({ ...baris, kegiatan_id: id })
    setSimpan(false)
    if (error) { setGalat('Gagal menyimpan: ' + error.message); return }
    setInfo('Target tersimpan.')
    muat()
  }

  if (memuat) return <p className="muted">Memuat…</p>
  if (!keg) return <div><p className="galat" role="alert">{galat || 'Kegiatan tidak ditemukan.'}</p><button className="btn btn-secondary btn-sm" onClick={kembali}>Kembali</button></div>

  const kuant = form.jenis === 'kuantitatif'
  const pct = cap ? Math.round(Number(cap.capaian) * 100) : 0

  return (
    <>
      <div className="kepala-halaman">
        <div>
          <h2>{keg.nama}</h2>
          <div className="muted kecil">{keg.program_kerja?.nama} · {keg.departemen?.nama}</div>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={kembali}>← Kembali</button>
      </div>

      <section className="card-base kartu penuh">
        <h2>Capaian</h2>
        {!cap ? <p className="muted">Belum ada target. Atur target di bawah.</p> : (
          <>
            <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100"><div style={{ width: pct + '%' }} /></div>
            <p><strong>{pct}%</strong> · {cap.target_nama}</p>
            <p className="muted">
              {cap.jenis === 'kuantitatif'
                ? `Realisasi ${Number(cap.realisasi)} dari ${Number(cap.angka_target)} ${cap.satuan}`
                : `Progres ${pct}% (${KUAL[cap.status_kualitatif]})`}
            </p>
          </>
        )}
      </section>

      <form className="card-base kartu penuh" onSubmit={simpanTarget} style={{ marginTop: 16 }}>
        <h2>{target ? 'Ubah target' : 'Atur target'}</h2>
        <div className="form-row">
          <label htmlFor="tjenis">Jenis target</label>
          <select id="tjenis" value={form.jenis} onChange={ubah('jenis')}>
            <option value="kuantitatif">Kuantitatif (angka)</option>
            <option value="kualitatif">Kualitatif (status)</option>
          </select>
        </div>
        <div className="form-row">
          <label htmlFor="tnama">Nama target {kuant ? '(mis. Jumlah peserta)' : '(mis. Kualitas materi)'}</label>
          <input id="tnama" required value={form.nama} onChange={ubah('nama')} />
        </div>
        {kuant ? (
          <>
            <div className="form-row dua">
              <div>
                <label htmlFor="tangka">Angka target</label>
                <input id="tangka" type="number" min="0" step="any" required value={form.angka_target} onChange={ubah('angka_target')} />
              </div>
              <div>
                <label htmlFor="tsatuan">Satuan</label>
                <input id="tsatuan" required placeholder="orang, kali, …" value={form.satuan} onChange={ubah('satuan')} />
              </div>
            </div>
            <div className="form-row">
              <label htmlFor="tsumber">Realisasi dihitung dari</label>
              <select id="tsumber" value={form.sumber_realisasi} onChange={ubah('sumber_realisasi')}>
                {Object.entries(SUMBER).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            {form.sumber_realisasi === 'diisi' && <p className="muted kecil">Saat menandai pertemuan selesai di Kalender, Anda akan mengisi nilainya.</p>}
          </>
        ) : (
          <>
            <div className="form-row">
              <label htmlFor="tpersen">Progres: {Number(form.persen)}% ({KUAL[statusDari(Number(form.persen))]})</label>
              <div className="slider-baris">
                <input id="tpersen" type="range" min="0" max="100" step="1" value={form.persen}
                  onChange={(e) => setForm({ ...form, persen: Number(e.target.value) })} />
                <input type="number" min="0" max="100" aria-label="Progres dalam persen" value={form.persen}
                  onChange={(e) => setForm({ ...form, persen: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} />
              </div>
              <p className="muted kecil">0 = belum, 1 sampai 99 = proses, 100 = tercapai.</p>
            </div>
            <div className="form-row">
              <label htmlFor="tcat">Catatan</label>
              <textarea id="tcat" rows="2" value={form.catatan} onChange={ubah('catatan')} />
            </div>
          </>
        )}
        {galat && <p className="galat" role="alert">{galat}</p>}
        {info && <p className="info" role="status">{info}</p>}
        <button className="btn btn-primary" type="submit" disabled={simpan}>{simpan ? 'Menyimpan…' : 'Simpan target'}</button>
      </form>

      <section className="card-base kartu penuh" style={{ marginTop: 16 }}>
        <h2>Riwayat perubahan</h2>
        {riwayat.length === 0 ? <p className="muted">Belum ada perubahan tercatat.</p> : (
          <ul className="riwayat">
            {riwayat.map((r) => <ItemRiwayat key={r.id} r={r} tglPert={tglPert} />)}
          </ul>
        )}
      </section>
    </>
  )
}
