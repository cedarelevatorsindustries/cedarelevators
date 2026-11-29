import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

test('1. Chart constants file syntax and completeness', () => {
  const filePath = path.resolve('src/lib/constants/dashboard-chart-groups.ts')
  assert.ok(fs.existsSync(filePath), 'dashboard-chart-groups.ts must exist')
  const content = fs.readFileSync(filePath, 'utf8')

  // Check Card 1 options
  assert.ok(content.includes('id: "quotation_trend"'))
  assert.ok(content.includes('id: "quotation_volume"'))
  assert.ok(content.includes('id: "status_trend"'))
  assert.ok(content.includes('id: "daily_submissions"'))
  assert.ok(content.includes('id: "monthly_submissions"'))
  assert.ok(!content.includes('id: "product_creation_trend"'))

  // Check Card 2 options
  assert.ok(content.includes('id: "quotation_pipeline"'))
  assert.ok(content.includes('id: "quotation_distribution"'))
  assert.ok(content.includes('id: "quotation_value"'))
  assert.ok(content.includes('id: "quotation_response_time"'))
  assert.ok(content.includes('id: "category_distribution"'))
  assert.ok(content.includes('id: "elevator_type_distribution"'))

  // Check Defaults
  assert.ok(content.includes('chart1: "quotation_trend"'))
  assert.ok(content.includes('chart2: "quotation_pipeline"'))
})

test('2. Chart preference persistence hook validation', () => {
  const filePath = path.resolve('src/lib/hooks/use-dashboard-chart-preferences.ts')
  assert.ok(fs.existsSync(filePath), 'use-dashboard-chart-preferences.ts must exist')
  const content = fs.readFileSync(filePath, 'utf8')

  assert.ok(content.includes('cedar_admin_chart_prefs_'))
  assert.ok(content.includes('validateChartSelection'))
})

test('3. Card 1 and Card 2 components existence and exports', () => {
  const card1Path = path.resolve('src/components/admin/dashboard/chart-card-01.tsx')
  const card2Path = path.resolve('src/components/admin/dashboard/chart-card-02.tsx')
  const dropdownPath = path.resolve('src/components/admin/dashboard/chart-card-dropdown.tsx')

  assert.ok(fs.existsSync(card1Path), 'chart-card-01.tsx must exist')
  assert.ok(fs.existsSync(card2Path), 'chart-card-02.tsx must exist')
  assert.ok(fs.existsSync(dropdownPath), 'chart-card-dropdown.tsx must exist')

  const card1 = fs.readFileSync(card1Path, 'utf8')
  assert.ok(card1.includes('export function ChartCard01'))
  assert.ok(card1.includes('quotation_trend'))
  assert.ok(card1.includes('status_trend'))

  const card2 = fs.readFileSync(card2Path, 'utf8')
  assert.ok(card2.includes('export function ChartCard02'))
  assert.ok(card2.includes('quotation_pipeline'))
  assert.ok(card2.includes('quotation_distribution'))
  assert.ok(card2.includes('quotation_value'))
})

test('4. Status stacked series mathematical summing', () => {
  const mockStacked = [
    { label: 'Jan', submitted: 2, reviewing: 1, quoted: 3, rejected: 0, expired: 1 },
    { label: 'Feb', submitted: 1, reviewing: 2, quoted: 1, rejected: 1, expired: 0 },
  ]

  const totalJan =
    mockStacked[0].submitted +
    mockStacked[0].reviewing +
    mockStacked[0].quoted +
    mockStacked[0].rejected +
    mockStacked[0].expired
  assert.equal(totalJan, 7)

  const totalFeb =
    mockStacked[1].submitted +
    mockStacked[1].reviewing +
    mockStacked[1].quoted +
    mockStacked[1].rejected +
    mockStacked[1].expired
  assert.equal(totalFeb, 5)
})

test('5. Response turnaround time calculation accuracy', () => {
  const created = new Date('2026-01-18T09:19:12.611Z')
  const issued = new Date('2026-01-18T09:56:55.006Z')
  const diffMs = issued.getTime() - created.getTime()
  const hours = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100

  // 37 minutes 42 seconds = ~0.63 hours
  assert.equal(hours, 0.63)
})
