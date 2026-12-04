import type { ReactNode } from 'react'
import type { PageKey } from '../types'
import { formatDate, todayISO } from '../lib/format'
import { Icon } from './ui'
import type { IconName } from './ui'

export const NAV_ITEMS: { key: PageKey; label: string; short: string; icon: IconName }[] = [
  { key: 'ringkasan', label: 'Ringkasan', short: 'Ringkasan', icon: 'dashboard' },
  { key: 'obat', label: 'Daftar obat', short: 'Obat', icon: 'pill' },
  { key: 'pasien', label: 'Orang sakit', short: 'Pasien', icon: 'users' },
  { key: 'pemakaian', label: 'Pemakaian', short: 'Pakai', icon: 'usage' },
  { key: 'struk', label: 'Struk pembelian', short: 'Struk', icon: 'receipt' },
  { key: 'cadangan', label: 'Cadangan data', short: 'Data', icon: 'download' },
]

const PAGE_META: Record<PageKey, { title: string; subtitle: string }> = {
  ringkasan: {
    title: 'Ringkasan divisi',
    subtitle: 'Kondisi obat dan orang sakit hari ini.',
  },
  obat: {
    title: 'Daftar obat',
    subtitle: 'Stok obat UKS, batas minimum, dan penambahan stok.',
  },
  pasien: {
    title: 'Daftar orang sakit',
    subtitle: 'Catat yang sakit, beri obat, dan tandai sembuh.',
  },
  pemakaian: {
    title: 'Pemakaian obat',
    subtitle: 'Riwayat obat keluar; batalkan bila salah catat.',
  },
  struk: {
    title: 'Struk pembelian',
    subtitle: 'Belanja obat per bulan beserta rekapnya.',
  },
  cadangan: {
    title: 'Cadangan data',
    subtitle: 'Simpan semua data ke file JSON dan pulihkan kembali.',
  },
}

interface LayoutProps {
  page: PageKey
  onNavigate: (page: PageKey) => void
  warning: string | null
  onDismissWarning: () => void
  userEmail: string
  onSignOut: () => void
  children: ReactNode
}

export function Layout({
  page,
  onNavigate,
  warning,
  onDismissWarning,
  userEmail,
  onSignOut,
  children,
}: LayoutProps) {
  const meta = PAGE_META[page]

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <Icon name="cross" size={21} />
          </div>
          <div className="brand-text">
            <strong>Divisi Kesehatan</strong>
            <span>OSIS · Sekolah Developer Indonesia</span>
          </div>
        </div>

        <nav className="nav" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`nav-item${page === item.key ? ' is-active' : ''}`}
              onClick={() => onNavigate(item.key)}
              aria-current={page === item.key ? 'page' : undefined}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <span className="sidebar-dot" aria-hidden="true" />
          Data tersimpan di server divisi dan bisa dibuka dari perangkat lain.
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <div className="mobile-brand">
              <div className="brand-logo brand-logo-sm">
                <Icon name="cross" size={15} />
              </div>
              <span>Divisi Kesehatan OSIS</span>
            </div>
            <h1>{meta.title}</h1>
            <p>{meta.subtitle}</p>
          </div>
          <div className="topbar-actions">
            <span className="date-pill">{formatDate(todayISO())}</span>
            <span className="account-chip" title={userEmail}>
              {userEmail}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onSignOut}>
              Keluar
            </button>
          </div>
        </header>

        {warning && (
          <div className="warning-banner" role="alert">
            <Icon name="alert" size={16} />
            <span>{warning}</span>
            <button type="button" className="icon-btn" onClick={onDismissWarning} aria-label="Tutup peringatan">
              <Icon name="close" size={14} />
            </button>
          </div>
        )}

        <main className="content">{children}</main>
      </div>

      <nav className="bottomnav" aria-label="Navigasi bawah">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`bottom-item${page === item.key ? ' is-active' : ''}`}
            onClick={() => onNavigate(item.key)}
            aria-current={page === item.key ? 'page' : undefined}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.short}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
