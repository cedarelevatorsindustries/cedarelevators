'use client'

import { useState } from 'react'
import { AdminInternalResponse } from '@/types/b2b/quote'
import {
  XCircle,
  Lock,
  AlertTriangle,
  MessageSquareText,
  Plus,
  Loader2,
  ChevronDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { format } from 'date-fns'

interface DecisionPanelProps {
  canEditPricing: boolean
  isSaving: boolean
  validUntilDays: number
  adminResponseMessage: string
  adminInternalNotes: string
  adminResponses?: AdminInternalResponse[]
  configWarnings?: string[]
  onValidUntilDaysChange: (days: number) => void
  onResponseMessageChange: (value: string) => void
  onInternalNotesChange: (value: string) => void
  onAddTimestampedInternalNote: (note: string) => Promise<void>
  onReject: () => void
}

export function DecisionPanel({
  canEditPricing,
  isSaving,
  validUntilDays,
  adminResponseMessage,
  adminInternalNotes,
  adminResponses = [],
  configWarnings = [],
  onValidUntilDaysChange,
  onResponseMessageChange,
  onInternalNotesChange,
  onAddTimestampedInternalNote,
  onReject,
}: DecisionPanelProps) {
  const [newLogNote, setNewLogNote] = useState('')
  const [isAddingNote, setIsAddingNote] = useState(false)
  const [isOpen, setIsOpen] = useState(true)

  const handleLogInternalNote = async () => {
    const clean = newLogNote.trim()
    if (!clean || isAddingNote) return
    setIsAddingNote(true)
    try {
      await onAddTimestampedInternalNote(clean)
      setNewLogNote('')
    } finally {
      setIsAddingNote(false)
    }
  }

  return (
    <section className="bg-white border border-[#EAE8E2] rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full px-4 sm:px-5 py-3.5 border-b border-[#F0EDE6] bg-[#FAF9F6]/60 hover:bg-[#FAF9F6] transition-colors flex items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2">
          <MessageSquareText className="w-4 h-4 text-[#E85A24]" />
          <h2 className="text-sm font-medium text-[#171717]">Communication Centre</h2>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#6B6760] transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="p-4 sm:p-5 space-y-5">
        {configWarnings.length > 0 && canEditPricing && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1 text-xs text-amber-800">
            {configWarnings.map((w, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {/* A. Customer Response (Shared in emails & PDFs) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-[#171717]">
              Customer Response
            </label>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-orange-50 text-[#C2410C] border border-orange-200/80">
              Shared in Email &amp; PDF
            </span>
          </div>
          <textarea
            value={adminResponseMessage}
            disabled={!canEditPricing}
            onChange={(e) => onResponseMessageChange(e.target.value)}
            placeholder="Delivery schedule, technical clarifications, payment/dispatch notes..."
            rows={3}
            className="w-full px-3 py-2 bg-white border border-[#EAE8E2] rounded-lg focus:ring-2 focus:ring-[#E85A24]/15 focus:border-[#E85A24] resize-y text-xs sm:text-[13px] outline-none disabled:bg-[#FAF9F6]"
          />

          {canEditPricing && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="text-xs text-[#6B6760]">
                Validity (Days from Issue)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={validUntilDays}
                onChange={(e) =>
                  onValidUntilDaysChange(
                    Math.min(365, Math.max(1, Number(e.target.value) || 30))
                  )
                }
                className="w-24 h-8 px-2.5 text-right bg-white border border-[#EAE8E2] rounded-lg text-xs tabular-nums focus:outline-none focus:border-[#E85A24]"
              />
            </div>
          )}
        </div>

        {/* B. Private Internal Notes */}
        <div className="pt-4 border-t border-[#F0EDE6] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#171717] inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#6B6760]" />
              Internal Notes
            </span>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#FAF9F6] text-[#6B6760] border border-[#EAE8E2]">
              Private · Admin Only
            </span>
          </div>

          {canEditPricing && (
            <div>
              <label className="block text-[11px] text-[#77736D] mb-1">
                Working Note (Saved with Draft)
              </label>
              <textarea
                value={adminInternalNotes}
                onChange={(e) => onInternalNotesChange(e.target.value)}
                placeholder="Margin notes, procurement remarks, internal costing context..."
                rows={2}
                className="w-full px-3 py-2 border border-[#EAE8E2] rounded-lg focus:ring-2 focus:ring-[#E85A24]/15 focus:border-[#E85A24] resize-y text-xs bg-[#FAF9F6]/60 outline-none"
              />
            </div>
          )}

          {/* Timestamped Note Entry */}
          {canEditPricing && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newLogNote}
                onChange={(e) => setNewLogNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleLogInternalNote()
                  }
                }}
                placeholder="Add timestamped internal note..."
                className="flex-1 h-8 px-2.5 bg-white border border-[#EAE8E2] rounded-lg text-xs text-[#171717] outline-none focus:border-[#E85A24]"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!newLogNote.trim() || isAddingNote}
                onClick={handleLogInternalNote}
                className="h-8 px-2.5 border-[#EAE8E2] bg-[#FAF9F6] hover:bg-[#F0EDE6] text-xs shrink-0"
              >
                {isAddingNote ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5 mr-1" />
                )}
                Add
              </Button>
            </div>
          )}

          {adminResponses.length > 0 && (
            <div className="space-y-2 max-h-44 overflow-y-auto pt-0.5">
              {adminResponses.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg bg-[#FAF9F6] border border-[#EAE8E2] px-3 py-2 text-xs space-y-0.5"
                >
                  <p className="text-[#171717] whitespace-pre-wrap leading-relaxed">
                    {entry.response_note}
                  </p>
                  <p className="text-[11px] text-[#77736D]">
                    {entry.responded_by || 'Administrator'} ·{' '}
                    {format(new Date(entry.responded_at), 'dd MMM yyyy, hh:mm a')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Restrained Reject Action */}
        {canEditPricing && (
          <div className="pt-3 border-t border-[#F0EDE6]">
            <Button
              type="button"
              onClick={onReject}
              variant="outline"
              size="sm"
              disabled={isSaving}
              className="w-full h-8 border-red-200 text-red-700 hover:bg-red-50 text-xs"
            >
              <XCircle className="w-3.5 h-3.5 mr-1.5" />
              Reject Request
            </Button>
          </div>
        )}
        </div>
      )}
    </section>
  )
}
