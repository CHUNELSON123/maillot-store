import Link from 'next/link';

export default function PaymentResultPage() {
  return <main className="mx-auto max-w-xl px-5 py-20 text-center"><h1 className="text-2xl font-bold">Online payment unavailable</h1><p className="mt-4 text-sm text-neutral-600">Online payment is temporarily unavailable. Please contact Maillot Store through WhatsApp to place and complete your order.</p><Link href="/checkout" className="mt-6 inline-flex bg-[#D4AF37] px-5 py-3 text-sm font-bold">Return to checkout</Link></main>;
}
