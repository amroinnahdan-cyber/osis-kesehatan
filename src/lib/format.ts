import type { Medicine, Purchase, Usage } from '../types'

const rupiahFormat = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

export function rupiah(value: number): string {
  return rupiahFormat.format(Math.round(value))
}

export function todayISO(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function currentMonth(): string {
  return todayISO().slice(0, 7)
}

export function monthOf(date: string): string {
  return date.slice(0, 7)
}

const longDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function formatDate(iso: string): string {
  if (!iso) return '—'
  const date = new Date(`${iso}T00:00:00`)
  return Number.isNaN(date.getTime()) ? iso : longDate.format(date)
}

const monthFormat = new Intl.DateTimeFormat('id-ID', {
  month: 'long',
  year: 'numeric',
})

export function formatMonth(month: string): string {
  const date = new Date(`${month}-01T00:00:00`)
  return Number.isNaN(date.getTime()) ? month : monthFormat.format(date)
}

export type StockStatus = 'aman' | 'menipis' | 'habis'

export function stockStatus(medicine: Medicine): StockStatus {
  if (medicine.stock <= 0) return 'habis'
  if (medicine.stock <= medicine.minStock) return 'menipis'
  return 'aman'
}

export function stockLabel(status: StockStatus): string {
  if (status === 'habis') return 'Habis'
  if (status === 'menipis') return 'Menipis'
  return 'Aman'
}

export function stockTone(status: StockStatus): 'success' | 'warn' | 'danger' {
  if (status === 'habis') return 'danger'
  if (status === 'menipis') return 'warn'
  return 'success'
}

export function purchaseTotal(purchase: Purchase): number {
  return purchase.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0)
}

export function usageTotalQty(usages: Usage[]): number {
  return usages.reduce((sum, usage) => sum + usage.qty, 0)
}
