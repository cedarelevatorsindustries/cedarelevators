"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"

export function useClerk() {
    return { signOut: async (_opts?: any) => {}, openSignIn: () => {}, openSignUp: () => {} }
}
export function useAuth() {
    return {
        isLoaded: true,
        isSignedIn: false,
        userId: null as string | null,
        sessionId: null as string | null,
        getToken: async () => null as string | null,
        signOut: async (_opts?: any) => {},
    }
}
export function useSignIn() {
    return { isLoaded: true, signIn: null as any, setActive: async (_opts?: any) => {} }
}
export function useSignUp() {
    return { isLoaded: true, signUp: null as any, setActive: async (_opts?: any) => {} }
}

export type UserType = "guest" | "individual" | "business" | "verified"

export interface UserProfile {
    id: string
    profile_type: 'individual' | 'business'
    is_active: boolean
}

export interface BusinessVerificationData {
    gstin?: string | null
    tax_id?: string | null
    legal_business_name?: string | null
    contact_person_name?: string | null
    contact_person_phone?: string | null
    address_line_1?: string | null
    address_line_2?: string | null
    city?: string | null
    state?: string | null
    postal_code?: string | null
    country?: string | null
}

export interface Business {
    id: string
    name: string
    verification_status: 'unverified' | 'pending' | 'verified' | 'rejected'
    verified_at: string | null
    verified_by: string | null
    created_at: string
    updated_at: string
    verification_data?: BusinessVerificationData
}

export interface EnhancedUser {
    clerkId: string
    userId: string
    email: string | null
    name: string | null
    imageUrl?: string
    phone?: string | null
    activeProfile: UserProfile | null
    business: Business | null
    userType: UserType
    isVerified: boolean
    hasBusinessProfile: boolean
    // Convenience properties for backward compatibility
    id: string  // Same as clerkId
    firstName: string | null
    lastName: string | null
    unsafeMetadata: {
        accountType?: string
        is_verified?: boolean
        [key: string]: any
    }
    publicMetadata?: Record<string, any>
    createdAt?: Date | null
    updatedAt?: Date | null
    lastSignInAt?: Date | null
    primaryEmailAddress?: { emailAddress?: string } | null
    primaryPhoneNumber?: { phoneNumber?: string } | null
    emailAddresses?: Array<{ emailAddress: string; [key: string]: any }>
    phoneNumbers?: Array<{ phoneNumber: string; [key: string]: any }>
    passwordEnabled: boolean
    twoFactorEnabled: boolean
    updatePassword: (...args: any[]) => Promise<any>
    update: (...args: any[]) => Promise<any>
    setProfileImage: (...args: any[]) => Promise<any>
    reload: () => Promise<any>
}

// Request deduplication - prevent multiple simultaneous calls
let profileFetchPromise: Promise<EnhancedUser | null> | null = null
let profileCache: { data: EnhancedUser | null; timestamp: number } | null = null
const CACHE_DURATION = 60000 // 60 seconds

/**
 * Invalidate the profile cache to force a fresh fetch
 * Call this after actions that change user profile data (e.g., verification submission)
 */
export function invalidateProfileCache() {
    profileCache = null
    profileFetchPromise = null
}

/**
 * Enhanced useUser hook with profile management
 */
export function useUser() {
    const clerkUser: any = null
    const isLoaded = true
    const router = useRouter()
    const [enhancedUser, setEnhancedUser] = useState<EnhancedUser | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        async function loadUserProfile() {
            if (!isLoaded) return

            if (!clerkUser) {
                setEnhancedUser(null)
                setIsLoading(false)
                profileCache = null
                profileFetchPromise = null
                return
            }

            try {
                // Check cache first
                if (profileCache && Date.now() - profileCache.timestamp < CACHE_DURATION) {
                    setEnhancedUser(profileCache.data)
                    setIsLoading(false)
                    return
                }

                // If there's already a request in flight, wait for it
                if (profileFetchPromise) {
                    const data = await profileFetchPromise
                    setEnhancedUser(data)
                    setIsLoading(false)
                    return
                }

                // Create new request
                profileFetchPromise = (async () => {
                    const response = await fetch('/api/auth/profile')
                    if (!response.ok) {
                        throw new Error('Failed to fetch profile')
                    }
                    const data = await response.json()

                    // Update cache
                    profileCache = {
                        data,
                        timestamp: Date.now()
                    }

                    return data
                })()

                const data = await profileFetchPromise
                setEnhancedUser(data)
            } catch (error) {
                console.error('Error loading user profile:', error)
                setEnhancedUser(null)
            } finally {
                profileFetchPromise = null
                setIsLoading(false)
            }
        }

        loadUserProfile()
    }, [clerkUser, isLoaded])

    /**
     * Switch between individual and business profile
     */
    const switchProfile = async (profileType: 'individual' | 'business') => {
        if (!enhancedUser) return

        try {
            const response = await fetch('/api/auth/switch-profile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ profileType })
            })

            if (!response.ok) {
                const error = await response.json()
                throw new Error(error.error || 'Failed to switch profile')
            }

            // Invalidate cache
            profileCache = null
            profileFetchPromise = null

            // Reload profile
            const profileResponse = await fetch('/api/auth/profile')
            const data = await profileResponse.json()

            // Update cache
            profileCache = {
                data,
                timestamp: Date.now()
            }

            setEnhancedUser(data)

            // Refresh the page to update all components
            router.refresh()
        } catch (error: any) {
            console.error('Error switching profile:', error)
            throw error
        }
    }

    /**
     * Create business profile
     */
    const createBusinessProfile = async (businessData: {
        name: string
        gst_number?: string
        pan_number?: string
    }) => {
        if (!enhancedUser) return

        try {
            const response = await fetch('/api/auth/create-business', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(businessData)
            })

            if (!response.ok) {
                const error = await response.json()
                throw new Error(error.error || 'Failed to create business profile')
            }

            const result = await response.json()

            // Invalidate cache
            profileCache = null
            profileFetchPromise = null

            // Reload profile
            const profileResponse = await fetch('/api/auth/profile')
            const data = await profileResponse.json()

            // Update cache
            profileCache = {
                data,
                timestamp: Date.now()
            }

            setEnhancedUser(data)

            return result
        } catch (error: any) {
            console.error('Error creating business profile:', error)
            throw error
        }
    }

    return {
        user: enhancedUser,
        isLoaded: isLoaded && !isLoading,
        isLoading,
        isSignedIn: false,
        clerkUser,
        switchProfile,
        createBusinessProfile
    }
}

