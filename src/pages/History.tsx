import { useEffect, useMemo, useState } from 'react'
import type { HistoryTab, Purchase, Usage } from '../types'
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

interface HistoryProps {
  initialTab?: HistoryTab
}

export function History({ initialTab = 'keluar' }: HistoryProps) {
  const { state, cancelUsage, deletePurchase } = useStore()
  const toast = useToast()
  const [tab, setTab] = useState<HistoryTab>(initialTab)
  const [month, setMonth] = useState(currentMonth())
  const [search, setSearch] = useState('')
  const [canceling, setCanceling] = useState<Usage | null>(null)
  const [deleting, setDeleting] = useState<Purchase | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)

  // Alamat lama seperti #struk harus langsung membuka tab yang tepat.
  useEffect(() => {
    if (initialTab) setTab(initialTab)
  }, [initialTab])

  function patientName(id: string): string {
    return state.patients.find((patient) => patient.id === id)?.name ?? 'Pasien dihapus'
  }

  function medicineLabel(id: string): string {
    const medicine = state.medicines.find((item) => item.id === id)
    return medicine ? `${medicine.name} (${medicine.unit})` : 'Obat dihapus'
  }

  const usages = useMemo(() => {
    const query = search.trim().toLowerCase()
    return state.usages
      .filter((usage) => {
        if (month && monthOf(usage.date) !== month) return false
        if (!query) return true
        return (
          patientName(usage.patientId).toLowerCase().includes(query) ||
          medicineLabel(usage.medicineId).toLowerCase().includes(query)
        )
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [state.usages, state.patients, state.medicines, month, search])

  const usageQty = usages.reduce((sum, usage) => sum + usage.qty, 0)

  const purchases = useMemo(() => {
    const query = search.trim().toLowerCase()
    return state.purchases.filter((purchase) => {
      if (month && monthOf(purchase.date) !== month) return false
      if (query && !purchase.supplier.toLowerCase().includes(query)) return false
      return true
    })
  }, [state.purchases, month, search])

  const purchaseGroups = useMemo(() => {
    const map = new Map<string, Purchase[]>()
    for (const purchase of purchases) {
      const key = monthOf(purchase.date)
      map.set(key, [...(map.get(key) ?? []), purchase])
    }
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, items]) => ({
        month: key,
        items: [...items].sort((a, b) => b.date.localeCompare(a.date)),
        total: items.reduce((sum, purchase) => sum + purchaseTotal(purchase), 0),
      }))
  }, [purchases])

  const detail = state.purchases.find((purchase) => purchase.id === detailId) ?? null

  function changeTab(next: HistoryTab) {
    setTab(next)
    setSearch('')
  }

  return (
    <div className="page">
      <section className="panel">
        <div className="panel-head">
          <div className="tabs">
            <button
              type="button"
              className={`chip${tab === 'keluar' ? ' is-active' : ''}`}
              onClick={() => changeTab('keluar')}
            >
              Obat keluar · {state.usages.length}
            </button>
            <button
              type="button"
              className={`chip${tab === 'belanja' ? ' is-active' : ''}`}
              onClick={() => changeTab('belanja')}
            >
              Belanja · {state.purchases.length}
            </button>
          </div>
          {tab === 'belanja' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setFormOpen(true)}>
              <Icon name="plus" size={14} /> Struk
            </button>
          )}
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
                aria-label="Filter bulan"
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
                placeholder={tab === 'keluar' ? 'Cari orang atau obat…' : 'Cari tempat beli…'}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Cari riwayat"
              />
            </div>
          </div>
        </div>

        {tab === 'keluar' ? (
          state.usages.length === 0 ? (
            <div className="panel-body">
              <EmptyState
                title="Belum ada obat keluar"
                description="Obat yang diberikan lewat Catat kunjungan akan muncul di sini."
              />
            </div>
          ) : usages.length === 0 ? (
            <div className="panel-body">
              <p className="muted-text">Tidak ada catatan pada filter ini.</p>
            </div>
          ) : (
            <div className="panel-body">
              <p className="panel-note history-note">
                {usages.length} catatan · {usageQty} unit
              </p>
              <ul className="list">
                {usages.map((usage) => (
                  <li className="list-row" key={usage.id}>
                    <div className="list-main">
                      <strong>{medicineLabel(usage.medicineId)}</strong>
                      <span>
                        {patientName(usage.patientId)} · {formatDate(usage.date)}
                        {usage.note ? ` · ${usage.note}` : ''}
                      </span>
                    </div>
                    <div className="list-actions">
                      <span className="qty-pill">{usage.qty} unit</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setCanceling(usage)}
                      >
                        Batalkan
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )
        ) : state.purchases.length === 0 ? (
          <div className="panel-body">
            <EmptyState
              title="Belum ada struk belanja"
              description="Struk membuat stok bertambah dan rekap belanja bulanan terbentuk otomatis."
              action={
                <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
                  <Icon name="plus" size={15} /> Struk pembelian
                </button>
              }
            />
          </div>
        ) : purchaseGroups.length === 0 ? (
          <div className="panel-body">
            <p className="muted-text">Tidak ada struk pada filter ini.</p>
          </div>
        ) : (
          purchaseGroups.map((group) => (
            <section className="month-group" key={group.month}>
              <div className="month-head">
                <div>
                  <h3>{formatMonth(group.month)}</h3>
                  <span>{group.items.length} struk</span>
                </div>
                <strong>{rupiah(group.total)}</strong>
              </div>
              <div className="panel-body">
                <ul className="list">
                  {group.items.map((purchase) => (
                    <li className="list-row" key={purchase.id}>
                      <div className="list-main">
                        <strong>{purchase.supplier}</strong>
                        <span>
                          {purchase.code} · {formatDate(purchase.date)} ·{' '}
                          {purchase.items.reduce((sum, item) => sum + item.qty, 0)} unit
                          {purchase.receiptPath ? ' · ada foto' : ''}
                        </span>
                      </div>
                      <div className="list-actions">
                        <span className="cell-strong">{rupiah(purchaseTotal(purchase))}</span>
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
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))
        )}
      </section>

      <Modal
        open={formOpen}
        title="Struk pembelian"
        subtitle="Stok obat bertambah otomatis setelah struk disimpan."
        onClose={() => setFormOpen(false)}
        size="lg"
      >
        <PurchaseForm
          onCancel={() => setFormOpen(false)}
          onSaved={(message, date) => {
            setFormOpen(false)
            setMonth(monthOf(date))
            setSearch('')
            toast(message)
          }}
        />
      </Modal>

      <Modal
        open={detail !== null}
        title="Detail struk"
        subtitle="Bisa dicetak sebagai bukti pembelian."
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
            {detail.receiptPath && <ReceiptPhoto path={detail.receiptPath} />}
            <p className="muted-text receipt-hint">
              Untuk mengubah isi struk, hapus struk ini lalu buat struk baru.
            </p>
          </>
        ) : (
          <p className="muted-text">Struk tidak ditemukan.</p>
        )}
      </Modal>

      <Confirm
        open={canceling !== null}
        title="Batalkan pemakaian?"
        message={
          canceling
            ? `${canceling.qty} obat untuk ${patientName(canceling.patientId)} dihapus dari riwayat dan stoknya dikembalikan.`
            : ''
        }
        confirmLabel="Ya, kembalikan stok"
        onClose={() => setCanceling(null)}
        onConfirm={() => {
          if (!canceling) return
          const result = cancelUsage(canceling.id)
          toast(result.message, result.ok ? 'success' : 'error')
          setCanceling(null)
        }}
      />

      <Confirm
        open={deleting !== null}
        title="Hapus struk?"
        message={
          deleting
            ? `Struk ${deleting.code} dihapus, foto struknya ikut dihapus, dan stok obat pada struk ini dikurangi kembali.`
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

function ReceiptPhoto({ path }: { path: string }) {
  const { receiptUrl } = useStore()
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    void receiptUrl(path).then((result) => {
      if (!active) return
      if (result) setUrl(result)
      else setFailed(true)
    })
    return () => {
      active = false
    }
  }, [path, receiptUrl])

  return (
    <div className="receipt-photo">
      <span className="field-label">Foto struk asli</span>
      {failed ? (
        <p className="muted-text">Foto tidak bisa dimuat. Coba buka struk ini lagi.</p>
      ) : url ? (
        <>
          <a href={url} target="_blank" rel="noreferrer">
            <img src={url} alt="Foto struk pembelian" />
          </a>
          <a href={url} target="_blank" rel="noreferrer">
            Buka gambar ukuran penuh
          </a>
        </>
      ) : (
        <p className="muted-text">Memuat foto…</p>
      )}
    </div>
  )
}
