"use client"

import Link from "next/link"

export function QuickLinksColumn() {
  return (
    <div className="col-span-2">
      <h4 className="font-semibold text-gray-900 mb-6">QUICK LINKS</h4>
      <ul className="space-y-3 text-sm text-gray-600">
        <li><Link href="/quotes/new" className="hover:text-[#E85A24] transition-colors">Request Quote</Link></li>
        <li><Link href="/products" className="hover:text-[#E85A24] transition-colors">All Products</Link></li>
        <li><Link href="/contact" className="hover:text-[#E85A24] transition-colors">Contact Support</Link></li>
      </ul>
    </div>
  )
}

