import ExcelJS from 'exceljs'

export type ExcelColumnType =
  | 'text'
  | 'sku'
  | 'id'
  | 'phone'
  | 'number'
  | 'integer'
  | 'currency'
  | 'date'
  | 'boolean'

export interface ExcelColumnDef<T extends Record<string, unknown>> {
  key: keyof T & string
  header: string
  type?: ExcelColumnType
  width?: number
  minWidth?: number
  maxWidth?: number
  wrapText?: boolean
}

export interface ExcelSheetConfig<T extends Record<string, unknown>> {
  name: string
  columns: ExcelColumnDef<T>[]
  rows: T[]
}

const FORMULA_PREFIX_RE = /^[\t\r ]*[=+\-@]/

/**
 * Prevent Excel formula injection (CSV/XLSX DDE attacks) on user-supplied strings.
 */
export function sanitizeExcelText(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (!str) return ''
  return FORMULA_PREFIX_RE.test(str) ? `'${str}` : str
}

/**
 * Sanitize worksheet name to satisfy Excel's 31-char limit and forbidden characters.
 */
export function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/*?:[\]]/g, ' ').replace(/\s+/g, ' ').trim()
  return (cleaned || 'Sheet1').slice(0, 31)
}

export function formatExportDate(date: Date = new Date()): string {
  return date.toISOString().split('T')[0]
}

export function buildExportFilename(
  prefix: 'Cedar_Quotes' | 'Cedar_Products' | 'Cedar_Full_Catalog',
  date: Date = new Date()
): string {
  return `${prefix}_${formatExportDate(date)}.xlsx`
}

function toValidDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }
  const parsed = new Date(String(value))
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : null
}

function getColumnLetter(colNumber: number): string {
  let dividend = colNumber
  let columnName = ''
  while (dividend > 0) {
    const modulo = (dividend - 1) % 26
    columnName = String.fromCharCode(65 + modulo) + columnName
    dividend = Math.floor((dividend - modulo) / 26)
  }
  return columnName || 'A'
}

export function createCedarWorkbook(creator = 'Cedar Elevators Admin'): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = creator
  workbook.lastModifiedBy = creator
  workbook.created = new Date()
  workbook.modified = new Date()
  return workbook
}

/**
 * Add a professionally formatted worksheet with frozen header, auto-filter,
 * explicit data types, formula-injection sanitization, and auto-sized widths.
 */
export function addFormattedSheet<T extends Record<string, unknown>>(
  workbook: ExcelJS.Workbook,
  config: ExcelSheetConfig<T>
): ExcelJS.Worksheet {
  const sheetName = sanitizeSheetName(config.name)
  const worksheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 1 }],
  })

  worksheet.columns = config.columns.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.width ?? Math.max(col.minWidth ?? 14, col.header.length + 4),
  }))

  // Style header row
  const headerRow = worksheet.getRow(1)
  headerRow.height = 26
  headerRow.eachCell((cell) => {
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F2937' },
    }
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'left',
      wrapText: false,
    }
    cell.border = {
      bottom: { style: 'medium', color: { argb: 'FFE85A24' } },
    }
  })

  const maxLengths = config.columns.map((col) => col.header.length + 3)

  for (const rowData of config.rows) {
    const formattedRow: Record<string, unknown> = {}

    config.columns.forEach((col, colIdx) => {
      const raw = rowData[col.key]
      const type = col.type ?? 'text'

      switch (type) {
        case 'number':
        case 'integer':
        case 'currency': {
          const num = toFiniteNumber(raw)
          formattedRow[col.key] = num
          if (num !== null) {
            maxLengths[colIdx] = Math.max(maxLengths[colIdx], String(num).length + 4)
          }
          break
        }
        case 'date': {
          const dt = toValidDate(raw)
          formattedRow[col.key] = dt
          if (dt) {
            maxLengths[colIdx] = Math.max(maxLengths[colIdx], 18)
          }
          break
        }
        case 'boolean': {
          const text = raw === null || raw === undefined ? '' : raw ? 'Yes' : 'No'
          formattedRow[col.key] = text
          maxLengths[colIdx] = Math.max(maxLengths[colIdx], text.length + 2)
          break
        }
        case 'sku':
        case 'id':
        case 'phone':
        case 'text':
        default: {
          const text = sanitizeExcelText(raw)
          formattedRow[col.key] = text
          const previewLen = Math.min(text.split('\n')[0]?.length ?? 0, 50)
          maxLengths[colIdx] = Math.max(maxLengths[colIdx], previewLen + 2)
          break
        }
      }
    })

    const addedRow = worksheet.addRow(formattedRow)
    addedRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const colDef = config.columns[colNumber - 1]
      if (!colDef) return

      cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF111827' } }
      cell.alignment = {
        vertical: 'top',
        horizontal:
          colDef.type === 'number' || colDef.type === 'integer' || colDef.type === 'currency'
            ? 'right'
            : 'left',
        wrapText: Boolean(colDef.wrapText),
      }
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      }

      if (colDef.type === 'currency') {
        cell.numFmt = '₹#,##0.00'
      } else if (colDef.type === 'integer') {
        cell.numFmt = '#,##0'
      } else if (colDef.type === 'number') {
        cell.numFmt = '#,##0.##'
      } else if (colDef.type === 'date') {
        cell.numFmt = 'yyyy-mm-dd hh:mm'
      } else if (colDef.type === 'sku' || colDef.type === 'id' || colDef.type === 'phone') {
        cell.numFmt = '@'
      }
    })
  }

  // Apply calculated column widths
  config.columns.forEach((col, idx) => {
    const column = worksheet.getColumn(idx + 1)
    if (col.width) {
      column.width = col.width
    } else {
      const minW = col.minWidth ?? 12
      const maxW = col.maxWidth ?? 44
      column.width = Math.min(maxW, Math.max(minW, maxLengths[idx]))
    }
  })

  // Enable Excel AutoFilter across header row
  if (config.columns.length > 0) {
    const lastColLetter = getColumnLetter(config.columns.length)
    worksheet.autoFilter = `A1:${lastColLetter}1`
  }

  return worksheet
}

export async function workbookToBuffer(workbook: ExcelJS.Workbook): Promise<Buffer> {
  const arrayBuffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(arrayBuffer)
}

/**
 * Fetch all rows in batches to avoid Supabase's 1000-row limit and keep memory predictable.
 */
export async function fetchAllBatched<T>(
  fetchBatch: (from: number, to: number) => Promise<T[]>,
  batchSize = 500
): Promise<T[]> {
  const all: T[] = []
  let offset = 0

  while (true) {
    const batch = await fetchBatch(offset, offset + batchSize - 1)
    if (!batch || batch.length === 0) break
    all.push(...batch)
    if (batch.length < batchSize) break
    offset += batchSize
  }

  return all
}
