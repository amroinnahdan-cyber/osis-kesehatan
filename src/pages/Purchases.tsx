import { useEffect, useMemo, useState } from 'react'
import type { Intent, Purchase } from '../types'
import { useStore } from '../lib/store'
import {
  currentMonth,
  formatDate,
  formatMonth,
  monthOf,
  purchaseTotal,
  rupiah,
} from '../lib/format'
import { Confirm, EmptyState, Icon, Modal, useToast } from '../components/ui'
import { PurchaseForm } from '../components/PurchaseForm'
import { Receipt } from '../components/Receipt'

interface PurchasesProps {
  intent: Intent | null
  clearIntent: () => void
}

export function Purchases({ intent, clearIntent }: PurchasesProps) {
  const { state, deletePurchase } = useStore()
  const toast = useToast()
  const [month, setMonth] = useState(currentMonth())
  const [supplierQuery, setSupplierQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [seedMedicineId, setSeedMedicineId] = useState<string | undefined>(undefined)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Purchase | null>(null)

  useEffect(() => {
    if (intent?.kind !== 'new-purchase') return
    setSeedMedicineId(intent.medicineId)
    setFormOpen(true)
    clearIntent()
  }, [intent, clearIntent])

  const filtered = useMemo(() => {
    const query = supplierQuery.trim().toLowerCase()
    return state.purchases.filter((purchase) => {
      if (month && monthOf(purchase.date) !== month) return false
      if (query && !purchase.supplier.toLowerCase().includes(query)) return false
      return true
    })
  }, [state.purchases, month, supplierQuery])

  const groups = useMemo(() => {
    const map = new Map<string, Purchase[]>()
    for (const purchase of filtered) {
      const key = monthOf(purchase.date)
      const list = map.get(key) ?? []
      list.push(purchase)
      map.set(key, list)
    }
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, items]) => ({
        month: key,
        items: [...items].sort((a, b) => b.date.localeCompare(a.date)),
        total: items.reduce((sum, purchase) => sum + purchaseTotal(purchase), 0),
      }))
  }, [filtered])

  const detail = state.purchases.find((purchase) => purchase.id === detailId) ?? null

  function openForm(medicineId?: string) {
    setSeedMedicineId(medicineId)
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setSeedMedicineId(undefined)
  }

  return (
    <div className="page">
      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Belanja obat</h2>
          <button type="button" className="btn btn-primary" onClick={() => openForm()}>
            <Icon name="plus" size={15} /> Struk pembelian
          </button>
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
                aria-label="Filter bulan struk"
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
                placeholder="Cari supplier…"
                value={supplierQuery}
                onChange={(event) => setSupplierQuery(event.target.value)}
                aria-label="Cari supplier"
              />
            </div>
          </div>
        </div>
      </section>

      {state.purchases.length === 0 ? (
        <EmptyState
          title="Belum ada struk pembelian"
          description="Catat pembelian obat supaya stok bertambah dan rekap belanja bulanan terbentuk otomatis."
          action={
            <button type="button" className="btn btn-primary" onClick={() => openForm()}>
              <Icon name="plus" size={15} /> Struk pembelian pertama
            </button>
          }
        />
      ) : groups.length === 0 ? (
        <EmptyState title="Tidak ada struk" description="Tidak ada struk pada filter ini." />
      ) : (
        groups.map((group) => (
          <section className="month-group" key={group.month}>
            <div className="month-head">
              <div>
                <h3>{formatMonth(group.month)}</h3>
                <span>{group.items.length} struk</span>
              </div>
              <strong>{rupiah(group.total)}</strong>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Tanggal</th>
                    <th>Supplier</th>
                    <th className="num">Item</th>
                    <th className="num">Total</th>
                    <th aria-label="Aksi" />
                  </tr>
                </thead>
                <tbody>
                  {group.items.map((purchase) => (
                    <tr key={purchase.id}>
                      <td>
                        <span className="mono-strong">{purchase.code}</span>
                      </td>
                      <td>{formatDate(purchase.date)}</td>
                      <td>{purchase.supplier}</td>
                      <td className="num">
                        {purchase.items.reduce((sum, item) => sum + item.qty, 0)}
                      </td>
                      <td className="num cell-strong">{rupiah(purchaseTotal(purchase))}</td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setDetailId(purchase.id)}
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            title="Hapus"
                            aria-label={`Hapus ${purchase.code}`}
                            onClick={() => setDeleting(purchase)}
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
          </section>
        ))
      )}

      <Modal
        open={formOpen}
        title="Struk pembelian"
        subtitle="Stok obat bertambah otomatis setelah struk disimpan."
        onClose={closeForm}
        size="lg"
      >
        <PurchaseForm
          key={seedMedicineId ?? 'blank'}
          seedMedicineId={seedMedicineId}
          onCancel={closeForm}
          onSaved={(message, date) => {
            closeForm()
            setMonth(monthOf(date))
            setSupplierQuery('')
            toast(message)
          }}
        />
      </Modal>

      <Modal
        open={detail !== null}
        title="Detail struk"
        subtitle="Struk ini bisa dicetak sebagai bukti pembelian."
        onClose={() => setDetailId(null)}
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDetailId(null)}>
              Tutup
            </button>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Icon name="print" size={15} /> Cetak
            </button>
          </>
        }
      >
        {detail ? (
          <>
            <Receipt purchase={detail} medicines={state.medicines} />
            <p className="muted-text receipt-hint">
              Untuk mengubah isi struk, hapus struk ini lalu buat struk baru.
            </p>
          </>
        ) : (
          <p className="muted-text">Struk tidak ditemukan.</p>
        )}
      </Modal>

      <Confirm
        open={deleting !== null}
        title="Hapus struk?"
        message={
          deleting
            ? `Struk ${deleting.code} akan dihapus dan stok obat pada struk ini dikurangi kembali.`
            : ''
        }
        confirmLabel="Hapus struk"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return
          const result = deletePurchase(deleting.id)
          toast(result.message, result.ok ? 'success' : 'error')
          setDeleting(null)
        }}
      />
    </div>
  )
}
