import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { createAdminClient } from '@/lib/supabase/server'
import { formatPDFCurrency } from '@/lib/utils/quote-pricing'

export const QUOTE_PDF_BUCKET = 'quote-documents'

export interface QuotePdfCompanySnapshot {
  name: string
  addressLine1: string
  addressLine2?: string | null
  cityStatePin: string
  country: string
  phone: string
  email: string
  website?: string | null
  gstin?: string | null
}

export interface QuotePdfCustomerSnapshot {
  name: string
  email: string
  phone: string
  companyName?: string | null
  gstNumber?: string | null
  projectName?: string | null
  projectLocation?: string | null
}

export interface QuotePdfItemSnapshot {
  productId?: string | null
  productName: string
  sku?: string | null
  variantTitle?: string | null
  specifications?: Record<string, any> | null
  thumbnailUrl?: string | null
  thumbnailDataUrl?: string | null
  thumbnailFormat?: 'JPEG' | 'PNG'
  quantity: number
  unitPrice: number
  discountPercentage: number
  discountAmount: number
  lineTotal: number
}

export interface QuotePdfPayload {
  quoteNumber: string
  revisionNumber: number
  issuedAt: string
  validUntil: string
  currency: string
  status?: string | null
  reference?: string | null
  company: QuotePdfCompanySnapshot
  customer: QuotePdfCustomerSnapshot
  items: QuotePdfItemSnapshot[]
  subtotal: number
  discountTotal: number
  taxableAmount: number
  taxEnabled: boolean
  taxRate: number
  taxTotal: number
  grandTotal: number
  customerMessage?: string | null
  termsAndConditions?: string | null
  isDraft?: boolean
}

function toPdfCompatibleThumbnailUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/upload/')) {
    const withoutAutoFormat = trimmed.replace(/\bf_(auto|webp|avif)\b/g, 'f_jpg')
    return withoutAutoFormat.replace('/upload/', '/upload/f_jpg,w_160,h_160,c_pad,b_white,q_85/')
  }
  return trimmed
}

function detectImageFormat(buf: Buffer): 'JPEG' | 'PNG' | null {
  if (buf.length < 4) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'JPEG'
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'PNG'
  return null
}

function loadLocalPublicImage(relativeUrl: string): { dataUrl: string; format: 'JPEG' | 'PNG' } | null {
  try {
    const cleanRel = relativeUrl.split('?')[0].replace(/^\/+/, '')
    if (!cleanRel || cleanRel.includes('..')) return null
    const fullPath = path.join(process.cwd(), 'public', cleanRel)
    if (!fs.existsSync(fullPath)) return null
    const buf = fs.readFileSync(fullPath)
    const fmt = detectImageFormat(buf)
    if (!fmt) return null
    const mime = fmt === 'JPEG' ? 'image/jpeg' : 'image/png'
    return {
      dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
      format: fmt,
    }
  } catch {
    return null
  }
}

export interface PdfThumbnailItem {
  productId?: string | null
  thumbnailUrl?: string | null
  thumbnailDataUrl?: string | null
  thumbnailFormat?: 'JPEG' | 'PNG'
}

/**
 * Prefetches product thumbnails as base64 data URLs for synchronous jsPDF rendering.
 * Falls back to querying the products table when thumbnailUrl is missing but productId is present.
 * Never throws; items whose thumbnails fail or use unsupported formats gracefully render without an image.
 */
export async function resolveQuotePdfItemThumbnails<T extends PdfThumbnailItem>(
  items: T[]
): Promise<T[]> {
  // Batch-lookup missing thumbnail URLs from products table when productId is available
  const missingProductIds = Array.from(
    new Set(
      items
        .filter((it) => !it.thumbnailDataUrl && !it.thumbnailUrl && it.productId)
        .map((it) => it.productId as string)
    )
  )

  const fallbackUrlMap = new Map<string, string>()
  if (missingProductIds.length > 0) {
    try {
      const supabase = createAdminClient()
      const { data: prodRows } = await supabase
        .from('products')
        .select('id, thumbnail_url, images')
        .in('id', missingProductIds)

      for (const row of prodRows || []) {
        const url =
          (typeof row.thumbnail_url === 'string' && row.thumbnail_url.trim()) ||
          (Array.isArray(row.images) && typeof row.images[0] === 'string' ? row.images[0].trim() : '')
        if (url) {
          fallbackUrlMap.set(row.id, url)
        }
      }
    } catch {
      // Non-fatal: continue without fallback thumbnails
    }
  }

  return Promise.all(
    items.map(async (item) => {
      if (item.thumbnailDataUrl) return item
      const resolvedUrl =
        item.thumbnailUrl?.trim() ||
        (item.productId ? fallbackUrlMap.get(item.productId) : undefined) ||
        null
      if (!resolvedUrl) return item

      if (resolvedUrl.startsWith('/')) {
        const localImg = loadLocalPublicImage(resolvedUrl)
        if (!localImg) return item
        return {
          ...item,
          thumbnailUrl: resolvedUrl,
          thumbnailDataUrl: localImg.dataUrl,
          thumbnailFormat: localImg.format,
        }
      }

      try {
        const fetchUrl = toPdfCompatibleThumbnailUrl(resolvedUrl)
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 5000)
        const res = await fetch(fetchUrl, { signal: controller.signal })
        clearTimeout(timer)
        if (!res.ok) return item
        const buf = Buffer.from(await res.arrayBuffer())
        const fmt = detectImageFormat(buf)
        if (!fmt) return item
        const mime = fmt === 'JPEG' ? 'image/jpeg' : 'image/png'
        return {
          ...item,
          thumbnailUrl: resolvedUrl,
          thumbnailDataUrl: `data:${mime};base64,${buf.toString('base64')}`,
          thumbnailFormat: fmt,
        }
      } catch {
        return item
      }
    })
  )
}

function loadCedarLogoBase64(): string | null {
  try {
    const logoPath = path.join(process.cwd(), 'public', 'logo', 'cedarelevators.png')
    if (!fs.existsSync(logoPath)) return null
    const buf = fs.readFileSync(logoPath)
    return `data:image/png;base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

interface GeistFontCache {
  extralight?: string
  light?: string
  regular?: string
  medium?: string
  semibold?: string
  bold?: string
}

let cachedGeistFonts: GeistFontCache | null = null

function loadGeistFontsBase64(): GeistFontCache {
  if (cachedGeistFonts) return cachedGeistFonts
  const fontDir = path.join(process.cwd(), 'node_modules', 'geist', 'dist', 'fonts', 'geist-sans')
  const readFont = (file: string): string | undefined => {
    try {
      const fullPath = path.join(fontDir, file)
      if (!fs.existsSync(fullPath)) return undefined
      return fs.readFileSync(fullPath).toString('base64')
    } catch {
      return undefined
    }
  }

  cachedGeistFonts = {
    extralight: readFont('Geist-UltraLight.ttf'),
    light: readFont('Geist-Light.ttf'),
    regular: readFont('Geist-Regular.ttf'),
    medium: readFont('Geist-Medium.ttf'),
    semibold: readFont('Geist-SemiBold.ttf'),
    bold: readFont('Geist-Bold.ttf'),
  }
  return cachedGeistFonts
}

function registerGeistFonts(doc: jsPDF): {
  extralight: string
  light: string
  regular: string
  medium: string
  semibold: string
  bold: string
} {
  const fonts = loadGeistFontsBase64()
  const fallback = 'helvetica'

  const register = (vfsName: string, family: string, b64?: string): string => {
    if (!b64) return fallback
    try {
      doc.addFileToVFS(vfsName, b64)
      doc.addFont(vfsName, family, 'normal')
      return family
    } catch {
      return fallback
    }
  }

  const regular = register('Geist-Regular.ttf', 'Geist', fonts.regular)
  const medium = register('Geist-Medium.ttf', 'GeistMedium', fonts.medium)
  const semibold = register('Geist-SemiBold.ttf', 'GeistSemiBold', fonts.semibold)
  const bold = register('Geist-Bold.ttf', 'GeistBold', fonts.bold)
  const light = register('Geist-Light.ttf', 'GeistLight', fonts.light)
  const extralight = register('Geist-UltraLight.ttf', 'GeistExtraLight', fonts.extralight)

  return {
    extralight: extralight !== fallback ? extralight : regular,
    light: light !== fallback ? light : regular,
    regular,
    medium: medium !== fallback ? medium : regular,
    semibold: semibold !== fallback ? semibold : medium !== fallback ? medium : regular,
    bold: bold !== fallback ? bold : semibold !== fallback ? semibold : regular,
  }
}

function formatDateIN(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatSpecSummary(specs?: Record<string, any> | null): string {
  if (!specs || typeof specs !== 'object') return ''
  const entries = Object.entries(specs)
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${String(v)}`)
  return entries.join(' · ')
}

function parseStructuredTerms(
  rawTerms: string
): Array<{ key?: string; value: string }> {
  const lines = rawTerms
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  return lines.map((line) => {
    const clean = line.replace(/^[-•*]\s*/, '')
    const colonIdx = clean.indexOf(':')
    if (colonIdx > 1 && colonIdx < 32) {
      const k = clean.slice(0, colonIdx).trim()
      const v = clean.slice(colonIdx + 1).trim()
      if (k && v) {
        return { key: k, value: v }
      }
    }
    return { value: clean }
  })
}

function drawSectionHeading(
  doc: jsPDF,
  fonts: ReturnType<typeof registerGeistFonts>,
  title: string,
  x: number,
  y: number,
  charcoal: [number, number, number]
): void {
  doc.setFont(fonts.bold, 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(...charcoal)
  doc.text(title, x, y)
}

/**
 * Generates an official, multi-page Cedar Elevators Quotation PDF as a Buffer.
 * Strictly excludes all private internal admin notes.
 */
export function generateQuotationPdfBuffer(data: QuotePdfPayload): Buffer {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const fonts = registerGeistFonts(doc)
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 16
  const contentWidth = pageWidth - margin * 2

  // Cedar Brand Design System (White, Orange, Black, Blue)
  const cedarOrange: [number, number, number] = [232, 90, 36] // #E85A24
  const orangeDark: [number, number, number] = [209, 77, 27] // #D14D1B
  const subtleOrangeBg: [number, number, number] = [255, 240, 232] // #FFF0E8
  const cedarBlue: [number, number, number] = [30, 64, 175] // #1E40AF
  const subtleBlueBg: [number, number, number] = [239, 246, 255] // #EFF6FF
  const charcoal: [number, number, number] = [17, 17, 17] // #111111
  const secondaryText: [number, number, number] = [100, 100, 100] // #646464
  const subtleSurface: [number, number, number] = [248, 250, 252] // #F8FAFC
  const borderColor: [number, number, number] = [226, 232, 240] // #E2E8F0

  const companyName = (data.company.name || 'Cedar Elevators Industries').trim()

  // -------------------------------------------------------------------------
  // A. DOCUMENT HEADER (Official Letterpad Heading)
  // -------------------------------------------------------------------------
  const headerTopY = 11
  const letterpadBlue: [number, number, number] = [10, 114, 214] // #0A72D6
  const logoData = loadCedarLogoBase64()

  const headerTitle = 'CEDAR ELEVATORS INDUSTRIES'
  const headerLines = [
    '20, GROUND FLOOR,',
    'VINAYAGAR KOIL STREET KALAIVANAR NAGAR',
    'PADI, CHENNAI',
    '33-TAMIL NADU-600050',
    '33TZCPS1782R1Z6',
    '+91 7871731844, +04431622669',
  ]

  // Measure widest line in right block so it sits cleanly at the far right
  doc.setFont(fonts.bold, 'normal')
  doc.setFontSize(11.5)
  let maxRightBlockW = doc.getTextWidth(headerTitle)
  doc.setFont(fonts.regular, 'normal')
  doc.setFontSize(8.1)
  for (const line of headerLines) {
    maxRightBlockW = Math.max(maxRightBlockW, doc.getTextWidth(line))
  }

  const lineSpacing = 4.7
  const titleGap = 6.5
  const rightBlockHeight = 4.5 + titleGap + (headerLines.length - 1) * lineSpacing + 2
  const logoWidth = 56
  const logoHeight = 30.8
  const logoY = headerTopY - 5

  // Left side: Cedar logo moved upwards & flush to far left
  let leftBottomY = logoY + 8
  if (logoData) {
    doc.addImage(logoData, 'PNG', margin - 7, logoY, logoWidth, logoHeight)
    leftBottomY = logoY + logoHeight
  }

  // Right side: Company heading & letterpad address/GSTIN/phone aligned to far right
  const rightTextX = pageWidth - margin - maxRightBlockW
  const dividerX = rightTextX - 7

  // Vertical blue divider line
  doc.setDrawColor(...letterpadBlue)
  doc.setLineWidth(0.55)
  doc.line(dividerX, headerTopY + 1, dividerX, headerTopY + rightBlockHeight)

  let textY = headerTopY + 4.5

  doc.setFont(fonts.bold, 'normal')
  doc.setFontSize(11.5)
  doc.setTextColor(...letterpadBlue)
  doc.text(headerTitle, rightTextX, textY)

  textY += titleGap
  doc.setFont(fonts.regular, 'normal')
  doc.setFontSize(8.1)
  doc.setTextColor(...charcoal)
  headerLines.forEach((line) => {
    doc.text(line, rightTextX, textY)
    textY += lineSpacing
  })

  // Position divider line below header, and place QUOTATION + DRAFT close to the line
  let y = Math.max(leftBottomY + 10, headerTopY + rightBlockHeight + 4.5)
  const quotationY = y - 3.5
  doc.setFont(fonts.medium, 'normal')
  doc.setFontSize(16.5)
  doc.setTextColor(...cedarBlue)
  doc.text('QUOTATION', margin, quotationY)

  if (data.isDraft) {
    const quotationW = doc.getTextWidth('QUOTATION')
    doc.setFont(fonts.medium, 'normal')
    doc.setFontSize(7)
    const draftText = 'DRAFT'
    const badgeW = doc.getTextWidth(draftText) + 7
    const badgeH = 5.2
    const badgeX = margin + quotationW + 4
    const badgeY = quotationY - 4.7

    doc.setFillColor(...subtleOrangeBg)
    doc.setDrawColor(...cedarOrange)
    doc.setLineWidth(0.25)
    doc.rect(badgeX, badgeY, badgeW, badgeH, 'FD')
    doc.setTextColor(...orangeDark)
    doc.text(draftText, badgeX + badgeW / 2, badgeY + 3.6, { align: 'center' })
  }

  // Subtle divider below header
  doc.setDrawColor(...borderColor)
  doc.setLineWidth(0.25)
  doc.line(margin, y, pageWidth - margin, y)

  // -------------------------------------------------------------------------
  // B. CUSTOMER & QUOTATION INFORMATION
  // -------------------------------------------------------------------------
  y += 7
  const rightColX = margin + contentWidth * 0.56
  const leftColWidth = rightColX - margin - 10

  doc.setFont(fonts.semibold, 'normal')
  doc.setFontSize(8.2)
  doc.setTextColor(...charcoal)
  doc.text('PREPARED FOR', margin, y)
  doc.text('QUOTATION DETAILS', rightColX, y)

  let custY = y + 5.8
  const primaryRecipient = data.customer.companyName?.trim() || data.customer.name
  doc.setFont(fonts.medium, 'normal')
  doc.setFontSize(10.2)
  doc.setTextColor(...charcoal)
  const recipientLines = doc.splitTextToSize(primaryRecipient, leftColWidth)
  doc.text(recipientLines, margin, custY)
  custY += recipientLines.length * 4.8

  doc.setFont(fonts.regular, 'normal')
  doc.setFontSize(8.4)
  doc.setTextColor(...secondaryText)

  if (data.customer.projectLocation) {
    const locLines = doc.splitTextToSize(data.customer.projectLocation, leftColWidth)
    doc.text(locLines, margin, custY)
    custY += locLines.length * 4.3
  }
  if (data.customer.companyName && data.customer.name) {
    doc.text(`Contact: ${data.customer.name}`, margin, custY)
    custY += 4.3
  }
  if (data.customer.phone) {
    doc.text(data.customer.phone, margin, custY)
    custY += 4.3
  }
  if (data.customer.email) {
    doc.text(data.customer.email, margin, custY)
    custY += 4.3
  }
  if (data.customer.gstNumber) {
    doc.text(`GSTIN: ${data.customer.gstNumber}`, margin, custY)
    custY += 4.3
  }

  let detailsY = y + 5.8
  const detailRows: Array<[string, string]> = [
    ['Quotation Number', data.quoteNumber],
    [data.isDraft ? 'Prepared Date' : 'Issue Date', formatDateIN(data.issuedAt)],
    ['Valid Until', formatDateIN(data.validUntil)],
  ]
  const refValue = data.reference?.trim() || data.customer.projectName?.trim()
  if (refValue) {
    detailRows.push(['Reference', refValue])
  } else if (!data.isDraft && data.revisionNumber > 0) {
    detailRows.push(['Revision', `Rev ${data.revisionNumber}`])
  }
  if (data.company.gstin) {
    detailRows.push(['Company GSTIN', data.company.gstin])
  }

  for (const [label, val] of detailRows) {
    doc.setFont(fonts.regular, 'normal')
    doc.setFontSize(8.3)
    doc.setTextColor(...secondaryText)
    doc.text(label, rightColX, detailsY)

    doc.setFont(fonts.medium, 'normal')
    doc.setTextColor(...charcoal)
    const valMaxW = pageWidth - margin - (rightColX + 32)
    const valLines = doc.splitTextToSize(val, Math.max(30, valMaxW))
    doc.text(valLines, pageWidth - margin, detailsY, { align: 'right' })
    detailsY += Math.max(1, valLines.length) * 5
  }

  y = Math.max(custY, detailsY) + 7

  // -------------------------------------------------------------------------
  // C. PRODUCT & PRICE DETAILS
  // -------------------------------------------------------------------------
  drawSectionHeading(
    doc,
    fonts,
    'PRODUCT & PRICE DETAILS',
    margin,
    y,
    charcoal
  )
  y += 4.2

  const tableBody =
    data.items.length > 0
      ? data.items.map((item) => {
        const specLine = formatSpecSummary(item.specifications)
        const descLines = [item.productName]
        const metaParts: string[] = []
        if (item.variantTitle) metaParts.push(item.variantTitle)
        if (item.sku) metaParts.push(`SKU: ${item.sku}`)
        if (item.discountPercentage > 0) metaParts.push(`Disc: ${item.discountPercentage}%`)
        if (metaParts.length > 0) descLines.push(metaParts.join(' · '))
        if (specLine) descLines.push(specLine)

        return [
          descLines.join('\n'),
          item.quantity.toString(),
          formatPDFCurrency(item.unitPrice),
          formatPDFCurrency(item.lineTotal),
        ]
      })
      : [
        [
          'Custom Engineering / General Quotation Package',
          '1',
          formatPDFCurrency(data.subtotal),
          formatPDFCurrency(data.subtotal),
        ],
      ]

  doc.setLineHeightFactor(1.35)
  autoTable(doc, {
    startY: y,
    head: [['DESCRIPTION', 'QUANTITY', 'UNIT PRICE', 'AMOUNT']],
    body: tableBody,
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: {
      font: fonts.regular,
      fontStyle: 'normal',
      textColor: charcoal,
      overflow: 'linebreak',
      lineColor: borderColor,
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: subtleSurface,
      textColor: cedarBlue,
      font: fonts.medium,
      fontStyle: 'normal',
      fontSize: 7.4,
      cellPadding: { top: 3.4, right: 3, bottom: 3.4, left: 3 },
      lineColor: borderColor,
      lineWidth: 0.25,
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
      font: fonts.regular,
      fontSize: 8.5,
      textColor: charcoal,
      cellPadding: { top: 4.4, right: 3, bottom: 4.4, left: 3 },
      lineColor: borderColor,
      lineWidth: 0.25,
      valign: 'top',
    },
    columnStyles: {
      0: { cellWidth: contentWidth - 82, halign: 'left' },
      1: { cellWidth: 22, halign: 'right' },
      2: { cellWidth: 29, halign: 'right' },
      3: { cellWidth: 31, halign: 'right', font: fonts.medium },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'head') {
        hookData.cell.styles.halign = hookData.column.index >= 1 ? 'right' : 'left'
      } else if (hookData.section === 'body' && hookData.column.index === 0) {
        const item = data.items[hookData.row.index]
        if (item?.thumbnailDataUrl) {
          hookData.cell.styles.cellPadding = { top: 4.4, right: 3, bottom: 4.4, left: 17.5 }
          hookData.cell.styles.minCellHeight = 17.5
        }
      }
    },
    didDrawCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 0) {
        const item = data.items[hookData.row.index]
        if (item?.thumbnailDataUrl) {
          const imgX = hookData.cell.x + 2.5
          const imgY = hookData.cell.y + 2.8
          const imgSize = 12
          try {
            doc.addImage(
              item.thumbnailDataUrl,
              item.thumbnailFormat || 'JPEG',
              imgX,
              imgY,
              imgSize,
              imgSize
            )
            doc.setDrawColor(...borderColor)
            doc.setLineWidth(0.2)
            doc.rect(imgX, imgY, imgSize, imgSize, 'S')
          } catch {
            // Skip malformed image silently
          }
        }
      }
    },
    margin: { left: margin, right: margin, bottom: 26 },
  })
  doc.setLineHeightFactor(1.15)

  let afterTableY = (doc as any).lastAutoTable.finalY + 7

  // -------------------------------------------------------------------------
  // D. TOTAL SUMMARY TABLE (Right-aligned) + Optional Customer Note (Left)
  // -------------------------------------------------------------------------
  const summaryRows: Array<{ label: string; value: string; isGrandTotal?: boolean }> = [
    { label: 'Subtotal', value: formatPDFCurrency(data.subtotal) },
  ]
  if (data.discountTotal > 0) {
    summaryRows.push({
      label: 'Discount',
      value: `- ${formatPDFCurrency(data.discountTotal)}`,
    })
  }
  if (data.discountTotal > 0 || (data.taxEnabled && data.taxRate > 0)) {
    summaryRows.push({
      label: 'Taxable Amount',
      value: formatPDFCurrency(data.taxableAmount),
    })
  }
  if (data.taxEnabled && data.taxRate > 0) {
    const companyState = (data.company.gstin || '').trim().slice(0, 2)
    const customerState = (data.customer.gstNumber || '').trim().slice(0, 2)
    const isInterState =
      /^\d{2}$/.test(companyState) &&
      /^\d{2}$/.test(customerState) &&
      companyState !== customerState

    if (isInterState) {
      summaryRows.push({
        label: `IGST (${data.taxRate}%)`,
        value: formatPDFCurrency(data.taxTotal),
      })
    } else {
      const halfRate = Number((data.taxRate / 2).toFixed(2))
      const cgst = Math.round((data.taxTotal / 2) * 100) / 100
      const sgst = Math.round((data.taxTotal - cgst) * 100) / 100
      summaryRows.push({
        label: `CGST (${halfRate}%)`,
        value: formatPDFCurrency(cgst),
      })
      summaryRows.push({
        label: `SGST (${halfRate}%)`,
        value: formatPDFCurrency(sgst),
      })
    }
  }
  summaryRows.push({
    label: `Grand Total (${data.currency})`,
    value: formatPDFCurrency(data.grandTotal),
    isGrandTotal: true,
  })

  const estimatedSummaryH = summaryRows.length * 8 + 8
  if (afterTableY + estimatedSummaryH > pageHeight - 26) {
    doc.addPage()
    afterTableY = 18
  }

  const summaryW = 88
  const summaryX = pageWidth - margin - summaryW
  const notesW = contentWidth - summaryW - 10

  let notesBottomY = afterTableY
  if (data.customerMessage && data.customerMessage.trim().length > 0) {
    doc.setFont(fonts.medium, 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...cedarBlue)
    doc.text('NOTES', margin, afterTableY + 3)

    doc.setFont(fonts.regular, 'normal')
    doc.setFontSize(8.2)
    doc.setTextColor(...secondaryText)
    const msgLines = doc.splitTextToSize(data.customerMessage.trim(), notesW)
    doc.text(msgLines, margin, afterTableY + 8)
    notesBottomY = afterTableY + 8 + msgLines.length * 4.2
  }

  autoTable(doc, {
    startY: afterTableY,
    body: summaryRows.map((r) => [r.label, r.value]),
    theme: 'grid',
    showHead: 'never',
    tableWidth: summaryW,
    margin: { left: summaryX, right: margin, bottom: 26 },
    styles: {
      font: fonts.regular,
      fontStyle: 'normal',
      fontSize: 8.5,
      textColor: charcoal,
      lineColor: borderColor,
      lineWidth: 0.25,
      cellPadding: { top: 2.6, right: 3, bottom: 2.6, left: 3 },
    },
    columnStyles: {
      0: { cellWidth: 46, halign: 'left', textColor: secondaryText },
      1: { cellWidth: 42, halign: 'right', font: fonts.medium, textColor: charcoal },
    },
    didParseCell: (hookData) => {
      const row = summaryRows[hookData.row.index]
      if (row?.isGrandTotal) {
        hookData.cell.styles.fillColor = subtleSurface
        hookData.cell.styles.font = fonts.medium
        hookData.cell.styles.cellPadding = { top: 3.2, right: 3, bottom: 3.2, left: 3 }
        if (hookData.column.index === 0) {
          hookData.cell.styles.fontSize = 9.8
          hookData.cell.styles.textColor = charcoal
        } else {
          hookData.cell.styles.fontSize = 11.2
          hookData.cell.styles.textColor = cedarOrange
        }
      }
    },
  })

  const summaryEndY = (doc as any).lastAutoTable.finalY
  let cursorY = Math.max(summaryEndY, notesBottomY) + 8

  // -------------------------------------------------------------------------
  // E. 02 - COMMERCIAL TERMS (Only display populated terms)
  // -------------------------------------------------------------------------
  const rawTerms = data.termsAndConditions?.trim() || ''
  const parsedTerms = rawTerms ? parseStructuredTerms(rawTerms) : []
  const hasValidityInTerms = /valid(ity)?/i.test(rawTerms)
  const termEntries = [...parsedTerms]
  if (!hasValidityInTerms && data.validUntil) {
    termEntries.push({
      key: 'Quotation Validity',
      value: `Valid until ${formatDateIN(data.validUntil)}`,
    })
  }

  if (termEntries.length > 0) {
    const structuredOnly = termEntries.every((t) => Boolean(t.key))
    const estimatedTermsH = structuredOnly
      ? 12 + Math.ceil(termEntries.length / 2) * 11
      : 12 + doc.splitTextToSize(rawTerms, contentWidth).length * 4.3

    if (cursorY + estimatedTermsH > pageHeight - 20) {
      doc.addPage()
      cursorY = 18
    }

    doc.setDrawColor(...borderColor)
    doc.setLineWidth(0.25)
    doc.line(margin, cursorY - 2, pageWidth - margin, cursorY - 2)

    cursorY += 4
    drawSectionHeading(
      doc,
      fonts,
      'COMMERCIAL TERMS',
      margin,
      cursorY,
      charcoal
    )
    cursorY += 6

    if (structuredOnly) {
      const colGap = 10
      const colW = (contentWidth - colGap) / 2
      for (let i = 0; i < termEntries.length; i += 2) {
        const pair = [termEntries[i], termEntries[i + 1]].filter(Boolean)
        let rowMaxH = 0
        pair.forEach((entry, colIdx) => {
          const colX = margin + colIdx * (colW + colGap)
          doc.setFont(fonts.medium, 'normal')
          doc.setFontSize(7.4)
          doc.setTextColor(...secondaryText)
          doc.text((entry.key || '').toUpperCase(), colX, cursorY)

          doc.setFont(fonts.regular, 'normal')
          doc.setFontSize(8.3)
          doc.setTextColor(...charcoal)
          const valLines = doc.splitTextToSize(entry.value, colW)
          doc.text(valLines, colX, cursorY + 4)
          rowMaxH = Math.max(rowMaxH, 4 + valLines.length * 4.1)
        })
        cursorY += rowMaxH + 3.5
      }
    } else {
      doc.setFont(fonts.regular, 'normal')
      doc.setFontSize(8.3)
      doc.setTextColor(...secondaryText)
      const allLines = doc.splitTextToSize(
        termEntries.map((t) => (t.key ? `${t.key}: ${t.value}` : t.value)).join('\n'),
        contentWidth
      )
      doc.text(allLines, margin, cursorY)
      cursorY += allLines.length * 4.3 + 2
    }
  }

  // -------------------------------------------------------------------------
  // F. CLOSING INFORMATION
  // -------------------------------------------------------------------------
  const closingH = 10
  if (cursorY + closingH > pageHeight - 14) {
    // Keep closing line neatly on the current page when tight instead of spawning an empty trailing page
    cursorY = Math.min(cursorY + 3, pageHeight - 17)
  } else {
    cursorY += 5
  }

  doc.setDrawColor(...borderColor)
  doc.setLineWidth(0.25)
  doc.line(margin, cursorY, pageWidth - margin, cursorY)

  doc.setFont(fonts.regular, 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...secondaryText)
  doc.text(
    'For product clarification or quotation assistance, contact our team.',
    margin,
    cursorY + 5.5
  )

  // -------------------------------------------------------------------------
  // G. FOOTER (Full-width blue bar with company name on left, page number on right)
  // -------------------------------------------------------------------------
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    const barHeight = 10
    const barY = pageHeight - barHeight
    const footerY = pageHeight - 3.8

    // Full-width blue footer bar
    doc.setFillColor(...letterpadBlue)
    doc.rect(0, barY, pageWidth, barHeight, 'F')

    // Company name on left in white
    doc.setFont(fonts.medium, 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(255, 255, 255)
    doc.text(companyName, margin, footerY)

    // Page number on right in white
    doc.setFont(fonts.medium, 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(255, 255, 255)
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, footerY, {
      align: 'right',
    })
  }

  return Buffer.from(doc.output('arraybuffer'))
}

/**
 * Uploads the immutable quotation PDF to private Supabase Storage and verifies retrievability.
 */
export async function uploadQuotePdfToPrivateStorage(params: {
  quoteId: string
  revisionNumber: number
  pdfBuffer: Buffer
}): Promise<{
  bucket: string
  path: string
  sizeBytes: number
  sha256: string
}> {
  const supabase = createAdminClient()
  const storagePath = `quotations/${params.quoteId}/rev-${params.revisionNumber}.pdf`
  const sha256 = crypto.createHash('sha256').update(params.pdfBuffer).digest('hex')

  const { error: uploadError } = await supabase.storage
    .from(QUOTE_PDF_BUCKET)
    .upload(storagePath, params.pdfBuffer, {
      contentType: 'application/pdf',
      upsert: false, // Never overwrite an existing revision PDF
    })

  if (uploadError) {
    throw new Error(`PDF storage upload failed: ${uploadError.message}`)
  }

  // Verify the uploaded PDF is immediately retrievable before allowing issuance to complete
  const { data: verifyData, error: verifyError } = await supabase.storage
    .from(QUOTE_PDF_BUCKET)
    .download(storagePath)

  if (verifyError || !verifyData || verifyData.size === 0) {
    throw new Error(`PDF storage verification failed: ${verifyError?.message || 'Empty file'}`)
  }

  return {
    bucket: QUOTE_PDF_BUCKET,
    path: storagePath,
    sizeBytes: params.pdfBuffer.byteLength,
    sha256,
  }
}

export async function downloadQuotePdfFromStorage(storagePath: string): Promise<Buffer> {
  const supabase = createAdminClient()
  const { data, error } = await supabase.storage.from(QUOTE_PDF_BUCKET).download(storagePath)

  if (error || !data) {
    throw new Error(`Failed to retrieve quotation PDF: ${error?.message || 'Not found'}`)
  }

  const arrayBuffer = await data.arrayBuffer()
  return Buffer.from(arrayBuffer)
}

/**
 * Shared customer PDF resolver:
 * Streams the exact stored revision PDF from private Supabase Storage,
 * or falls back cleanly for legacy pre-Phase-1 'approved' quotes without stored PDFs.
 */
export async function resolveCustomerIssuedPdfBuffer(quote: any): Promise<{
  pdfBuffer: Buffer
  filename: string
}> {
  const supabase = createAdminClient()
  const { data: latestRevision } = await supabase
    .from('quote_revisions')
    .select('revision_number, pdf_storage_path')
    .eq('quote_id', quote.id)
    .order('revision_number', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (latestRevision?.pdf_storage_path) {
    const pdfBuffer = await downloadQuotePdfFromStorage(latestRevision.pdf_storage_path)
    return {
      pdfBuffer,
      filename: `${quote.quote_number}-Rev${latestRevision.revision_number}.pdf`,
    }
  }

  // Legacy 'approved' fallback
  const [{ data: storeSettings }, { data: taxSettings }] = await Promise.all([
    supabase.from('store_settings').select('*').limit(1).maybeSingle(),
    supabase.from('tax_settings').select('*').limit(1).maybeSingle(),
  ])

  const items = quote.items || []
  const taxEnabled = Number(quote.tax_total || 0) > 0
  const subtotal = Number(quote.subtotal || 0)
  const discountTotal = Number(quote.discount_total || 0)
  const taxableAmount = Math.max(0, subtotal - discountTotal)
  const taxTotal = Number(quote.tax_total || 0)
  const grandTotal = Number(quote.estimated_total || taxableAmount + taxTotal)

  const pdfItems = await resolveQuotePdfItemThumbnails<QuotePdfItemSnapshot>(
    items.map((item: any) => ({
      productId: item.product_id || null,
      productName: item.product_name,
      sku: item.variant_sku || item.product_sku || null,
      variantTitle: item.variant_title || null,
      specifications: item.specifications || null,
      thumbnailUrl: item.product_thumbnail || null,
      quantity: item.quantity,
      unitPrice: Number(item.unit_price || 0),
      discountPercentage: Number(item.discount_percentage || 0),
      discountAmount: Number(item.discount_amount || 0),
      lineTotal: Number(item.line_total ?? item.total_price ?? 0),
    }))
  )

  const pdfBuffer = generateQuotationPdfBuffer({
    quoteNumber: quote.quote_number,
    revisionNumber: 1,
    issuedAt: quote.issued_at || quote.approved_at || quote.created_at,
    validUntil: quote.valid_until || new Date(Date.now() + 30 * 86400000).toISOString(),
    currency: quote.currency || 'INR',
    status: quote.status || 'quoted',
    company: {
      name: (storeSettings?.store_name || 'Cedar Elevators Industries').trim(),
      addressLine1: storeSettings?.address_line1 || '',
      addressLine2: storeSettings?.address_line2 || null,
      cityStatePin: [storeSettings?.city, storeSettings?.state, storeSettings?.postal_code]
        .filter(Boolean)
        .join(', '),
      country: storeSettings?.country || 'India',
      phone: storeSettings?.support_phone || '',
      email: storeSettings?.support_email || '',
      website: storeSettings?.website_url || storeSettings?.website || null,
      gstin: taxSettings?.store_gstin || storeSettings?.gst_number || null,
    },
    customer: {
      name: quote.requester_name || quote.guest_name || 'Customer',
      email: quote.requester_email || quote.guest_email || '',
      phone: quote.requester_phone || quote.guest_phone || '',
      companyName: quote.company_name || null,
      gstNumber: quote.gst_number || null,
      projectName: quote.project_name || null,
      projectLocation: quote.project_location || null,
    },
    items: pdfItems,
    subtotal,
    discountTotal,
    taxableAmount,
    taxEnabled,
    taxRate: Number(quote.tax_rate || taxSettings?.default_gst_percentage || 18),
    taxTotal,
    grandTotal,
    customerMessage: quote.admin_response_message || null,
    termsAndConditions: quote.terms_and_conditions || null,
  })

  return {
    pdfBuffer,
    filename: `${quote.quote_number}.pdf`,
  }
}
