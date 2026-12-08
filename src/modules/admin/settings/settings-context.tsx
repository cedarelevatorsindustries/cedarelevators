"use client"

import React, { createContext, useContext, useState, useCallback, useRef } from "react"
import { ActionBar } from "@/components/matos-ui/action-bar"

interface SettingsContextType {
  registerSaveHandler: (handler: () => Promise<void>) => void
  unregisterSaveHandler: () => void
  isSaving: boolean
  triggerSave: () => Promise<void>
  isDirty: boolean
  setIsDirty: (dirty: boolean) => void
  requestNavigation: (href: string, navigateFn: () => void) => void
}

const SettingsContext = createContext<SettingsContextType | null>(null)

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [saveHandler, setSaveHandler] = useState<(() => Promise<void>) | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const pendingActionRef = useRef<(() => void) | null>(null)

  const registerSaveHandler = useCallback((handler: () => Promise<void>) => {
    setSaveHandler(() => handler)
  }, [])

  const unregisterSaveHandler = useCallback(() => {
    setSaveHandler(null)
  }, [])

  const triggerSave = useCallback(async () => {
    if (saveHandler) {
      setIsSaving(true)
      try {
        await saveHandler()
        setIsDirty(false)
      } finally {
        setIsSaving(false)
      }
    }
  }, [saveHandler])

  const requestNavigation = useCallback(
    (_href: string, navigateFn: () => void) => {
      if (!isDirty) {
        navigateFn()
        return
      }
      pendingActionRef.current = navigateFn
      setConfirmOpen(true)
    },
    [isDirty]
  )

  const handleDiscardAndLeave = () => {
    setConfirmOpen(false)
    setIsDirty(false)
    const fn = pendingActionRef.current
    pendingActionRef.current = null
    fn?.()
  }

  const handleCancelLeave = () => {
    setConfirmOpen(false)
    pendingActionRef.current = null
  }

  return (
    <SettingsContext.Provider
      value={{
        registerSaveHandler,
        unregisterSaveHandler,
        isSaving,
        triggerSave,
        isDirty,
        setIsDirty,
        requestNavigation,
      }}
    >
      {children}

      <ActionBar
        open={confirmOpen}
        tone="destructive"
        placement="bottomCenter"
        title="Discard unsaved changes?"
        description="You have unsaved changes in this section. Leaving now will discard them."
        cancelLabel="Stay on Page"
        confirmLabel="Discard Changes"
        actions={{
          onConfirm: handleDiscardAndLeave,
          onCancel: handleCancelLeave,
        }}
      />
    </SettingsContext.Provider>
  )
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider")
  }
  return context
}
