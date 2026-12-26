import { STATUS_LABELS, type OrderStatus } from '@/lib/types'

const COLOURS: Record<OrderStatus, string> = { awaiting_payment: 'bg-linen text-ink', confirmed: 'bg-champagne/45 text-ink', shipped: 'bg-walnut text-ivory', delivered: 'bg-moss text-ivory', cancelled: 'bg-garnet text-ivory' }
export default function OrderBadge({ status }: { status: OrderStatus }) {
  return <span className={`inline-block whitespace-nowrap rounded-[3px] px-2.5 py-1 text-sm ${COLOURS[status]}`}>{STATUS_LABELS[status]}</span>
}
