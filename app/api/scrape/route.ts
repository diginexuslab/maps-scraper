import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'
import { GoogleMapsScraper, ScrapedBusiness, ScrapeFilters } from '@/lib/maps-scraper'

// User coordinates schema
const userCoordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
})

// Request validation schema
const scrapeRequestSchema = z.object({
  businessType: z.string()
    .min(2, "Business type must be at least 2 characters")
    .max(100, "Business type must be less than 100 characters")
    .trim(),
  location: z.string()
    .min(2, "Location must be at least 2 characters")
    .max(100, "Location must be less than 100 characters")
    .trim(),
  maxResults: z.number()
    .int("Max results must be a whole number")
    .min(1, "Must scrape at least 1 result")
    .max(500, "Cannot scrape more than 500 results at once")
    .default(50),
  radius: z.number()
    .min(1, "Radius must be at least 1km")
    .max(100, "Radius cannot exceed 100km")
    .default(10),
  fields: z.array(z.string()).optional(),
  filters: z.object({
    minRating: z.number().min(0).max(5).default(0),
    maxRating: z.number().min(0).max(5).default(5),
    minReviews: z.number().min(0).default(0),
    maxReviews: z.number().min(0).default(999999),
    categories: z.array(z.string()).default([]),
  }).optional(),
  // User's browser geolocation coordinates for accurate radius-based search
  userCoordinates: userCoordinatesSchema.optional(),
})

type ScrapeRequest = z.infer<typeof scrapeRequestSchema>

export async function POST(request: NextRequest) {
  // Rate limiting
  const clientId = getClientIdentifier(request)
  const rateLimitResult = checkRateLimit(clientId, { maxRequests: 10, windowMs: 60000 })
  
  if (!rateLimitResult.success) {
    return NextResponse.json(
      { 
        error: 'Rate limit exceeded', 
        retryAfter: rateLimitResult.retryAfter,
        message: `Too many requests. Please wait ${rateLimitResult.retryAfter} seconds.`
      },
      { 
        status: 429,
        headers: {
          'Retry-After': String(rateLimitResult.retryAfter),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(rateLimitResult.resetTime),
        }
      }
    )
  }

  // Parse and validate request body
  let body: ScrapeRequest
  try {
    const rawBody = await request.json()
    body = scrapeRequestSchema.parse(rawBody)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          details: error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message
          }))
        },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { error: 'Invalid request body' },
      { status: 400 }
    )
  }

  const { businessType, location, maxResults, radius, filters, userCoordinates } = body

  // Prepare filters with defaults
  const scrapeFilters: ScrapeFilters = {
    minRating: filters?.minRating ?? 0,
    maxRating: filters?.maxRating ?? 5,
    minReviews: filters?.minReviews ?? 0,
    maxReviews: filters?.maxReviews ?? 999999,
    categories: filters?.categories ?? [],
  }

  // User coordinates for accurate radius filtering
  const userCoordsForScraper = userCoordinates ? {
    latitude: userCoordinates.latitude,
    longitude: userCoordinates.longitude
  } : undefined

  const encoder = new TextEncoder()
  
  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (data: object) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
        } catch {
          // Controller may be closed
        }
      }

      const scraper = new GoogleMapsScraper()
      
      try {
        sendEvent({ type: 'log', logType: 'info', message: 'Initializing Google Maps scraper...' })

        // Initialize the browser
        await scraper.initialize((event) => sendEvent(event))
        
        sendEvent({ type: 'log', logType: 'info', message: 'Browser ready, starting data extraction...' })

        // Run the scraper with real Google Maps data
        const results: ScrapedBusiness[] = await scraper.scrape(
          businessType,
          location,
          maxResults,
          (event) => sendEvent(event),
          scrapeFilters,
          radius,
          userCoordsForScraper
        )

        // Send final summary
        sendEvent({ 
          type: 'log', 
          logType: 'success', 
          message: `Extraction complete: ${results.length} businesses found` 
        })
        
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown scraping error'
        sendEvent({ type: 'log', logType: 'error', message: `Scraping error: ${message}` })
        sendEvent({ type: 'error', message })
      } finally {
        // Always close the browser
        await scraper.close((event) => sendEvent(event))
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-RateLimit-Remaining': String(rateLimitResult.remaining),
      'X-RateLimit-Reset': String(rateLimitResult.resetTime),
    },
  })
}
