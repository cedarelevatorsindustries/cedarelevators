"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { MapPin, Phone, Mail, ChevronUp } from "lucide-react"
import { getStoreSettings } from "@/lib/services/settings"
import { CEDAR_CONTACT } from "@/lib/config/contact"
import { SocialIcons } from "./components/social-icons"
import { TrustBadges } from "./components/trust-badges"

interface FooterProps {
  isAuthenticated?: boolean
}

export default function Footer({ isAuthenticated = false }: FooterProps) {
  const [contactPhone, setContactPhone] = useState<string>(CEDAR_CONTACT.phoneDisplay)
  const [contactEmail, setContactEmail] = useState<string>(CEDAR_CONTACT.email)
  const [socialMedia, setSocialMedia] = useState<Record<string, string> | null>(null)
  const [whatsappNumber, setWhatsappNumber] = useState<string | null>(null)
  const [address, setAddress] = useState({
    line1: "20, Ground Floor, Vinayagar Koil Street, Kalaivanar Nagar, Padi",
    line2: "Chennai - Tamil Nadu - 600050, India"
  })

  useEffect(() => {
    async function fetchSettings() {
      try {
        const { data } = await getStoreSettings()
        if (data?.support_phone) {
          setContactPhone(data.support_phone)
        }
        if (data?.support_email) {
          // Ensure domain is cedarelevators.in
          const email = data.support_email.replace("@cedarelevator.com", "@cedarelevators.in")
          setContactEmail(email)
        }
        if (data?.social_media) {
          setSocialMedia(data.social_media)
        }
        if (data?.whatsapp_number !== undefined) {
          setWhatsappNumber(data.whatsapp_number)
        }
        if (data?.address_line1 || data?.address_line2 || data?.city || data?.state || data?.postal_code) {
          const line1 = data.address_line1 || address.line1
          const cityStateZip = [data.city, data.state, data.postal_code].filter(Boolean).join(" - ")
          const line2 = [cityStateZip, data.country].filter(Boolean).join(", ")
          setAddress({ line1, line2 })
        }
      } catch (error) {
        console.error("Failed to fetch store settings for footer", error)
      }
    }

    fetchSettings()
  }, [])

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  return (
    <footer className="w-full bg-white border-t border-gray-200 text-gray-900 pb-20 md:pb-0">
      {/* Main Footer Content */}
      <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12 py-10 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          {/* Column 1: Logo & Company Description (+ Contact Info on Mobile) */}
          <div className="flex flex-col">
            <Link href="/" className="inline-block mb-4">
              <Image
                src="/logo/cedarelevators.png"
                alt="Cedar Elevators Industries"
                width={160}
                height={67}
                className="h-16 md:h-20 w-auto object-contain"
              />
            </Link>

            <p className="text-gray-800 text-base mb-2.5 leading-relaxed font-bold italic">
              Premium lift components for every project
            </p>

            <p className="text-gray-600 text-sm leading-relaxed">
              Cedar Elevators Industries provides precision-engineered elevator components and vertical transportation solutions for modern infrastructure.
            </p>

            {/* Mobile Contact Info right below description */}
            <div className="mt-5 pt-4 border-t border-gray-100 space-y-2.5 md:hidden">
              <div className="flex items-start gap-2.5 text-xs text-gray-600">
                <MapPin size={15} className="text-[#E85A24] mt-0.5 flex-shrink-0" />
                <div className="leading-snug">
                  <span>{address.line1}, {address.line2}</span>
                </div>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-gray-600">
                <Phone size={15} className="text-[#E85A24] flex-shrink-0" />
                <a
                  href={`tel:${contactPhone.replace(/\s+/g, "")}`}
                  className="hover:text-[#E85A24] transition-colors font-medium"
                >
                  {contactPhone}
                </a>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-gray-600">
                <Mail size={15} className="text-[#E85A24] flex-shrink-0" />
                <a
                  href={`mailto:${contactEmail}`}
                  className="hover:text-[#E85A24] transition-colors"
                >
                  {contactEmail}
                </a>
              </div>
              <div className="pt-2">
                <SocialIcons socialMedia={socialMedia} whatsappNumber={whatsappNumber} />
              </div>
            </div>
          </div>

          {/* Mobile Compact 2-Column Minimal Links */}
          <div className="grid grid-cols-2 gap-6 md:hidden pt-1 border-t border-gray-100">
            <div className="flex flex-col pt-4">
              <h4 className="font-semibold text-gray-900 mb-3 text-xs tracking-wider uppercase">
                EXPLORE
              </h4>
              <ul className="space-y-2.5 text-xs text-gray-600">
                <li>
                  <Link href="/categories" className="hover:text-[#E85A24] transition-colors">
                    Categories
                  </Link>
                </li>
                <li>
                  <Link href="/#services-section" className="hover:text-[#E85A24] transition-colors">
                    Services
                  </Link>
                </li>
                <li>
                  <Link href="/quotes/track" className="hover:text-[#E85A24] transition-colors">
                    Track Quote
                  </Link>
                </li>
              </ul>
            </div>

            <div className="flex flex-col pt-4">
              <h4 className="font-semibold text-gray-900 mb-3 text-xs tracking-wider uppercase">
                COMPANY
              </h4>
              <ul className="space-y-2.5 text-xs text-gray-600">
                <li>
                  <Link href="/#about-section" className="hover:text-[#E85A24] transition-colors">
                    About Cedar
                  </Link>
                </li>
                <li>
                  <Link href="/#why-choose" className="hover:text-[#E85A24] transition-colors">
                    Why Choose
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-[#E85A24] transition-colors">
                    Policies
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Column 2: Explore (Desktop) */}
          <div className="hidden md:flex flex-col">
            <h4 className="font-semibold text-gray-900 mb-6 text-sm tracking-wider uppercase">
              EXPLORE
            </h4>
            <ul className="space-y-3 text-sm text-gray-600">
              <li>
                <Link href="/products" className="hover:text-[#E85A24] transition-colors">
                  All Products
                </Link>
              </li>
              <li>
                <Link href="/categories" className="hover:text-[#E85A24] transition-colors">
                  Browse Categories
                </Link>
              </li>
              <li>
                <Link href="/#applications" className="hover:text-[#E85A24] transition-colors">
                  Shop by Application
                </Link>
              </li>
              <li>
                <Link href="/#elevator-types" className="hover:text-[#E85A24] transition-colors">
                  Shop by Elevator Type
                </Link>
              </li>
              <li>
                <Link href="/#featured-products" className="hover:text-[#E85A24] transition-colors">
                  Featured Products
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Company & Support (Desktop) */}
          <div className="hidden md:flex flex-col">
            <h4 className="font-semibold text-gray-900 mb-6 text-sm tracking-wider uppercase">
              COMPANY & SUPPORT
            </h4>
            <ul className="space-y-3 text-sm text-gray-600">
              <li>
                <Link href="/#about-section" className="hover:text-[#E85A24] transition-colors">
                  About Cedar
                </Link>
              </li>
              <li>
                <Link href="/#why-choose" className="hover:text-[#E85A24] transition-colors">
                  Why Choose Cedar
                </Link>
              </li>
              <li>
                <Link href="/quotes/new" className="text-orange-700 hover:text-orange-800 font-medium transition-colors">
                  Request a Quote
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#E85A24] transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#E85A24] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#E85A24] transition-colors">
                  Terms & Conditions
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact Information & Follow Us (Desktop) */}
          <div className="hidden md:flex flex-col">
            <h4 className="font-semibold text-gray-900 mb-6 text-sm tracking-wider uppercase">
              CONTACT US
            </h4>

            <div className="space-y-3 mb-8">
              <div className="flex items-start gap-3 text-sm text-gray-600">
                <MapPin size={18} className="text-[#E85A24] mt-0.5 flex-shrink-0" />
                <div className="leading-snug">
                  <div>{address.line1}</div>
                  <div>{address.line2}</div>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm text-gray-600">
                <Phone size={18} className="text-[#E85A24] flex-shrink-0" />
                <a
                  href={`tel:${contactPhone.replace(/\s+/g, "")}`}
                  className="hover:text-[#E85A24] transition-colors font-medium"
                >
                  {contactPhone}
                </a>
              </div>

              <div className="flex items-center gap-3 text-sm text-gray-600">
                <Mail size={18} className="text-[#E85A24] flex-shrink-0" />
                <a
                  href={`mailto:${contactEmail}`}
                  className="hover:text-[#E85A24] transition-colors"
                >
                  {contactEmail}
                </a>
              </div>
            </div>

            {/* Follow Us / Social Icons */}
            <div className="pt-2 border-t border-gray-100">
              <h4 className="font-semibold text-gray-900 mb-1.5 text-sm tracking-wider uppercase">
                FOLLOW US
              </h4>
              <p className="text-sm text-gray-600 mb-3">Stay connected with us</p>
              <SocialIcons socialMedia={socialMedia} whatsappNumber={whatsappNumber} />
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width Trust & Feature Badges */}
      <TrustBadges />

      {/* Bottom Copyright Bar - Classic Style */}
      <div className="bg-white border-t border-gray-200 py-4">
        <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Copyright Notice */}
            <div className="text-sm text-gray-700">
              © {new Date().getFullYear()} Cedar Elevators Industries. All Rights Reserved.
            </div>

            {/* Right: Back to Top + Credit */}
            <div className="flex items-center gap-4">
              <button
                onClick={scrollToTop}
                className="flex items-center justify-center w-6 h-6 bg-gradient-to-tr from-[#C2410C] via-[#E85A24] to-[#FB923C] text-white rounded-full hover:opacity-90 active:scale-95 transition-all shadow-sm hover:shadow cursor-pointer"
                aria-label="Back to top"
              >
                <ChevronUp size={13} />
              </button>

              <div className="text-sm text-gray-700">
                Crafted by{" "}
                <a
                  href="https://themergex.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#E85A24] hover:text-[#C2410C] transition-colors font-medium"
                >
                  Mergex
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
