import { useCallback, useEffect, useState } from 'react'
import type { Intent, PageKey } from './types'
import { useStore } from './lib/store'
import { Layout } from './components/Layout'
import { LoadingScreen, LoginScreen, SetupNotice } from './components/AuthGate'
import { Dashboard } from './pages/Dashboard'
import { Medicines } from './pages/Medicines'
import { Patients } from './pages/Patients'
import { UsagePage } from './pages/Usage'
import { Purchases } from './pages/Purchases'
import { Backup } from './pages/Backup'

const PAGES: PageKey[] = ['ringkasan', 'obat', 'pasien', 'pemakaian', 'struk', 'cadangan']

function readHash(): PageKey {
  const value = window.location.hash.replace('#', '')
  return PAGES.includes(value as PageKey) ? (value as PageKey) : 'ringkasan'
}

export default function App() {
  const { configured, loading, session, syncError, signOut } = useStore()
  const [page, setPage] = useState<PageKey>(readHash)
  const [intent, setIntent] = useState<Intent | null>(null)
  const [showWarning, setShowWarning] = useState(true)

  useEffect(() => {
    const onHashChange = () => setPage(readHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Pesan galat baru harus muncul lagi walau banner lama sudah ditutup.
  useEffect(() => {
    if (syncError) setShowWarning(true)
  }, [syncError])

  const navigate = useCallback((next: PageKey) => {
    setPage(next)
    if (window.location.hash !== `#${next}`) {
      window.history.replaceState(null, '', `#${next}`)
    }
  }, [])

  const clearIntent = useCallback(() => setIntent(null), [])

  const runIntent = useCallback(
    (next: Intent) => {
      setIntent(next)
      const target: PageKey =
        next.kind === 'new-purchase'
          ? 'struk'
          : next.kind === 'give' || next.kind === 'new-patient'
            ? 'pasien'
            : 'obat'
      navigate(target)
    },
    [navigate],
  )

  if (!configured) return <SetupNotice />
  if (loading) return <LoadingScreen />
  if (!session) return <LoginScreen />

  return (
    <Layout
      page={page}
      onNavigate={navigate}
      warning={showWarning ? syncError : null}
      onDismissWarning={() => setShowWarning(false)}
      userEmail={session.user.email ?? 'pengelola'}
      onSignOut={() => void signOut()}
    >
      {page === 'ringkasan' && <Dashboard onIntent={runIntent} />}
      {page === 'obat' && (
        <Medicines
          intent={intent}
          clearIntent={clearIntent}
          onAddStock={(medicineId) => runIntent({ kind: 'new-purchase', medicineId })}
        />
      )}
      {page === 'pasien' && <Patients intent={intent} clearIntent={clearIntent} />}
      {page === 'pemakaian' && <UsagePage />}
      {page === 'struk' && <Purchases intent={intent} clearIntent={clearIntent} />}
      {page === 'cadangan' && <Backup />}
    </Layout>
  )
}
