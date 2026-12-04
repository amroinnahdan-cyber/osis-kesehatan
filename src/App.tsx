import { useCallback, useEffect, useState } from 'react'
import type { HistoryTab, PageKey } from './types'
import { useStore } from './lib/store'
import { Layout } from './components/Layout'
import { LoadingScreen, LoginScreen, SetupNotice } from './components/AuthGate'
import { Today } from './pages/Today'
import { Medicines } from './pages/Medicines'
import { History } from './pages/History'
import { Backup } from './pages/Backup'

const PAGES: PageKey[] = ['hari-ini', 'obat', 'riwayat', 'cadangan']

interface Route {
  page: PageKey
  tab?: HistoryTab
}

// Alamat lama tetap jalan supaya bookmark yang sudah ada tidak rusak.
function readRoute(): Route {
  const raw = window.location.hash.replace('#', '')
  if (raw === 'pemakaian') return { page: 'riwayat', tab: 'keluar' }
  if (raw === 'struk') return { page: 'riwayat', tab: 'belanja' }
  if (raw === 'pasien' || raw === 'ringkasan') return { page: 'hari-ini' }
  if (PAGES.includes(raw as PageKey)) return { page: raw as PageKey }
  return { page: 'hari-ini' }
}

export default function App() {
  const { configured, loading, session, syncError, signOut } = useStore()
  const [route, setRoute] = useState<Route>(readRoute)
  const [showWarning, setShowWarning] = useState(true)

  useEffect(() => {
    const onHashChange = () => setRoute(readRoute())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Pesan galat baru harus muncul lagi walau banner lama sudah ditutup.
  useEffect(() => {
    if (syncError) setShowWarning(true)
  }, [syncError])

  const navigate = useCallback((next: PageKey) => {
    setRoute({ page: next })
    if (window.location.hash !== `#${next}`) {
      window.history.replaceState(null, '', `#${next}`)
    }
  }, [])

  if (!configured) return <SetupNotice />
  if (loading) return <LoadingScreen />
  if (!session) return <LoginScreen />

  return (
    <Layout
      page={route.page}
      onNavigate={navigate}
      warning={showWarning ? syncError : null}
      onDismissWarning={() => setShowWarning(false)}
      userEmail={session.user.email ?? 'pengelola'}
      onSignOut={() => void signOut()}
    >
      {route.page === 'hari-ini' && <Today onNavigate={navigate} />}
      {route.page === 'obat' && <Medicines />}
      {route.page === 'riwayat' && <History initialTab={route.tab} />}
      {route.page === 'cadangan' && <Backup />}
    </Layout>
  )
}
