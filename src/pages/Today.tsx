import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Medicine, PageKey, Patient } from '../types'
import { useStore } from '../lib/store'
import {
  currentMonth,
  formatDate,
  formatMonth,
  monthOf,
  purchaseTotal,
  rupiah,
  stockLabel,
  stockStatus,
  stockTone,
  todayISO,
} from '../lib/format'
import { Badge, Confirm, EmptyState, Field, Icon, Modal, StatCard, useToast } from '../components/ui'
import { VisitForm } from '../components/VisitForm'
import { QuickStockForm } from '../components/QuickStockForm'

interface TodayProps {
  onNavigate: (page: PageKey) => void
}

export function Today({ onNavigate }: TodayProps) {
  const { state, recoverPatient, deletePatient, cancelUsage } = useStore()
  const toast = useToast()
  const [visitOpen, setVisitOpen] = useState(false)
  const [giveFor, setGiveFor] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Patient | null>(null)
  const [deleting, setDeleting] = useState<Patient | null>(null)
  const [stockFor, setStockFor] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const month = currentMonth()
  const monthSpend = state.purchases
    .filter((purchase) => monthOf(purchase.date) === month)
    .reduce((sum, purchase) => sum + purchaseTotal(purchase), 0)
  const lowStock = state.medicines
    .filter((medicine) => stockStatus(medicine) !== 'aman')
    .sort((a, b) => a.stock - a.minStock - (b.stock - b.minStock))
  const habisList = lowStock.filter((medicine) => stockStatus(medicine) === 'habis')
  const menipisList = lowStock.filter((medicine) => stockStatus(medicine) === 'menipis')
  const activePatients = state.patients
    .filter((patient) => patient.status === 'aktif')
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  const recoveredCount = state.patients.length - activePatients.length
  const isEmpty = state.medicines.length === 0 && state.patients.length === 0

  const visiblePatients = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return activePatients
    return activePatients.filter(
      (patient) =>
        patient.name.toLowerCase().includes(query) ||
        patient.className.toLowerCase().includes(query),
    )
  }, [activePatients, search])

  const detail = state.patients.find((patient) => patient.id === detailId) ?? null
  const detailHistory = detail
    ? state.usages.filter((usage) => usage.patientId === detail.id)
    : []
  const detailTotal = detailHistory.reduce((sum, usage) => sum + usage.qty, 0)
  const givePatient = state.patients.find((patient) => patient.id === giveFor) ?? null
  const stockMedicine = state.medicines.find((medicine) => medicine.id === stockFor) ?? null

  function medicineName(id: string): string {
    return state.medicines.find((medicine) => medicine.id === id)?.name ?? 'Obat dihapus'
  }

  function medicineUnit(id: string): string {
    return state.medicines.find((medicine) => medicine.id === id)?.unit ?? ''
  }

  function lowStockRow(medicine: Medicine) {
    const status = stockStatus(medicine)
    return (
      <li className="list-row" key={medicine.id}>
        <div className="list-main">
          <strong>{medicine.name}</strong>
          <span>
            sisa {medicine.stock} {medicine.unit} · batas {medicine.minStock}
          </span>
        </div>
        <div className="list-actions">
          <Badge tone={stockTone(status)}>{stockLabel(status)}</Badge>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setStockFor(medicine.id)}
          >
            <Icon name="plus" size={13} /> stok
          </button>
        </div>
      </li>
    )
  }

  function handleRecover(patient: Patient) {
    const result = recoverPatient(patient.id)
    toast(result.message, result.ok ? 'success' : 'error')
  }

  return (
    <div className="page">
      <section className="hero-actions" aria-label="Aksi cepat">
        <button
          type="button"
          className="btn btn-primary btn-hero"
          onClick={() => setVisitOpen(true)}
        >
          <Icon name="plus" size={18} /> Catat kunjungan
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-hero"
          onClick={() => onNavigate('obat')}
        >
          <Icon name="pill" size={18} /> Tambah stok
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-hero"
          onClick={() => onNavigate('riwayat')}
        >
          <Icon name="receipt" size={18} /> Riwayat
        </button>
      </section>

      <section className="grid-stats">
        <StatCard
          label="Jenis obat"
          value={state.medicines.length}
          note={state.medicines.length === 0 ? 'Belum ada obat' : `${lowStock.length} perlu dibeli`}
          icon="pill"
          tone="primary"
        />
        <StatCard
          label="Perlu dibeli"
          value={lowStock.length}
          note={
            lowStock.length > 0
              ? `${habisList.length} habis · ${menipisList.length} menipis`
              : 'Semua stok aman'
          }
          icon="alert"
          tone={lowStock.length > 0 ? 'warn' : 'calm'}
        />
        <StatCard
          label="Sedang sakit"
          value={activePatients.length}
          note={`${recoveredCount} sudah sembuh`}
          icon="users"
          tone="primary"
        />
        <StatCard
          label={`Belanja ${formatMonth(month)}`}
          value={rupiah(monthSpend)}
          note={`${state.purchases.filter((p) => monthOf(p.date) === month).length} struk`}
          icon="receipt"
          tone="calm"
        />
      </section>

      {isEmpty ? (
        <EmptyState
          title="Belum ada data"
          description="Mulai dari mencatat obat yang ada di UKS."
          action={
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('obat')}>
              <Icon name="plus" size={15} /> Tambah obat
            </button>
          }
        />
      ) : (
        <div className="grid-panels">
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Sedang sakit</h2>
              <span className="panel-note">{activePatients.length} orang</span>
            </div>
            <div className="panel-body">
              {activePatients.length === 0 ? (
                <p className="muted-text">Tidak ada yang sedang sakit.</p>
              ) : (
                <>
                  {activePatients.length > 4 && (
                    <div className="search panel-search">
                      <Icon name="search" size={15} />
                      <input
                        className="input"
                        type="search"
                        placeholder="Cari nama atau kelas…"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        aria-label="Cari orang sakit"
                      />
                    </div>
                  )}
                  <ul className="list">
                    {visiblePatients.map((patient) => (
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
                            className="btn btn-primary btn-sm"
                            onClick={() => setGiveFor(patient.id)}
                          >
                            <Icon name="pill" size={13} /> Beri obat
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => handleRecover(patient)}
                          >
                            Selesai
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setDetailId(patient.id)}
                          >
                            Detail
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Perlu dibeli</h2>
              <span className="panel-note">{lowStock.length} obat</span>
            </div>
            <div className="panel-body">
              {lowStock.length === 0 ? (
                <p className="muted-text">Semua stok masih aman.</p>
              ) : (
                <>
                  {habisList.length > 0 && (
                    <>
                      <p className="group-label">Habis · {habisList.length}</p>
                      <ul className="list">{habisList.map(lowStockRow)}</ul>
                    </>
                  )}
                  {menipisList.length > 0 && (
                    <>
                      <p className="group-label">Menipis · {menipisList.length}</p>
                      <ul className="list">{menipisList.map(lowStockRow)}</ul>
                    </>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      )}

      <Modal
        open={visitOpen}
        title="Catat kunjungan"
        subtitle="Nama, keluhan, dan obat yang diberikan."
        onClose={() => setVisitOpen(false)}
        size="md"
      >
        {visitOpen && (
          <VisitForm
            onCancel={() => setVisitOpen(false)}
            onSaved={(message) => {
              setVisitOpen(false)
              toast(message)
            }}
          />
        )}
      </Modal>

      <Modal
        open={givePatient !== null}
        title="Beri obat"
        subtitle={givePatient ? `${givePatient.name} · ${givePatient.className}` : undefined}
        onClose={() => setGiveFor(null)}
        size="md"
      >
        {givePatient && (
          <VisitForm
            patient={givePatient}
            onCancel={() => setGiveFor(null)}
            onSaved={(message) => {
              setGiveFor(null)
              toast(message)
            }}
          />
        )}
      </Modal>

      <Modal
        open={stockMedicine !== null}
        title="Tambah stok"
        subtitle={stockMedicine ? `${stockMedicine.name} · ${stockMedicine.unit}` : undefined}
        onClose={() => setStockFor(null)}
        size="md"
      >
        {stockMedicine && (
          <QuickStockForm
            medicine={stockMedicine}
            onCancel={() => setStockFor(null)}
            onSaved={(message) => {
              setStockFor(null)
              toast(message)
            }}
          />
        )}
      </Modal>

      <Modal
        open={detail !== null}
        title="Detail kunjungan"
        onClose={() => setDetailId(null)}
        size="lg"
        footer={
          detail ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setDetailId(null)}>
                Tutup
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setDeleting(detail)
                  setDetailId(null)
                }}
              >
                <Icon name="trash" size={14} /> Hapus
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setEditing(detail)
                  setDetailId(null)
                }}
              >
                <Icon name="edit" size={14} /> Ubah
              </button>
              {detail.status === 'aktif' && (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setDetailId(null)
                      setGiveFor(detail.id)
                    }}
                  >
                    <Icon name="pill" size={15} /> Beri obat
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleRecover(detail)}
                  >
                    <Icon name="check" size={15} /> Sembuh
                  </button>
                </>
              )}
            </>
          ) : null
        }
      >
        {detail && (
          <div className="detail">
            <div className="detail-head">
              <div>
                <h3>{detail.name}</h3>
                <p>
                  {detail.className} · mulai {formatDate(detail.startedAt)}
                </p>
              </div>
              <Badge tone={detail.status === 'aktif' ? 'warn' : 'success'}>
                {detail.status === 'aktif' ? 'Aktif' : 'Sembuh'}
              </Badge>
            </div>
            <p className="detail-text">
              <strong>Keluhan:</strong> {detail.complaint}
            </p>
            {detail.note && (
              <p className="detail-text">
                <strong>Catatan:</strong> {detail.note}
              </p>
            )}
            {detail.recoveredAt && (
              <p className="detail-text">
                <strong>Sembuh:</strong> {formatDate(detail.recoveredAt)}
              </p>
            )}
            <p className="detail-text">
              <strong>Total obat:</strong> {detailTotal} unit dari {detailHistory.length} catatan
            </p>
            <h4 className="detail-subtitle">Riwayat obat</h4>
            {detailHistory.length === 0 ? (
              <p className="muted-text">Belum ada obat yang diberikan.</p>
            ) : (
              <ul className="list">
                {detailHistory.map((usage) => (
                  <li className="list-row" key={usage.id}>
                    <div className="list-main">
                      <strong>{medicineName(usage.medicineId)}</strong>
                      <span>
                        {formatDate(usage.date)}
                        {usage.note ? ` · ${usage.note}` : ''}
                      </span>
                    </div>
                    <div className="list-actions">
                      <span className="qty-pill">
                        {usage.qty} {medicineUnit(usage.medicineId)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          const result = cancelUsage(usage.id)
                          toast(result.message, result.ok ? 'success' : 'error')
                        }}
                      >
                        Kembalikan
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={editing !== null}
        title="Ubah data"
        onClose={() => setEditing(null)}
        size="md"
      >
        {editing && (
          <PatientEditForm
            patient={editing}
            onCancel={() => setEditing(null)}
            onSaved={(message) => {
              setEditing(null)
              toast(message)
            }}
          />
        )}
      </Modal>

      <Confirm
        open={deleting !== null}
        title="Hapus data?"
        message={
          deleting
            ? `Hapus "${deleting.name}" dari daftar? Yang sudah punya riwayat obat tidak bisa dihapus, tandai sembuh saja.`
            : ''
        }
        confirmLabel="Hapus data"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return
          const result = deletePatient(deleting.id)
          toast(result.message, result.ok ? 'success' : 'error')
          setDeleting(null)
        }}
      />
    </div>
  )
}

interface PatientEditFormProps {
  patient: Patient
  onCancel: () => void
  onSaved: (message: string) => void
}

function PatientEditForm({ patient, onCancel, onSaved }: PatientEditFormProps) {
  const { updatePatient } = useStore()
  const [name, setName] = useState(patient.name)
  const [className, setClassName] = useState(patient.className === '—' ? '' : patient.className)
  const [complaint, setComplaint] = useState(patient.complaint === '—' ? '' : patient.complaint)
  const [startedAt, setStartedAt] = useState(patient.startedAt || todayISO())
  const [note, setNote] = useState(patient.note)
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const result = updatePatient(patient.id, {
      name,
      className,
      complaint,
      startedAt,
      note,
    })
    if (!result.ok) {
      setError(result.message)
      return
    }
    onSaved(result.message)
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <div className="span-2">
        <Field label="Nama">
          <input
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            autoFocus
          />
        </Field>
      </div>

      <Field label="Kelas / jabatan">
        <input
          className="input"
          value={className}
          onChange={(event) => setClassName(event.target.value)}
        />
      </Field>

      <Field label="Tanggal mulai">
        <input
          className="input"
          type="date"
          value={startedAt}
          onChange={(event) => setStartedAt(event.target.value)}
        />
      </Field>

      <div className="span-2">
        <Field label="Keluhan">
          <input
            className="input"
            value={complaint}
            onChange={(event) => setComplaint(event.target.value)}
          />
        </Field>
      </div>

      <div className="span-2">
        <Field label="Catatan" hint="Opsional: alergi, izin pulang, dan lain-lain.">
          <textarea
            className="textarea"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </div>

      {error && <p className="form-error span-2">{error}</p>}

      <div className="modal-inline-foot span-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn btn-primary">
          Simpan perubahan
        </button>
      </div>
    </form>
  )
}
