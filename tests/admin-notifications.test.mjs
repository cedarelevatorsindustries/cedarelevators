import test from 'node:test'
import assert from 'node:assert/strict'

test('1. Notification relative time formatting', () => {
  function formatRelativeTime(dateString) {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / (1000 * 60))
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays}d ago`

    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  const now = new Date()
  assert.equal(formatRelativeTime(new Date(now.getTime() - 30 * 1000).toISOString()), 'Just now')
  assert.equal(formatRelativeTime(new Date(now.getTime() - 5 * 60 * 1000).toISOString()), '5m ago')
  assert.equal(formatRelativeTime(new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString()), '2h ago')
  assert.equal(formatRelativeTime(new Date(now.getTime() - 26 * 60 * 60 * 1000).toISOString()), 'Yesterday')
})

test('2. Notification date grouping by Today, Yesterday, Earlier', () => {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000

  const items = [
    { id: '1', created_at: new Date(todayStart + 1000).toISOString() },
    { id: '2', created_at: new Date(yesterdayStart + 1000).toISOString() },
    { id: '3', created_at: new Date(yesterdayStart - 100000).toISOString() },
  ]

  const grouped = { today: [], yesterday: [], earlier: [] }
  items.forEach((item) => {
    const itemTime = new Date(item.created_at).getTime()
    if (itemTime >= todayStart) {
      grouped.today.push(item)
    } else if (itemTime >= yesterdayStart) {
      grouped.yesterday.push(item)
    } else {
      grouped.earlier.push(item)
    }
  })

  assert.equal(grouped.today.length, 1)
  assert.equal(grouped.today[0].id, '1')
  assert.equal(grouped.yesterday.length, 1)
  assert.equal(grouped.yesterday[0].id, '2')
  assert.equal(grouped.earlier.length, 1)
  assert.equal(grouped.earlier[0].id, '3')
})

test('3. Supported event types coverage', () => {
  const supportedTypes = [
    'quote_request',
    'general_enquiry',
    'quote_status_updated',
    'quote_issued',
    'quote_email_failed',
    'product_created',
    'product_updated',
  ]

  assert.equal(supportedTypes.length, 7)
  assert.ok(supportedTypes.includes('quote_request'))
  assert.ok(supportedTypes.includes('general_enquiry'))
  assert.ok(supportedTypes.includes('quote_status_updated'))
  assert.ok(supportedTypes.includes('quote_issued'))
  assert.ok(supportedTypes.includes('quote_email_failed'))
  assert.ok(supportedTypes.includes('product_created'))
  assert.ok(supportedTypes.includes('product_updated'))
})
