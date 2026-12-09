"use client"

import Link from "next/link"
import { ArrowRight, FolderTree, Package, Layers, Tag, Store } from "lucide-react"
import type { AdminDashboardMetrics } from "@/lib/actions/admin-dashboard"

interface CatalogOverviewPanelProps {
  metrics: AdminDashboardMetrics | null
  isLoading?: boolean
}

export function CatalogOverviewPanel({
  metrics,
  isLoading = false,
}: CatalogOverviewPanelProps) {
  const rows = [
    {
      label: "Active Products",
      value: metrics?.activeProducts ?? 0,
      hint: `${metrics?.totalProducts ?? 0} total catalog items`,
      icon: Package,
      href: "/admin/products",
      dotColor: "#16A34A",
    },
    {
      label: "Categories",
      value: metrics?.totalCategories ?? 0,
      hint: `${metrics?.activeCategories ?? 0} active storefront categories`,
      icon: FolderTree,
      href: "/admin/categories",
      dotColor: "#2563EB",
    },
    {
      label: "Applications",
      value: metrics?.totalApplications ?? 0,
      hint: "Building & project applications",
      icon: Layers,
      href: "/admin/applications",
      dotColor: "#E85A24",
    },
    {
      label: "Elevator Types",
      value: metrics?.totalElevatorTypes ?? 0,
      hint: "Traction, hydraulic, and custom models",
      icon: Tag,
      href: "/admin/elevator-types",
      dotColor: "#D97706",
    },
    {
      label: "Curated Collections",
      value: metrics?.totalCollections ?? 0,
      hint: "Featured commercial suites",
      icon: Store,
      href: "/admin/collections",
      dotColor: "#78716C",
    },
    {
      label: "Product Sets",
      value: "Manage",
      hint: "Product bundles & component kits",
      icon: Layers,
      href: "/admin/product-sets",
      dotColor: "#EA580C",
    },
  ]

  return (
    <section className="cedar-admin-card flex h-full flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#EAE8E2] pb-3">
          <div>
            <h3
              className="text-[17px] font-semibold tracking-tight"
              style={{ color: "#171717" }}
            >
              Catalogue Overview
            </h3>
            <p className="mt-0.5 text-[12.5px]" style={{ color: "#77736D" }}>
              Active products, categories, applications, and elevator types.
            </p>
          </div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1 text-xs font-medium transition-colors shrink-0 hover:text-[#171717]"
            style={{ color: "#77736D" }}
          >
            <span>Catalogue</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="cedar-admin-divided">
          {rows.map((row) => (
            <Link
              key={row.label}
              href={row.href}
              className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-[#FAF9F5] -mx-2 px-2 rounded-lg group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-lg border shrink-0 transition-colors group-hover:border-[#D0CCC2]"
                  style={{
                    backgroundColor: "#F9F8F5",
                    borderColor: "#EAE8E2",
                  }}
                >
                  <row.icon
                    className="h-3.5 w-3.5"
                    style={{ color: "#77736D" }}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: row.dotColor }}
                    />
                    <span
                      className="text-[13px] font-medium truncate"
                      style={{ color: "#171717" }}
                    >
                      {row.label}
                    </span>
                  </div>
                  <span
                    className="text-[11.5px] truncate block mt-0.5"
                    style={{ color: "#8E8B85" }}
                  >
                    {row.hint}
                  </span>
                </div>
              </div>

              {isLoading ? (
                <div
                  className="h-5 w-8 animate-pulse rounded"
                  style={{ backgroundColor: "#F3F2EE" }}
                />
              ) : (
                <span
                  className="text-sm font-semibold tabular-nums"
                  style={{ color: "#171717" }}
                >
                  {row.value}
                </span>
              )}
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
