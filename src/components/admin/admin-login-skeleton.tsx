"use client"

export function AdminLoginSkeleton() {
  return (
    <div
      className="fixed inset-0 h-[100dvh] max-h-[100dvh] w-full flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: "#000000" }}
      aria-label="Loading admin login"
    >
      {/* 1. Desktop View (min-width: 768px): Split Card Layout */}
      <div
        className="hidden md:flex h-full w-full p-2 lg:p-3 items-stretch justify-between overflow-hidden"
        style={{ backgroundColor: "#000000" }}
      >
        {/* Left Side: Video Showcase Card Skeleton */}
        <div
          className="w-1/2 relative rounded-xl lg:rounded-2xl overflow-hidden border border-zinc-800/80 shadow-2xl flex flex-col justify-between h-full animate-pulse"
          style={{ backgroundColor: "#090a0c" }}
        >
          {/* Brand Logo Skeleton */}
          <div className="relative z-20 p-5 lg:p-7">
            <div className="h-9 lg:h-11 w-40 rounded-lg bg-zinc-800/70" />
          </div>

          {/* Bottom Machinery Info Placeholder */}
          <div className="relative z-20 p-5 lg:p-7 space-y-2">
            <div className="h-5 w-48 rounded bg-zinc-800/60" />
            <div className="h-4 w-72 rounded bg-zinc-900/70" />
          </div>
        </div>

        {/* Right Side: Login Form Skeleton */}
        <div
          className="w-1/2 flex items-center justify-center p-6 lg:p-12 relative overflow-hidden"
          style={{ backgroundColor: "#000000" }}
        >
          <div className="w-full max-w-[400px] mx-auto my-auto py-2 space-y-6 animate-pulse">
            {/* Header */}
            <div className="space-y-2">
              <div className="h-8 w-48 rounded-lg bg-zinc-800/90" />
              <div className="h-4 w-60 rounded bg-zinc-900/90" />
            </div>

            {/* Email Field Skeleton */}
            <div className="space-y-2">
              <div className="h-3.5 w-24 rounded bg-zinc-800/70" />
              <div className="w-full h-12 rounded-lg bg-[#121316] border border-zinc-800/90" />
            </div>

            {/* Password Field Skeleton */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <div className="h-3.5 w-20 rounded bg-zinc-800/70" />
                <div className="h-3.5 w-24 rounded bg-zinc-900/80" />
              </div>
              <div className="w-full h-12 rounded-lg bg-[#121316] border border-zinc-800/90" />
            </div>

            {/* Submit Button Skeleton */}
            <div className="w-full h-12 rounded-lg bg-gradient-to-r from-orange-600/50 to-orange-500/50" />

            {/* Footer Skeleton */}
            <div className="pt-2 flex justify-center">
              <div className="h-3.5 w-40 rounded bg-zinc-900/80" />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Mobile View (< 768px): Centered Minimal Login Form Skeleton */}
      <div className="flex md:hidden h-full w-full p-6 flex-col justify-center items-center animate-pulse">
        <div className="w-full max-w-sm space-y-6">
          <div className="h-8 w-36 mx-auto rounded-lg bg-zinc-800/80" />
          <div className="space-y-2 text-center">
            <div className="h-7 w-44 mx-auto rounded bg-zinc-800/90" />
            <div className="h-4 w-56 mx-auto rounded bg-zinc-900/80" />
          </div>
          <div className="w-full h-12 rounded-lg bg-[#121316] border border-zinc-800/90" />
          <div className="w-full h-12 rounded-lg bg-[#121316] border border-zinc-800/90" />
          <div className="w-full h-12 rounded-lg bg-gradient-to-r from-orange-600/50 to-orange-500/50" />
        </div>
      </div>
    </div>
  )
}
