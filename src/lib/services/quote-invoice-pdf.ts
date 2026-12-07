import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { createAdminClient } from '@/lib/supabase/server'
import { formatPDFCurrency } from '@/lib/utils/quote-pricing'
import { QUOTE_PDF_BUCKET } from './quote-pdf'

export interface InvoicePdfPayload {
  invoiceNumber: string
  invoiceDate: string
  quoteNumber: string
  currency: string
  company: {
    name: string
    addressLine1?: string | null
    addressLine2?: string | null
    cityStatePin?: string | null
    phone?: string | null
    email?: string | null
    gstin?: string | null
  }
  customer: {
    name: string
    email?: string | null
    phone?: string | null
    companyName?: string | null
    gstNumber?: string | null
    projectName?: string | null
    projectLocation?: string | null
  }
  items: Array<{
    productId?: string | null
    productName: string
    sku?: string | null
    variantTitle?: string | null
    thumbnailUrl?: string | null
    thumbnailDataUrl?: string | null
    thumbnailFormat?: 'JPEG' | 'PNG'
    unit: string
    quantity: number
    unitPrice: number
    discountPercentage: number
    lineTotal: number
  }>
  subtotal: number
  discountTotal: number
  taxableAmount: number
  taxEnabled: boolean
  taxRate: number
  taxTotal: number
  grandTotal: number
  amountPaid: number
  outstandingAmount: number
  paymentStatus: string
  termsAndConditions?: string | null
  notes?: string | null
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

function registerGeistFonts(doc: jsPDF): {
  regular: string
  medium: string
  semibold: string
  bold: string
} {
  const fontDir = path.join(process.cwd(), 'node_modules', 'geist', 'dist', 'fonts', 'geist-sans')
  const fallback = 'helvetica'
  const register = (vfsName: string, family: string): string => {
    try {
      const fullPath = path.join(fontDir, vfsName)
      if (!fs.existsSync(fullPath)) return fallback
      const b64 = fs.readFileSync(fullPath).toString('base64')
      doc.addFileToVFS(vfsName, b64)
      doc.addFont(vfsName, family, 'normal')
      return family
    } catch {
      return fallback
    }
  }

  const regular = register('Geist-Regular.ttf', 'Geist')
  const medium = register('Geist-Medium.ttf', 'GeistMedium')
  const semibold = register('Geist-SemiBold.ttf', 'GeistSemiBold')
  const bold = register('Geist-Bold.ttf', 'GeistBold')

  return {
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

function formatPaymentStatusLabel(status: string): string {
  switch (status) {
    case 'paid':
      return 'Paid'
    case 'partially_paid':
      return 'Partially Paid'
    case 'overpaid':
      return 'Overpaid'
    default:
      return 'Unpaid'
  }
}

/**
 * Generates an official Cedar Elevators Invoice PDF strictly from stored snapshot data.
 */
export function generateInvoicePdfBuffer(data: InvoicePdfPayload): Buffer {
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

  const letterpadBlue: [number, number, number] = [10, 114, 214] // #0A72D6
  const cedarBlue: [number, number, number] = [30, 64, 175]
  const charcoal: [number, number, number] = [17, 17, 17]
  const secondaryText: [number, number, number] = [100, 100, 100]
  const subtleSurface: [number, number, number] = [248, 250, 252]
  const borderColor: [number, number, number] = [226, 232, 240]

  const companyName = (data.company.name || 'CEDAR ELEVATORS INDUSTRIES').trim()

  // -------------------------------------------------------------------------
  // A. LETTERPAD HEADER
  // -------------------------------------------------------------------------
  const headerTopY = 11
  const logoData = loadCedarLogoBase64()
  const headerTitle = companyName.toUpperCase()

  const headerLines = [
    data.company.addressLine1 || '20, GROUND FLOOR,',
    data.company.addressLine2 || 'VINAYAGAR KOIL STREET KALAIVANAR NAGAR, PADI',
    data.company.cityStatePin || 'CHENNAI, 33-TAMIL NADU-600050',
    data.company.gstin || null,
    data.company.phone || null,
  ].filter(Boolean) as string[]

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
  const rightBlockHeight = 4.5 + titleGap + Math.max(0, headerLines.length - 1) * lineSpacing + 2
  const logoWidth = 56
  const logoHeight = 30.8
  const logoY = headerTopY - 5

  let leftBottomY = logoY + 8
  if (logoData) {
    doc.addImage(logoData, 'PNG', margin - 7, logoY, logoWidth, logoHeight)
    leftBottomY = logoY + logoHeight
  }

  const rightTextX = pageWidth - margin - maxRightBlockW
  const dividerX = rightTextX - 7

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

  let y = Math.max(leftBottomY + 10, headerTopY + rightBlockHeight + 4.5)
  const titleY = y - 3.5
  doc.setFont(fonts.medium, 'normal')
  doc.setFontSize(16.5)
  doc.setTextColor(...cedarBlue)
  doc.text(data.taxEnabled ? 'TAX INVOICE' : 'INVOICE', margin, titleY)

  doc.setDrawColor(...borderColor)
  doc.setLineWidth(0.25)
  doc.line(margin, y, pageWidth - margin, y)

  // -------------------------------------------------------------------------
  // B. BILL TO & INVOICE DETAILS
  // -------------------------------------------------------------------------
  y += 7
  const rightColX = margin + contentWidth * 0.56
  const leftColWidth = rightColX - margin - 10

  doc.setFont(fonts.semibold, 'normal')
  doc.setFontSize(8.2)
  doc.setTextColor(...charcoal)
  doc.text('BILL TO', margin, y)
  doc.text('INVOICE DETAILS', rightColX, y)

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
    ['Invoice Number', data.invoiceNumber],
    ['Invoice Date', formatDateIN(data.invoiceDate)],
    ['Quotation Ref', data.quoteNumber],
    ['Payment Status', formatPaymentStatusLabel(data.paymentStatus)],
  ]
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
    doc.text(val, pageWidth - margin, detailsY, { align: 'right' })
    detailsY += 5
  }

  y = Math.max(custY, detailsY) + 7

  // -------------------------------------------------------------------------
  // C. INVOICED ITEMS TABLE
  // -------------------------------------------------------------------------
  doc.setFont(fonts.bold, 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(...charcoal)
  doc.text('INVOICED ITEMS', margin, y)
  y += 4.2

  const tableBody = data.items.map((item) => {
    const combinedName = item.variantTitle
      ? `${item.productName} - ${item.variantTitle}`
      : item.productName
    const descLines = [combinedName]
    if (item.discountPercentage > 0) {
      descLines.push(`Disc: ${item.discountPercentage}%`)
    }

    return [
      descLines.join('\n'),
      `${item.quantity} ${item.unit}`,
      formatPDFCurrency(item.unitPrice),
      formatPDFCurrency(item.lineTotal),
    ]
  })

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 26 },
    head: [['DESCRIPTION', 'QTY', 'UNIT PRICE', 'AMOUNT']],
    body: tableBody,
    theme: 'grid',
    styles: {
      font: fonts.regular,
      fontSize: 8.5,
      textColor: charcoal,
      lineColor: borderColor,
      lineWidth: 0.2,
      cellPadding: { top: 3.5, right: 3, bottom: 3.5, left: 3 },
      valign: 'top',
    },
    headStyles: {
      fillColor: subtleSurface,
      textColor: cedarBlue,
      font: fonts.medium,
      fontStyle: 'normal',
      fontSize: 7.4,
      cellPadding: { top: 2.8, right: 3, bottom: 2.8, left: 3 },
    },
    columnStyles: {
      0: { cellWidth: contentWidth * 0.48 },
      1: { cellWidth: contentWidth * 0.14, halign: 'right' },
      2: { cellWidth: contentWidth * 0.19, halign: 'right' },
      3: { cellWidth: contentWidth * 0.19, halign: 'right' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'head') {
        hookData.cell.styles.halign = hookData.column.index >= 1 ? 'right' : 'left'
      } else if (hookData.section === 'body' && hookData.column.index === 0) {
        const item = data.items[hookData.row.index]
        if (item?.thumbnailDataUrl) {
          hookData.cell.styles.cellPadding = { top: 4, right: 3, bottom: 4, left: 17.5 }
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
  })

  // -------------------------------------------------------------------------
  // D. TOTAL SUMMARY TABLE (Right-aligned, matching Quotation PDF)
  // -------------------------------------------------------------------------
  const cedarOrange: [number, number, number] = [232, 90, 36] // #E85A24
  let afterTableY = ((doc as any).lastAutoTable?.finalY || y) + 7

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
    summaryRows.push({
      label: `GST (${data.taxRate}%)`,
      value: formatPDFCurrency(data.taxTotal),
    })
  }
  summaryRows.push({
    label: `Grand Total (${data.currency})`,
    value: formatPDFCurrency(data.grandTotal),
    isGrandTotal: true,
  })
  summaryRows.push({
    label: 'Amount Paid',
    value: formatPDFCurrency(data.amountPaid),
  })
  summaryRows.push({
    label: 'Outstanding Balance',
    value: formatPDFCurrency(Math.max(0, data.outstandingAmount)),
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
  if (data.notes && data.notes.trim().length > 0) {
    doc.setFont(fonts.medium, 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...cedarBlue)
    doc.text('NOTES', margin, afterTableY + 3)

    doc.setFont(fonts.regular, 'normal')
    doc.setFontSize(8.2)
    doc.setTextColor(...secondaryText)
    const noteLines = doc.splitTextToSize(data.notes.trim(), notesW)
    doc.text(noteLines, margin, afterTableY + 8)
    notesBottomY = afterTableY + 8 + noteLines.length * 4.2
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

  if (data.termsAndConditions?.trim()) {
    if (cursorY + 20 > pageHeight - 24) {
      doc.addPage()
      cursorY = 18
    }
    doc.setDrawColor(...borderColor)
    doc.setLineWidth(0.25)
    doc.line(margin, cursorY, pageWidth - margin, cursorY)
    cursorY += 5.5

    doc.setFont(fonts.medium, 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...charcoal)
    doc.text('Terms & Conditions', margin, cursorY)
    cursorY += 4
    doc.setFont(fonts.regular, 'normal')
    doc.setFontSize(7.8)
    doc.setTextColor(...secondaryText)
    const termsLines = doc.splitTextToSize(data.termsAndConditions.trim(), contentWidth)
    doc.text(termsLines, margin, cursorY)
  }

  // -------------------------------------------------------------------------
  // E. FOOTER (Full-width blue bar)
  // -------------------------------------------------------------------------
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    const barHeight = 10
    const barY = pageHeight - barHeight
    const footerY = pageHeight - 3.8

    doc.setFillColor(...letterpadBlue)
    doc.rect(0, barY, pageWidth, barHeight, 'F')

    doc.setFont(fonts.medium, 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(255, 255, 255)
    doc.text(companyName, margin, footerY)
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, footerY, {
      align: 'right',
    })
  }

  return Buffer.from(doc.output('arraybuffer'))
}

export async function uploadInvoicePdfToPrivateStorage(params: {
  quoteId: string
  invoiceNumber: string
  pdfBuffer: Buffer
}): Promise<{ path: string; sha256: string }> {
  const supabase = createAdminClient()
  const storagePath = `invoices/${params.quoteId}/${params.invoiceNumber}.pdf`
  const sha256 = crypto.createHash('sha256').update(params.pdfBuffer).digest('hex')

  const { error } = await supabase.storage
    .from(QUOTE_PDF_BUCKET)
    .upload(storagePath, params.pdfBuffer, {
      contentType: 'application/pdf',
      upsert: true,
    })

  if (error) {
    throw new Error(`Invoice PDF upload failed: ${error.message}`)
  }

  return { path: storagePath, sha256 }
}

export async function downloadInvoicePdfFromStorage(storagePath: string): Promise<Buffer> {
  const supabase = createAdminClient()
  const { data, error } = await supabase.storage.from(QUOTE_PDF_BUCKET).download(storagePath)
  if (error || !data) {
    throw new Error(`Failed to retrieve invoice PDF: ${error?.message || 'Not found'}`)
  }
  return Buffer.from(await data.arrayBuffer())
}
