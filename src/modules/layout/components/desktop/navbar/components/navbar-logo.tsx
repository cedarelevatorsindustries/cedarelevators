"use client"

import Image from "next/image"
import LocalizedClientLink from "@components/ui/localized-client-link"

interface NavbarLogoProps {
  isTransparent?: boolean
}

export function NavbarLogo({}: NavbarLogoProps = {}) {
  return (
    <LocalizedClientLink
      href="/"
      className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
      aria-label="Cedar Elevators - Return to homepage"
    >
      <Image
        src="/logo/CEIicon.png"
        alt="Cedar Elevators Icon"
        width={32}
        height={32}
        className="h-8 w-8 shrink-0 object-contain transition-all duration-300"
        priority
      />
      <Image
        src="/logo/cedarelevatorstypo.png"
        alt="Cedar Elevators"
        width={240}
        height={80}
        className="h-8 w-auto transition-all duration-300"
        priority
      />
    </LocalizedClientLink>
  )
}
