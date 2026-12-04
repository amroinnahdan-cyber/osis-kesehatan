import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Medicine, Result } from '../types'
import { UNIT_SUGGESTIONS } from '../types'
import { useStore } from '../lib/store'
import type { MedicineInput } from '../lib/store'
import { formatDate, rupiah, stockLabel, stockStatus, stockTone } from '../lib/format'
import { Badge, Confirm, EmptyState, Field, Icon, Modal, useToast } from '../components/ui'
import { QuickStockForm } from '../components/QuickStockForm'

type Filter = 'semua' | 'perlu' | 'habis'

export function Medicines() {
  const { state, addMedicine, updateMedicine, deleteMedicine } = useStore()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('semua')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Medicine | null>(null)
  const [deleting, setDeleting] = useState<Medicine | null>(null)
  const [stockFor, setStockFor] = useState<string | null>(null)

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    const weight = { habis: 0, menipis: 1, aman: 2 }
    return state.medicines
      .filter((medicine) => {
        if (query && !medicine.name.toLowerCase().includes(query)) return false
        const status = stockStatus(medicine)
        if (filter === 'habis' && status !== 'habis') return false
        if (filter === 'perlu' && status === 'aman') return false
        return true
      })
      .sort(
        (a, b) =>
          weight[stockStatus(a)] - weight[stockStatus(b)] || a.name.localeCompare(b.name),
      )
  }, [state.medicines, search, filter])

  const counts = useMemo(() => {
    const result = { perlu: 0, habis: 0 }
    for (const medicine of state.medicines) {
      const status = stockStatus(medicine)
      if (status === 'habis') {
        result.habis += 1
        result.perlu += 1
      } else if (status === 'menipis') {
        result.perlu += 1
      }
    }
    return result
  }, [state.medicines])

  const stockMedicine = state.medicines.find((medicine) => medicine.id === stockFor) ?? null

  function openNew() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(medicine: Medicine) {
    setEditing(medicine)
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setEditing(null)
  }

  function save(input: MedicineInput): Result {
    return editing ? updateMedicine(editing.id, input) : addMedicine(input)
  }

  return (
    <div className="page">
      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Stok obat</h2>
          <button type="button" className="btn btn-primary" onClick={openNew}>
            <Icon name="plus" size={15} /> Tambah obat
          </button>
        </div>
        <div className="panel-body">
          <div className="filters">
            <div className="search">
              <Icon name="search" size={15} />
              <input
                className="input"
                type="search"
                placeholder="Cari nama obat…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Cari obat"
              />
            </div>
            <div className="chips">
              <button
                type="button"
                className={`chip${filter === 'semua' ? ' is-active' : ''}`}
                onClick={() => setFilter('semua')}
              >
                Semua · {state.medicines.length}
              </button>
              <button
                type="button"
                className={`chip${filter === 'perlu' ? ' is-active' : ''}`}
                onClick={() => setFilter('perlu')}
              >
                Perlu dibeli · {counts.perlu}
              </button>
              <button
                type="button"
                className={`chip${filter === 'habis' ? ' is-active' : ''}`}
                onClick={() => setFilter('habis')}
              >
                Habis · {counts.habis}
              </button>
            </div>
          </div>
        </div>

        {state.medicines.length === 0 ? (
          <div className="panel-body">
            <EmptyState
              title="Belum ada obat"
              description="Catat obat yang ada di UKS beserta stok dan batas menipisnya."
              action={
                <button type="button" className="btn btn-primary" onClick={openNew}>
                  <Icon name="plus" size={15} /> Tambah obat
                </button>
              }
            />
          </div>
        ) : visible.length === 0 ? (
          <div className="panel-body">
            <p className="muted-text">Tidak ada obat yang cocok.</p>
          </div>
        ) : (
          <ul className="med-list">
            {visible.map((medicine) => {
              const status = stockStatus(medicine)
              return (
                <li className="med-row" key={medicine.id}>
                  <div className="med-name">
                    <strong>{medicine.name}</strong>
                    <span className="med-sub">
                      dicatat {formatDate(medicine.createdAt)}
                      {medicine.price === null ? '' : ` · ${rupiah(medicine.price)} / ${medicine.unit}`}
                    </span>
                  </div>
                  <div className="med-qty">
                    <strong>{medicine.stock}</strong>
                    <span>{medicine.unit}</span>
                  </div>
                  <div className="med-status">
                    <Badge tone={stockTone(status)}>{stockLabel(status)}</Badge>
                  </div>
                  <div className="med-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setStockFor(medicine.id)}
                    >
                      <Icon name="plus" size={13} /> stok
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Ubah"
                      aria-label={`Ubah ${medicine.name}`}
                      onClick={() => openEdit(medicine)}
                    >
                      <Icon name="edit" size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Hapus"
                      aria-label={`Hapus ${medicine.name}`}
                      onClick={() => setDeleting(medicine)}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <Modal
        open={formOpen}
        title={editing ? 'Ubah obat' : 'Tambah obat'}
        subtitle="Stok dipakai saat memberi obat ke orang sakit."
        onClose={closeForm}
        size="md"
      >
        <MedicineForm
          key={editing?.id ?? 'new'}
          initial={editing}
          onCancel={closeForm}
          onSave={save}
          onSuccess={(message) => {
            closeForm()
            toast(message)
          }}
        />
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

      <Confirm
        open={deleting !== null}
        title="Hapus obat?"
        message={`Hapus "${deleting?.name ?? ''}" dari daftar? Obat yang sudah punya riwayat tidak bisa dihapus.`}
        confirmLabel="Hapus obat"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return
          const result = deleteMedicine(deleting.id)
          toast(result.message, result.ok ? 'success' : 'error')
          setDeleting(null)
        }}
      />
    </div>
  )
}

interface MedicineFormProps {
  initial: Medicine | null
  onCancel: () => void
  onSave: (input: MedicineInput) => Result
  onSuccess: (message: string) => void
}

function MedicineForm({ initial, onCancel, onSave, onSuccess }: MedicineFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [unit, setUnit] = useState(initial?.unit ?? 'Tablet')
  const [stock, setStock] = useState(initial ? String(initial.stock) : '')
  const [minStock, setMinStock] = useState(initial ? String(initial.minStock) : '2')
  const [price, setPrice] = useState(
    initial && initial.price !== null ? String(initial.price) : '',
  )
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const stockNumber = Number(stock.replace(',', '.'))
    const minStockNumber = Number(minStock.replace(',', '.'))
    const priceNumber = price.trim() === '' ? null : Number(price.replace(',', '.'))
    if (!Number.isFinite(stockNumber) || stockNumber < 0) {
      setError('Stok awal harus angka 0 atau lebih.')
      return
    }
    if (!Number.isFinite(minStockNumber) || minStockNumber < 0) {
      setError('Batas menipis harus angka 0 atau lebih.')
      return
    }
    if (priceNumber !== null && (!Number.isFinite(priceNumber) || priceNumber < 0)) {
      setError('Harga harus angka 0 atau lebih, atau dibiarkan kosong.')
      return
    }
    setError('')
    const result = onSave({
      name,
      unit,
      stock: stockNumber,
      minStock: minStockNumber,
      price: priceNumber,
    })
    if (!result.ok) {
      setError(result.message)
      return
    }
    onSuccess(result.message)
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <div className="span-2">
        <Field label="Nama obat">
          <input
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Paracetamol"
            required
            autoFocus
          />
        </Field>
      </div>

      <Field label="Satuan" hint="Bisa ketik sendiri bila berbeda.">
        <input
          className="input"
          list="unit-options"
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
          required
        />
      </Field>
      <datalist id="unit-options">
        {UNIT_SUGGESTIONS.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>

      <Field
        label={initial ? 'Stok sekarang' : 'Stok awal'}
        hint={initial ? 'Ubah bila setelah stok dihitung ulang.' : 'Jumlah yang ada saat dicatat.'}
      >
        <input
          className="input"
          type="number"
          min="0"
          step="1"
          value={stock}
          onChange={(event) => setStock(event.target.value)}
          required
        />
      </Field>

      <Field label="Batas menipis" hint="Peringatan muncul bila sisa sama atau di bawah angka ini.">
        <input
          className="input"
          type="number"
          min="0"
          step="1"
          value={minStock}
          onChange={(event) => setMinStock(event.target.value)}
          required
        />
      </Field>

      <Field label="Harga satuan" hint="Opsional, dipakai untuk rekap belanja.">
        <input
          className="input"
          type="number"
          min="0"
          step="1"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          placeholder="Kosongkan bila belum tahu"
        />
      </Field>

      {error && <p className="form-error span-2">{error}</p>}

      <div className="modal-inline-foot span-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn btn-primary">
          {initial ? 'Simpan perubahan' : 'Tambah obat'}
        </button>
      </div>
    </form>
  )
}
