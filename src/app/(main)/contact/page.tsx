import { Metadata } from "next"
import Image from "next/image"
import { Mail, Phone, MapPin, Clock, ArrowUpRight } from "lucide-react"
import { ContactRouting } from "./contact-routing"
import { getCanonicalUrl } from "@/lib/config/urls"
import { CEDAR_CONTACT } from "@/lib/config/contact"

const GOOGLE_MAPS_DIRECTIONS_URL =
    "https://www.google.com/maps/search/?api=1&query=20%2C+Ground+Floor%2C+Vinayagar+Koil+Street%2C+Kalaivanar+Nagar%2C+Padi%2C+Chennai+600050"

export const metadata: Metadata = {
    title: "Contact Us | Cedar Elevators",
    description: "Get in touch with our team via WhatsApp, Email, or Phone.",
    alternates: {
        canonical: getCanonicalUrl("/contact"),
    },
}

export default function ContactPage() {
    return (
        <div className="relative min-h-screen w-full overflow-hidden bg-slate-950 pb-20 pt-24 md:pt-32">
            {/* Full-Page Background Image (scoped to Contact page) */}
            <Image
                src="/images/contact/contact-hero-bg.png"
                alt=""
                aria-hidden="true"
                fill
                priority
                sizes="100vw"
                className="object-cover object-center pointer-events-none"
            />
            <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/70 to-slate-950/85 pointer-events-none"
            />

            <div className="relative z-10">
                {/* Header */}
                <div className="py-10 sm:py-12 px-4">
                    <div className="container mx-auto max-w-4xl text-center">
                        <span className="type-eyebrow inline-block text-[#E85A24] mb-2">
                            Cedar Elevators
                        </span>
                        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-3">
                            Contact Us
                        </h1>
                        <p className="text-base md:text-lg text-slate-200 max-w-2xl mx-auto">
                            Real humans, engineering expertise. Reach out to us directly.
                        </p>
                    </div>
                </div>

                <div className="container mx-auto px-4 max-w-6xl mt-4">
                    <div className="grid lg:grid-cols-2 gap-8 lg:gap-10">

                        {/* Left Column: Direct Methods */}
                        <div className="space-y-6">
                            <section className="rounded-2xl border border-white/15 bg-white/95 backdrop-blur-sm p-6 sm:p-7 shadow-xl">
                                <h2 className="text-xl font-bold text-gray-900 mb-5">Primary Contact Methods</h2>
                                <div className="grid gap-4">
                                {/* WhatsApp */}
                                <a
                                    href={CEDAR_CONTACT.whatsappHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-4 p-4 sm:p-5 rounded-xl border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/80 transition-colors group"
                                >
                                    <div className="bg-[#25D366] text-white p-3 rounded-full shrink-0">
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" className="w-5 h-5 fill-current">
                                            <path d="M476.9 161.1C435 119.1 379.2 96 319.9 96C197.5 96 97.9 195.6 97.9 318C97.9 357.1 108.1 395.3 127.5 429L96 544L213.7 513.1C246.1 530.8 282.6 540.1 319.8 540.1L319.9 540.1C442.2 540.1 544 440.5 544 318.1C544 258.8 518.8 203.1 476.9 161.1zM319.9 502.7C286.7 502.7 254.2 493.8 225.9 477L219.2 473L149.4 491.3L168 423.2L163.6 416.2C145.1 386.8 135.4 352.9 135.4 318C135.4 216.3 218.2 133.5 320 133.5C369.3 133.5 415.6 152.7 450.4 187.6C485.2 222.5 506.6 268.8 506.5 318.1C506.5 419.9 421.6 502.7 319.9 502.7zM421.1 364.5C415.6 361.7 388.3 348.3 383.2 346.5C378.1 344.6 374.4 343.7 370.7 349.3C367 354.9 356.4 367.3 353.1 371.1C349.9 374.8 346.6 375.3 341.1 372.5C308.5 356.2 287.1 343.4 265.6 306.5C259.9 296.7 271.3 297.4 281.9 276.2C283.7 272.5 282.8 269.3 281.4 266.5C280 263.7 268.9 236.4 264.3 225.3C259.8 214.5 255.2 216 251.8 215.8C248.6 215.6 244.9 215.6 241.2 215.6C237.5 215.6 231.5 217 226.4 222.5C221.3 228.1 207 241.5 207 268.8C207 296.1 226.9 322.5 229.6 326.2C232.4 329.9 268.7 385.9 324.4 410C359.6 425.2 373.4 426.5 391 423.9C401.7 422.3 423.8 410.5 428.4 397.5C433 384.5 433 373.4 431.6 371.1C430.3 368.6 426.6 367.2 421.1 364.5z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-gray-900 group-hover:text-emerald-700">Chat on WhatsApp</h3>
                                        <p className="text-sm text-gray-600">Fastest response (9:30 AM – 7:00 PM)</p>
                                    </div>
                                </a>

                                {/* Email */}
                                <a
                                    href={CEDAR_CONTACT.emailHref}
                                    className="flex items-center gap-4 p-4 sm:p-5 rounded-xl border border-gray-200 hover:border-orange-300 hover:bg-orange-50/70 transition-colors group"
                                >
                                    <div className="bg-gray-100 text-gray-600 p-3 rounded-full shrink-0 group-hover:bg-orange-100 group-hover:text-[#E85A24] transition-colors">
                                        <Mail size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-gray-900 group-hover:text-[#C2410C]">Email Support</h3>
                                        <p className="text-sm text-gray-600">{CEDAR_CONTACT.email}</p>
                                    </div>
                                </a>

                                {/* Phone (two individually clickable numbers) */}
                                <div className="flex items-center gap-4 p-4 sm:p-5 rounded-xl border border-gray-200 hover:border-orange-300 hover:bg-orange-50/70 transition-colors group">
                                    <div className="bg-gray-100 text-gray-600 p-3 rounded-full shrink-0 group-hover:bg-orange-100 group-hover:text-[#E85A24] transition-colors">
                                        <Phone size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-gray-900 group-hover:text-[#C2410C]">Phone Support</h3>
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-gray-600">
                                            <a
                                                href={CEDAR_CONTACT.phoneHref}
                                                className="hover:text-[#E85A24] font-medium transition-colors"
                                            >
                                                {CEDAR_CONTACT.phoneDisplay}
                                            </a>
                                            <span className="text-gray-300">|</span>
                                            <a
                                                href="tel:04431622669"
                                                className="hover:text-[#E85A24] font-medium transition-colors"
                                            >
                                                044-31622669
                                            </a>
                                            <span className="text-xs text-gray-500">(Mon–Sat)</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </section>

                            {/* Smart Routing */}
                            <section className="rounded-2xl border border-white/15 bg-white/95 backdrop-blur-sm p-6 sm:p-7 shadow-xl">
                                <ContactRouting />
                            </section>
                        </div>

                        {/* Right Column: Address & Map */}
                        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl border border-white/15 overflow-hidden h-fit">
                        {/* Real Map Integration */}
                        <div className="h-80 w-full bg-gray-100 relative">
                            <iframe
                                src="https://maps.google.com/maps?q=20%2C%20Ground%20Floor%2C%20Vinayagar%20Koil%20Street%2C%20Kalaivanar%20Nagar%2C%20Padi%2C%20Chennai%20-%20600050&t=&z=15&ie=UTF8&iwloc=&output=embed"
                                width="100%"
                                height="100%"
                                style={{ border: 0 }}
                                allowFullScreen
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                                title="Cedar Elevators Location Map"
                                aria-label="Map showing Cedar Elevators location in Padi, Chennai"
                            ></iframe>
                        </div>

                        <div className="p-8 space-y-6">
                            <div>
                                <h3 className="font-semibold text-gray-900 flex items-center gap-2 mb-2">
                                    <MapPin size={18} className="text-[#E85A24]" />
                                    Visit Us
                                </h3>
                                <p className="text-gray-600 leading-relaxed pl-7 text-sm">
                                    20, Ground Floor, Vinayagar Koil Street,<br />
                                    Kalaivanar Nagar, Padi, Chennai - 600050, Tamil Nadu, India
                                </p>
                                <a
                                    href={GOOGLE_MAPS_DIRECTIONS_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 pl-7 mt-2.5 text-sm font-medium text-[#E85A24] hover:text-[#C2410C] transition-colors"
                                >
                                    <span>Get Directions</span>
                                    <ArrowUpRight size={15} />
                                </a>
                            </div>

                            <div className="border-t border-gray-100 pt-6">
                                <h3 className="font-semibold text-gray-900 flex items-center gap-2 mb-2">
                                    <Clock size={18} className="text-gray-400" />
                                    Business Hours
                                </h3>
                                <div className="pl-7 space-y-1 text-sm text-gray-600">
                                    <div className="flex justify-between max-w-xs">
                                        <span>Monday - Saturday:</span>
                                        <span className="font-medium text-gray-900">9:30 AM - 7:00 PM</span>
                                    </div>
                                    <div className="flex justify-between max-w-xs text-gray-600">
                                        <span>Sunday:</span>
                                        <span>Closed</span>
                                    </div>
                                </div>
                            </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

