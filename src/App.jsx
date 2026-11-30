import { useEffect, useState } from 'react'
import { supabase, terhubung } from './supabase.js'
import Program from './halaman/Program.jsx'
import Kegiatan from './halaman/Kegiatan.jsx'
import Kalender from './halaman/Kalender.jsx'
import Dashboard from './halaman/Dashboard.jsx'
import Pengguna from './halaman/Pengguna.jsx'
import Departemen from './halaman/Departemen.jsx'
import TahunKerja from './halaman/TahunKerja.jsx'

const NAMA_PERAN = {
  sekretariat: 'Sekretariat',
  ketua_departemen: 'Ketua departemen',
}

const svg = (isi) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{isi}</svg>
)
const Ikon = {
  beranda: svg(<><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></>),
  kalender: svg(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>),
  program: svg(<><path d="M4 5h16M4 12h16M4 19h10" /></>),
  kegiatan: svg(<><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>),
  pengguna: svg(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2.2.6 3.5 2.4 3.5 5.5" /></>),
  departemen: svg(<><path d="M4 21V5l8-3 8 3v16" /><path d="M9 21v-5h6v5M9 9h.01M15 9h.01M9 13h.01M15 13h.01" /></>),
  tahun: svg(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4M8 14h4" /></>),
  menu: svg(<><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></>),
  terang: svg(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></>),
  gelap: svg(<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />),
}

// Menu sidebar. Tambahkan item baru di sini seiring tahap berikutnya.
const MENU = [
  { id: 'beranda', label: 'Dashboard', ikon: Ikon.beranda },
  { id: 'kalender', label: 'Kalender', ikon: Ikon.kalender },
  { id: 'program', label: 'Program', ikon: Ikon.program },
  { id: 'kegiatan', label: 'Kegiatan', ikon: Ikon.kegiatan },
  { id: 'pengguna', label: 'Pengguna', ikon: Ikon.pengguna, hanyaSekretariat: true },
  { id: 'departemen', label: 'Departemen', ikon: Ikon.departemen, hanyaSekretariat: true },
  { id: 'tahun', label: 'Tahun kerja', ikon: Ikon.tahun, hanyaSekretariat: true },
]

function useTema() {
  const [tema, setTema] = useState(() => {
    try { return localStorage.getItem('tema') || 'light' } catch { return 'light' }
  })
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tema)
    try { localStorage.setItem('tema', tema) } catch { /* abaikan */ }
  }, [tema])
  return [tema, setTema]
}

function SakelarTema({ tema, setTema }) {
  const gelap = tema === 'dark'
  return (
    <div className={'theme-switch' + (gelap ? ' dark' : '')} role="group" aria-label="Tema tampilan">
      <div className="theme-switch-indicator" />
      <button type="button" className={'theme-switch-option' + (!gelap ? ' active' : '')}
        onClick={() => setTema('light')} aria-pressed={!gelap}>{Ikon.terang}<span>Terang</span></button>
      <button type="button" className={'theme-switch-option' + (gelap ? ' active' : '')}
        onClick={() => setTema('dark')} aria-pressed={gelap}>{Ikon.gelap}<span>Gelap</span></button>
    </div>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [galat, setGalat] = useState('')
  const [memuat, setMemuat] = useState(false)

  async function masuk(e) {
    e.preventDefault()
    setGalat('')
    setMemuat(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setMemuat(false)
    if (error) setGalat('Login gagal: ' + error.message)
  }

  return (
    <main className="center-wrap">
      <form className="glass-card" onSubmit={masuk}>
        <h2>Monitoring Program Kerja Dakwah</h2>
        <p className="muted">Masuk dengan akun yang didaftarkan sekretariat.</p>
        <div className="form-row">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="form-row">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {galat && <p className="galat" role="alert">{galat}</p>}
        <button className="btn btn-primary btn-block" type="submit" disabled={memuat}>
          {memuat ? 'Memeriksa…' : 'Masuk'}
        </button>
      </form>
    </main>
  )
}

function Ditolak({ email, pesan }) {
  return (
    <main className="center-wrap">
      <div className="glass-card">
        <h2>Akses belum tersedia</h2>
        <p className="muted">{pesan}</p>
        <p className="muted email">{email}</p>
        <button className="btn btn-secondary btn-block" onClick={() => supabase.auth.signOut()}>Keluar</button>
      </div>
    </main>
  )
}

function Kerangka({ profil, tema, setTema }) {
  const [ciut, setCiut] = useState(() => window.innerWidth < 720)
  const [halaman, setHalaman] = useState('beranda')
  const judul = MENU.find((m) => m.id === halaman)?.label
  const menu = MENU.filter((m) => !m.hanyaSekretariat || profil.peran === 'sekretariat')

  return (
    <div className="app">
      <aside className={'sidebar' + (ciut ? ' collapsed' : '')}>
        <div className="brand">
          <button className="sidebar-toggle-btn" onClick={() => setCiut(!ciut)}
            aria-label={ciut ? 'Buka menu' : 'Lipat menu'}>{Ikon.menu}</button>
          <div className="brand-text">
            <span className="brand-full">Proker Dakwah</span>
            <span className="brand-subtitle">Monitoring program kerja</span>
          </div>
        </div>
        <nav>
          {menu.map((m) => (
            <div key={m.id} className={'menu-item' + (halaman === m.id ? ' active' : '')}
              role="button" tabIndex={0} title={m.label}
              onClick={() => setHalaman(m.id)}
              onKeyDown={(e) => e.key === 'Enter' && setHalaman(m.id)}>
              <span className="menu-icon">{m.ikon}</span>
              <span className="menu-label">{m.label}</span>
            </div>
          ))}
        </nav>
        <div className="sidebar-version">
          <span className="version-label">Versi </span><span className="version-number">0.1</span>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <h1>{judul}</h1>
          <div className="topbar-kanan">
            <SakelarTema tema={tema} setTema={setTema} />
            <div className="user-chip">
              <span className="nama">{profil.nama || profil.email}</span>
              <span className="role">{NAMA_PERAN[profil.peran] ?? profil.peran}</span>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => supabase.auth.signOut()}>Keluar</button>
          </div>
        </header>

        <div className="content-scroll">
          {halaman === 'beranda' && <Dashboard profil={profil} />}
          {halaman === 'kalender' && <Kalender />}
          {halaman === 'program' && <Program profil={profil} />}
          {halaman === 'kegiatan' && <Kegiatan />}
          {halaman === 'pengguna' && profil.peran === 'sekretariat' && <Pengguna profil={profil} />}
          {halaman === 'departemen' && profil.peran === 'sekretariat' && <Departemen />}
          {halaman === 'tahun' && profil.peran === 'sekretariat' && <TahunKerja />}
        </div>
      </div>
    </div>
  )
}

function Aplikasi({ session, tema, setTema }) {
  const [profil, setProfil] = useState(undefined) // undefined = memuat, null = tidak terdaftar
  const [galat, setGalat] = useState('')

  useEffect(() => {
    let batal = false
    supabase
      .from('pengguna')
      .select('nama, email, peran, aktif, departemen_id, departemen(nama)')
      .then(({ data, error }) => {
        if (batal) return
        if (error) setGalat('Data pengguna gagal dimuat: ' + error.message)
        setProfil((data ?? []).find((x) => x.email.toLowerCase() === session.user.email.toLowerCase()) ?? null)
      })
    return () => { batal = true }
  }, [session])

  const email = session.user.email
  if (profil === undefined) return <main className="center-wrap"><p className="muted">Memuat…</p></main>
  if (galat) return <Ditolak email={email} pesan={galat} />
  if (profil === null) return <Ditolak email={email} pesan="Email ini belum terdaftar sebagai pengguna aplikasi. Hubungi sekretariat." />
  if (!profil.aktif) return <Ditolak email={email} pesan="Akun ini sedang dinonaktifkan. Hubungi sekretariat." />
  return <Kerangka profil={profil} tema={tema} setTema={setTema} />
}

export default function App() {
  const [tema, setTema] = useTema()
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    if (!terhubung) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!terhubung) {
    return (
      <main className="center-wrap">
        <p className="galat" role="alert">
          Aplikasi belum terhubung ke Supabase. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.
        </p>
      </main>
    )
  }
  if (session === undefined) return <main className="center-wrap"><p className="muted">Memuat…</p></main>
  return session ? <Aplikasi session={session} tema={tema} setTema={setTema} /> : <Login />
}
