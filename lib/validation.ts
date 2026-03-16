import { z } from "zod"

export const scrapeRequestSchema = z.object({
  query: z.string()
    .min(2, "Search query must be at least 2 characters")
    .max(200, "Search query must be less than 200 characters")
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
})

export type ScrapeRequest = z.infer<typeof scrapeRequestSchema>

export const businessDataSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  phone: z.string(),
  website: z.string(),
  rating: z.number(),
  reviews: z.number(),
  category: z.string(),
  latitude: z.number(),
  longitude: z.number(),
})

export type BusinessData = z.infer<typeof businessDataSchema>
