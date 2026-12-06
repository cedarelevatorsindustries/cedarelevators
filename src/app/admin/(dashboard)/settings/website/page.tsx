"use client"

import { useEffect, useState, useMemo, useRef } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { getStoreSettings, updateStoreSettings } from "@/lib/services/settings"
import { getWhyChooseDataAction, updateHeroAction } from "@/lib/actions/why-choose-cms"
import { getWarrantyDataAction, updateWarrantyHeroAction } from "@/lib/actions/warranty-cms"
import {
  getPoliciesAction,
  upsertPolicyAction,
  updatePolicyStatusAction,
  type Policy,
  type PolicyType,
} from "@/lib/actions/policies-cms"
import { getCurrentAdminAction } from "@/lib/actions/admin-auth"
import type { AdminProfile } from "@/lib/admin-auth-client"
import { Tier2Guard } from "@/components/admin/settings-guards"
import { useSettings } from "@/modules/admin/settings/settings-context"
import {
  LoaderCircle,
  Save,
  Upload,
  Trash2,
  Bold,
  Italic,
  List,
  ListOrdered,
  Link2,
  Heading2,
  Pilcrow,
  Eye,
  EyeOff,
  Image as ImageIcon,
} from "lucide-react"

type ContentSectionKey =
  | "about_cedar"
  | "why_choose"
  | "warranty"
  | "policy_privacy"
  | "policy_terms"
  | "policy_return"
  | "policy_shipping"

interface SectionEditorState {
  heading: string
  content: string
  imageUrl: string
  isPublished: boolean
}

interface SocialLinksState {
  instagram: string
  facebook: string
  linkedin: string
  youtube: string
}

const SECTION_OPTIONS: Array<{ key: ContentSectionKey; label: string }> = [
  { key: "about_cedar", label: "About Cedar" },
  { key: "why_choose", label: "Why Choose Cedar" },
  { key: "warranty", label: "Warranty Information" },
  { key: "policy_privacy", label: "Policy - Privacy Policy" },
  { key: "policy_terms", label: "Policy - Terms & Conditions" },
  { key: "policy_return", label: "Policy - Return Policy" },
  { key: "policy_shipping", label: "Policy - Shipping Policy" },
]

export default function WebsiteSettingsPage() {
  const { setIsDirty } = useSettings()
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [settingsId, setSettingsId] = useState<string | null>(null)
  const [websiteMeta, setWebsiteMeta] = useState<Record<string, any>>({})

  // Content Editor state
  const [selectedSection, setSelectedSection] = useState<ContentSectionKey>("about_cedar")
  const [editorState, setEditorState] = useState<SectionEditorState>({
    heading: "",
    content: "",
    imageUrl: "",
    isPublished: true,
  })
  const [initialEditorState, setInitialEditorState] = useState<SectionEditorState | null>(null)
  const [isSavingContent, setIsSavingContent] = useState(false)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  // Underlying DB record references
  const [whyChooseHeroId, setWhyChooseHeroId] = useState<string | null>(null)
  const [warrantyHeroId, setWarrantyHeroId] = useState<string | null>(null)
  const [policiesMap, setPoliciesMap] = useState<Record<string, Policy>>({})

  // Social Media state (Single Authoritative Source)
  const [socialLinks, setSocialLinks] = useState<SocialLinksState>({
    instagram: "",
    facebook: "",
    linkedin: "",
    youtube: "",
  })
  const [initialSocialLinks, setInitialSocialLinks] = useState<SocialLinksState | null>(null)
  const [isSavingSocial, setIsSavingSocial] = useState(false)

  const editorRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    async function loadAll() {
      setIsLoading(true)
      try {
        const [authRes, storeRes, whyRes, warrantyRes, policiesRes] = await Promise.all([
          getCurrentAdminAction(),
          getStoreSettings(),
          getWhyChooseDataAction(),
          getWarrantyDataAction(),
          getPoliciesAction(),
        ])

        if (!active) return

        if (authRes?.profile) setProfile(authRes.profile)

        if (storeRes.success && storeRes.data) {
          const d = storeRes.data
          setSettingsId(d.id)
          setWebsiteMeta(d.website_sections_meta || {})

          const social = d.social_media || {}
          const loadedSocial: SocialLinksState = {
            instagram: social.instagram || "",
            facebook: social.facebook || "",
            linkedin: social.linkedin || "",
            youtube: social.youtube || "",
          }
          setSocialLinks(loadedSocial)
          setInitialSocialLinks(loadedSocial)
        }

        if (whyRes.data?.hero) {
          setWhyChooseHeroId(whyRes.data.hero.id)
        }

        if (warrantyRes.data?.hero) {
          setWarrantyHeroId(warrantyRes.data.hero.id)
        }

        const pMap: Record<string, Policy> = {}
        if (policiesRes.data) {
          policiesRes.data.forEach((p) => {
            pMap[p.policy_type] = p
          })
          setPoliciesMap(pMap)
        }

        // Load initial section ("about_cedar")
        if (storeRes.success && storeRes.data) {
          const meta = storeRes.data.website_sections_meta?.about_cedar || {}
          const init: SectionEditorState = {
            heading: meta.heading || "About Cedar Elevators Industries",
            content: storeRes.data.about_cedar || "",
            imageUrl: meta.image_url || "",
            isPublished: meta.is_published !== false,
          }
          setEditorState(init)
          setInitialEditorState(init)
          if (editorRef.current) {
            editorRef.current.innerHTML = init.content
          }
        }
      } catch (err) {
        console.error("Failed to load website settings:", err)
        toast.error("Failed to load website settings")
      } finally {
        if (active) setIsLoading(false)
      }
    }
    loadAll()
    return () => {
      active = false
      setIsDirty(false)
    }
  }, [setIsDirty])

  // Switch active section in editor
  const handleSectionChange = async (sectionKey: ContentSectionKey) => {
    setSelectedSection(sectionKey)
    try {
      let next: SectionEditorState = {
        heading: "",
        content: "",
        imageUrl: "",
        isPublished: true,
      }

      if (sectionKey === "about_cedar") {
        const res = await getStoreSettings()
        const meta = res.data?.website_sections_meta?.about_cedar || websiteMeta?.about_cedar || {}
        next = {
          heading: meta.heading || "About Cedar Elevators Industries",
          content: res.data?.about_cedar || "",
          imageUrl: meta.image_url || "",
          isPublished: meta.is_published !== false,
        }
      } else if (sectionKey === "why_choose") {
        const res = await getWhyChooseDataAction()
        const meta = websiteMeta?.why_choose || {}
        next = {
          heading: res.data?.hero?.title || "Why Choose Cedar",
          content: res.data?.hero?.description || "",
          imageUrl: meta.image_url || "",
          isPublished: meta.is_published !== false,
        }
      } else if (sectionKey === "warranty") {
        const res = await getWarrantyDataAction()
        const meta = websiteMeta?.warranty || {}
        next = {
          heading: res.data?.hero?.title || "Warranty Information",
          content: res.data?.hero?.description || "",
          imageUrl: meta.image_url || "",
          isPublished: meta.is_published !== false,
        }
      } else if (sectionKey.startsWith("policy_")) {
        const pType = sectionKey.replace("policy_", "")
        const pol = policiesMap[pType]
        const firstSection = pol?.content?.[0]
        const meta = websiteMeta?.[sectionKey] || {}
        next = {
          heading: pol?.title || "Policy",
          content: firstSection?.content || "",
          imageUrl: meta.image_url || "",
          isPublished: pol?.status === "published",
        }
      }

      setEditorState(next)
      setInitialEditorState(next)
      if (editorRef.current) {
        editorRef.current.innerHTML = next.content
      }
    } catch (error) {
      console.error("Failed to switch section:", error)
      toast.error("Unable to load section content")
    }
  }

  const isContentDirty = useMemo(() => {
    if (!initialEditorState) return false
    return JSON.stringify(editorState) !== JSON.stringify(initialEditorState)
  }, [editorState, initialEditorState])

  const isSocialDirty = useMemo(() => {
    if (!initialSocialLinks) return false
    return JSON.stringify(socialLinks) !== JSON.stringify(initialSocialLinks)
  }, [socialLinks, initialSocialLinks])

  useEffect(() => {
    setIsDirty(isContentDirty || isSocialDirty)
  }, [isContentDirty, isSocialDirty, setIsDirty])

  // Rich-text toolbar commands
  const execCommand = (command: string, value?: string) => {
    if (!editorRef.current) return
    editorRef.current.focus()
    if (command === "createLink") {
      const url = window.prompt("Enter link URL (https://...):")
      if (!url || !/^https?:\/\//i.test(url.trim())) {
        if (url) toast.error("Please enter a valid http:// or https:// URL")
        return
      }
      document.execCommand(command, false, url.trim())
    } else {
      document.execCommand(command, false, value)
    }
    setEditorState((prev) => ({
      ...prev,
      content: editorRef.current?.innerHTML || "",
    }))
  }

  // Cloudinary Image Upload
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"]
    if (!allowed.includes(file.type)) {
      toast.error("Only JPG, PNG, WebP, or GIF images are allowed.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must be 5MB or less.")
      return
    }

    setIsUploadingImage(true)
    setUploadProgress(25)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("category", "website-cms")
      fd.append("sectionName", selectedSection || "general")
      fd.append("assetName", file.name.replace(/\.[^.]+$/, ""))

      setUploadProgress(60)
      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: fd,
      })
      const json = await res.json()
      if (!res.ok || !json.url) {
        throw new Error(json.error || "Upload failed")
      }

      setUploadProgress(100)
      setEditorState((prev) => ({ ...prev, imageUrl: json.url }))
      toast.success("Featured image uploaded")
    } catch (err: any) {
      console.error("Image upload error:", err)
      toast.error(err?.message || "Failed to upload image")
    } finally {
      setIsUploadingImage(false)
      setUploadProgress(0)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  // Save Content Section
  const handleSaveContent = async (overridePublished?: boolean) => {
    if (!settingsId || isSavingContent) return
    if (!editorState.heading.trim()) {
      toast.error("Heading is required.")
      return
    }

    const nextPublished =
      overridePublished !== undefined ? overridePublished : editorState.isPublished

    setIsSavingContent(true)
    try {
      const updatedMeta = {
        ...websiteMeta,
        [selectedSection]: {
          heading: editorState.heading.trim(),
          image_url: editorState.imageUrl || null,
          is_published: nextPublished,
          updated_at: new Date().toISOString(),
        },
      }

      if (selectedSection === "about_cedar") {
        const res = await updateStoreSettings(settingsId, {
          about_cedar: editorState.content,
          website_sections_meta: updatedMeta,
        })
        if (!res.success) throw new Error(res.error || "Failed to save About Cedar")
      } else if (selectedSection === "why_choose") {
        if (whyChooseHeroId) {
          const res = await updateHeroAction({
            title: editorState.heading.trim(),
            description: editorState.content,
          })
          if (res.error) throw new Error(res.error)
        }
        await updateStoreSettings(settingsId, { website_sections_meta: updatedMeta })
      } else if (selectedSection === "warranty") {
        if (warrantyHeroId) {
          const res = await updateWarrantyHeroAction({
            title: editorState.heading.trim(),
            description: editorState.content,
          })
          if (res.error) throw new Error(res.error)
        }
        await updateStoreSettings(settingsId, { website_sections_meta: updatedMeta })
      } else if (selectedSection.startsWith("policy_")) {
        const pType = selectedSection.replace("policy_", "") as PolicyType
        const existingPolicy = policiesMap[pType]
        if (existingPolicy) {
          const updatedSections =
            existingPolicy.content && existingPolicy.content.length > 0
              ? [
                { ...existingPolicy.content[0], content: editorState.content },
                ...existingPolicy.content.slice(1),
              ]
              : [
                {
                  id: "main",
                  title: editorState.heading.trim(),
                  content: editorState.content,
                  content_type: "paragraph" as const,
                  order: 1,
                },
              ]
          const res = await upsertPolicyAction(pType, {
            title: editorState.heading.trim(),
            content: updatedSections,
            last_updated: new Date().toISOString().split("T")[0],
          })
          if (res.error) throw new Error(res.error)
          const statusRes = await updatePolicyStatusAction(
            pType,
            nextPublished ? "published" : "draft"
          )
          if (statusRes.error) throw new Error(statusRes.error)
          setPoliciesMap((prev) => ({
            ...prev,
            [pType]: {
              ...existingPolicy,
              title: editorState.heading.trim(),
              content: updatedSections,
              status: nextPublished ? "published" : "draft",
            },
          }))
        }
        await updateStoreSettings(settingsId, { website_sections_meta: updatedMeta })
      }

      setWebsiteMeta(updatedMeta)
      const savedState = { ...editorState, isPublished: nextPublished }
      setEditorState(savedState)
      setInitialEditorState(savedState)
      toast.success(
        overridePublished !== undefined
          ? nextPublished
            ? "Content published"
            : "Content unpublished"
          : "Website content saved"
      )
    } catch (err: any) {
      console.error("Error saving website content:", err)
      toast.error(err?.message || "Failed to save content")
    } finally {
      setIsSavingContent(false)
    }
  }

  const handleClearContent = async () => {
    setEditorState((prev) => ({ ...prev, content: "", imageUrl: "" }))
    if (editorRef.current) editorRef.current.innerHTML = ""
    toast.info("Editor cleared. Click Save Changes to persist.")
  }

  // Save Social Links
  const handleSaveSocial = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!settingsId || isSavingSocial || !isSocialDirty) return

    const urlEntries = Object.entries(socialLinks)
    for (const [key, val] of urlEntries) {
      const trimmed = val.trim()
      if (trimmed && !/^https?:\/\/.+\..+/i.test(trimmed)) {
        toast.error(`Please enter a valid URL for ${key} (e.g. https://...)`)
        return
      }
    }

    setIsSavingSocial(true)
    try {
      const res = await updateStoreSettings(settingsId, {
        social_media: {
          instagram: socialLinks.instagram.trim(),
          facebook: socialLinks.facebook.trim(),
          linkedin: socialLinks.linkedin.trim(),
          youtube: socialLinks.youtube.trim(),
        },
      })
      if (!res.success) {
        toast.error(res.error || "Failed to save social links")
        return
      }
      setInitialSocialLinks(socialLinks)
      toast.success("Footer social links saved")
    } catch (err) {
      console.error("Error saving social links:", err)
      toast.error("An error occurred while saving social links")
    } finally {
      setIsSavingSocial(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoaderCircle className="h-6 w-6 animate-spin text-[#E85A24]" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="text-center py-12 text-xs text-[#77736D]">
        Unable to load administrator profile.
      </div>
    )
  }

  return (
    <Tier2Guard userRole={profile.role}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* A. Website Content Editor Card (8 columns on desktop) */}
        <section className="lg:col-span-8 cedar-settings-card space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EAE8E2] pb-3.5">
            <div>
              <h2 className="text-[15px] font-semibold text-[#171717]">
                Website Content Editor
              </h2>
              <p className="text-xs text-[#77736D] mt-1">
                Edit informational pages using a clean article-style editor.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${editorState.isPublished
                    ? "bg-[#EAF6ED] text-[#27865A] border-[#CDEED5]"
                    : "bg-[#F4F3EE] text-[#77736D] border-[#EAE8E2]"
                  }`}
              >
                {editorState.isPublished ? (
                  <>
                    <Eye className="h-3 w-3" /> Published
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3 w-3" /> Draft
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {/* Section Selector + Heading */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Content Section</Label>
                <Select
                  value={selectedSection}
                  onValueChange={(val) => handleSectionChange(val as ContentSectionKey)}
                >
                  <SelectTrigger className="bg-white border-[#EAE8E2]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SECTION_OPTIONS.map((opt) => (
                      <SelectItem key={opt.key} value={opt.key}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sectionHeading">Heading</Label>
                <Input
                  id="sectionHeading"
                  value={editorState.heading}
                  onChange={(e) =>
                    setEditorState((prev) => ({ ...prev, heading: e.target.value }))
                  }
                  placeholder="Section heading"
                />
              </div>
            </div>

            {/* Rich-Text Editor */}
            <div className="space-y-1.5">
              <Label>Rich-Text Content</Label>
              <div className="rounded-lg border border-[#EAE8E2] bg-white overflow-hidden">
                {/* Formatting Toolbar */}
                <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 border-b border-[#EAE8E2] bg-[#FAF9F6]">
                  <button
                    type="button"
                    onClick={() => execCommand("formatBlock", "P")}
                    className="p-1.5 rounded hover:bg-black/5 text-[#57534E] cursor-pointer"
                    title="Paragraph"
                  >
                    <Pilcrow className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => execCommand("formatBlock", "H3")}
                    className="p-1.5 rounded hover:bg-black/5 text-[#57534E] cursor-pointer"
                    title="Heading"
                  >
                    <Heading2 className="h-3.5 w-3.5" />
                  </button>
                  <span className="h-4 w-[1px] bg-[#EAE8E2] mx-1" />
                  <button
                    type="button"
                    onClick={() => execCommand("bold")}
                    className="p-1.5 rounded hover:bg-black/5 text-[#57534E] cursor-pointer"
                    title="Bold"
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => execCommand("italic")}
                    className="p-1.5 rounded hover:bg-black/5 text-[#57534E] cursor-pointer"
                    title="Italic"
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <span className="h-4 w-[1px] bg-[#EAE8E2] mx-1" />
                  <button
                    type="button"
                    onClick={() => execCommand("insertUnorderedList")}
                    className="p-1.5 rounded hover:bg-black/5 text-[#57534E] cursor-pointer"
                    title="Bullet List"
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => execCommand("insertOrderedList")}
                    className="p-1.5 rounded hover:bg-black/5 text-[#57534E] cursor-pointer"
                    title="Numbered List"
                  >
                    <ListOrdered className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => execCommand("createLink")}
                    className="p-1.5 rounded hover:bg-black/5 text-[#57534E] cursor-pointer"
                    title="Insert Link"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Editable Area */}
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(e) => {
                    const html = e.currentTarget.innerHTML
                    setEditorState((prev) => ({ ...prev, content: html }))
                  }}
                  className="min-h-[160px] max-h-[320px] overflow-y-auto p-3.5 text-sm text-[#171717] focus:outline-none prose prose-sm max-w-none"
                />
              </div>
            </div>

            {/* Featured Image (Cloudinary) */}
            <div className="space-y-1.5">
              <Label>Featured Image</Label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg border border-[#EAE8E2] bg-white">
                {editorState.imageUrl ? (
                  <div className="relative h-16 w-28 rounded-md overflow-hidden border border-[#EAE8E2] shrink-0 bg-[#FAF9F6]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={editorState.imageUrl}
                      alt="Featured preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-16 w-28 rounded-md border border-dashed border-[#D0CCC2] bg-[#FAF9F6] text-[#8E8B85] shrink-0">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-xs text-[#57534E]">
                    {isUploadingImage
                      ? `Uploading image (${uploadProgress}%)...`
                      : editorState.imageUrl
                        ? "Image hosted on Cloudinary."
                        : "Optional featured image (JPG, PNG, WebP up to 5MB)."}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingImage}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#EAE8E2] bg-[#FAF9F6] text-xs font-medium text-[#171717] hover:border-[#D0CCC2] cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="h-3 w-3" />
                      <span>{editorState.imageUrl ? "Replace Image" : "Upload Image"}</span>
                    </button>

                    {editorState.imageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditorState((prev) => ({ ...prev, imageUrl: "" }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#F9CFCC] bg-[#FDF2F1] text-xs font-medium text-[#D84B45] hover:bg-[#FCE5E3] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Editor Actions: Delete / Unpublish / Publish / Save */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearContent}
                  disabled={isSavingContent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAE8E2] bg-white text-xs font-medium text-[#D84B45] hover:bg-[#FDF2F1] cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Draft</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveContent(!editorState.isPublished)}
                  disabled={isSavingContent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAE8E2] bg-white text-xs font-medium text-[#57534E] hover:text-[#171717] cursor-pointer disabled:opacity-50"
                >
                  {editorState.isPublished ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Unpublish</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Publish</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleSaveContent()}
                disabled={!isContentDirty || isSavingContent}
                className="cedar-admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSavingContent ? (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{isSavingContent ? "Saving..." : "Save Content"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* B. Social Media Links Card (4 columns on desktop, single source for Website Footer) */}
        <section className="lg:col-span-4 cedar-settings-card space-y-5">
          <div className="border-b border-[#EAE8E2] pb-3.5">
            <h2 className="text-[15px] font-semibold text-[#171717]">
              Social Media Links
            </h2>
            <p className="text-xs text-[#77736D] mt-1">
              Single source of truth for social links displayed in the public website footer. Leave empty to hide.
            </p>
          </div>

          <form onSubmit={handleSaveSocial} className="space-y-4">
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="socialInstagram">Instagram URL</Label>
                <Input
                  id="socialInstagram"
                  type="url"
                  placeholder="https://instagram.com/cedarelevators"
                  value={socialLinks.instagram}
                  onChange={(e) =>
                    setSocialLinks((prev) => ({ ...prev, instagram: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="socialFacebook">Facebook URL</Label>
                <Input
                  id="socialFacebook"
                  type="url"
                  placeholder="https://facebook.com/cedarelevators"
                  value={socialLinks.facebook}
                  onChange={(e) =>
                    setSocialLinks((prev) => ({ ...prev, facebook: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="socialLinkedin">LinkedIn URL</Label>
                <Input
                  id="socialLinkedin"
                  type="url"
                  placeholder="https://linkedin.com/company/cedarelevators"
                  value={socialLinks.linkedin}
                  onChange={(e) =>
                    setSocialLinks((prev) => ({ ...prev, linkedin: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="socialYoutube">YouTube URL</Label>
                <Input
                  id="socialYoutube"
                  type="url"
                  placeholder="https://youtube.com/@cedarelevators"
                  value={socialLinks.youtube}
                  onChange={(e) =>
                    setSocialLinks((prev) => ({ ...prev, youtube: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#EAE8E2]">
              <button
                type="submit"
                disabled={!isSocialDirty || isSavingSocial}
                className="cedar-admin-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-xl disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer w-full sm:w-auto justify-center"
              >
                {isSavingSocial ? (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{isSavingSocial ? "Saving..." : "Save Social Links"}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </Tier2Guard>
  )
}
