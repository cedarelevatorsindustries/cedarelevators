'use server'

import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'

export type NotificationType =
  | 'quote_request'
  | 'general_enquiry'
  | 'quote_status_updated'
  | 'quote_issued'
  | 'quote_email_failed'
  | 'product_created'
  | 'product_updated'

export interface AdminNotification {
  id: string
  type: NotificationType
  title: string
  message: string
  entity_type: 'quote' | 'product' | 'system'
  entity_id: string | null
  link: string | null
  is_read: boolean
  created_at: string
  read_at: string | null
  dedupe_key?: string | null
}

export interface GroupedNotifications {
  today: AdminNotification[]
  yesterday: AdminNotification[]
  earlier: AdminNotification[]
}

export interface NotificationsResult {
  success: boolean
  notifications: AdminNotification[]
  grouped: GroupedNotifications
  unreadCount: number
  totalCount: number
  error?: string
}

/**
 * Creates a server-side trusted notification.
 * Respects dedupe_key to prevent duplicate entries on retry.
 */
export async function createAdminNotification(data: {
  type: NotificationType
  title: string
  message: string
  entity_type: 'quote' | 'product' | 'system'
  entity_id?: string | null
  link?: string | null
  dedupe_key?: string | null
}): Promise<{ success: boolean; notificationId?: string; error?: string }> {
  try {
    const supabase = createAdminClient()

    if (data.dedupe_key) {
      const { data: existing } = await supabase
        .from('admin_notifications')
        .select('id')
        .eq('dedupe_key', data.dedupe_key)
        .maybeSingle()

      if (existing) {
        return { success: true, notificationId: existing.id }
      }
    }

    const { data: inserted, error } = await supabase
      .from('admin_notifications')
      .insert({
        type: data.type,
        title: data.title,
        message: data.message,
        entity_type: data.entity_type,
        entity_id: data.entity_id || null,
        link: data.link || null,
        dedupe_key: data.dedupe_key || null,
        is_read: false,
        created_at: new Date().toISOString(),
      })
      .select('id')
      .single()

    if (error) {
      // If conflict on dedupe_key concurrently, treat as success
      if (error.code === '23505') {
        return { success: true }
      }
      return { success: false, error: error.message }
    }

    return { success: true, notificationId: inserted.id }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to create notification' }
  }
}

/**
 * Backfills recent real quotes into admin_notifications if the table has fewer than 3 records.
 * Keeps production clean while guaranteeing instant populated notifications.
 */
async function backfillRealNotificationsIfNeeded(supabase: ReturnType<typeof createAdminClient>) {
  try {
    const { count } = await supabase
      .from('admin_notifications')
      .select('id', { count: 'exact', head: true })

    if (count && count >= 3) return

    // Fetch up to 6 real recent quotes
    const { data: quotes } = await supabase
      .from('quotes')
      .select('id, quote_number, requester_name, guest_name, status, created_at, request_type')
      .order('created_at', { ascending: false })
      .limit(6)

    if (quotes && quotes.length > 0) {
      const seedItems = quotes.map((q) => {
        const isGeneral = q.request_type === 'general'
        const customer = q.requester_name || q.guest_name || 'Customer'
        const quoteNum = q.quote_number || 'QT-NEW'

        let type: NotificationType = 'quote_request'
        let title = 'New Quotation Request'
        let message = `${customer} submitted a quotation request for #${quoteNum}.`

        if (isGeneral) {
          type = 'general_enquiry'
          title = 'New General Enquiry'
          message = `${customer} submitted an elevator project inquiry.`
        } else if (q.status === 'reviewing') {
          type = 'quote_status_updated'
          title = 'Quote Under Review'
          message = `Quote #${quoteNum} was opened and is currently under review.`
        } else if (q.status === 'quoted') {
          type = 'quote_issued'
          title = 'Quotation Issued'
          message = `Official quotation was issued to ${customer} for #${quoteNum}.`
        }

        return {
          type,
          title,
          message,
          entity_type: 'quote' as const,
          entity_id: q.id,
          link: `/admin/quotes/${q.id}`,
          is_read: false,
          created_at: q.created_at || new Date().toISOString(),
          dedupe_key: `seed_quote_${q.id}`,
        }
      })

      await supabase.from('admin_notifications').upsert(seedItems, { onConflict: 'dedupe_key' })
    }
  } catch {
    // Non-blocking backfill
  }
}

/**
 * Get grouped notifications for the admin notification drawer.
 */
export async function getAdminNotificationsAction(options?: {
  filter?: 'all' | 'unread'
  limit?: number
}): Promise<NotificationsResult> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return {
        success: false,
        notifications: [],
        grouped: { today: [], yesterday: [], earlier: [] },
        unreadCount: 0,
        totalCount: 0,
        error: 'Unauthorized',
      }
    }

    const supabase = createAdminClient()
    await backfillRealNotificationsIfNeeded(supabase)

    let query = supabase
      .from('admin_notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(options?.limit || 40)

    if (options?.filter === 'unread') {
      query = query.eq('is_read', false)
    }

    const { data, error } = await query

    if (error) {
      return {
        success: false,
        notifications: [],
        grouped: { today: [], yesterday: [], earlier: [] },
        unreadCount: 0,
        totalCount: 0,
        error: error.message,
      }
    }

    const notifications: AdminNotification[] = data || []

    // Get total unread count
    const { count: unreadCount } = await supabase
      .from('admin_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false)

    // Group by Today, Yesterday, Earlier
    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const yesterdayStart = todayStart - 24 * 60 * 60 * 1000

    const grouped: GroupedNotifications = {
      today: [],
      yesterday: [],
      earlier: [],
    }

    notifications.forEach((item) => {
      const itemTime = new Date(item.created_at).getTime()
      if (itemTime >= todayStart) {
        grouped.today.push(item)
      } else if (itemTime >= yesterdayStart) {
        grouped.yesterday.push(item)
      } else {
        grouped.earlier.push(item)
      }
    })

    return {
      success: true,
      notifications,
      grouped,
      unreadCount: unreadCount || 0,
      totalCount: notifications.length,
    }
  } catch (err: any) {
    return {
      success: false,
      notifications: [],
      grouped: { today: [], yesterday: [], earlier: [] },
      unreadCount: 0,
      totalCount: 0,
      error: err.message || 'Failed to fetch notifications',
    }
  }
}

/**
 * Get live unread notification count.
 */
export async function getUnreadNotificationCountAction(): Promise<{ success: boolean; count: number }> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, count: 0 }
    }

    const supabase = createAdminClient()
    const { count, error } = await supabase
      .from('admin_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false)

    if (error) return { success: false, count: 0 }
    return { success: true, count: count || 0 }
  } catch {
    return { success: false, count: 0 }
  }
}

/**
 * Marks an individual notification as read.
 */
export async function markNotificationAsReadAction(notificationId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: 'Unauthorized' }
    }

    const supabase = createAdminClient()
    const { error } = await supabase
      .from('admin_notifications')
      .update({
        is_read: true,
        read_at: new Date().toISOString(),
      })
      .eq('id', notificationId)

    if (error) return { success: false, error: error.message }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

/**
 * Marks all notifications as read.
 */
export async function markAllNotificationsAsReadAction(): Promise<{ success: boolean; error?: string }> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: 'Unauthorized' }
    }

    const supabase = createAdminClient()
    const { error } = await supabase
      .from('admin_notifications')
      .update({
        is_read: true,
        read_at: new Date().toISOString(),
      })
      .eq('is_read', false)

    if (error) return { success: false, error: error.message }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}
