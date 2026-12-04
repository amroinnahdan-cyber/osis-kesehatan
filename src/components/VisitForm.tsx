import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Patient } from '../types'
import { COMPLAINT_SUGGESTIONS } from '../types'
import { useStore } from '../lib/store'
import { todayISO } from '../lib/format'
import { Field, Icon } from './ui'

interface VisitFormProps {
  /** Kalau diisi, form hanya mencatat obat untuk orang yang sudah terdaftar. */
  patient?: Patient | null
  onCancel: () => void
  onSaved: (message: string) => void
}

export function VisitForm({ patient, onCancel, onSaved }: VisitFormProps) {
  const { state, addVisit, giveMedicine } = useStore()
  const existing = patient ?? null

  const [name, setName] = useState('')
  const [className, setClassName] = useState('')
  const [complaint, setComplaint] = useState('')
  const [customComplaint, setCustomComplaint] = useState('')
  const [search, setSearch] = useState('')
  const [medicineId, setMedicineId] = useState('')
  const [qty, setQty] = useState('1')
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const classOptions = useMemo(() => {
    const set = new Set<string>()
    for (const item of state.patients) {
      const value = item.className.trim()
      if (value && value !== '—') set.add(value)
    }
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [state.patients])

  const pickable = useMemo(() => {
    const query = search.trim().toLowerCase()
    return [...state.medicines]
      .filter((medicine) => medicine.stock > 0)
      .filter((medicine) => !query || medicine.name.toLowerCase().includes(query))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [state.medicines, search])

  const selected = state.medicines.find((medicine) => medicine.id === medicineId) ?? null
  const qtyNumber = Number(qty.replace(',', '.'))
  const remaining =
    selected && Number.isFinite(qtyNumber) ? selected.stock - qtyNumber : null

  function changeQty(next: number) {
    if (!selected) return
    const value = Math.min(Math.max(1, next), selected.stock)
    setQty(String(value))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (selected) {
      if (!Number.isFinite(qtyNumber) || qtyNumber <= 0) {
        setError('Jumlah obat harus lebih dari 0.')
        return
      }
      if (qtyNumber > selected.stock) {
        setError(`Stok ${selected.name} tinggal ${selected.stock} ${selected.unit}.`)
        return
      }
    }

    if (!existing) {
      const patientName = name.trim()
      if (!patientName) {
        setError('Isi nama dulu ya.')
        return
      }
      if (complaint === 'Lainnya' && !customComplaint.trim()) {
        setError('Tulis keluhannya dulu.')
        return
      }
      // Pasien dan obat masuk sekaligus supaya keduanya tidak terpisah.
      const created = addVisit({
        name: patientName,
        className,
        complaint: complaint === 'Lainnya' ? customComplaint : complaint,
        startedAt: date,
        medicineId: selected?.id,
        qty: selected ? qtyNumber : undefined,
        date,
        note,
      })
      if (!created.ok) {
        setError(created.message)
        return
      }
      onSaved(created.message)
      return
    }

    if (!selected) {
      onSaved(existing.name)
      return
    }

    const result = giveMedicine({
      patientId: existing.id,
      medicineId: selected.id,
      qty: qtyNumber,
      date,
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
      {!existing && (
        <>
          <div className="span-2">
            <Field label="Nama">
              <input
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nama siswa atau guru"
                autoFocus
                required
              />
            </Field>
          </div>

          <Field label="Kelas / jabatan">
            <input
              className="input"
              list="class-options"
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              placeholder="XI RPL 1"
            />
            <datalist id="class-options">
              {classOptions.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </Field>

          <Field label="Tanggal">
            <input
              className="input"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>

          <div className="span-2">
            <Field label="Keluhan">
              <div className="chip-row">
                {COMPLAINT_SUGGESTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={`chip${complaint === option ? ' is-active' : ''}`}
                    onClick={() => setComplaint(complaint === option ? '' : option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </Field>
          </div>

          {complaint === 'Lainnya' && (
            <div className="span-2">
              <Field label="Keluhan lainnya">
                <input
                  className="input"
                  value={customComplaint}
                  onChange={(event) => setCustomComplaint(event.target.value)}
                  placeholder="Contoh: sakit gigi"
                  autoFocus
                />
              </Field>
            </div>
          )}
        </>
      )}

      <div className="span-2">
        <Field
          label={existing ? 'Obat yang diberikan' : 'Obat (boleh dikosongkan)'}
          hint={selected ? `Sisa stok ${selected.stock} ${selected.unit}` : undefined}
        >
          {state.medicines.length === 0 ? (
            <p className="muted-text">Belum ada obat. Tambahkan dulu di halaman Obat.</p>
          ) : pickable.length === 0 && !selected ? (
            <p className="muted-text">
              {search.trim()
                ? 'Tidak ada obat yang cocok.'
                : 'Semua obat sedang habis. Catat kunjungan tanpa obat, lalu isi stok.'}
            </p>
          ) : (
            <div className="pick">
              <div className="search">
                <Icon name="search" size={15} />
                <input
                  className="input"
                  type="search"
                  placeholder="Cari obat…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Cari obat"
                />
              </div>
              <div className="pick-list">
                {pickable.map((medicine) => (
                  <button
                    key={medicine.id}
                    type="button"
                    className={`pick-item${medicine.id === medicineId ? ' is-active' : ''}`}
                    onClick={() =>
                      setMedicineId(medicine.id === medicineId ? '' : medicine.id)
                    }
                  >
                    <span className="pick-name">{medicine.name}</span>
                    <span className="pick-stock">
                      sisa {medicine.stock} {medicine.unit}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Field>
      </div>

      {selected && (
        <>
          <Field label="Jumlah">
            <div className="stepper">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => changeQty(qtyNumber - 1)}
                aria-label="Kurangi jumlah"
                disabled={qtyNumber <= 1}
              >
                −
              </button>
              <input
                className="input"
                type="number"
                min="1"
                max={selected.stock}
                step="1"
                value={qty}
                onChange={(event) => setQty(event.target.value)}
                aria-label="Jumlah obat"
              />
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => changeQty((Number.isFinite(qtyNumber) ? qtyNumber : 1) + 1)}
                aria-label="Tambah jumlah"
                disabled={qtyNumber >= selected.stock}
              >
                +
              </button>
            </div>
          </Field>

          <Field label="Tanggal">
            <input
              className="input"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>

          <div className="span-2">
            <Field label="Catatan" hint="Opsional, misalnya diminum setelah makan.">
              <input
                className="input"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Catatan pemakaian"
              />
            </Field>
          </div>

          {remaining !== null && remaining >= 0 && (
            <p className="field-hint span-2">
              Sisa setelah diberikan: {remaining} {selected.unit}
            </p>
          )}
        </>
      )}

      {error && <p className="form-error span-2">{error}</p>}

      <div className="modal-inline-foot span-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn btn-primary">
          {selected
            ? existing
              ? 'Beri obat'
              : 'Simpan & beri obat'
            : 'Simpan'}
        </button>
      </div>
    </form>
  )
}
