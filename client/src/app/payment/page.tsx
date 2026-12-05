'use client';

import Link from 'next/link';
import { CustomerLayout } from '@/modules/customer/components/customer-layout';

const paymentMethods = ['MTN Mobile Money', 'Orange Money', 'Bank Card', 'Cash Before Delivery'];

export default function PaymentPage() {
  return <CustomerLayout><main className="mx-auto max-w-2xl px-5 py-10"><h1 className="text-2xl font-extrabold">Payment methods</h1><p role="status" className="mt-3 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">Online payment is temporarily unavailable. Please place and complete your order through WhatsApp.</p><fieldset className="mt-6 space-y-2" disabled><legend className="mb-3 text-sm font-bold">Currently unavailable</legend>{paymentMethods.map(method => <div key={method} aria-disabled="true" className="border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-500">{method} <span className="ml-2 text-xs">Temporarily unavailable</span></div>)}</fieldset><Link href="/checkout" className="mt-6 inline-flex bg-[#D4AF37] px-5 py-3 text-sm font-bold text-black">Return to checkout and order through WhatsApp</Link></main></CustomerLayout>;
}
