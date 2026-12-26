/* Reused from the E-commerce project. The card mirrors what the shopper types.
   Stripe keeps the real number inside its own iframes, so this only ever shows
   the brand, typing activity and, once Stripe reports them, the last 4 digits. */
import { SITE_NAME } from '@/lib/config'

const BRANDS: Record<string, { label: string; theme: string }> = {
  visa: { label: 'VISA', theme: 'card-theme-visa' },
  mastercard: { label: 'mastercard', theme: 'card-theme-mastercard' },
  amex: { label: 'AMEX', theme: 'card-theme-amex' },
  discover: { label: 'DISCOVER', theme: 'card-theme-discover' },
  diners: { label: 'DINERS', theme: 'card-theme-default' },
  jcb: { label: 'JCB', theme: 'card-theme-default' },
  unionpay: { label: 'UnionPay', theme: 'card-theme-default' }
}

export type CardStatus = 'processing' | 'paid' | null
type Props = {
  brand: string; name: string; last4?: string | null; expiry?: string | null
  focused: string | null; typingTick: number; numberComplete: boolean; cvcComplete: boolean; status: CardStatus
}

export default function PaymentCard({ brand, name, last4, expiry, focused, typingTick, numberComplete, cvcComplete, status }: Props) {
  const info = BRANDS[brand] ?? { label: '', theme: 'card-theme-default' }
  const groups = ['••••', '••••', '••••', last4 || '••••']
  return (
    <div className={`payment-card-scene ${status ? `is-${status}` : ''}`} aria-hidden="true">
      <div className={`payment-card ${focused === 'cvc' ? 'is-flipped' : ''}`}>
        <div className={`payment-card-face payment-card-front ${info.theme}`}>
          <div className="payment-card-sheen" />
          <div className="flex items-start justify-between">
            <div className="flex items-center">
              <div className="payment-card-chip" />
              <div className="payment-card-contactless"><span /><span /><span /></div>
            </div>
            <div className="text-right">
              <p className="payment-card-store">{SITE_NAME}</p>
            </div>
          </div>
          <div className={`payment-card-field-number ${focused === 'number' ? 'is-focused' : ''}`}>
            {/* The key changes on every keystroke so the shimmer replays. */}
            <div key={typingTick} className={`payment-card-number ${typingTick > 0 && !numberComplete ? 'is-typing' : ''} ${numberComplete ? 'is-complete' : ''}`}>
              {groups.map((group, i) => <span key={i} style={{ transitionDelay: `${i * 60}ms` }}>{group}</span>)}
            </div>
          </div>
          <div className="flex items-end justify-between">
            <div className="flex" style={{ gap: 22 }}>
              <div className={`payment-card-field ${focused === 'name' ? 'is-focused' : ''}`}>
                <p className="payment-card-label">Cardholder</p>
                <p className="payment-card-value payment-card-name">{name ? name.toUpperCase() : 'YOUR NAME'}</p>
              </div>
              <div className={`payment-card-field ${focused === 'expiry' ? 'is-focused' : ''}`}>
                <p className="payment-card-label">Expires</p>
                <p className="payment-card-value">{expiry || 'MM/YY'}</p>
              </div>
            </div>
            <p key={brand} className="payment-card-brand">{info.label}</p>
          </div>
        </div>
        <div className={`payment-card-face payment-card-back ${info.theme}`}>
          <div className="payment-card-stripe" />
          <div className="payment-card-signature">
            <div className="payment-card-signature-lines" />
            <div className={`payment-card-cvc ${cvcComplete ? 'is-complete' : ''}`}>{cvcComplete ? '•••' : '___'}</div>
          </div>
          <p className="payment-card-back-note">The security code is kept by Stripe and never reaches this store.</p>
          <p className="payment-card-brand payment-card-brand-back">{info.label}</p>
        </div>
      </div>
      <div className="payment-card-glow" />
    </div>
  )
}
