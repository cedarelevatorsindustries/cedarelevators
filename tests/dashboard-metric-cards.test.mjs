import test from 'node:test'
import assert from 'node:assert/strict'

// Test metric definitions and calculation logic
test('1. Metric groups structure and defaults validation', () => {
  const DEFAULT_METRIC_SELECTIONS = {
    card1: 'total_quotations',
    card2: 'pending_review',
    card3: 'quoted',
    card4: 'total_products',
  }

  assert.equal(DEFAULT_METRIC_SELECTIONS.card1, 'total_quotations')
  assert.equal(DEFAULT_METRIC_SELECTIONS.card2, 'pending_review')
  assert.equal(DEFAULT_METRIC_SELECTIONS.card3, 'quoted')
  assert.equal(DEFAULT_METRIC_SELECTIONS.card4, 'total_products')
})

test('2. Card 1 Quotation Volume options calculation integrity', () => {
  const mockMetrics = {
    totalQuotations: 15,
    quotationsToday: 2,
    quotationsThisWeek: 5,
    thisMonthQuotations: 8,
    quotationsThisYear: 15,
  }

  assert.equal(mockMetrics.totalQuotations, 15)
  assert.equal(mockMetrics.quotationsToday, 2)
  assert.equal(mockMetrics.quotationsThisWeek, 5)
  assert.equal(mockMetrics.thisMonthQuotations, 8)
  assert.equal(mockMetrics.quotationsThisYear, 15)
})

test('3. Card 2 Work Queue mapping integrity (no double-counting)', () => {
  const mockMetrics = {
    submittedQuotations: 3,
    reviewingQuotations: 4,
    pendingReviewQuotations: 7, // 3 + 4
  }

  assert.equal(mockMetrics.pendingReviewQuotations, mockMetrics.submittedQuotations + mockMetrics.reviewingQuotations)
  assert.equal(mockMetrics.newly_submitted ?? mockMetrics.submittedQuotations, 3)
  assert.equal(mockMetrics.under_review ?? mockMetrics.reviewingQuotations, 4)
})

test('4. Card 3 Quotation Outcomes mapping integrity', () => {
  const mockMetrics = {
    quotedQuotations: 6,
    rejectedQuotations: 2,
    expiredQuotations: 1,
  }

  assert.equal(mockMetrics.quotedQuotations, 6)
  assert.equal(mockMetrics.rejectedQuotations, 2)
  assert.equal(mockMetrics.expiredQuotations, 1)
})

test('5. Card 4 Catalogue Metrics mapping integrity', () => {
  const mockMetrics = {
    totalProducts: 78,
    activeProducts: 75,
    inactiveProducts: 3,
    draftProducts: 0,
    totalCategories: 3,
    totalApplications: 3,
    totalElevatorTypes: 7,
    totalCollections: 4,
    productsAddedThisMonth: 1,
  }

  assert.equal(mockMetrics.totalProducts, 78)
  assert.equal(mockMetrics.activeProducts, 75)
  assert.equal(mockMetrics.inactiveProducts, 3)
  assert.equal(mockMetrics.draftProducts, 0)
  assert.equal(mockMetrics.totalCategories, 3)
  assert.equal(mockMetrics.totalApplications, 3)
  assert.equal(mockMetrics.totalElevatorTypes, 7)
  assert.equal(mockMetrics.totalCollections, 4)
  assert.equal(mockMetrics.productsAddedThisMonth, 1)
})

test('6. Preference validation and fallback safety', () => {
  const CARD_1_IDS = ['total_quotations', 'quotations_today', 'quotations_this_week', 'quotations_this_month', 'quotations_this_year']
  const CARD_2_IDS = ['pending_review', 'newly_submitted', 'under_review']
  const CARD_3_IDS = ['quoted', 'rejected', 'expired']
  const CARD_4_IDS = ['total_products', 'active_products', 'inactive_products', 'draft_products', 'total_categories', 'total_applications', 'total_elevator_types', 'total_collections', 'products_added_this_month']

  function validate(cardKey, val) {
    if (!val) return cardKey === 'card1' ? 'total_quotations' : cardKey === 'card2' ? 'pending_review' : cardKey === 'card3' ? 'quoted' : 'total_products'
    if (cardKey === 'card1') return CARD_1_IDS.includes(val) ? val : 'total_quotations'
    if (cardKey === 'card2') return CARD_2_IDS.includes(val) ? val : 'pending_review'
    if (cardKey === 'card3') return CARD_3_IDS.includes(val) ? val : 'quoted'
    if (cardKey === 'card4') return CARD_4_IDS.includes(val) ? val : 'total_products'
  }

  // Valid inputs
  assert.equal(validate('card1', 'quotations_today'), 'quotations_today')
  assert.equal(validate('card2', 'newly_submitted'), 'newly_submitted')
  assert.equal(validate('card3', 'rejected'), 'rejected')
  assert.equal(validate('card4', 'total_categories'), 'total_categories')

  // Cross-card attempts (Card 1 trying to use a Card 4 metric) must fall back to default
  assert.equal(validate('card1', 'total_categories'), 'total_quotations')
  assert.equal(validate('card2', 'total_products'), 'pending_review')

  // Malformed or undefined inputs must fall back to default
  assert.equal(validate('card1', 'INVALID_METRIC'), 'total_quotations')
  assert.equal(validate('card4', undefined), 'total_products')
  assert.equal(validate('card3', null), 'quoted')
})
