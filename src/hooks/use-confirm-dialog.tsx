"use client"

import { useState, useCallback } from 'react'
import { ActionBar } from '@/components/matos-ui/action-bar'

interface ConfirmOptions {
    title?: string
    description: string
    confirmText?: string
    cancelText?: string
    tone?: 'default' | 'destructive' | 'success' | 'warning' | 'info'
}

export function useConfirmDialog() {
    const [isOpen, setIsOpen] = useState(false)
    const [options, setOptions] = useState<ConfirmOptions>({
        description: '',
    })
    const [resolvePromise, setResolvePromise] = useState<((value: boolean) => void) | null>(null)

    const confirm = useCallback((opts: ConfirmOptions): Promise<boolean> => {
        setOptions(opts)
        setIsOpen(true)

        return new Promise<boolean>((resolve) => {
            setResolvePromise(() => resolve)
        })
    }, [])

    const handleConfirm = useCallback(() => {
        setIsOpen(false)
        if (resolvePromise) {
            resolvePromise(true)
            setResolvePromise(null)
        }
    }, [resolvePromise])

    const handleCancel = useCallback(() => {
        setIsOpen(false)
        if (resolvePromise) {
            resolvePromise(false)
            setResolvePromise(null)
        }
    }, [resolvePromise])

    const ConfirmDialog = useCallback(() => (
        <ActionBar
            open={isOpen}
            tone={options.tone ?? 'destructive'}
            placement="bottomCenter"
            title={options.title || 'Confirm Action'}
            description={options.description}
            confirmLabel={options.confirmText || 'Confirm'}
            cancelLabel={options.cancelText || 'Cancel'}
            actions={{
                onConfirm: handleConfirm,
                onCancel: handleCancel,
            }}
        />
    ), [isOpen, options, handleConfirm, handleCancel])

    return { confirm, ConfirmDialog }
}
