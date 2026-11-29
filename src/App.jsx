import { useEffect, useState } from 'react'
import { supabase, terhubung } from './supabase.js'

const NAMA_PERAN = {
  sekretariat: 'Sekretariat',
  ketua_departemen: 'Ketua departemen',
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
    //if (error) setGalat('Email atau password salah. Periksa lagi, atau minta sekretariat memastikan akun Anda sudah dibuat.')
  }

  return (
    <main className="halaman-login">
      <form className="kotak-login" onSubmit={masuk}>
        <h1>Monitoring Program Kerja Dakwah</h1>
        <p className="keterangan">Masuk dengan akun yang didaftarkan sekretariat.</p>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="username" required
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" required
          value={password} onChange={(e) => setPassword(e.target.value)} />
        {galat && <p className="galat" role="alert">{galat}</p>}
        <button type="submit" disabled={memuat}>{memuat ? 'Memeriksa…' : 'Masuk'}</button>
      </form>
    </main>
  )
}

function Beranda({ session }) {
  const [profil, setProfil] = useState(undefined) // undefined = memuat, null = tidak terdaftar
  const [galat, setGalat] = useState('')

  useEffect(() => {
    let batal = false
    supabase
      .from('pengguna')
      .select('nama, email, peran, aktif, departemen(nama)')
      .maybeSingle()
      .then(({ data, error }) => {
        if (batal) return
        if (error) setGalat('Data pengguna gagal dimuat: ' + error.message)
        setProfil(data ?? null)
      })
    return () => { batal = true }
  }, [session])

  const keluar = () => supabase.auth.signOut()

  return (
    <main className="halaman">
      <header className="kepala">
        <strong>Monitoring Program Kerja Dakwah</strong>
        <button className="sekunder" onClick={keluar}>Keluar</button>
      </header>

      {profil === undefined && <p>Memuat…</p>}
      {galat && <p className="galat" role="alert">{galat}</p>}

      {profil === null && !galat && (
        <p className="galat" role="alert">
          Email {session.user.email} belum terdaftar sebagai pengguna aplikasi. Hubungi sekretariat.
        </p>
      )}

      {profil && (
        <section className="profil">
          <h2>Halo, {profil.nama || profil.email}</h2>
          <dl>
            <dt>Email</dt><dd>{profil.email}</dd>
            <dt>Peran</dt><dd>{NAMA_PERAN[profil.peran] ?? profil.peran}</dd>
            {profil.departemen && (<><dt>Departemen</dt><dd>{profil.departemen.nama}</dd></>)}
          </dl>
          <p className="keterangan">Koneksi ke database berhasil. Fitur program kerja menyusul di tahap berikutnya.</p>
        </section>
      )}
    </main>
  )
}

export default function App() {
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    if (!terhubung) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!terhubung) {
    return (
      <main className="halaman">
        <p className="galat" role="alert">
          Aplikasi belum terhubung ke Supabase. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.
        </p>
      </main>
    )
  }
  if (session === undefined) return <main className="halaman"><p>Memuat…</p></main>
  return session ? <Beranda session={session} /> : <Login />
}
