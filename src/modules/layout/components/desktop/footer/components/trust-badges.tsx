"use client"

import Image from "next/image"

export function TrustBadges() {
  const badges = [
    {
      image: "/images/banners/footer/Industry grade quality.webp",
      title: "Industry-Grade Quality",
      alt: "Industry-Grade Quality"
    },
    {
      image: "/images/banners/footer/Bulk order discount.webp",
      title: "Bulk Order Discount",
      alt: "Bulk Order Discount"
    },
    {
      image: "/images/banners/footer/AMC friendly spars.webp",
      title: "AMC Friendly Spares",
      alt: "AMC Friendly Spares"
    },
    {
      image: "/images/banners/footer/track your order.webp",
      title: "Track Your Order",
      alt: "Track Your Order"
    }
  ]

  return (
    <div className="w-full bg-gray-50/80 border-t border-gray-200 py-6">
      <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 lg:gap-8 text-center">
          {badges.map((badge, index) => (
            <div key={index} className="flex flex-col items-center justify-center gap-2.5">
              <div className="relative w-14 h-14 sm:w-16 sm:h-16">
                <Image
                  src={badge.image}
                  alt={badge.alt}
                  fill
                  sizes="64px"
                  className="object-contain"
                />
              </div>
              <div className="text-xs sm:text-sm font-semibold text-gray-800">
                {badge.title}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

