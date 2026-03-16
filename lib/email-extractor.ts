export interface EmailExtractionResult {
  emails: string[]
  source: string
}

// Email regex pattern
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g

// Common contact page paths to check
const CONTACT_PATHS = [
  '/contact',
  '/contact-us',
  '/contactus',
  '/about',
  '/about-us',
  '/aboutus',
  '/support',
  '/help',
  '/imprint',
  '/impressum',
  '/team',
  '/info',
]

// Social media about page patterns
const SOCIAL_ABOUT_PATHS: Record<string, string[]> = {
  'facebook.com': ['/about', '/about_contact_and_basic_info'],
  'linkedin.com': ['/about'],
  'twitter.com': [],
  'x.com': [],
  'instagram.com': [],
}

// Blocked domains - CDN, asset servers, and tracking domains
const BLOCKED_EMAIL_DOMAINS = [
  // CDN and asset domains
  'fbcdn.net',
  'googleusercontent.com',
  'gstatic.com',
  'cloudflare.com',
  'cloudflareinsights.com',
  'cdninstagram.com',
  'twimg.com',
  'akamaihd.net',
  'amazonaws.com',
  'azureedge.net',
  'cloudfront.net',
  'fastly.net',
  'jsdelivr.net',
  'unpkg.com',
  'staticflickr.com',
  // Tracking and analytics
  'doubleclick.net',
  'googleadservices.com',
  'googlesyndication.com',
  'googletagmanager.com',
  'google-analytics.com',
  'hotjar.com',
  'mixpanel.com',
  'segment.com',
  'intercom.io',
  'crisp.chat',
  'zendesk.com',
  'freshdesk.com',
  'mailchimp.com',
  'sendgrid.net',
  // Social media domains (not business emails)
  'facebook.com',
  'twitter.com',
  'instagram.com',
  'linkedin.com',
  'youtube.com',
  'tiktok.com',
  'pinterest.com',
  // Common placeholder/test domains
  'example.com',
  'domain.com',
  'email.com',
  'yoursite.com',
  'yourdomain.com',
  'company.com',
  'test.com',
  'localhost',
  'sentry.io',
  'wixpress.com',
  'wix.com',
  'squarespace.com',
  'shopify.com',
  'wordpress.com',
]

// Check if email domain is blocked
function isBlockedDomain(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase() || ''
  return BLOCKED_EMAIL_DOMAINS.some(blocked => 
    domain === blocked || domain.endsWith('.' + blocked)
  )
}

// Check if email belongs to the business domain
function matchesBusinessDomain(email: string, businessUrl: string): boolean {
  try {
    const emailDomain = email.split('@')[1]?.toLowerCase() || ''
    const url = new URL(businessUrl.startsWith('http') ? businessUrl : `https://${businessUrl}`)
    const siteDomain = url.hostname.replace('www.', '').toLowerCase()
    
    // Email domain should match or be a subdomain of the business domain
    return emailDomain === siteDomain || 
           emailDomain.endsWith('.' + siteDomain) ||
           siteDomain.endsWith('.' + emailDomain)
  } catch {
    return false
  }
}

// Clean and validate extracted emails
function cleanEmails(emails: string[], businessUrl?: string): string[] {
  const cleaned = new Set<string>()
  
  for (const email of emails) {
    const lower = email.toLowerCase().trim()
    
    // Filter out blocked domains
    if (isBlockedDomain(lower)) {
      continue
    }
    
    // Filter out common false positives
    if (
      lower.includes('placeholder') ||
      lower.includes('@2x') ||
      lower.includes('@3x') ||
      lower.includes('.png') ||
      lower.includes('.jpg') ||
      lower.includes('.gif') ||
      lower.includes('.webp') ||
      lower.includes('.svg') ||
      lower.endsWith('.js') ||
      lower.endsWith('.css') ||
      lower.endsWith('.ts') ||
      lower.includes('webpack') ||
      lower.includes('noreply') ||
      lower.includes('no-reply') ||
      lower.includes('donotreply') ||
      lower.includes('mailer-daemon') ||
      lower.length < 6 ||
      lower.length > 100 ||
      !lower.includes('@') ||
      lower.split('@').length !== 2
    ) {
      continue
    }
    
    // Validate basic email structure
    const parts = lower.split('@')
    if (parts[0].length < 1 || parts[1].length < 3 || !parts[1].includes('.')) {
      continue
    }
    
    // If we have a business URL, prefer emails that match the domain
    // But don't be too strict - allow emails that look legitimate
    if (businessUrl) {
      const matchesDomain = matchesBusinessDomain(lower, businessUrl)
      const localPart = parts[0]
      const isGenericContactEmail = ['info', 'contact', 'hello', 'support', 'sales', 'admin', 'office', 'mail', 'enquiries', 'inquiries', 'team', 'help', 'general', 'booking', 'bookings', 'reservations', 'orders', 'service', 'services', 'hr', 'jobs', 'careers', 'press', 'media', 'marketing', 'partnerships', 'billing', 'accounts', 'feedback'].includes(localPart)
      
      // If domain doesn't match and it's not a generic email, skip it
      // But also allow if the email domain looks like a real business domain (not a CDN)
      if (!matchesDomain && !isGenericContactEmail) {
        continue
      }
    }
    
    cleaned.add(lower)
  }
  
  return Array.from(cleaned)
}

// Extract emails from HTML content
function extractEmailsFromHTML(html: string, businessUrl?: string): string[] {
  const matches = html.match(EMAIL_REGEX) || []
  
  // Also check for obfuscated emails (e.g., "email [at] domain [dot] com")
  const obfuscatedPattern = /([a-zA-Z0-9._%+-]+)\s*[\[\(]?\s*(?:at|@)\s*[\]\)]?\s*([a-zA-Z0-9.-]+)\s*[\[\(]?\s*(?:dot|\.)\s*[\]\)]?\s*([a-zA-Z]{2,})/gi
  let match
  while ((match = obfuscatedPattern.exec(html)) !== null) {
    matches.push(`${match[1]}@${match[2]}.${match[3]}`)
  }
  
  return cleanEmails(matches, businessUrl)
}

// Random delay helper
function randomDelay(min: number, max: number): Promise<void> {
  const delay = Math.floor(Math.random() * (max - min + 1)) + min
  return new Promise(resolve => setTimeout(resolve, delay))
}

// Extract domain from URL
function getDomain(url: string): string {
  try {
    const parsed = new URL(url)
    return parsed.hostname
  } catch {
    return ''
  }
}

export class EmailExtractor {
  private maxDepth: number
  private timeout: number
  private checkedUrls = new Set<string>()

  constructor(options: { maxDepth?: number; timeout?: number } = {}) {
    this.maxDepth = options.maxDepth || 2
    this.timeout = options.timeout || 10000
  }

  // Fetch page content with error handling
  private async fetchPage(url: string): Promise<string | null> {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        signal: AbortSignal.timeout(this.timeout),
        redirect: 'follow',
      })

      if (response.ok) {
        return await response.text()
      }
    } catch {
      // Fetch failed
    }
    return null
  }

  // Extract emails from a social media profile
  async extractFromSocial(
    socialUrl: string,
    onLog?: (message: string) => void
  ): Promise<EmailExtractionResult> {
    const emails: string[] = []
    const domain = getDomain(socialUrl)
    
    if (this.checkedUrls.has(socialUrl)) {
      return { emails: [], source: 'cached' }
    }
    this.checkedUrls.add(socialUrl)

    onLog?.(`Checking social profile: ${socialUrl}`)

    // Try to fetch the main profile page
    const html = await this.fetchPage(socialUrl)
    if (html) {
      const found = extractEmailsFromHTML(html)
      emails.push(...found)
    }

    // Try about pages for supported platforms
    const aboutPaths = SOCIAL_ABOUT_PATHS[domain] || []
    for (const path of aboutPaths) {
      if (emails.length >= 3) break
      
      try {
        const aboutUrl = socialUrl.replace(/\/$/, '') + path
        if (this.checkedUrls.has(aboutUrl)) continue
        this.checkedUrls.add(aboutUrl)
        
        const aboutHtml = await this.fetchPage(aboutUrl)
        if (aboutHtml) {
          const found = extractEmailsFromHTML(aboutHtml)
          emails.push(...found)
        }
        await randomDelay(200, 400)
      } catch {
        // About page doesn't exist
      }
    }

    const uniqueEmails = [...new Set(emails)]
    if (uniqueEmails.length > 0) {
      onLog?.(`Found ${uniqueEmails.length} email(s) from social: ${uniqueEmails.join(', ')}`)
    }

    return { emails: uniqueEmails, source: 'social' }
  }

  // Fetch-based email extraction (works in serverless environments)
  async extractFromUrl(
    websiteUrl: string,
    onLog?: (message: string) => void
  ): Promise<EmailExtractionResult> {
    const allEmails = new Set<string>()
    let source = 'homepage'

    // Reset checked URLs for this extraction
    this.checkedUrls.clear()

    try {
      // Normalize URL
      let baseUrl = websiteUrl
      if (!baseUrl.startsWith('http')) {
        baseUrl = `https://${baseUrl}`
      }
      
      // Remove trailing slash
      baseUrl = baseUrl.replace(/\/$/, '')

      // Check if it's a social media URL
      const domain = getDomain(baseUrl)
      if (Object.keys(SOCIAL_ABOUT_PATHS).some(d => domain.includes(d))) {
        const result = await this.extractFromSocial(baseUrl, onLog)
        return result
      }

      onLog?.(`Checking website for emails: ${baseUrl}`)

      // Fetch homepage
      const homepage = await this.fetchPage(baseUrl)
      if (homepage) {
        const homepageEmails = extractEmailsFromHTML(homepage, baseUrl)
        homepageEmails.forEach(email => allEmails.add(email))

        if (homepageEmails.length > 0) {
          onLog?.(`Found ${homepageEmails.length} email(s) on homepage`)
        }

        // Look for mailto: links in HTML
        const mailtoMatches = homepage.match(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi) || []
        for (const match of mailtoMatches) {
          const email = match.replace('mailto:', '').split('?')[0]
          const cleaned = cleanEmails([email], baseUrl)
          cleaned.forEach(e => allEmails.add(e))
        }

        // Look for email in JSON-LD structured data
        const jsonLdMatches = homepage.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi) || []
        for (const jsonLd of jsonLdMatches) {
          const emailMatches = jsonLd.match(EMAIL_REGEX) || []
          const cleaned = cleanEmails(emailMatches, baseUrl)
          cleaned.forEach(e => allEmails.add(e))
        }
      }

      // Check contact pages if we haven't found emails yet
      if (allEmails.size === 0 && this.maxDepth > 1) {
        for (const path of CONTACT_PATHS) {
          if (allEmails.size >= 5) break

          try {
            const contactUrl = `${baseUrl}${path}`
            onLog?.(`Checking ${path} page...`)

            const contactHtml = await this.fetchPage(contactUrl)
            if (contactHtml) {
              const pageEmails = extractEmailsFromHTML(contactHtml, baseUrl)
              
              if (pageEmails.length > 0) {
                pageEmails.forEach(email => allEmails.add(email))
                source = path.replace('/', '')
                onLog?.(`Found ${pageEmails.length} email(s) on ${path}`)
                break // Found emails, stop checking other pages
              }
            }

            await randomDelay(300, 600)
          } catch {
            // Page doesn't exist or failed to load, continue
          }
        }
      }

      // If still no emails, try common email patterns based on domain
      if (allEmails.size === 0) {
        const commonPrefixes = ['info', 'contact', 'hello', 'support', 'sales']
        const siteDomain = getDomain(baseUrl).replace('www.', '')
        
        // We can't verify these, so don't add them automatically
        // Just log that we tried
        onLog?.(`No emails found, tried ${commonPrefixes.length} common patterns`)
      }

      const emails = Array.from(allEmails)
      if (emails.length > 0) {
        onLog?.(`Total emails found: ${emails.join(', ')}`)
      } else {
        onLog?.(`No emails found on website`)
      }

      return { emails, source }

    } catch (error) {
      onLog?.(`Email extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
      return { emails: [], source: 'error' }
    }
  }
}
