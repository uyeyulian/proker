import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { format, rupiah } from '../util.js'

const SUMBER = { pelaksanaan: 'Jumlah pertemuan yang selesai', diisi: 'Jumlah nilai yang diisi pada tiap pertemuan' }
const KUAL = { belum: 'Belum', proses: 'Proses', tercapai: 'Tercapai' }
const statusDari = (p) => (p <= 0 ? 'belum' : p >= 100 ? 'tercapai' : 'proses')
const JENIS_TRX = { pendapatan: 'Pendapatan', belanja: 'Belanja' }
const KOLOM = {
  status: 'Status', nilai_realisasi: 'Nilai realisasi', tanggal: 'Tanggal', tanggal_asal: 'Tanggal asal', catatan: 'Catatan',
  angka_target: 'Angka target', status_kualitatif: 'Status', persen: 'Progres (%)', nama: 'Nama', satuan: 'Satuan',
  sumber_realisasi: 'Sumber realisasi', jenis: 'Jenis', link_bukti: 'Link bukti',
  rencana_pendapatan: 'Rencana pendapatan', rencana_belanja: 'Rencana belanja',
  jumlah: 'Jumlah', keterangan: 'Keterangan', dibatalkan: 'Dibatalkan',
}
const KOLOM_RUPIAH = ['jumlah', 'rencana_pendapatan', 'rencana_belanja']
const nilaiTeks = (kol, v) => {
  if (v === null || v === undefined || v === '') return '(kosong)'
  if (KOLOM_RUPIAH.includes(kol)) return rupiah(v)
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak'
  return String(v)
}
const persenDari = (rencana, realisasi) => (Number(rencana) > 0 ? Math.round((Number(realisasi) / Number(rencana)) * 100) + '%' : '-')
const KOSONG = { jenis: 'kuantitatif', nama: '', satuan: '', angka_target: '', sumber_realisasi: 'pelaksanaan', persen: 0, catatan: '' }

function ItemRiwayat({ r, tglPert, trxPert }) {
  let label
  if (r.tabel === 'target') label = 'Target'
  else if (r.tabel === 'anggaran_rencana') label = 'Rencana anggaran'
  else {
    const trx = r.tabel === 'transaksi_anggaran'
    const pid = trx ? trxPert[r.baris_id] : r.baris_id
    label = (trx ? 'Transaksi anggaran, pertemuan' : 'Pertemuan') + (tglPert[pid] ? ' ' + format(tglPert[pid]) : '')
  }
  const entri = Object.entries(r.perubahan).filter(([kol, v]) =>
    r.aksi === 'update' || (v.ke !== null && v.ke !== '' && kol !== 'pelaksanaan_id' && !(kol === 'dibatalkan' && v.ke === false)))
  return (
    <li className="riwayat-item">
      <div className="muted kecil">{new Date(r.dibuat_pada).toLocaleString('id-ID')} · {r.oleh_email}</div>
      <div><strong>{label}</strong>{r.aksi === 'insert' ? ' dibuat' : ' diubah'}</div>
      <ul>
        {entri.map(([kol, v]) => (
          <li key={kol}>{KOLOM[kol] ?? kol}: {r.aksi === 'insert' ? nilaiTeks(kol, v.ke) : `${nilaiTeks(kol, v.dari)} → ${nilaiTeks(kol, v.ke)}`}</li>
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
  const [tglNow, setTglNow] = useState({})
  const [trxPert, setTrxPert] = useState({})
  const [form, setForm] = useState(KOSONG)
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [simpan, setSimpan] = useState(false)
  // anggaran
  const [rencana, setRencana] = useState(null)
  const [ang, setAng] = useState(null)
  const [trans, setTrans] = useState([])
  const [ren, setRen] = useState({ pend: '0', bel: '0' })
  const [galatA, setGalatA] = useState('')
  const [infoA, setInfoA] = useState('')
  const [simpanA, setSimpanA] = useState(false)
  const [editId, setEditId] = useState(null)
  const [eJumlah, setEJumlah] = useState('')
  const [eKet, setEKet] = useState('')

  async function muat() {
    const [k, t, c, r, p, rc, ak, tr] = await Promise.all([
      supabase.from('kegiatan').select('id, nama, program_kerja(nama), departemen(nama)').eq('id', id).maybeSingle(),
      supabase.from('target').select('*').eq('kegiatan_id', id).maybeSingle(),
      supabase.from('capaian_kegiatan').select('*').eq('kegiatan_id', id).maybeSingle(),
      supabase.from('riwayat_progres').select('id, tabel, baris_id, aksi, perubahan, oleh_email, dibuat_pada')
        .eq('kegiatan_id', id).order('dibuat_pada', { ascending: false }).limit(100),
      supabase.from('pelaksanaan').select('id, tanggal_asal, tanggal').eq('kegiatan_id', id),
      supabase.from('anggaran_rencana').select('id, rencana_pendapatan, rencana_belanja').eq('kegiatan_id', id).maybeSingle(),
      supabase.from('anggaran_kegiatan').select('*').eq('kegiatan_id', id).maybeSingle(),
      supabase.from('transaksi_anggaran').select('id, pelaksanaan_id, jenis, jumlah, keterangan, dibatalkan')
        .eq('kegiatan_id', id).order('dibuat_pada', { ascending: false }),
    ])
    const e = k.error || t.error || c.error || r.error || p.error || rc.error || ak.error || tr.error
    if (e) setGalat('Data gagal dimuat: ' + e.message)
    else {
      setKeg(k.data); setTarget(t.data); setCap(c.data); setRiwayat(r.data)
      setTglPert(Object.fromEntries(p.data.map((x) => [x.id, x.tanggal_asal])))
      setTglNow(Object.fromEntries(p.data.map((x) => [x.id, x.tanggal])))
      setRencana(rc.data); setAng(ak.data); setTrans(tr.data)
      setTrxPert(Object.fromEntries(tr.data.map((x) => [x.id, x.pelaksanaan_id])))
      setRen({ pend: String(rc.data?.rencana_pendapatan ?? 0), bel: String(rc.data?.rencana_belanja ?? 0) })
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

  async function simpanRencana(e) {
    e.preventDefault()
    setGalatA(''); setInfoA(''); setSimpanA(true)
    const baris = { rencana_pendapatan: Number(ren.pend || 0), rencana_belanja: Number(ren.bel || 0) }
    const { error } = rencana
      ? await supabase.from('anggaran_rencana').update(baris).eq('id', rencana.id)
      : await supabase.from('anggaran_rencana').insert({ ...baris, kegiatan_id: id })
    setSimpanA(false)
    if (error) { setGalatA('Gagal menyimpan: ' + error.message); return }
    setInfoA('Rencana anggaran tersimpan.')
    muat()
  }

  async function ubahTrx(x, patch) {
    setGalatA(''); setInfoA('')
    const { error } = await supabase.from('transaksi_anggaran').update(patch).eq('id', x.id)
    if (error) setGalatA('Gagal mengubah: ' + error.message)
    else { setEditId(null); muat() }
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

      <form className="card-base kartu penuh" onSubmit={simpanRencana} style={{ marginTop: 16 }}>
        <h2>Anggaran</h2>
        <div className="tabel-wrap">
          <table className="grid">
            <thead><tr><th></th><th className="angka">Rencana</th><th className="angka">Realisasi</th><th className="angka">Capaian</th></tr></thead>
            <tbody>
              <tr>
                <td>Pendapatan</td>
                <td className="angka">{rupiah(ang?.rencana_pendapatan)}</td>
                <td className="angka">{rupiah(ang?.realisasi_pendapatan)}</td>
                <td className="angka">{persenDari(ang?.rencana_pendapatan, ang?.realisasi_pendapatan)}</td>
              </tr>
              <tr>
                <td>Belanja</td>
                <td className="angka">{rupiah(ang?.rencana_belanja)}</td>
                <td className="angka">{rupiah(ang?.realisasi_belanja)}</td>
                <td className="angka">{persenDari(ang?.rencana_belanja, ang?.realisasi_belanja)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="form-row dua">
          <div>
            <label htmlFor="rpend">Rencana pendapatan (Rp)</label>
            <input id="rpend" type="number" min="0" step="1" required value={ren.pend} onChange={(e) => setRen({ ...ren, pend: e.target.value })} />
          </div>
          <div>
            <label htmlFor="rbel">Rencana belanja (Rp)</label>
            <input id="rbel" type="number" min="0" step="1" required value={ren.bel} onChange={(e) => setRen({ ...ren, bel: e.target.value })} />
          </div>
        </div>
        {galatA && <p className="galat" role="alert">{galatA}</p>}
        {infoA && <p className="info" role="status">{infoA}</p>}
        <button className="btn btn-primary" type="submit" disabled={simpanA}>{simpanA ? 'Menyimpan…' : 'Simpan rencana anggaran'}</button>
      </form>

      <section className="card-base kartu penuh" style={{ marginTop: 16 }}>
        <h2>Transaksi realisasi</h2>
        <p className="muted kecil">Transaksi baru dicatat di menu Kalender, lewat tombol Anggaran pada pertemuan. Di sini Anda bisa memperbaiki atau membatalkannya. Transaksi yang dibatalkan tidak dihitung.</p>
        {trans.length === 0 ? <p className="muted">Belum ada transaksi.</p> : (
          <div className="tabel-wrap">
            <table className="grid">
              <thead><tr><th>Pertemuan</th><th>Jenis</th><th className="angka">Jumlah</th><th>Keterangan</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {trans.map((x) => (
                  <tr key={x.id} className={x.dibatalkan ? 'redup' : ''}>
                    <td>{tglNow[x.pelaksanaan_id] ? format(tglNow[x.pelaksanaan_id]) : '-'}</td>
                    <td>{JENIS_TRX[x.jenis]}</td>
                    {editId === x.id ? (
                      <>
                        <td className="angka"><input className="pilih-status" type="number" min="1" step="1" aria-label="Jumlah" value={eJumlah} onChange={(e) => setEJumlah(e.target.value)} /></td>
                        <td><input className="pilih-status" type="text" aria-label="Keterangan" value={eKet} onChange={(e) => setEKet(e.target.value)} /></td>
                        <td>{x.dibatalkan ? 'Dibatalkan' : 'Aktif'}</td>
                        <td className="aksi">
                          <button type="button" className="btn btn-primary btn-sm" disabled={!(Number(eJumlah) > 0)} onClick={() => ubahTrx(x, { jumlah: Number(eJumlah), keterangan: eKet.trim() || null })}>Simpan</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditId(null)}>Batal</button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="angka">{rupiah(x.jumlah)}</td>
                        <td>{x.keterangan || '-'}</td>
                        <td>{x.dibatalkan ? 'Dibatalkan' : 'Aktif'}</td>
                        <td className="aksi">
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditId(x.id); setEJumlah(String(x.jumlah)); setEKet(x.keterangan ?? '') }}>Ubah</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => ubahTrx(x, { dibatalkan: !x.dibatalkan })}>{x.dibatalkan ? 'Aktifkan' : 'Batalkan'}</button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card-base kartu penuh" style={{ marginTop: 16 }}>
        <h2>Riwayat perubahan</h2>
        {riwayat.length === 0 ? <p className="muted">Belum ada perubahan tercatat.</p> : (
          <ul className="riwayat">
            {riwayat.map((r) => <ItemRiwayat key={r.id} r={r} tglPert={tglPert} trxPert={trxPert} />)}
          </ul>
        )}
      </section>
    </>
  )
}
