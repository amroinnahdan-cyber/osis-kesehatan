export const UNIT_SUGGESTIONS = ['Tablet', 'Kapsul', 'Botol', 'Sachet', 'Tube']

export const COMPLAINT_SUGGESTIONS = ['Pusing', 'Demam', 'Maag', 'Batuk', 'Luka', 'Lainnya']

export interface Medicine {
  id: string
  name: string
  unit: string
  stock: number
  minStock: number
  price: number | null
  createdAt: string
}

export type PatientStatus = 'aktif' | 'sembuh'

export interface Patient {
  id: string
  name: string
  className: string
  complaint: string
  startedAt: string
  status: PatientStatus
  recoveredAt: string | null
  note: string
}

export interface Usage {
  id: string
  patientId: string
  medicineId: string
  qty: number
  date: string
  note: string
}

export interface PurchaseItem {
  medicineId: string
  qty: number
  unitPrice: number
}

export interface Purchase {
  id: string
  code: string
  date: string
  supplier: string
  items: PurchaseItem[]
  note: string
  /** Jalur foto struk asli di Storage (bucket "struk"). */
  receiptPath?: string | null
}

export interface AppState {
  version: 1
  medicines: Medicine[]
  patients: Patient[]
  usages: Usage[]
  purchases: Purchase[]
}

export type PageKey = 'hari-ini' | 'obat' | 'riwayat' | 'cadangan'

export type HistoryTab = 'keluar' | 'belanja'

export interface Result {
  ok: boolean
  message: string
}
