import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { rupiah } from '../util.js'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const LABEL = { direncanakan: 'Direncanakan', selesai: 'Selesai', dibatalkan: 'Dibatalkan' }
const pad = (n) => String(n).padStart(2, '0')
const tgl = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`
const format = (s) => { const [y, m, d] = s.split('-'); return `${Number(d)} ${BULAN[Number(m) - 1]} ${y}` }

export default function Kalender() {
  const now = new Date()
  const hariIni = tgl(now.getFullYear(), now.getMonth(), now.getDate())
  const [tahun, setTahun] = useState(now.getFullYear())
  const [bulan, setBulan] = useState(now.getMonth())
  const [data, setData] = useState([])
  const [pilih, setPilih] = useState(hariIni)
  const [insid, setInsid] = useState([])
  const [tambahId, setTambahId] = useState('')
  const [pindah, setPindah] = useState({})
  const [nilai, setNilai] = useState({})
  const [bukaAng, setBukaAng] = useState(null)
  const [trx, setTrx] = useState({ jenis: 'belanja', jumlah: '', keterangan: '' })
  const [galat, setGalat] = useState('')

  async function muat() {
    const akhir = new Date(tahun, bulan + 1, 0).getDate()
    const { data: d, error } = await supabase
      .from('pelaksanaan')
      .select('id, tanggal, tanggal_asal, status, nilai_realisasi, kegiatan(nama, penanggung_jawab, program_kerja(nama), target(jenis, sumber_realisasi, satuan)), transaksi_anggaran(id, jenis, jumlah, keterangan, dibatalkan)')
      .gte('tanggal', tgl(tahun, bulan, 1)).lte('tanggal', tgl(tahun, bulan, akhir)).order('tanggal')
    if (error) setGalat('Jadwal gagal dimuat: ' + error.message); else setData(d)
  }
  useEffect(() => { muat() }, [tahun, bulan])
  useEffect(() => {
    supabase.from('kegiatan').select('id, nama, tanggal_mulai, tanggal_selesai').eq('jenis_jadwal', 'insidental').eq('diarsipkan', false).order('nama')
      .then(({ data: d }) => setInsid(d || []))
  }, [])

  function geser(n) {
    const t = new Date(tahun, bulan + n, 1)
    setTahun(t.getFullYear()); setBulan(t.getMonth()); setPilih(tgl(t.getFullYear(), t.getMonth(), 1))
  }

  const kosongAwal = (new Date(tahun, bulan, 1).getDay() + 6) % 7
  const jumlahHari = new Date(tahun, bulan + 1, 0).getDate()
  const sel = [...Array(kosongAwal).fill(null), ...Array.from({ length: jumlahHari }, (_, i) => i + 1)]
  const hitung = {}
  data.forEach((p) => { if (p.status !== 'dibatalkan') hitung[p.tanggal] = (hitung[p.tanggal] || 0) + 1 })
  const hariIniList = data.filter((p) => p.tanggal === pilih)
  const insidAktif = insid.filter((k) => !k.tanggal_mulai || (pilih >= k.tanggal_mulai && pilih <= k.tanggal_selesai))

  async function catatTransaksi(pid) {
    setGalat('')
    const { error } = await supabase.from('transaksi_anggaran').insert({
      pelaksanaan_id: pid, jenis: trx.jenis, jumlah: Number(trx.jumlah), keterangan: trx.keterangan.trim() || null,
    })
    if (error) setGalat('Gagal mencatat transaksi: ' + error.message)
    else { setTrx({ ...trx, jumlah: '', keterangan: '' }); muat() }
  }
  async function ubah(id, patch) {
    setGalat('')
    const { error } = await supabase.from('pelaksanaan').update(patch).eq('id', id)
    if (error) setGalat('Gagal mengubah: ' + error.message); else muat()
  }
  async function tambahInsidental() {
    setGalat('')
    const { error } = await supabase.from('pelaksanaan').insert({ kegiatan_id: tambahId, tanggal_asal: pilih, tanggal: pilih })
    if (error) setGalat('Gagal menambah: ' + error.message); else { setTambahId(''); muat() }
  }

  return (
    <>
      <section className="card-base kartu lebar">
        <div className="kal-kepala">
          <button className="btn btn-secondary btn-sm" onClick={() => geser(-1)} aria-label="Bulan sebelumnya">‹</button>
          <h2>{BULAN[bulan]} {tahun}</h2>
          <button className="btn btn-secondary btn-sm" onClick={() => geser(1)} aria-label="Bulan berikutnya">›</button>
        </div>
        <div className="kal-grid" role="grid">
          {HARI.map((h) => <div key={h} className="kal-hari">{h}</div>)}
          {sel.map((d, i) => d === null ? <div key={'k' + i} /> : (
            <button key={d} type="button"
              className={'kal-sel' + (tgl(tahun, bulan, d) === pilih ? ' pilih' : '') + (tgl(tahun, bulan, d) === hariIni ? ' hari-ini' : '')}
              onClick={() => setPilih(tgl(tahun, bulan, d))}>
              <span>{d}</span>
              {hitung[tgl(tahun, bulan, d)] > 0 && <span className="titik">{hitung[tgl(tahun, bulan, d)]}</span>}
            </button>
          ))}
        </div>
      </section>

      <section className="daftar">
        <h2>{format(pilih)}</h2>
        {galat && <p className="galat" role="alert">{galat}</p>}
        {hariIniList.length === 0 && <p className="muted">Tidak ada pertemuan pada tanggal ini.</p>}
        {hariIniList.map((p) => {
          const tg = [].concat(p.kegiatan?.target ?? [])[0]
          const butuhNilai = tg?.sumber_realisasi === 'diisi'
          const nilaiIni = nilai[p.id] ?? (p.nilai_realisasi ?? '')
          const trxAktif = (p.transaksi_anggaran || []).filter((x) => !x.dibatalkan)
          return (
          <div key={p.id} className={'card-base item tegak' + (p.status === 'dibatalkan' ? ' redup' : '')}>
            <div>
              <strong>{p.kegiatan?.nama}</strong> <span className={'lencana st-' + p.status}>{LABEL[p.status]}</span>
              <div className="muted">{p.kegiatan?.program_kerja?.nama}{p.kegiatan?.penanggung_jawab ? ` · PJ: ${p.kegiatan.penanggung_jawab}` : ''}</div>
              {p.tanggal !== p.tanggal_asal && <div className="muted">Dipindah dari {format(p.tanggal_asal)}</div>}
            </div>
            <div className="aksi">
              {butuhNilai && (
                <input type="number" min="0" step="any" aria-label={'Nilai ' + tg.satuan} placeholder={tg.satuan}
                  value={nilaiIni} onChange={(e) => setNilai({ ...nilai, [p.id]: e.target.value })} />
              )}
              {p.status !== 'selesai' && (
                <button className="btn btn-primary btn-sm" disabled={butuhNilai && nilaiIni === ''}
                  onClick={() => ubah(p.id, butuhNilai ? { status: 'selesai', nilai_realisasi: Number(nilaiIni) } : { status: 'selesai' })}>Tandai selesai</button>
              )}
              {p.status === 'selesai' && butuhNilai && (
                <button className="btn btn-secondary btn-sm" disabled={nilaiIni === ''}
                  onClick={() => ubah(p.id, { nilai_realisasi: Number(nilaiIni) })}>Simpan nilai</button>
              )}
              {p.status !== 'dibatalkan' && <button className="btn btn-secondary btn-sm" onClick={() => ubah(p.id, { status: 'dibatalkan' })}>Batalkan</button>}
              {p.status !== 'direncanakan' && <button className="btn btn-secondary btn-sm" onClick={() => ubah(p.id, { status: 'direncanakan' })}>Buka kembali</button>}
              <input type="date" aria-label="Tanggal baru" value={pindah[p.id] || ''} onChange={(e) => setPindah({ ...pindah, [p.id]: e.target.value })} />
              <button className="btn btn-secondary btn-sm" disabled={!pindah[p.id]} onClick={() => ubah(p.id, { tanggal: pindah[p.id] })}>Pindah</button>
              <button className="btn btn-secondary btn-sm" onClick={() => setBukaAng(bukaAng === p.id ? null : p.id)}>Anggaran</button>
            </div>
            {trxAktif.length > 0 && (
              <ul className="trx-daftar">
                {trxAktif.map((x) => (
                  <li key={x.id}>{x.jenis === 'pendapatan' ? 'Pendapatan' : 'Belanja'} {rupiah(x.jumlah)}{x.keterangan ? ` · ${x.keterangan}` : ''}</li>
                ))}
              </ul>
            )}
            {bukaAng === p.id && (
              <div className="aksi trx-form">
                <select aria-label="Jenis transaksi" value={trx.jenis} onChange={(e) => setTrx({ ...trx, jenis: e.target.value })}>
                  <option value="belanja">Belanja</option>
                  <option value="pendapatan">Pendapatan</option>
                </select>
                <input type="number" min="1" step="1" placeholder="Jumlah (Rp)" aria-label="Jumlah dalam rupiah"
                  value={trx.jumlah} onChange={(e) => setTrx({ ...trx, jumlah: e.target.value })} />
                <input type="text" placeholder="Keterangan" aria-label="Keterangan"
                  value={trx.keterangan} onChange={(e) => setTrx({ ...trx, keterangan: e.target.value })} />
                <button className="btn btn-primary btn-sm" disabled={!(Number(trx.jumlah) > 0)} onClick={() => catatTransaksi(p.id)}>Simpan transaksi</button>
              </div>
            )}
          </div>
          )
        })}
        {insid.length > 0 && insidAktif.length === 0 && <p className="muted kecil">Tidak ada kegiatan insidental yang berlaku pada tanggal ini.</p>}
        {insidAktif.length > 0 && (
          <div className="card-base item">
            <div className="aksi">
              <select aria-label="Kegiatan insidental" value={tambahId} onChange={(e) => setTambahId(e.target.value)}>
                <option value="">Tambah kegiatan insidental di tanggal ini</option>
                {insidAktif.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
              <button className="btn btn-primary btn-sm" disabled={!insidAktif.some((k) => k.id === tambahId)} onClick={tambahInsidental}>Tambah</button>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
