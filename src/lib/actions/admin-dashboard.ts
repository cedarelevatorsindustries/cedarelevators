'use server'

import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin, type AdminRole } from '@/lib/auth/require-admin'

export interface QuickStats {
    totalProducts: number
    totalOrders: number
    quoteRequests: number
    totalCategories: number
    totalCustomers: number
}

export interface QuoteChartData {
    name: string
    count: number
}

export type DashboardDateRange = '7d' | '30d' | '90d' | '12m' | 'year' | 'all'
export type DashboardMetricFilter = 'all' | 'submitted' | 'reviewing' | 'quoted' | 'rejected' | 'expired'

export interface DashboardActivityPoint {
    label: string
    fullDate: string
    count: number
}

export interface DashboardStatusItem {
    key: string
    label: string
    count: number
    percentage: number
    color: string
}

export interface DashboardAttentionItem {
    id: string
    quoteNumber: string
    customerName: string
    companyName: string | null
    type: 'new_submission' | 'under_review' | 'expiring_soon' | 'failed_email'
    title: string
    description: string
    badgeText: string
    badgeVariant: 'warning' | 'info' | 'critical'
    href: string
    createdAt: string
}

export interface DashboardMonthlyTrendPoint {
    month: string
    fullMonth: string
    count: number
}

export interface DashboardRecentQuote {
    id: string
    quoteNumber: string
    customerName: string
    companyName: string | null
    requestType: string | null
    itemCount: number
    status: string
    createdAt: string
    estimatedTotal: number | null
}

export interface DashboardAdminIdentity {
    displayName: string | null
    email: string
    role: AdminRole
    avatarUrl: string | null
}

export interface AdminDashboardMetrics {
    totalQuotations: number
    submittedQuotations: number
    reviewingQuotations: number
    pendingReviewQuotations: number
    quotedQuotations: number
    rejectedQuotations: number
    expiredQuotations: number
    convertedQuotations: number
    quotationsToday: number
    quotationsThisWeek: number
    thisMonthQuotations: number
    lastMonthQuotations: number
    quotationsThisYear: number
    totalProducts: number
    activeProducts: number
    inactiveProducts: number
    draftProducts: number
    productsAddedThisMonth: number
    recentlyAddedProducts: number
    totalCategories: number
    activeCategories: number
    totalApplications: number
    totalElevatorTypes: number
    totalCollections: number
    totalOrders: number
    totalCustomers: number
}

export interface DashboardStatusStackedPoint {
    label: string
    fullDate: string
    submitted: number
    reviewing: number
    quoted: number
    rejected: number
    expired: number
}

export interface DashboardResponseTimePoint {
    label: string
    quoteNumber: string
    hours: number
    issuedDate: string
}

export interface DashboardQuotationValuePoint {
    label: string
    fullDate: string
    value: number
    quoteNumber: string
}

export interface DashboardComparativeTrendPoint {
    label: string
    fullDate: string
    current: number
    previous: number | null
}

export interface DashboardPeriodComparison {
    currentTotal: number
    previousTotal: number | null
    percentageChange: number | null
    diffText: string
    isPositive: boolean | null
}

export interface DashboardDailyHeatPoint {
    date: string
    dayOfWeek: number
    dayLabel: string
    fullDate: string
    count: number
    intensity: 0 | 1 | 2 | 3
}

export interface DashboardProductMilestone {
    date: string
    fullDate: string
    count: number
    productNames: string[]
    description: string
}

export interface DashboardGenericDistributionItem {
    name: string
    value: number
    color: string
    [key: string]: any
}

export interface AdminDashboardOverview {
    admin: DashboardAdminIdentity
    metrics: AdminDashboardMetrics
    activitySeries: DashboardActivityPoint[]
    comparativeTrendSeries: DashboardComparativeTrendPoint[]
    periodComparison: DashboardPeriodComparison
    statusDistribution: DashboardStatusItem[]
    statusStackedSeries: DashboardStatusStackedPoint[]
    monthlyTrend: DashboardMonthlyTrendPoint[]
    recentQuotations: DashboardRecentQuote[]
    attentionItems: DashboardAttentionItem[]
    productCreationSeries: DashboardActivityPoint[]
    productMilestones: DashboardProductMilestone[]
    dailyHeatSeries: DashboardDailyHeatPoint[]
    categoryDistribution: DashboardGenericDistributionItem[]
    elevatorTypeDistribution: DashboardGenericDistributionItem[]
    quotationValueSeries: DashboardQuotationValuePoint[]
    quotationResponseTimeSeries: DashboardResponseTimePoint[]
    range: DashboardDateRange
    metricFilter: DashboardMetricFilter
    totalInRange: number
    generatedAt: string
}

export type AdminDashboardOverviewResult =
    | { success: true; data: AdminDashboardOverview }
    | { success: false; error: string }

/**
 * Get quick stats for admin dashboard (authenticated admin + service-role read)
 */
export async function getQuickStats(): Promise<QuickStats> {
    try {
        const authCheck = await requireAdmin('staff')
        if (!authCheck.authorized) {
            return { totalProducts: 0, totalOrders: 0, quoteRequests: 0, totalCategories: 0, totalCustomers: 0 }
        }

        const supabase = createAdminClient()

        const [
            { count: productsCount },
            { count: ordersCount },
            { count: quotesCount },
            { count: categoriesCount },
            { count: customersCount }
        ] = await Promise.all([
            supabase.from('products').select('*', { count: 'exact', head: true }),
            supabase.from('orders').select('*', { count: 'exact', head: true }),
            supabase.from('quotes').select('*', { count: 'exact', head: true }),
            supabase.from('categories').select('*', { count: 'exact', head: true }),
            supabase.from('customer_meta').select('*', { count: 'exact', head: true })
        ])

        return {
            totalProducts: productsCount || 0,
            totalOrders: ordersCount || 0,
            quoteRequests: quotesCount || 0,
            totalCategories: categoriesCount || 0,
            totalCustomers: customersCount || 0,
        }
    } catch (error) {
        console.error('Error fetching quick stats:', error)
        return { totalProducts: 0, totalOrders: 0, quoteRequests: 0, totalCategories: 0, totalCustomers: 0 }
    }
}

/**
 * Get quote chart data by view type (legacy compatibility wrapper)
 */
export async function getQuoteChartData(view: 'daily' | 'weekly' | 'monthly'): Promise<QuoteChartData[]> {
    try {
        const authCheck = await requireAdmin('staff')
        if (!authCheck.authorized) {
            return getEmptyChartData(view)
        }

        const supabase = createAdminClient()
        const now = new Date()
        let startDate: Date

        switch (view) {
            case 'daily':
                startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
                break
            case 'weekly':
                startDate = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000)
                break
            case 'monthly':
            default:
                startDate = new Date(now.getFullYear() - 1, now.getMonth(), 1)
                break
        }

        const { data: quotes, error } = await supabase
            .from('quotes')
            .select('created_at')
            .gte('created_at', startDate.toISOString())
            .order('created_at', { ascending: true })

        if (error || !quotes) {
            return getEmptyChartData(view)
        }

        return groupQuotesByPeriod(quotes, view, now)
    } catch (error) {
        console.error('Error fetching quote chart data:', error)
        return getEmptyChartData(view)
    }
}

/**
 * Comprehensive server-side overview for the redesigned Cedar Admin Dashboard.
 * Preserves RBAC (`requireAdmin('staff')`) and returns real Supabase data with explicit error reporting.
 */
export async function getAdminDashboardOverview(
    range: DashboardDateRange = '30d',
    metricFilter: DashboardMetricFilter = 'all'
): Promise<AdminDashboardOverviewResult> {
    try {
        const authCheck = await requireAdmin('staff')
        if (!authCheck.authorized) {
            return { success: false, error: authCheck.error || 'Unauthorized' }
        }

        const supabase = createAdminClient()
        const now = new Date()

        // Timeline query start depending on date range
        let timelineQueryStart: Date | null = null
        if (range === '7d') {
            timelineQueryStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        } else if (range === '30d') {
            timelineQueryStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        } else if (range === '90d') {
            timelineQueryStart = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
        } else if (range === '12m') {
            timelineQueryStart = new Date(now.getFullYear(), now.getMonth() - 11, 1)
        } else if (range === 'year') {
            timelineQueryStart = new Date(now.getFullYear(), 0, 1)
        } else {
            // 'all': fetch from the beginning of timestamps
            timelineQueryStart = new Date('2020-01-01T00:00:00Z')
        }

        const twelveMonthsAgoStart = new Date(now.getFullYear(), now.getMonth() - 11, 1)
        const currentYearStart = new Date(now.getFullYear(), 0, 1)
        const minDateForMonthly = new Date(Math.min(twelveMonthsAgoStart.getTime(), currentYearStart.getTime()))
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

        // Parallel database requests
        const [
            allQuotesRes,
            recentQuotesRes,
            attentionQuotesRes,
            productsRes,
            ordersTotalRes,
            customersTotalRes,
            applicationsTotalRes,
            collectionsTotalRes,
            categoriesDataRes,
            elevatorTypesDataRes,
        ] = await Promise.all([
            supabase
                .from('quotes')
                .select('id, quote_number, status, created_at, valid_until, issued_at, estimated_total')
                .order('created_at', { ascending: true }),
            supabase
                .from('quotes')
                .select(`
                    id,
                    quote_number,
                    enquiry_reference,
                    guest_name,
                    requester_name,
                    company_name,
                    request_type,
                    status,
                    estimated_total,
                    created_at,
                    items:quote_items(id)
                `)
                .order('created_at', { ascending: false })
                .limit(6),
            supabase
                .from('quotes')
                .select(`
                    id,
                    quote_number,
                    enquiry_reference,
                    request_type,
                    guest_name,
                    requester_name,
                    company_name,
                    status,
                    valid_until,
                    created_at
                `)
                .in('status', ['submitted', 'pending', 'reviewing'])
                .order('created_at', { ascending: false })
                .limit(8),
            supabase.from('products').select('name, status, created_at, category'),
            supabase.from('orders').select('*', { count: 'exact', head: true }),
            supabase.from('customer_meta').select('*', { count: 'exact', head: true }),
            supabase.from('applications').select('*', { count: 'exact', head: true }),
            supabase.from('collections').select('*', { count: 'exact', head: true }),
            supabase.from('categories').select('id, title, is_active'),
            supabase.from('elevator_types').select('id, title, status, visibility'),
        ])

        if (allQuotesRes.error) {
            return { success: false, error: `Failed to load quotes: ${allQuotesRes.error.message}` }
        }
        if (recentQuotesRes.error) {
            return { success: false, error: `Failed to load recent quotations: ${recentQuotesRes.error.message}` }
        }
        if (productsRes.error) {
            return { success: false, error: `Failed to load product metrics: ${productsRes.error.message}` }
        }

        const allQuoteRows = allQuotesRes.data || []
        const productRows = productsRes.data || []

        // Total status counts across all time
        let submittedQuotations = 0
        let reviewingQuotations = 0
        let quotedQuotations = 0
        let rejectedQuotations = 0
        let expiredQuotations = 0
        let convertedQuotations = 0

        for (const row of allQuoteRows) {
            const status = row.status
            if (status === 'submitted' || status === 'pending') {
                submittedQuotations++
            } else if (status === 'reviewing') {
                reviewingQuotations++
            } else if (status === 'quoted' || status === 'approved') {
                quotedQuotations++
            } else if (status === 'rejected') {
                rejectedQuotations++
            } else if (status === 'expired') {
                expiredQuotations++
            } else if (status === 'converted') {
                convertedQuotations++
            }
        }

        const totalQuotations = allQuoteRows.length
        const pendingReviewQuotations = submittedQuotations + reviewingQuotations

        // Date boundaries for KPI cards
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const dayOfWeek = now.getDay()
        const diffToMonday = (dayOfWeek + 6) % 7
        const thisWeekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday)
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
        const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
        const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)

        let quotationsToday = 0
        let quotationsThisWeek = 0
        let thisMonthQuotations = 0
        let lastMonthQuotations = 0
        let quotationsThisYear = 0

        for (const row of allQuoteRows) {
            const created = new Date(row.created_at)
            if (created >= todayStart) quotationsToday++
            if (created >= thisWeekStart) quotationsThisWeek++
            if (created >= currentMonthStart) thisMonthQuotations++
            else if (created >= lastMonthStart && created <= lastMonthEnd) lastMonthQuotations++
            if (created >= currentYearStart) quotationsThisYear++
        }

        // Product metrics
        const totalProducts = productRows.length
        const activeProducts = productRows.filter((p) => p.status === 'active').length
        const draftProducts = productRows.filter((p) => p.status === 'draft').length
        const inactiveProducts = productRows.filter((p) => p.status === 'archived' || p.status === 'inactive').length
        const productsAddedThisMonth = productRows.filter(
            (p) => p.created_at && new Date(p.created_at) >= currentMonthStart
        ).length
        const recentlyAddedProducts = productRows.filter(
            (p) => p.created_at && new Date(p.created_at) >= thirtyDaysAgo
        ).length

        // FILTER quotes for Unified Analytics (both Trend & Breakdown) by selected Date Range
        const quotesInRange = allQuoteRows.filter((q) => {
            const d = new Date(q.created_at)
            return timelineQueryStart ? d >= timelineQueryStart : true
        })

        // Filter quotes for Trend chart by selected metricFilter
        const quotesForTrend = metricFilter === 'all'
            ? quotesInRange
            : quotesInRange.filter((q) => {
                if (metricFilter === 'submitted') return q.status === 'submitted' || q.status === 'pending'
                if (metricFilter === 'reviewing') return q.status === 'reviewing'
                if (metricFilter === 'quoted') return q.status === 'quoted' || q.status === 'approved'
                if (metricFilter === 'rejected') return q.status === 'rejected'
                if (metricFilter === 'expired') return q.status === 'expired'
                return false
            })

        // Build Activity Series for the selected date range & metric
        const activitySeries = buildActivitySeries(quotesForTrend, range, now, timelineQueryStart)

        // Status breakdown inside the selected Date Range
        let inRangeSubmitted = 0
        let inRangeReviewing = 0
        let inRangeQuoted = 0
        let inRangeRejected = 0
        let inRangeExpired = 0
        let inRangeConverted = 0

        for (const q of quotesInRange) {
            const st = q.status
            if (st === 'submitted' || st === 'pending') inRangeSubmitted++
            else if (st === 'reviewing') inRangeReviewing++
            else if (st === 'quoted' || st === 'approved') inRangeQuoted++
            else if (st === 'rejected') inRangeRejected++
            else if (st === 'expired') inRangeExpired++
            else if (st === 'converted') inRangeConverted++
        }

        const totalInRange = quotesInRange.length
        const calcPct = (cnt: number) => (totalInRange > 0 ? Math.round((cnt / totalInRange) * 100) : 0)

        const statusDistribution: DashboardStatusItem[] = [
            { key: 'submitted', label: 'Submitted', count: inRangeSubmitted, percentage: calcPct(inRangeSubmitted), color: '#E85D2A' },
            { key: 'reviewing', label: 'Under Review', count: inRangeReviewing, percentage: calcPct(inRangeReviewing), color: '#D98A20' },
            { key: 'quoted', label: 'Quoted', count: inRangeQuoted, percentage: calcPct(inRangeQuoted), color: '#27865A' },
            { key: 'rejected', label: 'Rejected', count: inRangeRejected, percentage: calcPct(inRangeRejected), color: '#D84B45' },
            { key: 'expired', label: 'Expired', count: inRangeExpired, percentage: calcPct(inRangeExpired), color: '#8A817A' },
        ]
        if (inRangeConverted > 0) {
            statusDistribution.push({
                key: 'converted',
                label: 'Converted',
                count: inRangeConverted,
                percentage: calcPct(inRangeConverted),
                color: '#2563EB',
            })
        }

        // Needs Your Attention queue
        const attentionItems: DashboardAttentionItem[] = []
        for (const q of (attentionQuotesRes.data || [])) {
            const isSubmitted = q.status === 'submitted' || q.status === 'pending'
            const isReviewing = q.status === 'reviewing'
            const cName = q.guest_name || q.requester_name || 'Customer'
            const coName = q.company_name || null

            if (isSubmitted) {
                const displayQuoteNumber =
                    q.request_type === 'service'
                        ? q.enquiry_reference || q.quote_number
                        : q.quote_number || q.enquiry_reference
                attentionItems.push({
                    id: q.id,
                    quoteNumber: displayQuoteNumber,
                    customerName: cName,
                    companyName: coName,
                    type: 'new_submission',
                    title: 'New Quotation Submission',
                    description: `Awaiting initial review and scope validation`,
                    badgeText: 'New Submission',
                    badgeVariant: 'warning',
                    href: `/admin/quotes/${q.id}`,
                    createdAt: q.created_at,
                })
            } else if (isReviewing) {
                const displayQuoteNumber =
                    q.request_type === 'service'
                        ? q.enquiry_reference || q.quote_number
                        : q.quote_number || q.enquiry_reference
                attentionItems.push({
                    id: q.id,
                    quoteNumber: displayQuoteNumber,
                    customerName: cName,
                    companyName: coName,
                    type: 'under_review',
                    title: 'Pricing & Proposal Required',
                    description: `Quote opened in review; pricing draft needs completion`,
                    badgeText: 'Under Review',
                    badgeVariant: 'info',
                    href: `/admin/quotes/${q.id}`,
                    createdAt: q.created_at,
                })
            }
        }

        // Trailing 12-month trend for historical reference
        const monthlyTrend = buildMonthlyTrendSeries(allQuoteRows, now)

        // Comparative Trend Series (Current vs Previous Period Shadow Growth Curve)
        const comparativeTrendData = buildComparativeTrendSeries(allQuoteRows, range, now, timelineQueryStart)

        // Daily Activity Heat Dots series for the selected date range
        const dailyHeatSeries = buildDailyHeatSeries(quotesForTrend, range, now)

        // Status Stacked series for the selected date range
        const statusStackedSeries = buildStatusStackedSeries(quotesInRange, range, now, timelineQueryStart)

        // Product creation activity series for the selected date range
        const productCreationSeries = buildProductCreationSeries(productRows, range, now, timelineQueryStart)

        // Product milestone release timeline
        const productMilestones = buildProductMilestones(productRows, range, now)

        // Category distribution for Catalogue
        const categoryDistribution = buildCategoryDistribution(categoriesDataRes.data || [], productRows)

        // Elevator type distribution for Catalogue
        const elevatorTypeDistribution = buildElevatorTypeDistribution(elevatorTypesDataRes.data || [])

        // Quotation Value series (issued quotes with value)
        const quotationValueSeries = buildQuotationValueSeries(allQuoteRows)

        // Quotation Response Time series (quotes with both created_at & issued_at)
        const quotationResponseTimeSeries = buildQuotationResponseTimeSeries(allQuoteRows)

        // Recent quotations formatted cleanly (latest 6)
        const recentQuotations: DashboardRecentQuote[] = (recentQuotesRes.data || []).map((q: any) => ({
            id: q.id,
            quoteNumber:
                q.request_type === 'service'
                    ? q.enquiry_reference || q.quote_number
                    : q.quote_number || q.enquiry_reference,
            customerName: q.guest_name || q.requester_name || 'Guest Customer',
            companyName: q.company_name || null,
            requestType: q.request_type || null,
            itemCount: Array.isArray(q.items) ? q.items.length : 0,
            status: q.status,
            createdAt: q.created_at,
            estimatedTotal: q.estimated_total !== null && q.estimated_total !== undefined
                ? Number(q.estimated_total)
                : null,
        }))

        return {
            success: true,
            data: {
                admin: {
                    displayName: authCheck.adminUser.display_name,
                    email: authCheck.adminUser.email,
                    role: authCheck.adminUser.role,
                    avatarUrl: authCheck.adminUser.avatar_url || null,
                },
                metrics: {
                    totalQuotations,
                    submittedQuotations,
                    reviewingQuotations,
                    pendingReviewQuotations,
                    quotedQuotations,
                    rejectedQuotations,
                    expiredQuotations,
                    convertedQuotations,
                    quotationsToday,
                    quotationsThisWeek,
                    thisMonthQuotations,
                    lastMonthQuotations,
                    quotationsThisYear,
                    totalProducts,
                    activeProducts,
                    inactiveProducts,
                    draftProducts,
                    productsAddedThisMonth,
                    recentlyAddedProducts,
                    totalCategories: (categoriesDataRes.data || []).length,
                    activeCategories: (categoriesDataRes.data || []).filter((c: any) => c.is_active).length,
                    totalApplications: applicationsTotalRes?.count || 0,
                    totalElevatorTypes: (elevatorTypesDataRes.data || []).length,
                    totalCollections: collectionsTotalRes?.count || 0,
                    totalOrders: ordersTotalRes.count || 0,
                    totalCustomers: customersTotalRes.count || 0,
                },
                activitySeries,
                comparativeTrendSeries: comparativeTrendData.series,
                periodComparison: comparativeTrendData.comparison,
                statusDistribution,
                statusStackedSeries,
                monthlyTrend,
                recentQuotations,
                attentionItems,
                productCreationSeries,
                productMilestones,
                dailyHeatSeries,
                categoryDistribution,
                elevatorTypeDistribution,
                quotationValueSeries,
                quotationResponseTimeSeries,
                range,
                metricFilter,
                totalInRange,
                generatedAt: now.toISOString(),
            },
        }
    } catch (error: any) {
        console.error('Error fetching admin dashboard overview:', error)
        return {
            success: false,
            error: error?.message || 'Unable to load dashboard data.',
        }
    }
}

function buildActivitySeries(
    quotes: Array<{ created_at: string }>,
    range: DashboardDateRange,
    now: Date,
    timelineStart: Date | null
): DashboardActivityPoint[] {
    if (range === '7d' || range === '30d') {
        const daysCount = range === '7d' ? 7 : 30
        const buckets = new Map<string, { label: string; fullDate: string; count: number }>()

        for (let i = daysCount - 1; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
            buckets.set(key, {
                label: range === '7d'
                    ? d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })
                    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                fullDate: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
                count: 0,
            })
        }

        for (const q of quotes) {
            const d = new Date(q.created_at)
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
            const bucket = buckets.get(key)
            if (bucket) {
                bucket.count++
            }
        }

        return Array.from(buckets.values())
    }

    if (range === '90d') {
        // 13 weekly buckets covering trailing ~90 days
        const totalWeeks = 13
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const rangeStart = new Date(todayStart.getTime() - (totalWeeks * 7 - 1) * 24 * 60 * 60 * 1000)

        const buckets: DashboardActivityPoint[] = []
        for (let w = 0; w < totalWeeks; w++) {
            const weekStart = new Date(rangeStart.getTime() + w * 7 * 24 * 60 * 60 * 1000)
            const weekEnd = new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000)
            const startLabel = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            const endLabel = weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            buckets.push({
                label: startLabel,
                fullDate: `${startLabel} – ${endLabel}`,
                count: 0,
            })
        }

        for (const q of quotes) {
            const qDate = new Date(q.created_at)
            const diffDays = Math.floor((qDate.getTime() - rangeStart.getTime()) / (24 * 60 * 60 * 1000))
            if (diffDays >= 0) {
                const weekIdx = Math.floor(diffDays / 7)
                if (weekIdx >= 0 && weekIdx < totalWeeks) {
                    buckets[weekIdx].count++
                }
            }
        }

        return buckets
    }

    if (range === '12m') {
        // Trailing 12 months
        const buckets: DashboardActivityPoint[] = []
        const bucketMap = new Map<string, { label: string; fullDate: string; count: number }>()

        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
            const key = `${d.getFullYear()}-${d.getMonth()}`
            const item = {
                label: d.toLocaleDateString('en-US', { month: 'short' }),
                fullDate: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
                count: 0,
            }
            buckets.push(item)
            bucketMap.set(key, item)
        }

        for (const q of quotes) {
            const d = new Date(q.created_at)
            const key = `${d.getFullYear()}-${d.getMonth()}`
            const item = bucketMap.get(key)
            if (item) item.count++
        }

        return buckets
    }

    if (range === 'all') {
        // Group by month from earliest quote to now (at least 6 months)
        const earliestTime = quotes.length > 0
            ? new Date(quotes[0].created_at).getTime()
            : now.getTime() - 180 * 24 * 60 * 60 * 1000
        const startDate = new Date(earliestTime)
        const startMonth = new Date(startDate.getFullYear(), startDate.getMonth(), 1)
        const currentMonthEnd = new Date(now.getFullYear(), now.getMonth(), 1)

        const buckets: DashboardActivityPoint[] = []
        const bucketMap = new Map<string, { label: string; fullDate: string; count: number }>()

        let cur = new Date(startMonth)
        while (cur <= currentMonthEnd) {
            const key = `${cur.getFullYear()}-${cur.getMonth()}`
            const item = {
                label: `${cur.toLocaleDateString('en-US', { month: 'short' })} '${String(cur.getFullYear()).slice(-2)}`,
                fullDate: cur.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
                count: 0,
            }
            buckets.push(item)
            bucketMap.set(key, item)
            cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1)
        }

        for (const q of quotes) {
            const d = new Date(q.created_at)
            const key = `${d.getFullYear()}-${d.getMonth()}`
            const item = bucketMap.get(key)
            if (item) item.count++
        }

        return buckets
    }

    // 'year': Jan through current month of current year
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()
    const buckets: DashboardActivityPoint[] = []

    for (let m = 0; m <= currentMonth; m++) {
        const d = new Date(currentYear, m, 1)
        buckets.push({
            label: d.toLocaleDateString('en-US', { month: 'short' }),
            fullDate: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            count: 0,
        })
    }

    for (const q of quotes) {
        const d = new Date(q.created_at)
        if (d.getFullYear() === currentYear && d.getMonth() <= currentMonth) {
            buckets[d.getMonth()].count++
        }
    }

    return buckets
}

function buildMonthlyTrendSeries(
    quotes: Array<{ created_at: string }>,
    now: Date
): DashboardMonthlyTrendPoint[] {
    const buckets = new Map<string, DashboardMonthlyTrendPoint>()

    for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const key = `${d.getFullYear()}-${d.getMonth()}`
        buckets.set(key, {
            month: d.toLocaleDateString('en-US', { month: 'short' }),
            fullMonth: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            count: 0,
        })
    }

    for (const q of quotes) {
        const d = new Date(q.created_at)
        const key = `${d.getFullYear()}-${d.getMonth()}`
        const bucket = buckets.get(key)
        if (bucket) {
            bucket.count++
        }
    }

    return Array.from(buckets.values())
}

function groupQuotesByPeriod(quotes: any[], view: 'daily' | 'weekly' | 'monthly', now: Date): QuoteChartData[] {
    if (view === 'daily') {
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
        const dayMap: Record<string, number> = {}

        for (let i = 6; i >= 0; i--) {
            const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
            dayMap[date.toDateString()] = 0
        }

        quotes.forEach(quote => {
            const date = new Date(quote.created_at)
            const key = date.toDateString()
            if (key in dayMap) {
                dayMap[key]++
            }
        })

        return Object.keys(dayMap).map(key => {
            const date = new Date(key)
            return {
                name: days[date.getDay()],
                count: dayMap[key]
            }
        })
    } else if (view === 'weekly') {
        const weeks: Record<string, number> = {
            'Week 1': 0,
            'Week 2': 0,
            'Week 3': 0,
            'Week 4': 0,
        }

        quotes.forEach(quote => {
            const quoteDate = new Date(quote.created_at)
            const diffTime = now.getTime() - quoteDate.getTime()
            const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
            const weekIndex = Math.floor(diffDays / 7)

            if (weekIndex >= 0 && weekIndex < 4) {
                const weekKey = `Week ${4 - weekIndex}`
                weeks[weekKey]++
            }
        })

        return Object.keys(weeks).map(week => ({
            name: week,
            count: weeks[week]
        }))
    } else {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        const monthMap: Record<string, number> = {}

        for (let i = 11; i >= 0; i--) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
            const monthKey = `${date.getFullYear()}-${date.getMonth()}`
            monthMap[monthKey] = 0
        }

        quotes.forEach(quote => {
            const date = new Date(quote.created_at)
            const monthKey = `${date.getFullYear()}-${date.getMonth()}`
            if (monthKey in monthMap) {
                monthMap[monthKey]++
            }
        })

        return Object.keys(monthMap).map(key => {
            const [, month] = key.split('-')
            return {
                name: months[parseInt(month)],
                count: monthMap[key]
            }
        })
    }
}

function getEmptyChartData(view: 'daily' | 'weekly' | 'monthly'): QuoteChartData[] {
    if (view === 'daily') {
        return [
            { name: 'Mon', count: 0 },
            { name: 'Tue', count: 0 },
            { name: 'Wed', count: 0 },
            { name: 'Thu', count: 0 },
            { name: 'Fri', count: 0 },
            { name: 'Sat', count: 0 },
            { name: 'Sun', count: 0 },
        ]
    } else if (view === 'weekly') {
        return [
            { name: 'Week 1', count: 0 },
            { name: 'Week 2', count: 0 },
            { name: 'Week 3', count: 0 },
            { name: 'Week 4', count: 0 },
        ]
    } else {
        return [
            { name: 'Jan', count: 0 },
            { name: 'Feb', count: 0 },
            { name: 'Mar', count: 0 },
            { name: 'Apr', count: 0 },
            { name: 'May', count: 0 },
            { name: 'Jun', count: 0 },
            { name: 'Jul', count: 0 },
            { name: 'Aug', count: 0 },
            { name: 'Sep', count: 0 },
            { name: 'Oct', count: 0 },
            { name: 'Nov', count: 0 },
            { name: 'Dec', count: 0 },
        ]
    }
}

function buildStatusStackedSeries(
    quotes: Array<{ created_at: string; status: string }>,
    range: DashboardDateRange,
    now: Date,
    timelineStart: Date | null
): DashboardStatusStackedPoint[] {
    const emptyStatus = () => ({ submitted: 0, reviewing: 0, quoted: 0, rejected: 0, expired: 0 })

    if (range === '7d' || range === '30d') {
        const daysCount = range === '7d' ? 7 : 30
        const buckets = new Map<string, DashboardStatusStackedPoint>()

        for (let i = daysCount - 1; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
            buckets.set(key, {
                label: range === '7d'
                    ? d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })
                    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                fullDate: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
                ...emptyStatus(),
            })
        }

        for (const q of quotes) {
            const d = new Date(q.created_at)
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
            const bucket = buckets.get(key)
            if (bucket) {
                incrementBucketStatus(bucket, q.status)
            }
        }

        return Array.from(buckets.values())
    }

    if (range === '90d') {
        const totalWeeks = 13
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const rangeStart = new Date(todayStart.getTime() - (totalWeeks * 7 - 1) * 24 * 60 * 60 * 1000)

        const buckets: DashboardStatusStackedPoint[] = []
        for (let w = 0; w < totalWeeks; w++) {
            const weekStart = new Date(rangeStart.getTime() + w * 7 * 24 * 60 * 60 * 1000)
            const weekEnd = new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000)
            const startLabel = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            const endLabel = weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            buckets.push({
                label: startLabel,
                fullDate: `${startLabel} – ${endLabel}`,
                ...emptyStatus(),
            })
        }

        for (const q of quotes) {
            const qDate = new Date(q.created_at)
            const diffDays = Math.floor((qDate.getTime() - rangeStart.getTime()) / (24 * 60 * 60 * 1000))
            if (diffDays >= 0) {
                const weekIdx = Math.floor(diffDays / 7)
                if (weekIdx >= 0 && weekIdx < totalWeeks) {
                    incrementBucketStatus(buckets[weekIdx], q.status)
                }
            }
        }

        return buckets
    }

    if (range === '12m') {
        const buckets: DashboardStatusStackedPoint[] = []
        const bucketMap = new Map<string, DashboardStatusStackedPoint>()

        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
            const key = `${d.getFullYear()}-${d.getMonth()}`
            const item: DashboardStatusStackedPoint = {
                label: d.toLocaleDateString('en-US', { month: 'short' }),
                fullDate: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
                ...emptyStatus(),
            }
            buckets.push(item)
            bucketMap.set(key, item)
        }

        for (const q of quotes) {
            const d = new Date(q.created_at)
            const key = `${d.getFullYear()}-${d.getMonth()}`
            const item = bucketMap.get(key)
            if (item) {
                incrementBucketStatus(item, q.status)
            }
        }

        return buckets
    }

    if (range === 'all') {
        const earliestTime = quotes.length > 0
            ? new Date(quotes[0].created_at).getTime()
            : now.getTime() - 180 * 24 * 60 * 60 * 1000
        const startDate = new Date(earliestTime)
        const startMonth = new Date(startDate.getFullYear(), startDate.getMonth(), 1)
        const currentMonthEnd = new Date(now.getFullYear(), now.getMonth(), 1)

        const buckets: DashboardStatusStackedPoint[] = []
        const bucketMap = new Map<string, DashboardStatusStackedPoint>()

        let cur = new Date(startMonth)
        while (cur <= currentMonthEnd) {
            const key = `${cur.getFullYear()}-${cur.getMonth()}`
            const item: DashboardStatusStackedPoint = {
                label: `${cur.toLocaleDateString('en-US', { month: 'short' })} '${String(cur.getFullYear()).slice(-2)}`,
                fullDate: cur.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
                ...emptyStatus(),
            }
            buckets.push(item)
            bucketMap.set(key, item)
            cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1)
        }

        for (const q of quotes) {
            const d = new Date(q.created_at)
            const key = `${d.getFullYear()}-${d.getMonth()}`
            const item = bucketMap.get(key)
            if (item) {
                incrementBucketStatus(item, q.status)
            }
        }

        return buckets
    }

    // 'year'
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()
    const buckets: DashboardStatusStackedPoint[] = []

    for (let m = 0; m <= currentMonth; m++) {
        const d = new Date(currentYear, m, 1)
        buckets.push({
            label: d.toLocaleDateString('en-US', { month: 'short' }),
            fullDate: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            ...emptyStatus(),
        })
    }

    for (const q of quotes) {
        const d = new Date(q.created_at)
        if (d.getFullYear() === currentYear && d.getMonth() <= currentMonth) {
            incrementBucketStatus(buckets[d.getMonth()], q.status)
        }
    }

    return buckets
}

function incrementBucketStatus(bucket: DashboardStatusStackedPoint, status: string) {
    if (status === 'submitted' || status === 'pending') bucket.submitted++
    else if (status === 'reviewing') bucket.reviewing++
    else if (status === 'quoted' || status === 'approved') bucket.quoted++
    else if (status === 'rejected') bucket.rejected++
    else if (status === 'expired') bucket.expired++
}

function buildProductCreationSeries(
    products: Array<{ created_at?: string | null }>,
    range: DashboardDateRange,
    now: Date,
    timelineStart: Date | null
): DashboardActivityPoint[] {
    const validProducts = products.filter((p): p is { created_at: string } => !!p.created_at)
    return buildActivitySeries(validProducts, range, now, timelineStart)
}

function buildCategoryDistribution(
    categories: Array<{ id: string; title: string; is_active: boolean }>,
    products: Array<{ category?: string | null }>
): DashboardGenericDistributionItem[] {
    const palette = ['#E85A24', '#1E7E55', '#2563EB', '#D97706', '#8B5CF6', '#EC4899', '#78716C']
    const counts = new Map<string, number>()

    for (const cat of categories) {
        counts.set(cat.title, 0)
    }

    let uncategorizedCount = 0
    for (const p of products) {
        const catName = p.category?.trim()
        if (catName && counts.has(catName)) {
            counts.set(catName, (counts.get(catName) || 0) + 1)
        } else if (catName && catName !== 'Uncategorized') {
            counts.set(catName, (counts.get(catName) || 0) + 1)
        } else {
            uncategorizedCount++
        }
    }

    if (uncategorizedCount > 0) {
        counts.set('Uncategorized', uncategorizedCount)
    }

    const result: DashboardGenericDistributionItem[] = []
    let idx = 0
    for (const [name, value] of counts.entries()) {
        result.push({
            name,
            value,
            color: palette[idx % palette.length],
        })
        idx++
    }

    return result.length > 0 ? result : [
        { name: 'Electrical Components', value: 0, color: '#E85A24' },
        { name: 'Safety Components', value: 0, color: '#1E7E55' },
        { name: 'Mechanical Components', value: 0, color: '#2563EB' },
    ]
}

function buildElevatorTypeDistribution(
    elevatorTypes: Array<{ id: string; title: string; status: string; visibility: string }>
): DashboardGenericDistributionItem[] {
    const palette = ['#E85A24', '#D97706', '#1E7E55', '#0284C7', '#6366F1', '#8B5CF6', '#EC4899']

    return elevatorTypes.map((et, idx) => ({
        name: et.title,
        value: 1,
        color: palette[idx % palette.length],
    }))
}

function buildQuotationValueSeries(
    quotes: Array<{ created_at: string; quote_number: string; estimated_total?: number | string | null; status: string }>
): DashboardQuotationValuePoint[] {
    const valuedQuotes = quotes
        .filter(q => q.estimated_total !== null && q.estimated_total !== undefined && Number(q.estimated_total) > 0)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

    return valuedQuotes.map(q => {
        const d = new Date(q.created_at)
        return {
            label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            fullDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            value: Number(q.estimated_total) || 0,
            quoteNumber: q.quote_number,
        }
    })
}

function buildQuotationResponseTimeSeries(
    quotes: Array<{ created_at: string; quote_number: string; issued_at?: string | null }>
): DashboardResponseTimePoint[] {
    const issuedQuotes = quotes
        .filter(q => !!q.issued_at)
        .sort((a, b) => new Date(a.issued_at!).getTime() - new Date(b.issued_at!).getTime())

    return issuedQuotes.map(q => {
        const issued = new Date(q.issued_at!)
        const created = new Date(q.created_at)
        const diffMs = Math.max(0, issued.getTime() - created.getTime())
        const hours = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100

        return {
            label: issued.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            quoteNumber: q.quote_number,
            hours,
            issuedDate: issued.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        }
    })
}

function buildComparativeTrendSeries(
    quotes: Array<{ created_at: string }>,
    range: DashboardDateRange,
    now: Date,
    timelineStart: Date | null
): {
    series: DashboardComparativeTrendPoint[]
    comparison: DashboardPeriodComparison
} {
    if (range === 'all') {
        const activity = buildActivitySeries(quotes, range, now, timelineStart)
        const currentTotal = activity.reduce((sum, p) => sum + p.count, 0)
        return {
            series: activity.map((p) => ({
                label: p.label,
                fullDate: p.fullDate,
                current: p.count,
                previous: null,
            })),
            comparison: {
                currentTotal,
                previousTotal: null,
                percentageChange: null,
                diffText: `${currentTotal} total quotations recorded`,
                isPositive: null,
            },
        }
    }

    if (range === '7d' || range === '30d') {
        const daysCount = range === '7d' ? 7 : 30
        const series: DashboardComparativeTrendPoint[] = []

        for (let i = daysCount - 1; i >= 0; i--) {
            const currentDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
            series.push({
                label: range === '7d'
                    ? currentDay.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })
                    : currentDay.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                fullDate: currentDay.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
                current: 0,
                previous: 0,
            })
        }

        const currentStartMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (daysCount - 1)).getTime()
        const previousStartMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (2 * daysCount - 1)).getTime()

        for (const q of quotes) {
            const qTime = new Date(q.created_at).getTime()
            const diffFromCurrent = Math.floor((qTime - currentStartMs) / (24 * 60 * 60 * 1000))
            if (diffFromCurrent >= 0 && diffFromCurrent < daysCount) {
                series[diffFromCurrent].current++
            } else {
                const diffFromPrev = Math.floor((qTime - previousStartMs) / (24 * 60 * 60 * 1000))
                if (diffFromPrev >= 0 && diffFromPrev < daysCount) {
                    series[diffFromPrev].previous = (series[diffFromPrev].previous || 0) + 1
                }
            }
        }

        const currentTotal = series.reduce((sum, p) => sum + p.current, 0)
        const previousTotal = series.reduce((sum, p) => sum + (p.previous || 0), 0)

        let percentageChange: number | null = null
        let isPositive: boolean | null = null
        let diffText = ''

        if (previousTotal > 0) {
            percentageChange = Math.round(((currentTotal - previousTotal) / previousTotal) * 100)
            isPositive = percentageChange >= 0
            diffText = `${percentageChange >= 0 ? '+' : ''}${percentageChange}% vs prior ${daysCount}d`
        } else if (currentTotal > 0) {
            isPositive = true
            diffText = `+${currentTotal} vs prior ${daysCount}d (0)`
        } else {
            diffText = `0 vs prior ${daysCount}d`
        }

        return {
            series,
            comparison: {
                currentTotal,
                previousTotal,
                percentageChange,
                diffText,
                isPositive,
            },
        }
    }

    if (range === '90d') {
        const totalWeeks = 13
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const curRangeStart = new Date(todayStart.getTime() - (totalWeeks * 7 - 1) * 24 * 60 * 60 * 1000)
        const prevRangeStart = new Date(curRangeStart.getTime() - totalWeeks * 7 * 24 * 60 * 60 * 1000)

        const series: DashboardComparativeTrendPoint[] = []
        for (let w = 0; w < totalWeeks; w++) {
            const weekStart = new Date(curRangeStart.getTime() + w * 7 * 24 * 60 * 60 * 1000)
            const weekEnd = new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000)
            const startLabel = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            const endLabel = weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            series.push({
                label: startLabel,
                fullDate: `${startLabel} – ${endLabel}`,
                current: 0,
                previous: 0,
            })
        }

        for (const q of quotes) {
            const qTime = new Date(q.created_at).getTime()
            const curDiffDays = Math.floor((qTime - curRangeStart.getTime()) / (24 * 60 * 60 * 1000))
            if (curDiffDays >= 0) {
                const wIdx = Math.floor(curDiffDays / 7)
                if (wIdx >= 0 && wIdx < totalWeeks) {
                    series[wIdx].current++
                }
            } else {
                const prevDiffDays = Math.floor((qTime - prevRangeStart.getTime()) / (24 * 60 * 60 * 1000))
                if (prevDiffDays >= 0) {
                    const wIdx = Math.floor(prevDiffDays / 7)
                    if (wIdx >= 0 && wIdx < totalWeeks) {
                        series[wIdx].previous = (series[wIdx].previous || 0) + 1
                    }
                }
            }
        }

        const currentTotal = series.reduce((sum, p) => sum + p.current, 0)
        const previousTotal = series.reduce((sum, p) => sum + (p.previous || 0), 0)

        let percentageChange: number | null = null
        let isPositive: boolean | null = null
        let diffText = ''

        if (previousTotal > 0) {
            percentageChange = Math.round(((currentTotal - previousTotal) / previousTotal) * 100)
            isPositive = percentageChange >= 0
            diffText = `${percentageChange >= 0 ? '+' : ''}${percentageChange}% vs prior 90d`
        } else if (currentTotal > 0) {
            isPositive = true
            diffText = `+${currentTotal} vs prior 90d (0)`
        } else {
            diffText = `0 vs prior 90d`
        }

        return {
            series,
            comparison: {
                currentTotal,
                previousTotal,
                percentageChange,
                diffText,
                isPositive,
            },
        }
    }

    if (range === '12m') {
        const series: DashboardComparativeTrendPoint[] = []
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
            series.push({
                label: d.toLocaleDateString('en-US', { month: 'short' }),
                fullDate: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
                current: 0,
                previous: 0,
            })
        }

        for (const q of quotes) {
            const d = new Date(q.created_at)
            const monthDiff = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth())
            if (monthDiff >= 0 && monthDiff < 12) {
                const idx = 11 - monthDiff
                series[idx].current++
            } else if (monthDiff >= 12 && monthDiff < 24) {
                const idx = 11 - (monthDiff - 12)
                series[idx].previous = (series[idx].previous || 0) + 1
            }
        }

        const currentTotal = series.reduce((sum, p) => sum + p.current, 0)
        const previousTotal = series.reduce((sum, p) => sum + (p.previous || 0), 0)

        let percentageChange: number | null = null
        let isPositive: boolean | null = null
        let diffText = ''

        if (previousTotal > 0) {
            percentageChange = Math.round(((currentTotal - previousTotal) / previousTotal) * 100)
            isPositive = percentageChange >= 0
            diffText = `${percentageChange >= 0 ? '+' : ''}${percentageChange}% vs prior 12m`
        } else if (currentTotal > 0) {
            isPositive = true
            diffText = `+${currentTotal} vs prior 12m (0)`
        } else {
            diffText = `0 vs prior 12m`
        }

        return {
            series,
            comparison: {
                currentTotal,
                previousTotal,
                percentageChange,
                diffText,
                isPositive,
            },
        }
    }

    // 'year'
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()
    const series: DashboardComparativeTrendPoint[] = []

    for (let m = 0; m <= currentMonth; m++) {
        const d = new Date(currentYear, m, 1)
        series.push({
            label: d.toLocaleDateString('en-US', { month: 'short' }),
            fullDate: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            current: 0,
            previous: 0,
        })
    }

    for (const q of quotes) {
        const d = new Date(q.created_at)
        const qYear = d.getFullYear()
        const qMonth = d.getMonth()
        if (qYear === currentYear && qMonth <= currentMonth) {
            series[qMonth].current++
        } else if (qYear === currentYear - 1 && qMonth <= currentMonth) {
            series[qMonth].previous = (series[qMonth].previous || 0) + 1
        }
    }

    const currentTotal = series.reduce((sum, p) => sum + p.current, 0)
    const previousTotal = series.reduce((sum, p) => sum + (p.previous || 0), 0)

    let percentageChange: number | null = null
    let isPositive: boolean | null = null
    let diffText = ''

    if (previousTotal > 0) {
        percentageChange = Math.round(((currentTotal - previousTotal) / previousTotal) * 100)
        isPositive = percentageChange >= 0
        diffText = `${percentageChange >= 0 ? '+' : ''}${percentageChange}% vs previous year`
    } else if (currentTotal > 0) {
        isPositive = true
        diffText = `+${currentTotal} vs previous year (0)`
    } else {
        diffText = `0 vs previous year`
    }

    return {
        series,
        comparison: {
            currentTotal,
            previousTotal,
            percentageChange,
            diffText,
            isPositive,
        },
    }
}

function buildDailyHeatSeries(
    quotes: Array<{ created_at: string }>,
    range: DashboardDateRange,
    now: Date
): DashboardDailyHeatPoint[] {
    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    const daysCount = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 120
    const countMap = new Map<string, number>()

    for (const q of quotes) {
        const d = new Date(q.created_at)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        countMap.set(key, (countMap.get(key) || 0) + 1)
    }

    const series: DashboardDailyHeatPoint[] = []
    for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        const count = countMap.get(key) || 0

        let intensity: 0 | 1 | 2 | 3 = 0
        if (count >= 4) intensity = 3
        else if (count >= 2) intensity = 2
        else if (count >= 1) intensity = 1

        series.push({
            date: key,
            dayOfWeek: d.getDay(),
            dayLabel: dayLabels[d.getDay()],
            fullDate: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
            count,
            intensity,
        })
    }

    return series
}

function buildProductMilestones(
    products: Array<{ name?: string | null; created_at?: string | null }>,
    range: DashboardDateRange,
    now: Date
): DashboardProductMilestone[] {
    const valid = products.filter((p): p is { name: string; created_at: string } => !!p.created_at && !!p.name)
    const grouped = new Map<string, { dateObj: Date; names: string[] }>()

    for (const p of valid) {
        const d = new Date(p.created_at)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        if (!grouped.has(key)) {
            grouped.set(key, { dateObj: d, names: [] })
        }
        grouped.get(key)!.names.push(p.name)
    }

    const sortedEntries = Array.from(grouped.entries()).sort(
        (a, b) => a[1].dateObj.getTime() - b[1].dateObj.getTime()
    )

    return sortedEntries.map(([_, val]) => {
        const count = val.names.length
        return {
            date: val.dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            fullDate: val.dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
            count,
            productNames: val.names.slice(0, 4),
            description: `${count} product${count === 1 ? '' : 's'} added to catalogue`,
        }
    })
}
