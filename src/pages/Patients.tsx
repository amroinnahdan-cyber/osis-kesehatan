import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Intent, Patient, Result } from '../types'
import { useStore } from '../lib/store'
import type { PatientInput } from '../lib/store'
import { formatDate, todayISO } from '../lib/format'
import { Badge, Confirm, EmptyState, Field, Icon, Modal, useToast } from '../components/ui'

type PatientTab = 'aktif' | 'sembuh' | 'semua'

interface PatientsProps {
  intent: Intent | null
  clearIntent: () => void
}

export function Patients({ intent, clearIntent }: PatientsProps) {
  const { state, addPatient, updatePatient, deletePatient, recoverPatient } = useStore()
  const toast = useToast()
  const [tab, setTab] = useState<PatientTab>('aktif')
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Patient | null>(null)
  const [giveFor, setGiveFor] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Patient | null>(null)

  useEffect(() => {
    if (!intent) return
    if (intent.kind === 'new-patient') {
      setEditing(null)
      setFormOpen(true)
      clearIntent()
    }
    if (intent.kind === 'give') {
      setDetailId(null)
      setGiveFor(intent.patientId)
      clearIntent()
    }
  }, [intent, clearIntent])

  const activeCount = state.patients.filter((patient) => patient.status === 'aktif').length
  const recoveredCount = state.patients.length - activeCount

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return state.patients
      .filter((patient) => {
        if (tab !== 'semua' && patient.status !== tab) return false
        if (
          query &&
          !patient.name.toLowerCase().includes(query) &&
          !patient.className.toLowerCase().includes(query)
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  }, [state.patients, tab, search])

  const detail = state.patients.find((patient) => patient.id === detailId) ?? null
  const detailHistory = detail
    ? state.usages
        .filter((usage) => usage.patientId === detail.id)
        .sort((a, b) => b.date.localeCompare(a.date))
    : []
  const detailTotal = detailHistory.reduce((sum, usage) => sum + usage.qty, 0)
  const givePatient = state.patients.find((patient) => patient.id === giveFor) ?? null

  function medicineName(id: string): string {
    return state.medicines.find((medicine) => medicine.id === id)?.name ?? 'Obat dihapus'
  }

  function medicineUnit(id: string): string {
    return state.medicines.find((medicine) => medicine.id === id)?.unit ?? ''
  }

  function openNew() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(patient: Patient) {
    setEditing(patient)
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setEditing(null)
  }

  function save(input: PatientInput): Result {
    return editing ? updatePatient(editing.id, input) : addPatient(input)
  }

  function handleSaved(message: string) {
    closeForm()
    toast(message)
  }

  return (
    <div className="page">
      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Orang sakit</h2>
          <button type="button" className="btn btn-primary" onClick={openNew}>
            <Icon name="plus" size={15} /> Catat orang sakit
          </button>
        </div>
        <div className="panel-body">
          <div className="filters">
            <div className="chips">
              <button
                type="button"
                className={`chip${tab === 'aktif' ? ' is-active' : ''}`}
                onClick={() => setTab('aktif')}
              >
                Aktif · {activeCount}
              </button>
              <button
                type="button"
                className={`chip${tab === 'sembuh' ? ' is-active' : ''}`}
                onClick={() => setTab('sembuh')}
              >
                Sembuh · {recoveredCount}
              </button>
              <button
                type="button"
                className={`chip${tab === 'semua' ? ' is-active' : ''}`}
                onClick={() => setTab('semua')}
              >
                Semua · {state.patients.length}
              </button>
            </div>
            <div className="search">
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
          </div>
        </div>

        {state.patients.length === 0 ? (
          <div className="panel-body">
            <EmptyState
              title="Belum ada orang sakit"
              description="Catat siswa atau guru yang datang ke UKS, lengkap dengan keluhan dan tanggal mulai."
              action={
                <button type="button" className="btn btn-primary" onClick={openNew}>
                  <Icon name="plus" size={15} /> Catat orang sakit
                </button>
              }
            />
          </div>
        ) : visible.length === 0 ? (
          <div className="panel-body">
            <p className="muted-text">Tidak ada orang sakit yang cocok dengan filter ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Kelas</th>
                  <th>Keluhan</th>
                  <th>Mulai</th>
                  <th>Status</th>
                  <th aria-label="Aksi" />
                </tr>
              </thead>
              <tbody>
                {visible.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <span className="cell-strong">{patient.name}</span>
                      {patient.note && <span className="cell-sub">{patient.note}</span>}
                    </td>
                    <td>{patient.className}</td>
                    <td>{patient.complaint}</td>
                    <td>{formatDate(patient.startedAt)}</td>
                    <td>
                      <Badge tone={patient.status === 'aktif' ? 'warn' : 'success'}>
                        {patient.status === 'aktif' ? 'Aktif' : 'Sembuh'}
                      </Badge>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setDetailId(patient.id)}
                        >
                          Detail
                        </button>
                        {patient.status === 'aktif' && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setGiveFor(patient.id)}
                          >
                            <Icon name="pill" size={13} /> Beri obat
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit"
                          aria-label={`Edit ${patient.name}`}
                          onClick={() => openEdit(patient)}
                        >
                          <Icon name="edit" size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Hapus"
                          aria-label={`Hapus ${patient.name}`}
                          onClick={() => setDeleting(patient)}
                        >
                          <Icon name="trash" size={15} />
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

      <Modal
        open={formOpen}
        title={editing ? 'Edit orang sakit' : 'Catat orang sakit'}
        subtitle="Data ini dipakai untuk mencatat obat yang diberikan."
        onClose={closeForm}
        size="md"
      >
        <PatientForm
          key={editing?.id ?? 'new'}
          initial={editing}
          onCancel={closeForm}
          onSave={save}
          onSuccess={handleSaved}
        />
      </Modal>

      <Modal
        open={givePatient !== null}
        title="Beri obat"
        subtitle={givePatient ? `${givePatient.name} · ${givePatient.className}` : undefined}
        onClose={() => setGiveFor(null)}
        size="md"
      >
        {givePatient && <GiveMedicineForm patient={givePatient} onDone={() => setGiveFor(null)} />}
      </Modal>

      <Modal
        open={detail !== null}
        title="Detail orang sakit"
        onClose={() => setDetailId(null)}
        size="lg"
        footer={
          detail ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setDetailId(null)}>
                Tutup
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
                    onClick={() => {
                      const result = recoverPatient(detail.id)
                      toast(result.message, result.ok ? 'success' : 'error')
                    }}
                  >
                    <Icon name="check" size={15} /> Tandai sembuh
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
              <strong>Total obat diminum:</strong> {detailTotal} unit dari {detailHistory.length}{' '}
              catatan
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
                    <span className="qty-pill">
                      {usage.qty} {medicineUnit(usage.medicineId)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>

      <Confirm
        open={deleting !== null}
        title="Hapus orang sakit?"
        message={`Hapus "${deleting?.name ?? ''}" dari daftar? Orang yang sudah punya riwayat obat tidak bisa dihapus, tandai sembuh saja.`}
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

interface PatientFormProps {
  initial: Patient | null
  onCancel: () => void
  onSave: (input: PatientInput) => Result
  onSuccess: (message: string) => void
}

function PatientForm({ initial, onCancel, onSave, onSuccess }: PatientFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [className, setClassName] = useState(initial?.className ?? '')
  const [complaint, setComplaint] = useState(initial?.complaint ?? '')
  const [startedAt, setStartedAt] = useState(initial?.startedAt ?? todayISO())
  const [note, setNote] = useState(initial?.note ?? '')
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const result = onSave({ name, className, complaint, startedAt, note })
    if (!result.ok) {
      setError(result.message)
      return
    }
    onSuccess(result.message)
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <div className="span-2">
        <Field label="Nama orang sakit" required>
          <input
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nama siswa atau guru"
            required
            autoFocus
          />
        </Field>
      </div>

      <Field label="Kelas / jabatan" hint="Contoh: XI RPL 1 atau Guru.">
        <input
          className="input"
          value={className}
          onChange={(event) => setClassName(event.target.value)}
          placeholder="XI RPL 1"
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
            placeholder="Contoh: pusing dan demam"
          />
        </Field>
      </div>

      <div className="span-2">
        <Field label="Catatan" hint="Opsional: alergi, izin pulang, dan lain-lain.">
          <textarea
            className="textarea"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Catatan tambahan"
          />
        </Field>
      </div>

      {error && <p className="form-error span-2">{error}</p>}

      <div className="modal-inline-foot span-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn btn-primary">
          {initial ? 'Simpan perubahan' : 'Simpan data'}
        </button>
      </div>
    </form>
  )
}

function GiveMedicineForm({ patient, onDone }: { patient: Patient; onDone: () => void }) {
  const { state, giveMedicine } = useStore()
  const toast = useToast()
  const [medicineId, setMedicineId] = useState(() => {
    const available = state.medicines.find((medicine) => medicine.stock > 0)
    return available?.id ?? state.medicines[0]?.id ?? ''
  })
  const [qty, setQty] = useState('1')
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const medicine = state.medicines.find((item) => item.id === medicineId) ?? null
  const qtyNumber = Number(qty.replace(',', '.'))
  const remaining =
    medicine && Number.isFinite(qtyNumber) ? medicine.stock - qtyNumber : null

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const result = giveMedicine({
      patientId: patient.id,
      medicineId,
      qty: qtyNumber,
      date: date || todayISO(),
      note,
    })
    if (!result.ok) {
      setError(result.message)
      return
    }
    toast(result.message)
    onDone()
  }

  if (state.medicines.length === 0) {
    return (
      <div className="form-note">
        <p>Belum ada obat yang tersedia. Tambahkan obat dulu di halaman Obat.</p>
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Tutup
        </button>
      </div>
    )
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <div className="span-2">
        <Field
          label="Obat"
          required
          hint={medicine ? `Sisa stok ${medicine.stock} ${medicine.unit}` : undefined}
        >
          <select
            className="select"
            value={medicineId}
            onChange={(event) => setMedicineId(event.target.value)}
            required
          >
            {state.medicines.map((item) => (
              <option key={item.id} value={item.id} disabled={item.stock <= 0}>
                {item.name} — sisa {item.stock} {item.unit}
                {item.stock <= 0 ? ' (habis)' : ''}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Jumlah" required>
        <input
          className="input"
          type="number"
          min="1"
          step="1"
          value={qty}
          onChange={(event) => setQty(event.target.value)}
          required
        />
      </Field>

      <Field label="Tanggal">
        <input
          className="input"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </Field>

      {remaining !== null && remaining >= 0 && (
        <p className="field-hint span-2">
          Sisa setelah diberikan: {remaining} {medicine?.unit}
        </p>
      )}

      <div className="span-2">
        <Field label="Catatan" hint="Opsional: misalnya diminum setelah makan.">
          <input
            className="input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Catatan pemakaian"
          />
        </Field>
      </div>

      {remaining !== null && remaining < 0 && (
        <p className="form-error span-2">
          Jumlah melebihi sisa stok ({medicine?.stock} {medicine?.unit}).
        </p>
      )}
      {error && <p className="form-error span-2">{error}</p>}

      <div className="modal-inline-foot span-2">
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Batal
        </button>
        <button type="submit" className="btn btn-primary" disabled={!medicine}>
          Beri obat
        </button>
      </div>
    </form>
  )
}
