/**
 * Google Maps Selectors Configuration
 * 
 * This file contains all CSS selectors used for scraping Google Maps.
 * Update these selectors if Google Maps changes their DOM structure.
 * 
 * Last updated: 2024-01-15
 */

export const SELECTORS = {
  // Consent/Cookie dialogs
  consent: {
    acceptAll: 'button:has-text("Accept all")',
    rejectAll: 'button:has-text("Reject all")',
    iAgree: 'button:has-text("I agree")',
    consentForm: 'form[action*="consent"] button',
    ariaAccept: '[aria-label*="Accept"]',
  },

  // Search results feed
  feed: {
    container: '[role="feed"]',
    mainContainer: '[role="main"]',
    businessCard: '[role="feed"] > div > div > a[href*="/maps/place/"]',
    businessCardAlt: 'a[href*="/maps/place/"]',
    endOfList: '.HlvSq', // "You've reached the end of the list" marker
  },

  // Business details panel
  details: {
    // Business name
    name: [
      'h1.DUwDvf',
      'h1.fontHeadlineLarge',
      'h1',
      '[role="main"] h1',
      '.qBF1Pd.fontHeadlineLarge',
    ],

    // Rating
    rating: {
      container: '.F7nice',
      stars: '[aria-label*="star"]',
      ratingValue: '.F7nice span[aria-hidden="true"]',
    },

    // Reviews count
    reviews: [
      '.F7nice span:last-child',
      '.UY7F9',
      'span[aria-label*="review"]',
      '.fontBodyMedium span[aria-label*="review"]',
    ],

    // Category
    category: [
      '.DkEaL',
      'button[jsaction*="category"]',
      '.fontBodyMedium > span',
      '[jsaction*="pane.rating.category"]',
    ],

    // Address
    address: {
      ariaLabel: 'Address',
      dataItemId: '[data-item-id="address"]',
      textClass: '.Io6YTe',
      fontBodyMedium: '.Io6YTe.fontBodyMedium',
    },

    // Phone
    phone: {
      ariaLabel: 'Phone',
      dataItemId: '[data-item-id*="phone"]',
      copyButton: 'button[data-tooltip="Copy phone number"]',
      textClass: '.Io6YTe',
    },

    // Website
    website: {
      authority: 'a[data-item-id="authority"]',
      ariaLabel: 'a[aria-label*="website"]',
      genericLink: 'a[href^="http"]:not([href*="google"])',
    },

    // Opening hours
    hours: {
      ariaLabel: '[aria-label*="hour"]',
      openStatus: '.o0Svhf',
      dataItemId: '[data-item-id*="hour"]',
      hoursTable: '.t39EBf',
    },

    // Social links
    social: {
      facebook: 'a[href*="facebook.com"]',
      instagram: 'a[href*="instagram.com"]',
      twitter: 'a[href*="twitter.com"], a[href*="x.com"]',
      linkedin: 'a[href*="linkedin.com"]',
      youtube: 'a[href*="youtube.com"]',
    },

    // Price level
    priceLevel: '.mgr77e .fontBodyMedium',

    // Temporarily closed/permanently closed
    closedStatus: '.o0Svhf.VqRcM',
  },

  // Image selectors (for blocking)
  images: {
    businessPhoto: '.aoRNLd img',
    streetView: '.YJ9j2d img',
  },

  // Action buttons
  actions: {
    directions: '[data-value="Directions"]',
    saveButton: '[data-value="Save"]',
    shareButton: '[data-value="Share"]',
    moreInfo: 'button[aria-label*="More info"]',
  },
}

// Selector update function - attempts multiple selectors in order
export function trySelectors(document: Document, selectors: string[]): string {
  for (const selector of selectors) {
    const element = document.querySelector(selector)
    const text = element?.textContent?.trim()
    if (text) return text
  }
  return ''
}

// Get element by aria-label containing text
export function getByAriaLabel(document: Document, partialLabel: string): string {
  const element = document.querySelector(`[aria-label*="${partialLabel}"]`)
  return element?.getAttribute('aria-label') || ''
}

// Get link href
export function getLinkHref(document: Document, selector: string): string {
  const element = document.querySelector(selector) as HTMLAnchorElement | null
  return element?.href || ''
}

// Check if selectors need updating
export function checkSelectorsHealth(document: Document): {
  healthy: boolean
  missingSelectors: string[]
  suggestions: string[]
} {
  const missingSelectors: string[] = []
  const suggestions: string[] = []

  // Check critical selectors
  if (!document.querySelector(SELECTORS.feed.container) && 
      !document.querySelector(SELECTORS.feed.mainContainer)) {
    missingSelectors.push('feed.container')
    suggestions.push('Feed container not found - Google Maps may have updated their layout')
  }

  if (!document.querySelector(SELECTORS.feed.businessCard) &&
      !document.querySelector(SELECTORS.feed.businessCardAlt)) {
    missingSelectors.push('feed.businessCard')
    suggestions.push('Business cards not found - check if page loaded correctly')
  }

  // Check name selectors
  const nameFound = SELECTORS.details.name.some(sel => document.querySelector(sel))
  if (!nameFound) {
    missingSelectors.push('details.name')
    suggestions.push('Business name selectors outdated')
  }

  return {
    healthy: missingSelectors.length === 0,
    missingSelectors,
    suggestions
  }
}

// Dynamic selector discovery - attempts to find alternative selectors
export async function discoverSelectors(document: Document): Promise<{
  feedSelector: string | null
  nameSelector: string | null
  addressSelector: string | null
  phoneSelector: string | null
  websiteSelector: string | null
}> {
  const discovered: {
    feedSelector: string | null
    nameSelector: string | null
    addressSelector: string | null
    phoneSelector: string | null
    websiteSelector: string | null
  } = {
    feedSelector: null,
    nameSelector: null,
    addressSelector: null,
    phoneSelector: null,
    websiteSelector: null
  }

  // Try to discover feed selector by looking for scrollable containers with links
  const scrollables = document.querySelectorAll('[role="feed"], [role="main"], .m6QErb')
  for (const el of scrollables) {
    if (el.querySelectorAll('a[href*="/maps/place/"]').length > 0) {
      discovered.feedSelector = el.className ? `.${el.className.split(' ')[0]}` : '[role="feed"]'
      break
    }
  }

  // Try to discover name selector by looking for h1 elements
  const h1s = document.querySelectorAll('h1')
  for (const h1 of h1s) {
    const text = h1.textContent?.trim()
    if (text && text.length > 2 && text !== 'Results' && text !== 'Google Maps') {
      if (h1.className) {
        discovered.nameSelector = `h1.${h1.className.split(' ')[0]}`
      } else {
        discovered.nameSelector = 'h1'
      }
      break
    }
  }

  // Try to discover address by looking for elements with Address aria-label
  const addressEl = document.querySelector('[aria-label*="Address"]')
  if (addressEl) {
    discovered.addressSelector = '[aria-label*="Address"]'
  }

  // Try to discover phone by looking for elements with Phone aria-label
  const phoneEl = document.querySelector('[aria-label*="Phone"]')
  if (phoneEl) {
    discovered.phoneSelector = '[aria-label*="Phone"]'
  }

  // Try to discover website by looking for authority link
  const websiteEl = document.querySelector('a[data-item-id="authority"]')
  if (websiteEl) {
    discovered.websiteSelector = 'a[data-item-id="authority"]'
  }

  return discovered
}

// Selector update report for logging
export function generateSelectorReport(health: ReturnType<typeof checkSelectorsHealth>): string {
  if (health.healthy) {
    return `Selectors v${SELECTOR_VERSION} healthy - all critical selectors working`
  }
  
  const report = [
    `Selectors v${SELECTOR_VERSION} - ISSUES DETECTED`,
    `Missing: ${health.missingSelectors.join(', ')}`,
    ...health.suggestions.map(s => `- ${s}`)
  ]
  
  return report.join('\n')
}

// Selector version for tracking updates
export const SELECTOR_VERSION = '2.1.0'
export const SELECTOR_LAST_UPDATED = '2026-03-15'

// Track which selectors were auto-discovered in the current session
export interface SelectorUpdateLog {
  timestamp: Date
  originalSelector: string
  discoveredSelector: string
  field: string
  successful: boolean
}

// In-memory log of selector updates (useful for debugging)
const selectorUpdateHistory: SelectorUpdateLog[] = []

export function logSelectorUpdate(
  field: string,
  originalSelector: string,
  discoveredSelector: string,
  successful: boolean = true
): void {
  selectorUpdateHistory.push({
    timestamp: new Date(),
    originalSelector,
    discoveredSelector,
    field,
    successful
  })
}

export function getSelectorUpdateHistory(): SelectorUpdateLog[] {
  return [...selectorUpdateHistory]
}

export function clearSelectorUpdateHistory(): void {
  selectorUpdateHistory.length = 0
}

// Generate a human-readable summary of what selectors were auto-updated
export function getSelectorUpdateSummary(): string {
  if (selectorUpdateHistory.length === 0) {
    return 'No selector updates in this session - all defaults working'
  }
  
  const successful = selectorUpdateHistory.filter(u => u.successful)
  const failed = selectorUpdateHistory.filter(u => !u.successful)
  
  const lines = [
    `Selector Auto-Update Summary (v${SELECTOR_VERSION}):`,
    `- ${successful.length} selectors auto-discovered`,
    `- ${failed.length} selectors failed to discover`,
    '',
    'Updates:',
    ...successful.map(u => `  [${u.field}] ${u.originalSelector || 'default'} -> ${u.discoveredSelector}`)
  ]
  
  return lines.join('\n')
}
