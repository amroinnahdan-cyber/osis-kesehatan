import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { PageKey } from '../types'
import { formatDate, todayISO } from '../lib/format'
import { Icon } from './ui'
import type { IconName } from './ui'

export const NAV_ITEMS: { key: PageKey; label: string; short: string; icon: IconName }[] = [
  { key: 'hari-ini', label: 'Hari ini', short: 'Hari ini', icon: 'dashboard' },
  { key: 'obat', label: 'Obat', short: 'Obat', icon: 'pill' },
  { key: 'riwayat', label: 'Riwayat', short: 'Riwayat', icon: 'usage' },
]

const PAGE_META: Record<PageKey, { title: string; subtitle: string }> = {
  'hari-ini': { title: 'Hari ini', subtitle: 'Kunjungan dan stok obat.' },
  obat: { title: 'Obat', subtitle: 'Sisa stok dan isi ulang.' },
  riwayat: { title: 'Riwayat', subtitle: 'Obat keluar dan belanja.' },
  cadangan: { title: 'Cadangan data', subtitle: 'Simpan dan pulihkan dari file JSON.' },
}

function initials(email: string): string {
  const name = email.split('@')[0] ?? ''
  const parts = name.split(/[._-]/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase() || 'OS'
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
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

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
            <h1>{meta.title}</h1>
            <p>{meta.subtitle}</p>
          </div>
          <div className="topbar-actions">
            <span className="date-pill">{formatDate(todayISO())}</span>
            <div className="account-wrap" ref={menuRef}>
              <button
                type="button"
                className="account-btn"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu akun"
              >
                {initials(userEmail)}
              </button>
              {menuOpen && (
                <div className="account-menu" role="menu">
                  <span className="account-email" title={userEmail}>
                    {userEmail}
                  </span>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      onNavigate('cadangan')
                    }}
                  >
                    <Icon name="download" size={15} /> Cadangan data
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      onSignOut()
                    }}
                  >
                    <Icon name="close" size={15} /> Keluar
                  </button>
                </div>
              )}
            </div>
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
