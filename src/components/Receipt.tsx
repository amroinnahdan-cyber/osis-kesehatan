import type { Medicine, Purchase } from '../types'
import { formatDate, purchaseTotal, rupiah } from '../lib/format'

export function Receipt({ purchase, medicines }: { purchase: Purchase; medicines: Medicine[] }) {
  const itemCount = purchase.items.reduce((sum, item) => sum + item.qty, 0)

  return (
    <div className="print-area receipt">
      <div className="receipt-head">
        <h3>Struk Pembelian Obat</h3>
        <p>Divisi Kesehatan OSIS · Sekolah Developer Indonesia</p>
      </div>

      <div className="receipt-meta">
        <div>
          <span>Kode</span>
          <strong>{purchase.code}</strong>
        </div>
        <div>
          <span>Tanggal</span>
          <strong>{formatDate(purchase.date)}</strong>
        </div>
        <div>
          <span>Supplier</span>
          <strong>{purchase.supplier}</strong>
        </div>
        <div>
          <span>Jumlah item</span>
          <strong>{itemCount} unit</strong>
        </div>
      </div>

      <table className="receipt-table">
        <thead>
          <tr>
            <th>Obat</th>
            <th className="num">Jumlah</th>
            <th className="num">Harga</th>
            <th className="num">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {purchase.items.map((item, index) => {
            const medicine = medicines.find((entry) => entry.id === item.medicineId)
            return (
              <tr key={`${item.medicineId}-${index}`}>
                <td>{medicine?.name ?? 'Obat dihapus'}</td>
                <td className="num">
                  {item.qty} {medicine?.unit ?? ''}
                </td>
                <td className="num">{rupiah(item.unitPrice)}</td>
                <td className="num">{rupiah(item.qty * item.unitPrice)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="receipt-total">
        <span>Total</span>
        <span>{rupiah(purchaseTotal(purchase))}</span>
      </div>

      {purchase.note && <p className="receipt-note">Catatan: {purchase.note}</p>}

      <p className="receipt-foot">
        Harap simpan struk ini sebagai bukti pembelian obat divisi kesehatan.
      </p>
    </div>
  )
}
