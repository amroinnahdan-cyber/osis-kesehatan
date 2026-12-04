import { useMemo, useState } from 'react'
import type { Usage } from '../types'
import { useStore } from '../lib/store'
import { currentMonth, formatDate, monthOf } from '../lib/format'
import { Confirm, EmptyState, Icon, useToast } from '../components/ui'

export function UsagePage() {
  const { state, cancelUsage } = useStore()
  const toast = useToast()
  const [month, setMonth] = useState(currentMonth())
  const [search, setSearch] = useState('')
  const [canceling, setCanceling] = useState<Usage | null>(null)

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return state.usages
      .filter((usage) => {
        if (month && monthOf(usage.date) !== month) return false
        if (!query) return true
        const patient =
          state.patients.find((item) => item.id === usage.patientId)?.name ?? ''
        const medicine =
          state.medicines.find((item) => item.id === usage.medicineId)?.name ?? ''
        return (
          patient.toLowerCase().includes(query) || medicine.toLowerCase().includes(query)
        )
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [state.usages, state.patients, state.medicines, month, search])

  const totalQty = filtered.reduce((sum, usage) => sum + usage.qty, 0)

  function patientName(id: string): string {
    return state.patients.find((patient) => patient.id === id)?.name ?? 'Pasien dihapus'
  }

  function medicineLabel(id: string): string {
    const medicine = state.medicines.find((item) => item.id === id)
    return medicine ? `${medicine.name} (${medicine.unit})` : 'Obat dihapus'
  }

  return (
    <div className="page">
      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Riwayat pemakaian</h2>
          <span className="panel-note">
            {filtered.length} catatan · {totalQty} unit
          </span>
        </div>
        <div className="panel-body">
          <div className="filters">
            <label className="inline-field">
              <span>Bulan</span>
              <input
                className="input"
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                aria-label="Filter bulan pemakaian"
              />
            </label>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setMonth('')}
              disabled={!month}
            >
              Semua bulan
            </button>
            <div className="search">
              <Icon name="search" size={15} />
              <input
                className="input"
                type="search"
                placeholder="Cari orang atau obat…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Cari pemakaian"
              />
            </div>
          </div>
        </div>

        {state.usages.length === 0 ? (
          <div className="panel-body">
            <EmptyState
              title="Belum ada pemakaian obat"
              description="Setiap obat yang diberikan ke orang sakit lewat halaman Orang Sakit akan tercatat di sini."
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="panel-body">
            <p className="muted-text">Tidak ada pemakaian pada filter ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Orang sakit</th>
                  <th>Obat</th>
                  <th className="num">Jumlah</th>
                  <th>Catatan</th>
                  <th aria-label="Aksi" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((usage) => (
                  <tr key={usage.id}>
                    <td>{formatDate(usage.date)}</td>
                    <td>
                      <span className="cell-strong">{patientName(usage.patientId)}</span>
                    </td>
                    <td>{medicineLabel(usage.medicineId)}</td>
                    <td className="num cell-strong">{usage.qty}</td>
                    <td>{usage.note || '—'}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setCanceling(usage)}
                        >
                          Batalkan
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Confirm
        open={canceling !== null}
        title="Batalkan pemakaian?"
        message={
          canceling
            ? `${canceling.qty} obat untuk ${patientName(canceling.patientId)} akan dihapus dari riwayat dan stok obat dikembalikan.`
            : ''
        }
        confirmLabel="Batalkan"
        onClose={() => setCanceling(null)}
        onConfirm={() => {
          if (!canceling) return
          const result = cancelUsage(canceling.id)
          toast(result.message, result.ok ? 'success' : 'error')
          setCanceling(null)
        }}
      />
    </div>
  )
}
