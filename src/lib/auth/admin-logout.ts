'use client'

import { createClient } from '@/lib/supabase/client'
import { adminLogoutAction } from '@/lib/actions/admin-auth'
import { clearRegisteredQueryClients } from '@/components/providers/query-provider'

function getDefaultAdminLoginTarget(): string {
    if (typeof window !== 'undefined') {
        const host = window.location.hostname.toLowerCase()
        if (host === 'admin.localhost' || host.startsWith('admin.')) {
            return '/'
        }
    }
    return '/admin'
}

/**
 * Centralized Admin Sign Out Utility
 *
 * 1. Cancels in-flight queries and clears all React Query in-memory caches.
 * 2. Calls supabase.auth.signOut() on browser client to purge local storage and tokens.
 * 3. Calls adminLogoutAction() server action to purge SSR cookies on the server response.
 * 4. Replaces location with admin login target to drop any remaining client component state.
 */
export async function performAdminLogout(options?: {
    redirectPath?: string
    onComplete?: () => void
}) {
    clearRegisteredQueryClients()

    try {
        const supabase = createClient()
        await supabase.auth.signOut()
    } catch (err) {
        console.warn('[performAdminLogout] Browser sign out warning:', err)
    }

    try {
        await adminLogoutAction()
    } catch (err) {
        console.warn('[performAdminLogout] Server sign out warning:', err)
    }

    clearRegisteredQueryClients()

    if (options?.onComplete) {
        options.onComplete()
    }

    const target = options?.redirectPath || getDefaultAdminLoginTarget()

    if (typeof window !== 'undefined') {
        window.location.replace(target)
    }
}
