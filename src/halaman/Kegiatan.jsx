import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import DetailKegiatan from './DetailKegiatan.jsx'
import { Uang, Th, useUrut, urutkan } from '../komponen.jsx'

const JENIS = { per_tanggal: 'Per tanggal', insidental: 'Insidental (sepanjang tahun)', berulang: 'Berulang' }
const STATUS = { rencana: 'Rencana', berjalan: 'Berjalan', selesai: 'Selesai', batal: 'Batal', ditunda: 'Ditunda' }
const KUAL = { belum: 'Belum', proses: 'Proses', tercapai: 'Tercapai' }
const KOSONG = { program_id: '', nama: '', jenis_jadwal: 'per_tanggal', periode: 'tahun', tanggal_mulai: '', tanggal_selesai: '', ulang_satuan: 'pekan', ulang_interval: '1', penanggung_jawab: '' }

function ringkasJadwal(k) {
  if (k.jenis_jadwal === 'per_tanggal') return k.tanggal_mulai
  if (k.jenis_jadwal === 'insidental') return k.tanggal_mulai ? `Insidental, ${k.tanggal_mulai} s.d. ${k.tanggal_selesai}` : 'Insidental, sepanjang tahun'
  const tiap = k.ulang_interval === 1 ? `tiap ${k.ulang_satuan}` : `tiap ${k.ulang_interval} ${k.ulang_satuan}`
  return `Berulang ${tiap}, ${k.tanggal_mulai} s.d. ${k.tanggal_selesai}`
}

export default function Kegiatan() {
  const [mode, setMode] = useState('daftar') // 'daftar' | 'form' | 'detail'
  const [idDetail, setIdDetail] = useState(null)
  const [cap, setCap] = useState({})
  const [memuat, setMemuat] = useState(true)
  const [daftar, setDaftar] = useState([])
  const [program, setProgram] = useState([])
  const [dept, setDept] = useState([])
  const [filterDept, setFilterDept] = useState('')
  const [filterTahun, setFilterTahun] = useState(null)
  const [tahun, setTahun] = useState([])
  const [ang, setAng] = useState({})
  const urut = useUrut('nama')
  const [form, setForm] = useState(KOSONG)
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [simpan, setSimpan] = useState(false)

  async function muat() {
    const [k, p, d, c, t, a] = await Promise.all([
      supabase.from('kegiatan').select('id, nama, jenis_jadwal, status, penanggung_jawab, tanggal_mulai, tanggal_selesai, ulang_satuan, ulang_interval, diarsipkan, departemen_id, program_kerja(nama, tahun_kerja_id), departemen(nama)').order('dibuat_pada', { ascending: false }),
      supabase.from('program_kerja').select('id, nama, departemen(nama), tahun_kerja(tahun)').eq('diarsipkan', false).order('nama'),
      supabase.from('departemen').select('id, nama').eq('aktif', true).order('nama'),
      supabase.from('capaian_kegiatan').select('kegiatan_id, jenis, satuan, angka_target, realisasi, status_kualitatif, capaian'),
      supabase.from('tahun_kerja').select('id, tahun').eq('aktif', true).order('tahun'),
      supabase.from('anggaran_kegiatan').select('kegiatan_id, rencana_pendapatan, rencana_belanja, realisasi_pendapatan, realisasi_belanja'),
    ])
    const e = k.error || p.error || d.error || c.error || t.error || a.error
    if (e) setGalat('Data gagal dimuat: ' + e.message)
    else {
      setDaftar(k.data); setProgram(p.data); setDept(d.data)
      setCap(Object.fromEntries(c.data.map((x) => [x.kegiatan_id, x])))
      setAng(Object.fromEntries(a.data.map((x) => [x.kegiatan_id, x])))
      setTahun(t.data)
      setFilterTahun((f) => (f === null ? (t.data[t.data.length - 1]?.id ?? '') : f))
    }
    setMemuat(false)
  }
  useEffect(() => { muat() }, [])

  const ubah = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const tersaring = daftar.filter((k) => (!filterTahun || k.program_kerja?.tahun_kerja_id === filterTahun) && (!filterDept || k.departemen_id === filterDept))
  const tampil = urutkan(tersaring, urut.kolom, urut.arah, {
    nama: (k) => k.nama,
    program: (k) => k.program_kerja?.nama,
    jadwal: (k) => k.tanggal_mulai,
    pj: (k) => k.penanggung_jawab,
    capaian: (k) => { const v = cap[k.id]?.capaian; return v === null || v === undefined ? null : Number(v) },
    pendapatan: (k) => Number(ang[k.id]?.realisasi_pendapatan ?? 0),
    belanja: (k) => Number(ang[k.id]?.realisasi_belanja ?? 0),
    status: (k) => Object.keys(STATUS).indexOf(k.status),
  })
  const bukaForm = () => { setGalat(''); setInfo(''); setMode('form') }

  async function tambah(e) {
    e.preventDefault()
    setGalat(''); setInfo(''); setSimpan(true)
    const baris = {
      program_id: form.program_id,
      nama: form.nama.trim(),
      jenis_jadwal: form.jenis_jadwal,
      penanggung_jawab: form.penanggung_jawab.trim() || null,
    }
    if (form.jenis_jadwal !== 'insidental') baris.tanggal_mulai = form.tanggal_mulai
    if (form.jenis_jadwal === 'insidental' && form.periode === 'rentang') {
      baris.tanggal_mulai = form.tanggal_mulai
      baris.tanggal_selesai = form.tanggal_selesai
    }
    if (form.jenis_jadwal === 'berulang') {
      baris.ulang_satuan = form.ulang_satuan
      baris.ulang_interval = Number(form.ulang_interval)
      baris.tanggal_selesai = form.tanggal_selesai || null
    }
    const { data, error } = await supabase.from('kegiatan').insert(baris).select('id').single()
    if (error) { setSimpan(false); setGalat('Gagal menyimpan: ' + error.message); return }
    const { count } = await supabase.from('pelaksanaan').select('id', { count: 'exact', head: true }).eq('kegiatan_id', data.id)
    setSimpan(false)
    setInfo(form.jenis_jadwal === 'insidental'
      ? 'Kegiatan tersimpan. Tambahkan pertemuannya lewat menu Kalender saat kegiatan terjadi.'
      : `Kegiatan tersimpan, ${count ?? 0} pertemuan dibuat.`)
    setForm({ ...KOSONG, program_id: form.program_id })
    setMode('daftar')
    muat()
  }

  async function ubahStatus(id, status) {
    setGalat(''); setInfo('')
    const { error } = await supabase.from('kegiatan').update({ status }).eq('id', id)
    if (error) setGalat('Gagal mengubah: ' + error.message); else muat()
  }
  async function arsip(k) {
    setGalat(''); setInfo('')
    const { error } = await supabase.from('kegiatan').update({ diarsipkan: !k.diarsipkan }).eq('id', k.id)
    if (error) setGalat('Gagal mengubah: ' + error.message); else muat()
  }

  const j = form.jenis_jadwal

  const bukaDetail = (id) => { setIdDetail(id); setMode('detail') }
  if (mode === 'detail') return <DetailKegiatan id={idDetail} kembali={() => { setMode('daftar'); muat() }} />

  if (mode === 'form') {
    return (
      <form className="card-base kartu" onSubmit={tambah}>
        <div className="kepala-halaman">
          <h2>Tambah kegiatan</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMode('daftar')}>Batal</button>
        </div>
        {program.length === 0 && (
          <p className="galat" role="alert">Belum ada program kerja aktif. Buat program dulu di menu Program.</p>
        )}
        <div className="form-row">
          <label htmlFor="kprog">Program kerja</label>
          <select id="kprog" required value={form.program_id} onChange={ubah('program_id')}>
            <option value="">Pilih program</option>
            {program.map((p) => <option key={p.id} value={p.id}>{p.nama} ({p.departemen?.nama}, {p.tahun_kerja?.tahun})</option>)}
          </select>
        </div>
        <div className="form-row">
          <label htmlFor="knama">Nama kegiatan</label>
          <input id="knama" required value={form.nama} onChange={ubah('nama')} />
        </div>
        <div className="form-row">
          <label htmlFor="kjenis">Jenis jadwal</label>
          <select id="kjenis" value={j} onChange={ubah('jenis_jadwal')}>
            {Object.entries(JENIS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {j === 'insidental' && (
          <>
            <div className="form-row">
              <label htmlFor="kperiode">Periode</label>
              <select id="kperiode" value={form.periode} onChange={ubah('periode')}>
                <option value="tahun">Sepanjang tahun</option>
                <option value="rentang">Rentang tanggal tertentu</option>
              </select>
            </div>
            {form.periode === 'rentang' && (
              <div className="form-row dua">
                <div>
                  <label htmlFor="kimulai">Dari tanggal</label>
                  <input id="kimulai" type="date" required value={form.tanggal_mulai} onChange={ubah('tanggal_mulai')} />
                </div>
                <div>
                  <label htmlFor="kiselesai">Sampai tanggal</label>
                  <input id="kiselesai" type="date" required min={form.tanggal_mulai || undefined} value={form.tanggal_selesai} onChange={ubah('tanggal_selesai')} />
                </div>
              </div>
            )}
          </>
        )}
        {j !== 'insidental' && (
          <div className="form-row">
            <label htmlFor="kmulai">{j === 'berulang' ? 'Pertemuan pertama' : 'Tanggal'}</label>
            <input id="kmulai" type="date" required value={form.tanggal_mulai} onChange={ubah('tanggal_mulai')} />
          </div>
        )}
        {j === 'berulang' && (
          <>
            <div className="form-row dua">
              <div>
                <label htmlFor="kint">Diulang tiap</label>
                <input id="kint" type="number" min="1" required value={form.ulang_interval} onChange={ubah('ulang_interval')} />
              </div>
              <div>
                <label htmlFor="ksat">Satuan</label>
                <select id="ksat" value={form.ulang_satuan} onChange={ubah('ulang_satuan')}>
                  <option value="pekan">pekan</option>
                  <option value="bulan">bulan</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <label htmlFor="kselesai">Berakhir (kosongkan = akhir tahun kerja)</label>
              <input id="kselesai" type="date" value={form.tanggal_selesai} onChange={ubah('tanggal_selesai')} />
            </div>
          </>
        )}
        <div className="form-row">
          <label htmlFor="kpj">Penanggung jawab (nama)</label>
          <input id="kpj" value={form.penanggung_jawab} onChange={ubah('penanggung_jawab')} />
        </div>
        {galat && <p className="galat" role="alert">{galat}</p>}
        <button className="btn btn-primary" type="submit" disabled={simpan}>{simpan ? 'Menyimpan…' : 'Simpan kegiatan'}</button>
      </form>
    )
  }

  return (
    <>
      <div className="kepala-halaman">
        <h2>Daftar kegiatan</h2>
        <button className="btn btn-primary btn-sm" onClick={bukaForm}>+ Tambah kegiatan</button>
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
          <span className="muted kecil">{tampil.length} dari {daftar.length} kegiatan</span>
        </div>
      )}
      {memuat ? <p className="muted">Memuat…</p> : daftar.length === 0 ? (
        <div className="card-base kosong">
          <p className="muted">Belum ada kegiatan. Klik “Tambah kegiatan” untuk memulai.</p>
        </div>
      ) : tampil.length === 0 ? (
        <div className="card-base kosong">
          <p className="muted">Tidak ada kegiatan untuk filter yang dipilih.</p>
        </div>
      ) : (
        <div className="card-base tabel-wrap">
          <table className="grid">
            <thead>
              <tr>
                <Th id="nama" urut={urut}>Kegiatan</Th>
                <Th id="program" urut={urut}>Program</Th>
                <Th id="jadwal" urut={urut}>Jadwal</Th>
                <Th id="pj" urut={urut}>Penanggung jawab</Th>
                <Th id="capaian" urut={urut}>Capaian</Th>
                <Th id="pendapatan" urut={urut} kelas="angka">Pendapatan</Th>
                <Th id="belanja" urut={urut} kelas="angka">Belanja</Th>
                <Th id="status" urut={urut}>Status</Th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((k) => (
                <tr key={k.id} className={k.diarsipkan ? 'redup' : ''}>
                  <td><button type="button" className="tautan" onClick={() => bukaDetail(k.id)}>{k.nama}</button>{k.diarsipkan && <div className="muted kecil">Diarsipkan</div>}</td>
                  <td>{k.program_kerja?.nama}<div className="muted kecil">{k.departemen?.nama}</div></td>
                  <td>{ringkasJadwal(k)}</td>
                  <td>{k.penanggung_jawab || '-'}</td>
                  <td>
                    {cap[k.id] ? (
                      <>
                        <strong>{Math.round(Number(cap[k.id].capaian) * 100)}%</strong>
                        <div className="muted kecil">
                          {cap[k.id].jenis === 'kuantitatif'
                            ? `${Number(cap[k.id].realisasi)} dari ${Number(cap[k.id].angka_target)} ${cap[k.id].satuan}`
                            : KUAL[cap[k.id].status_kualitatif]}
                        </div>
                      </>
                    ) : <button type="button" className="tautan" onClick={() => bukaDetail(k.id)}>Atur target</button>}
                  </td>
                  <td className="angka"><Uang rencana={ang[k.id]?.rencana_pendapatan} realisasi={ang[k.id]?.realisasi_pendapatan} /></td>
                  <td className="angka"><Uang rencana={ang[k.id]?.rencana_belanja} realisasi={ang[k.id]?.realisasi_belanja} /></td>
                  <td>
                    <select className="pilih-status" aria-label={'Status ' + k.nama} value={k.status} onChange={(e) => ubahStatus(k.id, e.target.value)}>
                      {Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </td>
                  <td><button className="btn btn-secondary btn-sm" onClick={() => arsip(k)}>{k.diarsipkan ? 'Aktifkan' : 'Arsipkan'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
