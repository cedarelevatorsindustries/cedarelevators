export default function AdminQuoteDetailLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-4 w-28 rounded bg-[#ECEAE5]" />
          <div className="h-8 w-64 rounded bg-[#E4E1DA]" />
          <div className="h-4 w-48 rounded bg-[#ECEAE5]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 rounded-lg bg-[#E4E1DA]" />
          <div className="h-9 w-32 rounded-lg bg-[#E4E1DA]" />
        </div>
      </div>

      {/* Main layout skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="h-40 rounded-xl border border-[#E7E4DE] bg-white p-6" />
          <div className="h-72 rounded-xl border border-[#E7E4DE] bg-white p-6" />
          <div className="h-48 rounded-xl border border-[#E7E4DE] bg-white p-6" />
        </div>
        <div className="space-y-6">
          <div className="h-48 rounded-xl border border-[#E7E4DE] bg-white p-6" />
          <div className="h-56 rounded-xl border border-[#E7E4DE] bg-white p-6" />
        </div>
      </div>
    </div>
  )
}
