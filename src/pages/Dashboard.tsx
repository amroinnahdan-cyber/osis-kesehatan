import type { Intent } from '../types'
import { useStore } from '../lib/store'
import {
  currentMonth,
  formatMonth,
  monthOf,
  purchaseTotal,
  rupiah,
  stockLabel,
  stockStatus,
  stockTone,
} from '../lib/format'
import { Badge, EmptyState, Icon, StatCard } from '../components/ui'

interface DashboardProps {
  onIntent: (intent: Intent) => void
}

export function Dashboard({ onIntent }: DashboardProps) {
  const { state } = useStore()
  const month = currentMonth()
  const monthPurchases = state.purchases.filter((purchase) => monthOf(purchase.date) === month)
  const monthSpend = monthPurchases.reduce((sum, purchase) => sum + purchaseTotal(purchase), 0)
  const lowStock = state.medicines
    .filter((medicine) => stockStatus(medicine) !== 'aman')
    .sort((a, b) => a.stock - a.minStock - (b.stock - b.minStock))
  const activePatients = state.patients
    .filter((patient) => patient.status === 'aktif')
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  const recoveredCount = state.patients.length - activePatients.length
  const isEmpty = state.medicines.length === 0 && state.patients.length === 0

  return (
    <div className="page">
      <section className="quick-actions" aria-label="Aksi cepat">
        <button type="button" className="btn btn-primary" onClick={() => onIntent({ kind: 'new-medicine' })}>
          <Icon name="plus" size={15} /> Tambah obat
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onIntent({ kind: 'new-patient' })}>
          <Icon name="plus" size={15} /> Catat orang sakit
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onIntent({ kind: 'new-purchase' })}>
          <Icon name="receipt" size={15} /> Struk pembelian
        </button>
      </section>

      <section className="grid-stats">
        <StatCard
          label="Jenis obat"
          value={state.medicines.length}
          note={state.medicines.length === 0 ? 'Belum ada obat' : `${lowStock.length} obat perlu perhatian`}
          icon="pill"
          tone="primary"
        />
        <StatCard
          label="Stok menipis / habis"
          value={lowStock.length}
          note={lowStock.length > 0 ? 'Segera tambah stok' : 'Semua stok aman'}
          icon="alert"
          tone={lowStock.length > 0 ? 'warn' : 'calm'}
        />
        <StatCard
          label="Orang sakit aktif"
          value={activePatients.length}
          note={`${recoveredCount} sudah sembuh`}
          icon="users"
          tone="primary"
        />
        <StatCard
          label={`Belanja ${formatMonth(month)}`}
          value={rupiah(monthSpend)}
          note={`${monthPurchases.length} struk bulan ini`}
          icon="receipt"
          tone="calm"
        />
      </section>

      {isEmpty ? (
        <EmptyState
          title="Belum ada data divisi"
          description="Mulai dengan mencatat obat yang tersedia di UKS. Setelah itu catat orang sakit yang datang dan obat yang diberikan."
          action={
            <button type="button" className="btn btn-primary" onClick={() => onIntent({ kind: 'new-medicine' })}>
              <Icon name="plus" size={15} /> Tambah obat pertama
            </button>
          }
        />
      ) : (
        <div className="grid-panels">
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Perlu ditambah stok</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onIntent({ kind: 'new-purchase' })}>
                Buat struk
              </button>
            </div>
            <div className="panel-body">
              {lowStock.length === 0 ? (
                <p className="muted-text">Semua stok obat masih aman.</p>
              ) : (
                <ul className="list">
                  {lowStock.slice(0, 5).map((medicine) => {
                    const status = stockStatus(medicine)
                    return (
                      <li className="list-row" key={medicine.id}>
                        <div className="list-main">
                          <strong>{medicine.name}</strong>
                          <span>
                            sisa {medicine.stock} {medicine.unit} · minimum {medicine.minStock}
                          </span>
                        </div>
                        <div className="list-actions">
                          <Badge tone={stockTone(status)}>{stockLabel(status)}</Badge>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => onIntent({ kind: 'new-purchase', medicineId: medicine.id })}
                          >
                            Tambah stok
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Orang sakit aktif</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onIntent({ kind: 'new-patient' })}>
                Catat baru
              </button>
            </div>
            <div className="panel-body">
              {activePatients.length === 0 ? (
                <p className="muted-text">Tidak ada orang sakit yang sedang aktif.</p>
              ) : (
                <ul className="list">
                  {activePatients.slice(0, 5).map((patient) => (
                    <li className="list-row" key={patient.id}>
                      <div className="list-main">
                        <strong>{patient.name}</strong>
                        <span>
                          {patient.className} · {patient.complaint}
                        </span>
                      </div>
                      <div className="list-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onIntent({ kind: 'give', patientId: patient.id })}
                        >
                          <Icon name="pill" size={13} /> Beri obat
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
