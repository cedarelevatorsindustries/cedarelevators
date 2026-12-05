"use client"

import { useState } from "react"
import { Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CollapsibleEditorCard } from "../collapsible-editor-card"

interface TagsSidebarCardProps {
  tags: string[]
  onChange: (tags: string[]) => void
}

export function TagsSidebarCard({ tags, onChange }: TagsSidebarCardProps) {
  const [input, setInput] = useState("")

  const addTagsFromInput = (raw: string) => {
    const parts = raw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)

    if (parts.length === 0) return

    const existingLower = new Set(tags.map((t) => t.toLowerCase()))
    const next = [...tags]
    for (const part of parts) {
      if (!existingLower.has(part.toLowerCase())) {
        existingLower.add(part.toLowerCase())
        next.push(part)
      }
    }
    onChange(next)
    setInput("")
  }

  const removeTag = (tagToRemove: string) => {
    onChange(tags.filter((t) => t !== tagToRemove))
  }

  return (
    <CollapsibleEditorCard
      id="section-tags"
      title="Product Tags"
      summary={tags.length > 0 ? `${tags.length}` : undefined}
      defaultOpen={true}
    >
      <div className="space-y-3">
        <div className="flex items-center gap-1.5">
          <Input
            value={input}
            onChange={(e) => {
              const val = e.target.value
              if (val.includes(",")) {
                addTagsFromInput(val)
              } else {
                setInput(val)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                addTagsFromInput(input)
              }
            }}
            placeholder="Add tag (Enter or comma)..."
            aria-label="Add product tag"
            className="h-8.5 text-xs bg-white border-[#EAE8E2] flex-1"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addTagsFromInput(input)}
            disabled={!input.trim()}
            aria-label="Add tag"
            className="h-8.5 px-2.5 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6]"
          >
            <Plus className="w-3.5 h-3.5 text-[#E85A24]" />
          </Button>
        </div>

        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md bg-[#FAF9F6] border border-[#EAE8E2] px-2 py-0.5 text-xs text-[#171717]"
              >
                <span>{tag}</span>
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  aria-label={`Remove tag ${tag}`}
                  className="text-[#77736D] hover:text-red-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-[#77736D]">
            Tags help group components for search and internal filtering.
          </p>
        )}
      </div>
    </CollapsibleEditorCard>
  )
}
