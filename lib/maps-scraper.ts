import { chromium, Browser, BrowserContext, Page } from 'playwright'
import { EmailExtractor } from './email-extractor'
import { SELECTOR_VERSION, logSelectorUpdate, clearSelectorUpdateHistory, getSelectorUpdateSummary } from './selectors-config'

export interface ScrapedBusiness {
  id: string
  name: string
  phone: string
  address: string
  website: string
  email: string
  rating: number
  reviews: number
  category: string
  latitude: number | null
  longitude: number | null
  placeId: string
  openingHours: string
  socialLinks?: {
    facebook?: string
    instagram?: string
    twitter?: string
    linkedin?: string
  }
}

export interface ScrapeFilters {
  minRating: number
  maxRating: number
  minReviews: number
  maxReviews: number
  categories: string[]
}

export interface LogMessage {
  type: 'info' | 'found' | 'error' | 'success' | 'warning'
  message: string
}

export type ScraperCallback = (event: 
  | { type: 'log'; logType: LogMessage['type']; message: string }
  | { type: 'result'; business: ScrapedBusiness }
  | { type: 'complete'; total: number }
  | { type: 'error'; message: string }
) => void

// Random delay to mimic human behavior
function randomDelay(min: number, max: number): Promise<void> {
  const delay = Math.floor(Math.random() * (max - min + 1)) + min
  return new Promise(resolve => setTimeout(resolve, delay))
}

// Deduplication key generator
function getDeduplicationKey(name: string, address: string): string {
  return `${name.toLowerCase().trim()}|${address.toLowerCase().trim()}`
}

// Extract coordinates from Google Maps URL
function extractCoordinates(url: string): { latitude: number | null; longitude: number | null } {
  try {
    // Pattern: @lat,lng,zoom
    const match = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
    if (match) {
      return {
        latitude: parseFloat(match[1]),
        longitude: parseFloat(match[2])
      }
    }
    
    // Pattern: !3dlat!4dlng
    const match2 = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
    if (match2) {
      return {
        latitude: parseFloat(match2[1]),
        longitude: parseFloat(match2[2])
      }
    }
  } catch {
    // Ignore extraction errors
  }
  return { latitude: null, longitude: null }
}

// Calculate distance between two coordinates using Haversine formula (returns km)
function calculateDistance(
  lat1: number, lon1: number, 
  lat2: number, lon2: number
): number {
  const R = 6371 // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// Calculate zoom level based on radius (approximate)
function getZoomLevelForRadius(radiusKm: number): number {
  // Approximate zoom levels for different radii
  if (radiusKm <= 1) return 16
  if (radiusKm <= 2) return 15
  if (radiusKm <= 5) return 14
  if (radiusKm <= 10) return 13
  if (radiusKm <= 20) return 12
  if (radiusKm <= 50) return 11
  return 10
}

// Check if business passes filters
function passesFilters(business: Partial<ScrapedBusiness>, filters: ScrapeFilters): boolean {
  // Rating filter
  if (business.rating !== undefined) {
    if (business.rating < filters.minRating || business.rating > filters.maxRating) {
      return false
    }
  }

  // Reviews filter
  if (business.reviews !== undefined) {
    if (business.reviews < filters.minReviews || business.reviews > filters.maxReviews) {
      return false
    }
  }

  // Category filter (if categories are specified)
  if (filters.categories.length > 0 && business.category) {
    const businessCategory = business.category.toLowerCase()
    const matchesCategory = filters.categories.some(cat => 
      businessCategory.includes(cat.toLowerCase())
    )
    if (!matchesCategory) {
      return false
    }
  }

  return true
}

// Interface for dynamically discovered selectors
interface DynamicSelectors {
  feed: string | null
  businessCard: string | null
  name: string | null
  address: string | null
  phone: string | null
  website: string | null
  rating: string | null
  reviews: string | null
  category: string | null
}

export class GoogleMapsScraper {
  private browser: Browser | null = null
  private context: BrowserContext | null = null
  private page: Page | null = null
  private isRunning = false
  private shouldStop = false
  private emailExtractor: EmailExtractor
  private seenBusinesses = new Set<string>()
  private retryCount = 3
  
  // Dynamic selectors that get updated at runtime when defaults fail
  private dynamicSelectors: DynamicSelectors = {
    feed: null,
    businessCard: null,
    name: null,
    address: null,
    phone: null,
    website: null,
    rating: null,
    reviews: null,
    category: null
  }

  constructor() {
    this.emailExtractor = new EmailExtractor({ maxDepth: 2, timeout: 10000 })
  }

  // Auto-discover and update selectors based on current page structure
  private async autoDiscoverSelectors(callback: ScraperCallback): Promise<void> {
    if (!this.page) return

    callback({ type: 'log', logType: 'info', message: '[INFO] Auto-discovering selectors from page structure...' })

    const discovered = await this.page.evaluate(() => {
      const results: {
        feed: string | null
        businessCard: string | null
        name: string | null
        address: string | null
        phone: string | null
        website: string | null
        rating: string | null
        reviews: string | null
        category: string | null
      } = {
        feed: null,
        businessCard: null,
        name: null,
        address: null,
        phone: null,
        website: null,
        rating: null,
        reviews: null,
        category: null
      }

      // Discover feed selector - look for scrollable container with place links
      const possibleFeeds = document.querySelectorAll('[role="feed"], [role="main"], div[aria-label]')
      for (const el of possibleFeeds) {
        const links = el.querySelectorAll('a[href*="/maps/place/"]')
        if (links.length > 0) {
          if (el.getAttribute('role') === 'feed') {
            results.feed = '[role="feed"]'
          } else if (el.getAttribute('role') === 'main') {
            results.feed = '[role="main"]'
          } else if (el.className) {
            results.feed = `.${el.className.split(' ').filter(c => c.length > 0).join('.')}`
          }
          break
        }
      }

      // Discover business card selector - the link pattern is stable
      if (document.querySelector('a[href*="/maps/place/"]')) {
        results.businessCard = 'a[href*="/maps/place/"]'
      }

      // Discover name selector - find h1 with actual business name
      const h1Elements = document.querySelectorAll('h1')
      for (const h1 of h1Elements) {
        const text = h1.textContent?.trim()
        if (text && text.length > 2 && 
            text !== 'Results' && 
            text !== 'Google Maps' && 
            !text.startsWith('Results for')) {
          // Build selector from class or tag
          if (h1.className) {
            const classes = h1.className.split(' ').filter(c => c.length > 0)
            results.name = `h1.${classes[0]}`
          } else {
            results.name = 'h1'
          }
          break
        }
      }

      // Discover address - look for elements with Address in aria-label
      const addressEls = document.querySelectorAll('[aria-label*="Address"], [aria-label*="address"]')
      if (addressEls.length > 0) {
        results.address = '[aria-label*="Address"]'
      } else {
        // Try data-item-id approach
        const dataAddr = document.querySelector('[data-item-id*="address"]')
        if (dataAddr) {
          results.address = '[data-item-id*="address"]'
        }
      }

      // Discover phone - look for elements with Phone in aria-label
      const phoneEls = document.querySelectorAll('[aria-label*="Phone"], [aria-label*="phone"]')
      if (phoneEls.length > 0) {
        results.phone = '[aria-label*="Phone"]'
      } else {
        // Try tel: links
        const telLink = document.querySelector('a[href^="tel:"]')
        if (telLink) {
          results.phone = 'a[href^="tel:"]'
        } else {
          const dataPhone = document.querySelector('[data-item-id*="phone"]')
          if (dataPhone) {
            results.phone = '[data-item-id*="phone"]'
          }
        }
      }

      // Discover website - authority link is usually stable
      const authorityLink = document.querySelector('a[data-item-id="authority"]')
      if (authorityLink) {
        results.website = 'a[data-item-id="authority"]'
      } else {
        const websiteLink = document.querySelector('a[aria-label*="website" i]')
        if (websiteLink) {
          results.website = 'a[aria-label*="website" i]'
        }
      }

      // Discover rating - look for star rating elements
      const starEl = document.querySelector('[aria-label*="star"]')
      if (starEl) {
        results.rating = '[aria-label*="star"]'
      }

      // Discover reviews - look for review count elements
      const reviewEl = document.querySelector('[aria-label*="review"]')
      if (reviewEl) {
        results.reviews = '[aria-label*="review"]'
      } else {
        // Try the common pattern
        const reviewSpan = document.querySelector('.F7nice span:last-child')
        if (reviewSpan) {
          results.reviews = '.F7nice span:last-child'
        }
      }

      // Discover category
      const categoryEl = document.querySelector('.DkEaL')
      if (categoryEl) {
        results.category = '.DkEaL'
      } else {
        const catBtn = document.querySelector('button[jsaction*="category"]')
        if (catBtn) {
          results.category = 'button[jsaction*="category"]'
        }
      }

      return results
    })

    // Update dynamic selectors with discovered values and log the updates
    let updatedCount = 0
    clearSelectorUpdateHistory() // Clear previous session's history
    
    for (const [key, value] of Object.entries(discovered)) {
      if (value) {
        const oldValue = this.dynamicSelectors[key as keyof DynamicSelectors]
        if (value !== oldValue) {
          this.dynamicSelectors[key as keyof DynamicSelectors] = value
          // Log the selector update
          logSelectorUpdate(key, oldValue || 'default', value, true)
          updatedCount++
        }
      }
    }

    if (updatedCount > 0) {
      callback({ type: 'log', logType: 'success', message: `[SUCCESS] Auto-discovered ${updatedCount} selectors (Google Maps DOM adapted):` })
      for (const [key, value] of Object.entries(this.dynamicSelectors)) {
        if (value) {
          callback({ type: 'log', logType: 'info', message: `  - ${key}: ${value}` })
        }
      }
      callback({ type: 'log', logType: 'info', message: '[INFO] Selectors will be used for this scraping session' })
    } else {
      callback({ type: 'log', logType: 'info', message: '[INFO] All default selectors working - no auto-update needed' })
    }
  }

  // Auto-discover selectors specifically from business detail page (where name/address/phone exist)
  private async autoDiscoverDetailSelectors(callback: ScraperCallback): Promise<void> {
    if (!this.page) return

    const discovered = await this.page.evaluate(() => {
      const results: {
        name: string | null
        address: string | null
        phone: string | null
        website: string | null
        category: string | null
      } = {
        name: null,
        address: null,
        phone: null,
        website: null,
        category: null
      }

      // Discover name selector from h1 on detail page
      const h1Elements = document.querySelectorAll('h1')
      for (const h1 of h1Elements) {
        const text = h1.textContent?.trim()
        if (text && text.length > 2 && 
            text !== 'Results' && 
            text !== 'Google Maps' && 
            !text.startsWith('Results for')) {
          if (h1.className) {
            const classes = h1.className.split(' ').filter(c => c.length > 0)
            if (classes.length > 0) {
              results.name = `h1.${classes[0]}`
            }
          }
          break
        }
      }

      // Discover address selector
      const addressEl = document.querySelector('[aria-label*="Address"], button[data-item-id="address"], [data-item-id*="address"]')
      if (addressEl) {
        if (addressEl.getAttribute('aria-label')?.includes('Address')) {
          results.address = '[aria-label*="Address"]'
        } else if (addressEl.getAttribute('data-item-id')?.includes('address')) {
          results.address = '[data-item-id*="address"]'
        }
      }

      // Discover phone selector
      const phoneEl = document.querySelector('[aria-label*="Phone"], button[data-item-id*="phone"], a[href^="tel:"], [data-item-id*="phone"]')
      if (phoneEl) {
        if (phoneEl.tagName === 'A' && (phoneEl as HTMLAnchorElement).href?.startsWith('tel:')) {
          results.phone = 'a[href^="tel:"]'
        } else if (phoneEl.getAttribute('aria-label')?.includes('Phone')) {
          results.phone = '[aria-label*="Phone"]'
        } else if (phoneEl.getAttribute('data-item-id')?.includes('phone')) {
          results.phone = '[data-item-id*="phone"]'
        }
      }

      // Discover website selector
      const websiteEl = document.querySelector('a[data-item-id="authority"], a[aria-label*="website" i]')
      if (websiteEl) {
        if (websiteEl.getAttribute('data-item-id') === 'authority') {
          results.website = 'a[data-item-id="authority"]'
        } else {
          results.website = 'a[aria-label*="website" i]'
        }
      }

      // Discover category selector
      const categoryEl = document.querySelector('.DkEaL, button[jsaction*="category"], span.DkEaL')
      if (categoryEl) {
        if (categoryEl.className?.includes('DkEaL')) {
          results.category = '.DkEaL'
        } else {
          results.category = 'button[jsaction*="category"]'
        }
      }

      return results
    })

    // Update dynamic selectors
    let updatedCount = 0
    for (const [key, value] of Object.entries(discovered)) {
      if (value && !this.dynamicSelectors[key as keyof DynamicSelectors]) {
        this.dynamicSelectors[key as keyof DynamicSelectors] = value
        logSelectorUpdate(key, 'default', value, true)
        updatedCount++
      }
    }

    if (updatedCount > 0) {
      callback({ type: 'log', logType: 'success', message: `[SUCCESS] Detail page selectors discovered:` })
      for (const [key, value] of Object.entries(discovered)) {
        if (value) {
          callback({ type: 'log', logType: 'info', message: `  - ${key}: ${value}` })
        }
      }
    } else {
      callback({ type: 'log', logType: 'info', message: '[INFO] Detail page selectors already configured' })
    }
  }

  async initialize(callback: ScraperCallback): Promise<void> {
    callback({ type: 'log', logType: 'info', message: `[INFO] Launching Playwright browser (selectors v${SELECTOR_VERSION})...` })
    
    try {
      this.browser = await chromium.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--disable-gpu',
          '--window-size=1920,1080',
          '--disable-blink-features=AutomationControlled',
          '--disable-infobars',
          '--disable-extensions',
          '--disable-plugins-discovery',
          '--disable-background-networking',
          '--disable-default-apps',
          '--disable-sync',
          '--no-first-run',
          '--no-zygote',
          '--single-process'
        ]
      })

      this.context = await this.browser.newContext({
        viewport: { width: 1920, height: 1080 },
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        locale: 'en-US',
        timezoneId: 'America/New_York',
        geolocation: { latitude: 40.7128, longitude: -74.0060 },
        permissions: ['geolocation']
      })

      // Add stealth scripts to avoid detection
      await this.context.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => false })
        Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] })
        Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] })
        Object.defineProperty(window, 'chrome', { get: () => ({ runtime: {} }) })
      })

      callback({ type: 'log', logType: 'success', message: '[SUCCESS] Browser launched successfully' })
      
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      
      if (message.includes('Executable doesn\'t exist') || message.includes('browserType.launch')) {
        callback({ type: 'log', logType: 'error', message: '[ERROR] Chromium not installed. Run in Docker or: npx playwright install chromium' })
        throw new Error('Chromium browser not installed. Run this app in Docker with the provided Dockerfile, or locally install browsers with: npx playwright install chromium')
      }
      
      callback({ type: 'log', logType: 'error', message: `[ERROR] Failed to launch browser: ${message}` })
      throw error
    }
  }

  async scrape(
    businessType: string,
    location: string,
    maxResults: number,
    callback: ScraperCallback,
    filters: ScrapeFilters = { minRating: 0, maxRating: 5, minReviews: 0, maxReviews: 999999, categories: [] },
    radiusKm: number = 10,
    userCoordinates?: { latitude: number; longitude: number }
  ): Promise<ScrapedBusiness[]> {
    if (!this.browser || !this.context) {
      throw new Error('Browser not initialized. Call initialize() first.')
    }

    this.isRunning = true
    this.shouldStop = false
    this.seenBusinesses.clear()
    
    const results: ScrapedBusiness[] = []
    
    // Create a single page instance that persists throughout the scraping
    this.page = await this.context.newPage()

    try {
      // Block unnecessary resources for faster loading
      await this.page.route('**/*', (route) => {
        const resourceType = route.request().resourceType()
        if (['image', 'media', 'font'].includes(resourceType)) {
          route.abort()
        } else {
          route.continue()
        }
      })

      // Build geo-fenced search query
      const searchQuery = `${businessType} in ${location}`
      callback({ type: 'log', logType: 'info', message: `[INFO] Searching: "${searchQuery}"` })
      callback({ type: 'log', logType: 'info', message: `[INFO] Radius: ${radiusKm}km | Target: ${maxResults} results` })
      
      if (filters.minRating > 0 || filters.maxRating < 5) {
        callback({ type: 'log', logType: 'info', message: `[INFO] Rating filter: ${filters.minRating} - ${filters.maxRating} stars` })
      }
      if (filters.minReviews > 0) {
        callback({ type: 'log', logType: 'info', message: `[INFO] Min reviews: ${filters.minReviews}` })
      }
      if (filters.categories.length > 0) {
        callback({ type: 'log', logType: 'info', message: `[INFO] Category filter: ${filters.categories.join(', ')}` })
      }

      // Navigate to Google Maps with location
      const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}`
      callback({ type: 'log', logType: 'info', message: '[INFO] Navigating to Google Maps...' })
      
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 })
      await randomDelay(2000, 3000)

      // Handle consent dialog
      await this.handleConsentDialog(callback)

      // Extract center coordinates for radius filtering
      // Try multiple methods to get coordinates
      let centerCoords: { latitude: number | null; longitude: number | null } = { latitude: null, longitude: null }
      
      // Priority 0: Use user's browser geolocation if provided (most accurate)
      if (userCoordinates) {
        centerCoords = { latitude: userCoordinates.latitude, longitude: userCoordinates.longitude }
        callback({ type: 'log', logType: 'success', message: `[SUCCESS] Using user's browser location: ${centerCoords.latitude!.toFixed(4)}, ${centerCoords.longitude!.toFixed(4)}` })
        
        // Navigate directly with user coordinates for accurate results
        const zoomLevel = getZoomLevelForRadius(radiusKm)
        const zoomedUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}/@${centerCoords.latitude},${centerCoords.longitude},${zoomLevel}z`
        callback({ type: 'log', logType: 'info', message: `[INFO] Searching with zoom level ${zoomLevel} for ${radiusKm}km radius` })
        await this.page.goto(zoomedUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
        await randomDelay(1500, 2500)
        
        // Re-handle consent if needed
        await this.handleConsentDialog(callback)
      }
      
      // Method 1: Wait for URL to update with coordinates (with retries) - only if no user coords
      if (!centerCoords.latitude) {
        callback({ type: 'log', logType: 'info', message: '[INFO] Determining search center coordinates...' })
        for (let attempt = 0; attempt < 5 && !centerCoords.latitude; attempt++) {
          await randomDelay(1000, 1500)
          const currentUrl = this.page.url()
          centerCoords = extractCoordinates(currentUrl)
          if (!centerCoords.latitude) {
            callback({ type: 'log', logType: 'info', message: `[INFO] Waiting for coordinates... (attempt ${attempt + 1}/5)` })
          }
        }
      }
      
      // Method 2: Try to extract coordinates from the page's internal state
      if (!centerCoords.latitude) {
        callback({ type: 'log', logType: 'info', message: '[INFO] Trying to extract coordinates from page...' })
        const pageCoords = await this.page.evaluate(() => {
          // Try to find coordinates in window object or page scripts
          try {
            // Look for coordinates in URL hash
            const hash = window.location.hash
            const hashMatch = hash.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
            if (hashMatch) {
              return { lat: parseFloat(hashMatch[1]), lng: parseFloat(hashMatch[2]) }
            }
            
            // Try to extract from any data attributes on the page
            const mapEl = document.querySelector('[data-lat][data-lng]')
            if (mapEl) {
              return {
                lat: parseFloat(mapEl.getAttribute('data-lat') || '0'),
                lng: parseFloat(mapEl.getAttribute('data-lng') || '0')
              }
            }
            
            // Try to find in script tags (Google often embeds coordinates)
            const scripts = document.querySelectorAll('script')
            for (const script of scripts) {
              const text = script.textContent || ''
              // Pattern: [lat, lng] or {"lat":lat,"lng":lng}
              const jsonMatch = text.match(/"lat"\s*:\s*(-?\d+\.\d+).*?"lng"\s*:\s*(-?\d+\.\d+)/)
              if (jsonMatch) {
                return { lat: parseFloat(jsonMatch[1]), lng: parseFloat(jsonMatch[2]) }
              }
              // Alternative pattern
              const arrayMatch = text.match(/\[(-?\d+\.\d+),\s*(-?\d+\.\d+)\]/)
              if (arrayMatch && Math.abs(parseFloat(arrayMatch[1])) <= 90) {
                return { lat: parseFloat(arrayMatch[1]), lng: parseFloat(arrayMatch[2]) }
              }
            }
          } catch {
            // Ignore errors
          }
          return null
        })
        
        if (pageCoords && pageCoords.lat && pageCoords.lng) {
          centerCoords = { latitude: pageCoords.lat, longitude: pageCoords.lng }
        }
      }
      
      // Method 3: Use geocoding via Google Maps search box
      if (!centerCoords.latitude) {
        callback({ type: 'log', logType: 'info', message: '[INFO] Using geocoding fallback for location...' })
        
        // Navigate to just the location to get its coordinates
        const geoUrl = `https://www.google.com/maps/place/${encodeURIComponent(location)}`
        await this.page.goto(geoUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
        await randomDelay(2000, 3000)
        
        // Now try to extract coordinates from URL
        for (let attempt = 0; attempt < 3 && !centerCoords.latitude; attempt++) {
          await randomDelay(1000, 1500)
          const geoCoordUrl = this.page.url()
          centerCoords = extractCoordinates(geoCoordUrl)
        }
        
        // Navigate back to search results
        if (centerCoords.latitude) {
          const zoomLevel = getZoomLevelForRadius(radiusKm)
          const zoomedUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}/@${centerCoords.latitude},${centerCoords.longitude},${zoomLevel}z`
          await this.page.goto(zoomedUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
          await randomDelay(1500, 2500)
          
          // Re-handle consent if needed
          await this.handleConsentDialog(callback)
        }
      }
      
      if (centerCoords.latitude && centerCoords.longitude) {
        callback({ type: 'log', logType: 'success', message: `[SUCCESS] Search center: ${centerCoords.latitude.toFixed(4)}, ${centerCoords.longitude.toFixed(4)}` })
        
        // Adjust zoom level based on radius for more accurate results
        const zoomLevel = getZoomLevelForRadius(radiusKm)
        callback({ type: 'log', logType: 'info', message: `[INFO] Zoom level ${zoomLevel} set for ${radiusKm}km radius` })
        
        // If we haven't already navigated with coordinates, do it now
        const currentUrl = this.page.url()
        if (!currentUrl.includes('@')) {
          const zoomedUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}/@${centerCoords.latitude},${centerCoords.longitude},${zoomLevel}z`
          await this.page.goto(zoomedUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
          await randomDelay(1500, 2500)
        }
      } else {
        callback({ type: 'log', logType: 'warning', message: '[WARNING] Could not determine search center coordinates - radius filtering will be disabled' })
        callback({ type: 'log', logType: 'warning', message: '[WARNING] Results may include businesses outside the specified radius' })
      }

      // Wait for results feed to load
      callback({ type: 'log', logType: 'info', message: '[INFO] Waiting for results to load...' })
      
      // Wait for the feed or listings to appear
      try {
        await this.page.waitForSelector('[role="feed"], [role="main"] a[href*="/maps/place/"]', { timeout: 30000 })
      } catch {
        callback({ type: 'log', logType: 'error', message: '[ERROR] Could not find search results. Google Maps may have changed.' })
        throw new Error('Could not find search results')
      }

      // Perform selector health check
      const healthCheck = await this.page.evaluate(() => {
        // Inline the check since we can't import in evaluate
        const feedOk = !!(document.querySelector('[role="feed"]') || document.querySelector('[role="main"]'))
        const cardsOk = document.querySelectorAll('a[href*="/maps/place/"]').length > 0
        const h1Ok = !!document.querySelector('h1')
        const nameOk = !!(document.querySelector('h1.DUwDvf') || document.querySelector('h1.fontHeadlineLarge'))
        const addressOk = !!(document.querySelector('[aria-label*="Address"]') || document.querySelector('[data-item-id*="address"]'))
        const phoneOk = !!(document.querySelector('[aria-label*="Phone"]') || document.querySelector('[data-item-id*="phone"]') || document.querySelector('a[href^="tel:"]'))
        
        return {
          feedOk,
          cardsOk,
          h1Ok,
          nameOk,
          addressOk,
          phoneOk,
          cardCount: document.querySelectorAll('a[href*="/maps/place/"]').length
        }
      })
      
      callback({ type: 'log', logType: 'info', message: `[INFO] Selector health check (v${SELECTOR_VERSION}):` })
      callback({ type: 'log', logType: 'info', message: `  - Feed container: ${healthCheck.feedOk ? 'OK' : 'MISSING'}` })
      callback({ type: 'log', logType: 'info', message: `  - Business cards: ${healthCheck.cardsOk ? 'OK' : 'MISSING'} (${healthCheck.cardCount} found)` })
      callback({ type: 'log', logType: 'info', message: `  - Name selector: ${healthCheck.nameOk ? 'OK' : 'NEEDS UPDATE'}` })
      callback({ type: 'log', logType: 'info', message: `  - Address selector: ${healthCheck.addressOk ? 'OK' : 'NEEDS UPDATE'}` })
      callback({ type: 'log', logType: 'info', message: `  - Phone selector: ${healthCheck.phoneOk ? 'OK' : 'NEEDS UPDATE'}` })
      
      // If any selector is missing, run auto-discovery to find working alternatives
      const needsAutoDiscovery = !healthCheck.feedOk || !healthCheck.cardsOk || 
                                  !healthCheck.nameOk || !healthCheck.addressOk || !healthCheck.phoneOk
      
      if (needsAutoDiscovery) {
        callback({ type: 'log', logType: 'warning', message: '[WARNING] Some default selectors not found. Running auto-discovery...' })
        await this.autoDiscoverSelectors(callback)
      } else {
        callback({ type: 'log', logType: 'success', message: `[SUCCESS] All selectors working. Found ${healthCheck.cardCount} initial listings.` })
      }
      
      await randomDelay(2000, 3000)

      // Scroll to load all results
      const listingUrls = await this.scrollAndCollectListings(maxResults, callback)
      
      if (listingUrls.length === 0) {
        callback({ type: 'log', logType: 'warning', message: '[WARNING] No listings found' })
        return results
      }

      callback({ type: 'log', logType: 'success', message: `[SUCCESS] Collected ${listingUrls.length} unique listing URLs. Processing...` })

      let processedCount = 0
      let filteredOutCount = 0
      let hasRunDetailPageDiscovery = false

      // Process each listing by visiting its URL directly
      for (let i = 0; i < listingUrls.length && !this.shouldStop && results.length < maxResults; i++) {
        const listingUrl = listingUrls[i]
        
        try {
          processedCount++
          callback({ type: 'log', logType: 'info', message: `[INFO] Processing ${processedCount}/${listingUrls.length} (saved: ${results.length})...` })

          // Navigate to the listing detail page
          await this.page.goto(listingUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
          await randomDelay(1500, 2500)

          // Wait for the business name to appear (indicates details loaded)
          try {
            await this.page.waitForSelector('h1', { timeout: 10000 })
          } catch {
            callback({ type: 'log', logType: 'warning', message: '[WARNING] Details panel did not load, skipping...' })
            continue
          }

          // On first business detail page, run auto-discovery for detail selectors
          // This is where name/address/phone selectors actually exist
          if (!hasRunDetailPageDiscovery) {
            hasRunDetailPageDiscovery = true
            callback({ type: 'log', logType: 'info', message: '[INFO] Running selector auto-discovery on detail page...' })
            await this.autoDiscoverDetailSelectors(callback)
          }

          // Extract business details from the detail page
          const businessData = await this.extractBusinessDetails()
          
          callback({ type: 'log', logType: 'info', message: `[INFO] Listing clicked: ${businessData.name || 'Unknown'}` })

          // Validate we got a name and it's not "Results"
          if (!businessData.name || businessData.name === 'Results' || businessData.name.length < 2) {
            callback({ type: 'log', logType: 'warning', message: `[WARNING] Invalid business name extracted: "${businessData.name}", skipping...` })
            continue
          }

          callback({ type: 'log', logType: 'info', message: `[INFO] Business name extracted: ${businessData.name}` })

          // Check for duplicates
          const dedupKey = getDeduplicationKey(businessData.name, businessData.address)
          if (this.seenBusinesses.has(dedupKey)) {
            callback({ type: 'log', logType: 'warning', message: `[WARNING] Duplicate: "${businessData.name}", skipping...` })
            continue
          }
          this.seenBusinesses.add(dedupKey)

          // Check if business passes filters BEFORE extracting email
          if (!passesFilters(businessData, filters)) {
            filteredOutCount++
            callback({ type: 'log', logType: 'info', message: `[INFO] "${businessData.name}" filtered out (rating: ${businessData.rating}, reviews: ${businessData.reviews})` })
            continue
          }

          // Extract coordinates from current URL
          const coords = extractCoordinates(this.page.url())

          // Apply radius filter if we have center and business coordinates
          if (centerCoords.latitude && centerCoords.longitude && 
              coords.latitude && coords.longitude) {
            const distance = calculateDistance(
              centerCoords.latitude, centerCoords.longitude,
              coords.latitude, coords.longitude
            )
            if (distance > radiusKm) {
              filteredOutCount++
              callback({ type: 'log', logType: 'info', message: `[INFO] "${businessData.name}" filtered out (${distance.toFixed(1)}km away, max: ${radiusKm}km)` })
              continue
            }
            callback({ type: 'log', logType: 'info', message: `[INFO] Distance: ${distance.toFixed(1)}km from center (within ${radiusKm}km radius)` })
          }

          // Extract email from website if available
          let email = ''
          if (businessData.website) {
            callback({ type: 'log', logType: 'info', message: `[INFO] Website found: ${businessData.website}` })
            callback({ type: 'log', logType: 'info', message: `[INFO] Email extraction attempt...` })
            try {
              const emailResult = await this.emailExtractor.extractFromUrl(businessData.website)
              if (emailResult.emails.length > 0) {
                email = emailResult.emails[0]
                callback({ type: 'log', logType: 'found', message: `[FOUND] Email: ${email}` })
              } else {
                callback({ type: 'log', logType: 'info', message: `[INFO] No email found on website` })
              }
            } catch (emailErr) {
              callback({ type: 'log', logType: 'warning', message: `[WARNING] Email extraction failed: ${emailErr instanceof Error ? emailErr.message : 'Unknown error'}` })
            }
          } else {
            callback({ type: 'log', logType: 'info', message: `[INFO] No website found for this business` })
          }

          // Create business object
          const business: ScrapedBusiness = {
            id: `biz_${Date.now()}_${i}`,
            name: businessData.name,
            phone: businessData.phone,
            address: businessData.address,
            website: businessData.website,
            email: email,
            rating: businessData.rating,
            reviews: businessData.reviews,
            category: businessData.category,
            latitude: coords.latitude,
            longitude: coords.longitude,
            placeId: businessData.placeId,
            openingHours: businessData.openingHours,
            socialLinks: businessData.socialLinks
          }

          results.push(business)
          callback({ type: 'result', business })
          
          callback({ type: 'log', logType: 'found', message: `[FOUND] ${business.name}` })
          if (business.phone) callback({ type: 'log', logType: 'found', message: `[FOUND] Phone: ${business.phone}` })
          if (business.address) callback({ type: 'log', logType: 'found', message: `[FOUND] Address: ${business.address}` })
          callback({ type: 'log', logType: 'success', message: `[SUCCESS] Saved: "${business.name}" (${results.length}/${maxResults})` })

          // Random delay between businesses
          await randomDelay(1500, 2500)

        } catch (err) {
          const errMsg = err instanceof Error ? err.message : 'Unknown error'
          
          // Check if browser/page was closed
          if (errMsg.includes('Target page, context or browser has been closed') || 
              errMsg.includes('Target closed') ||
              errMsg.includes('Connection closed')) {
            callback({ type: 'log', logType: 'error', message: `[ERROR] Browser connection lost. Stopping scraper.` })
            break
          }
          
          callback({ type: 'log', logType: 'warning', message: `[WARNING] Listing skipped due to error: ${errMsg}` })
          
          // Try to continue with next listing
          await randomDelay(1000, 2000)
        }
      }

      if (this.shouldStop) {
        callback({ type: 'log', logType: 'warning', message: '[WARNING] Scraping stopped by user' })
      } else {
        callback({ type: 'log', logType: 'success', message: `[SUCCESS] Scraping complete! Found ${results.length} businesses (${filteredOutCount} filtered out).` })
      }

      // Log selector update summary if any auto-discovery occurred
      const selectorSummary = getSelectorUpdateSummary()
      if (!selectorSummary.includes('No selector updates')) {
        callback({ type: 'log', logType: 'info', message: `[INFO] ${selectorSummary.split('\n')[0]}` })
      }

      callback({ type: 'complete', total: results.length })
      return results

    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      callback({ type: 'log', logType: 'error', message: `[ERROR] Scraping failed: ${message}` })
      callback({ type: 'error', message })
      throw error
    } finally {
      // Close the page but keep browser/context open
      if (this.page) {
        await this.page.close().catch(() => {})
        this.page = null
      }
      this.isRunning = false
    }
  }

  private async handleConsentDialog(callback: ScraperCallback): Promise<void> {
    if (!this.page) return
    
    try {
      const consentSelectors = [
        'button:has-text("Accept all")',
        'button:has-text("Reject all")',
        'button:has-text("I agree")',
        'form[action*="consent"] button',
        '[aria-label*="Accept"]',
      ]
      
      for (const selector of consentSelectors) {
        const btn = this.page.locator(selector).first()
        if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await btn.click()
          callback({ type: 'log', logType: 'info', message: '[INFO] Handled consent dialog' })
          await randomDelay(1500, 2500)
          break
        }
      }
    } catch {
      // No consent dialog
    }
  }

  private async scrollAndCollectListings(maxResults: number, callback: ScraperCallback): Promise<string[]> {
    if (!this.page) return []
    
    const collectedUrls = new Set<string>()
    
    callback({ type: 'log', logType: 'info', message: '[INFO] Scrolling to load more results...' })
    
    // Use dynamic selector if discovered, otherwise use default
    const businessCardSelector = this.dynamicSelectors.businessCard || 'a[href*="/maps/place/"]'
    
    let previousCount = 0
    let noNewResultsCount = 0
    const maxScrollAttempts = 50

    for (let scrollAttempt = 0; scrollAttempt < maxScrollAttempts && !this.shouldStop; scrollAttempt++) {
      // Collect all listing URLs currently visible - use dynamic selector
      const urls = await this.page.evaluate((selector) => {
        const links = document.querySelectorAll(selector)
        const hrefs: string[] = []
        links.forEach(link => {
          const href = (link as HTMLAnchorElement).href
          if (href && href.includes('/maps/place/') && !hrefs.includes(href)) {
            hrefs.push(href)
          }
        })
        return hrefs
      }, businessCardSelector)
      
      urls.forEach(url => collectedUrls.add(url))
      
      if (scrollAttempt % 5 === 0) {
        callback({ type: 'log', logType: 'info', message: `[INFO] Found ${collectedUrls.size} unique listings so far...` })
      }

      // Check if we have enough results
      if (collectedUrls.size >= maxResults * 1.5) {
        callback({ type: 'log', logType: 'success', message: `[SUCCESS] Loaded enough results for filtering` })
        break
      }

      // Check for stagnation
      if (collectedUrls.size === previousCount) {
        noNewResultsCount++
        if (noNewResultsCount >= 5) {
          callback({ type: 'log', logType: 'warning', message: '[WARNING] No more results available' })
          break
        }
      } else {
        noNewResultsCount = 0
      }
      previousCount = collectedUrls.size

      // Scroll the results panel - use dynamic selector if discovered
      const feedSelector = this.dynamicSelectors.feed
      await this.page.evaluate((dynFeedSelector) => {
        // Try dynamic selector first, then fallback to defaults
        const scrollContainers = [
          dynFeedSelector ? document.querySelector(dynFeedSelector) : null,
          document.querySelector('[role="feed"]'),
          document.querySelector('[role="main"]'),
          document.querySelector('.m6QErb[aria-label]'),
          document.querySelector('.m6QErb.DxyBCb'),
        ].filter(Boolean)
        
        for (const container of scrollContainers) {
          if (container) {
            container.scrollBy(0, 800)
            break
          }
        }
      }, feedSelector)

      await randomDelay(800, 1500)
    }
    
    return Array.from(collectedUrls)
  }

  private async extractBusinessDetails(): Promise<{
    name: string
    rating: number
    reviews: number
    category: string
    address: string
    phone: string
    website: string
    openingHours: string
    placeId: string
    socialLinks: {
      facebook?: string
      instagram?: string
      twitter?: string
      linkedin?: string
    }
  }> {
    if (!this.page) {
      return {
        name: '', rating: 0, reviews: 0, category: '', address: '',
        phone: '', website: '', openingHours: '', placeId: '',
        socialLinks: {}
      }
    }

    // Pass dynamic selectors into evaluate (they're serializable strings)
    const dynSelectors = this.dynamicSelectors

    return await this.page.evaluate((dynamicSels) => {
      const getText = (selectors: string[]): string => {
        for (const selector of selectors) {
          try {
            const el = document.querySelector(selector)
            const text = el?.textContent?.trim()
            if (text) return text
          } catch {
            // Skip invalid selectors
          }
        }
        return ''
      }

      const getAriaLabel = (partialLabel: string): string => {
        const el = document.querySelector(`[aria-label*="${partialLabel}"]`)
        return el?.getAttribute('aria-label') || ''
      }

      const getLink = (selector: string): string => {
        try {
          const el = document.querySelector(selector) as HTMLAnchorElement
          return el?.href || ''
        } catch {
          return ''
        }
      }

      // Build name selectors - include dynamic selector if discovered
      const nameSelectors = [
        ...(dynamicSels.name ? [dynamicSels.name] : []),
        'h1.DUwDvf',
        'h1.fontHeadlineLarge',
        '[role="main"] h1.DUwDvf',
        '[role="main"] h1',
        '.qBF1Pd.fontHeadlineLarge',
        'h1.x3AX1-LfntMc-header-title-title',
        'div[role="main"] div[tabindex="-1"] h1',
        'h1',
      ]
      let name = getText(nameSelectors)
      
      // Clean up name - remove any "Results" text or generic page titles
      if (name === 'Results' || 
          name.startsWith('Results for') || 
          name === 'Google Maps' ||
          name.length < 2) {
        name = ''
      }

      // Extract rating from aria-label
      const ratingLabel = getAriaLabel('star')
      const ratingMatch = ratingLabel.match(/(\d+\.?\d*)\s*star/i)
      const rating = ratingMatch ? parseFloat(ratingMatch[1]) : 0

      // Extract reviews count - include dynamic selector if available
      const reviewsSelectors = [
        ...(dynamicSels.reviews ? [dynamicSels.reviews] : []),
        '.F7nice span:last-child',
        '.UY7F9',
        'span[aria-label*="review"]',
        '.fontBodyMedium span[aria-label*="review"]',
      ]
      const reviewsText = getText(reviewsSelectors) || getAriaLabel('review')
      const reviewsMatch = reviewsText.match(/\(?([\d,]+)\)?/)
      const reviews = reviewsMatch ? parseInt(reviewsMatch[1].replace(/,/g, ''), 10) : 0

      // Extract category - include dynamic selector if available
      const categorySelectors = [
        ...(dynamicSels.category ? [dynamicSels.category] : []),
        '.DkEaL',
        'button[jsaction*="category"]',
        '.fontBodyMedium > span',
        '[jsaction*="pane.rating.category"]',
      ]
      const category = getText(categorySelectors)

      // Extract address - use dynamic selector first if available
      let address = ''
      if (dynamicSels.address) {
        try {
          const dynAddrEl = document.querySelector(dynamicSels.address)
          address = dynAddrEl?.getAttribute('aria-label')?.replace(/^Address:\s*/i, '') || 
                    dynAddrEl?.textContent?.trim() || ''
        } catch { /* skip */ }
      }
      
      if (!address) {
        const addressLabel = getAriaLabel('Address')
        address = addressLabel.replace(/^Address:\s*/i, '')
      }
      if (!address) {
        // Try data-item-id selectors
        const addressEl = document.querySelector('[data-item-id="address"] .Io6YTe, [data-item-id*="address"] .Io6YTe')
        address = addressEl?.textContent?.trim() || ''
      }
      if (!address) {
        // Try looking for button with address info
        const addressBtn = document.querySelector('button[data-item-id="address"]')
        address = addressBtn?.getAttribute('aria-label')?.replace(/^Address:\s*/i, '') || ''
      }
      if (!address) {
        // Fallback to general selector
        address = getText(['.Io6YTe.fontBodyMedium', '.rogA2c .Io6YTe'])
      }

      // Extract phone - use dynamic selector first if available
      let phone = ''
      if (dynamicSels.phone) {
        try {
          const dynPhoneEl = document.querySelector(dynamicSels.phone)
          if (dynPhoneEl) {
            // Handle tel: links
            if (dynPhoneEl.tagName === 'A' && (dynPhoneEl as HTMLAnchorElement).href?.startsWith('tel:')) {
              phone = (dynPhoneEl as HTMLAnchorElement).href.replace('tel:', '').trim()
            } else {
              phone = dynPhoneEl.getAttribute('aria-label')?.replace(/^Phone:\s*/i, '') || 
                      dynPhoneEl.textContent?.trim() || ''
            }
          }
        } catch { /* skip */ }
      }
      
      if (!phone) {
        const phoneLabel = getAriaLabel('Phone')
        phone = phoneLabel.replace(/^Phone:\s*/i, '')
      }
      if (!phone) {
        // Try data-item-id selectors
        const phoneEl = document.querySelector('[data-item-id*="phone"] .Io6YTe, [data-item-id="phone:tel"] .Io6YTe')
        phone = phoneEl?.textContent?.trim() || ''
      }
      if (!phone) {
        // Try button with phone info
        const phoneBtn = document.querySelector('button[data-item-id*="phone"], button[data-tooltip="Copy phone number"]')
        phone = phoneBtn?.getAttribute('aria-label')?.replace(/^Phone:\s*/i, '') || ''
      }
      if (!phone) {
        // Try looking for tel: links
        const telLink = document.querySelector('a[href^="tel:"]') as HTMLAnchorElement
        if (telLink?.href) {
          phone = telLink.href.replace('tel:', '').trim()
        }
      }

      // Extract website - use dynamic selector first if available
      let website = ''
      
      // Method 0: Use dynamic selector if available
      if (dynamicSels.website) {
        try {
          const dynWebsiteEl = document.querySelector(dynamicSels.website) as HTMLAnchorElement
          if (dynWebsiteEl?.href) {
            website = dynWebsiteEl.href
          }
        } catch { /* skip */ }
      }
      
      // Method 1: data-item-id="authority" (most reliable)
      if (!website) {
        const authorityLink = document.querySelector('a[data-item-id="authority"]') as HTMLAnchorElement
        if (authorityLink?.href) {
          website = authorityLink.href
        }
      }
      
      // Method 2: aria-label containing "website"
      if (!website) {
        const websiteLink = document.querySelector('a[aria-label*="website" i], a[aria-label*="Website"]') as HTMLAnchorElement
        if (websiteLink?.href) {
          website = websiteLink.href
        }
      }
      
      // Method 3: Look in info section for website link
      if (!website) {
        const infoLinks = document.querySelectorAll('.rogA2c a[href^="http"], [data-item-id] a[href^="http"]')
        for (const link of infoLinks) {
          const href = (link as HTMLAnchorElement).href
          if (href && !href.includes('google.com')) {
            website = href
            break
          }
        }
      }
      
      // Method 4: Look for external links in the action buttons area
      if (!website) {
        const socialDomains = ['facebook.com', 'instagram.com', 'twitter.com', 'youtube.com', 'linkedin.com', 'tiktok.com', 'x.com', 'pinterest.com']
        const allLinks = document.querySelectorAll('a[href^="http"]')
        for (const link of allLinks) {
          const href = (link as HTMLAnchorElement).href
          if (href && 
              !href.includes('google.com') && 
              !socialDomains.some(domain => href.includes(domain))) {
            website = href
            break
          }
        }
      }

      // Extract opening hours
      const hoursEl = document.querySelector('[aria-label*="hour"]') || 
                     document.querySelector('.o0Svhf')
      const openingHours = hoursEl?.getAttribute('aria-label') || hoursEl?.textContent || ''

      // Extract social links
      const facebook = getLink('a[href*="facebook.com"]')
      const instagram = getLink('a[href*="instagram.com"]')
      const twitter = getLink('a[href*="twitter.com"], a[href*="x.com"]')
      const linkedin = getLink('a[href*="linkedin.com"]')

      // Extract place ID from URL
      const urlMatch = window.location.href.match(/place\/[^/]+\/([^/?]+)/)
      const placeId = urlMatch ? urlMatch[1] : ''

      return { 
        name, 
        rating, 
        reviews, 
        category, 
        address, 
        phone, 
        website, 
        openingHours, 
        placeId,
        socialLinks: { facebook, instagram, twitter, linkedin }
      }
    }, dynSelectors)
  }

  stop(): void {
    this.shouldStop = true
  }

  // Reset dynamic selectors to defaults (call between different search queries if needed)
  resetSelectors(): void {
    this.dynamicSelectors = {
      feed: null,
      businessCard: null,
      name: null,
      address: null,
      phone: null,
      website: null,
      rating: null,
      reviews: null,
      category: null
    }
  }

  // Get currently active selectors (for debugging/logging)
  getActiveSelectors(): DynamicSelectors {
    return { ...this.dynamicSelectors }
  }

  async close(callback?: ScraperCallback): Promise<void> {
    if (callback) {
      callback({ type: 'log', logType: 'info', message: '[INFO] Closing browser session...' })
    }
    
    // Close page first if still open
    if (this.page) {
      await this.page.close().catch(() => {})
      this.page = null
    }
    
    if (this.context) {
      await this.context.close().catch(() => {})
      this.context = null
    }
    
    if (this.browser) {
      await this.browser.close().catch(() => {})
      this.browser = null
    }
    
    if (callback) {
      callback({ type: 'log', logType: 'success', message: '[SUCCESS] Browser closed' })
    }
  }

  get running(): boolean {
    return this.isRunning
  }
}
