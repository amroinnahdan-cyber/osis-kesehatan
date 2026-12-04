import { useState } from 'react'
import type { FormEvent } from 'react'
import { useStore } from '../lib/store'
import { Field, Icon } from './ui'

function AuthBrand() {
  return (
    <div className="auth-brand">
      <div className="brand-logo">
        <Icon name="cross" size={21} />
      </div>
      <div className="brand-text">
        <strong>Divisi Kesehatan</strong>
        <span>OSIS · Sekolah Developer Indonesia</span>
      </div>
    </div>
  )
}

export function LoginScreen() {
  const { signIn } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Isi email dan kata sandi dulu.')
      return
    }
    setBusy(true)
    const result = await signIn(email, password)
    setBusy(false)
    if (!result.ok) setError(result.message)
  }

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <AuthBrand />
        <h1>Masuk pengelola</h1>
        <p className="auth-lead">
          Data obat, orang sakit, dan struk disimpan di server divisi. Masuk dengan akun pengelola
          yang diberikan admin.
        </p>

        <Field label="Email" required>
          <input
            className="input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nama@sekolah.sch.id"
            autoComplete="username"
            autoFocus
            required
          />
        </Field>

        <Field label="Kata sandi" required>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Kata sandi akun"
            autoComplete="current-password"
            required
          />
        </Field>

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
          {busy ? 'Memeriksa…' : 'Masuk'}
        </button>

        <p className="auth-note">
          Akun dibuat oleh admin lewat dashboard Supabase. Tidak ada pendaftaran mandiri agar data
          divisi tetap tertutup.
        </p>
      </form>
    </div>
  )
}

export function LoadingScreen() {
  return (
    <div className="auth-screen">
      <div className="auth-card auth-center">
        <AuthBrand />
        <p className="muted-text">Memuat data divisi…</p>
      </div>
    </div>
  )
}

export function SetupNotice() {
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <AuthBrand />
        <h1>Supabase belum dikonfigurasi</h1>
        <p className="auth-lead">
          Aplikasi butuh dua variabel lingkungan sebelum bisa dipakai. Isi di file <code>.env</code>{' '}
          saat mengembangkan, dan di pengaturan Environment Variables project Vercel saat sudah
          online.
        </p>
        <pre className="auth-code">
          VITE_SUPABASE_URL=https://xxxx.supabase.co{'\n'}
          VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
        </pre>
        <p className="auth-note">
          Nilai keduanya ada di dashboard Supabase → Project Settings → API. Jalankan ulang server
          setelah mengisi variabelnya.
        </p>
      </div>
    </div>
  )
}
