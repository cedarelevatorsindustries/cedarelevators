import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import {
  addFormattedSheet,
  buildExportFilename,
  createCedarWorkbook,
  sanitizeExcelText,
  sanitizeSheetName,
  workbookToBuffer,
} from '../workbook-builder'

describe('excel-export workbook-builder', () => {
  it('sanitizes potential Excel formula injection strings', () => {
    expect(sanitizeExcelText('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)")
    expect(sanitizeExcelText('+123456')).toBe("'+123456")
    expect(sanitizeExcelText('-cmd|calc')).toBe("'-cmd|calc")
    expect(sanitizeExcelText('@malicious')).toBe("'@malicious")
    expect(sanitizeExcelText('  =1+1')).toBe("'  =1+1")
    expect(sanitizeExcelText('Normal Elevator Part')).toBe('Normal Elevator Part')
    expect(sanitizeExcelText(null)).toBe('')
  })

  it('builds dynamic filenames with date', () => {
    const fixed = new Date('2026-12-11T10:00:00.000Z')
    expect(buildExportFilename('Cedar_Quotes', fixed)).toBe('Cedar_Quotes_2026-12-11.xlsx')
    expect(buildExportFilename('Cedar_Products', fixed)).toBe('Cedar_Products_2026-12-11.xlsx')
    expect(buildExportFilename('Cedar_Full_Catalog', fixed)).toBe('Cedar_Full_Catalog_2026-12-11.xlsx')
  })

  it('sanitizes worksheet names to <=31 chars without invalid symbols', () => {
    expect(sanitizeSheetName('Products: [2026]/Variants?*')).toBe('Products 2026 Variants')
    expect(sanitizeSheetName('A'.repeat(40))).toHaveLength(31)
  })

  it('generates a valid multi-sheet .xlsx buffer with formatting, frozen header, and text SKUs', async () => {
    const wb = createCedarWorkbook()
    addFormattedSheet(wb, {
      name: 'Products',
      columns: [
        { key: 'id', header: 'Product ID', type: 'id' },
        { key: 'sku', header: 'Product SKU', type: 'sku' },
        { key: 'name', header: 'Product Name', type: 'text' },
        { key: 'price', header: 'Price', type: 'currency' },
        { key: 'qty', header: 'Quantity', type: 'integer' },
        { key: 'created_at', header: 'Created Date', type: 'date' },
      ],
      rows: [
        {
          id: 'prod-1',
          sku: '00123-E4',
          name: '=Traction Motor',
          price: 45250.5,
          qty: 12,
          created_at: '2026-12-11T09:30:00.000Z',
        },
      ],
    })

    const buffer = await workbookToBuffer(wb)
    expect(buffer.byteLength).toBeGreaterThan(1000)

    const loaded = new ExcelJS.Workbook()
    await loaded.xlsx.load(buffer as unknown as Parameters<typeof loaded.xlsx.load>[0])
    const sheet = loaded.getWorksheet('Products')
    expect(sheet).toBeDefined()
    expect(sheet?.views?.[0]).toMatchObject({ state: 'frozen', ySplit: 1 })
    expect(sheet?.autoFilter).toBe('A1:F1')

    const headerCell = sheet?.getRow(1).getCell(1)
    expect(headerCell?.font?.bold).toBe(true)

    const dataRow = sheet?.getRow(2)
    expect(dataRow?.getCell(2).value).toBe('00123-E4')
    expect(dataRow?.getCell(2).numFmt).toBe('@')
    expect(dataRow?.getCell(3).value).toBe("'=Traction Motor")
    expect(dataRow?.getCell(4).value).toBe(45250.5)
    expect(dataRow?.getCell(4).numFmt).toBe('₹#,##0.00')
    expect(dataRow?.getCell(5).value).toBe(12)
    expect(dataRow?.getCell(6).value).toBeInstanceOf(Date)
  })
})
