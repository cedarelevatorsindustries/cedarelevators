'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Upload, X, FileText, Loader2, CheckCircle } from 'lucide-react'
import { toast } from 'sonner'

export interface UploadedFile {
    name: string
    url: string
    size: number
    mimeType?: string
    publicId?: string
}

interface FileUploadProps {
    maxFiles?: number
    maxSizeBytes?: number
    acceptedTypes?: string[]
    onFilesChange: (files: UploadedFile[]) => void
    value?: UploadedFile[]
    compact?: boolean
    helperText?: string
}

export function FileUpload({
    maxFiles = 2,
    maxSizeBytes = 10 * 1024 * 1024, // 10MB default
    acceptedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    onFilesChange,
    value = [],
    compact = false,
    helperText,
}: FileUploadProps) {
    const [files, setFiles] = useState<UploadedFile[]>(value)
    const [isDragging, setIsDragging] = useState(false)
    const [uploadingFiles, setUploadingFiles] = useState<Set<string>>(new Set())
    const fileInputRef = useRef<HTMLInputElement>(null)
    const filesRef = useRef<UploadedFile[]>(value)

    useEffect(() => {
        setFiles(value)
        filesRef.current = value
    }, [value])

    const uploadAttachment = async (file: File): Promise<UploadedFile | null> => {
        const formData = new FormData()
        formData.append('file', file)

        try {
            const response = await fetch('/api/media/quote-attachment', {
                method: 'POST',
                body: formData
            })

            const data = await response.json()

            if (!response.ok || !data.success) {
                throw new Error(data.error || `Upload failed (${response.status})`)
            }

            return {
                name: data.name || file.name,
                url: data.storageUri,
                size: data.size || file.size,
                mimeType: data.mimeType || file.type || undefined,
                publicId: data.storagePath
            }
        } catch (error: any) {
            console.error('Private attachment upload error:', error)
            toast.error(error.message || `Failed to upload ${file.name}`)
            return null
        }
    }

    const validateFile = (file: File): string | null => {
        // Check file size
        if (file.size > maxSizeBytes) {
            return `File size exceeds ${Math.round(maxSizeBytes / 1024 / 1024)}MB limit`
        }

        // Check file type
        if (!acceptedTypes.includes(file.type)) {
            return 'File type not supported (only PDF, JPG, PNG, WebP allowed)'
        }

        return null
    }

    const handleFiles = async (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return

        const newFilesArray = Array.from(fileList)

        // Check total files limit
        if (filesRef.current.length + newFilesArray.length > maxFiles) {
            toast.error(`Maximum ${maxFiles} files allowed`)
            return
        }

        let currentFiles = [...filesRef.current]

        // Validate and upload each file
        for (const file of newFilesArray) {
            const error = validateFile(file)
            if (error) {
                toast.error(`${file.name}: ${error}`)
                continue
            }

            // Mark as uploading
            setUploadingFiles(prev => new Set(prev).add(file.name))

            // Upload to private Supabase Storage
            const uploadedFile = await uploadAttachment(file)

            // Remove from uploading set
            setUploadingFiles(prev => {
                const next = new Set(prev)
                next.delete(file.name)
                return next
            })

            if (uploadedFile) {
                currentFiles = [...currentFiles, uploadedFile]
                filesRef.current = currentFiles
                setFiles(currentFiles)
                onFilesChange(currentFiles)
                toast.success(`${file.name} uploaded successfully`)
            }
        }
    }

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(true)
    }

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(false)
    }

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(false)

        const droppedFiles = e.dataTransfer.files
        handleFiles(droppedFiles)
    }

    const handleClick = () => {
        fileInputRef.current?.click()
    }

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        handleFiles(e.target.files)
        if (fileInputRef.current) {
            fileInputRef.current.value = ''
        }
    }

    const removeFile = async (index: number) => {
        const target = files[index]
        const updatedFiles = files.filter((_, i) => i !== index)
        filesRef.current = updatedFiles
        setFiles(updatedFiles)
        onFilesChange(updatedFiles)
        if (target?.url?.startsWith('supabase://')) {
            fetch('/api/media/quote-attachment', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ storageUri: target.url }),
            }).catch(() => {})
        }
        toast.success('File removed')
    }

    const formatFileSize = (bytes: number): string => {
        if (bytes < 1024) return bytes + ' B'
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
    }

    const canAddMore = files.length < maxFiles

    return (
        <div className="space-y-3">
            {/* Upload Zone */}
            {canAddMore && (
                <div
                    onClick={handleClick}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`
                        border-2 border-dashed rounded-lg text-center transition-all cursor-pointer
                        ${compact ? 'px-5 py-6' : 'p-8'}
                        ${isDragging
                            ? 'border-orange-500 bg-orange-50'
                            : 'border-gray-300 bg-white hover:border-orange-500'
                        }
                    `}
                >
                    <Upload className={`${compact ? 'w-6 h-6 mb-1.5' : 'w-10 h-10 mb-3'} mx-auto ${isDragging ? 'text-orange-500' : 'text-gray-400'}`} />
                    <p className="text-sm font-medium text-gray-700">
                        {isDragging ? 'Drop files here' : 'Click to upload or drag & drop'}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                        {helperText || `PDF, JPG, PNG, WebP up to ${Math.round(maxSizeBytes / 1024 / 1024)}MB • Max ${maxFiles} files`}
                    </p>
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple={maxFiles > 1}
                        accept={acceptedTypes.join(',')}
                        onChange={handleFileInputChange}
                        className="hidden"
                    />
                </div>
            )}

            {/* Uploading Files */}
            {Array.from(uploadingFiles).map((fileName) => (
                <div key={fileName} className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <Loader2 className="w-5 h-5 text-blue-600 animate-spin flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{fileName}</p>
                        <p className="text-xs text-gray-500">Uploading...</p>
                    </div>
                </div>
            ))}

            {/* Uploaded Files List */}
            {files.map((file, index) => (
                <div key={`${file.url}-${index}`} className="flex items-center gap-3 p-2.5 bg-white border border-gray-200 rounded-lg group hover:border-gray-300 transition-colors">
                    <div className="flex-shrink-0">
                        {file.name.toLowerCase().endsWith('.pdf') ? (
                            <FileText className="w-5 h-5 text-red-500" />
                        ) : (
                            <CheckCircle className="w-5 h-5 text-emerald-600" />
                        )}
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
                        <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => removeFile(index)}
                        aria-label={`Remove ${file.name}`}
                        className="flex-shrink-0 p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            ))}

            {/* Files limit info */}
            {files.length > 0 && (
                <p className="text-xs text-gray-500 text-right">
                    {files.length} of {maxFiles} {maxFiles === 1 ? 'document' : 'documents'} uploaded
                </p>
            )}
        </div>
    )
}
