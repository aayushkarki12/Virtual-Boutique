'use client'
import { useStore } from '../store/StoreProvider'

export default function WishButton({ productId, name, labelled = false }: { productId: string; name: string; labelled?: boolean }) {
  const { wishlist, toggleWish } = useStore()
  const saved = wishlist.includes(productId)
  return (
    <button onClick={() => toggleWish(productId)} aria-pressed={saved} aria-label={labelled ? undefined : `${saved ? 'Remove' : 'Save'} ${name}`}
      className={labelled ? 'btn btn-quiet' : 'grid h-11 w-11 place-items-center rounded-full bg-ivory/75 transition-colors hover:bg-ivory'}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill={saved ? '#8e2f2c' : 'none'} stroke={saved ? '#8e2f2c' : 'currentColor'} strokeWidth="1.6" aria-hidden="true"><path d="M12 20.500S3.500 15.400 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6.100-8.500 11.200-8.500 11.200Z" /></svg>
      {labelled && (saved ? 'Saved' : 'Save')}
    </button>
  )
}
