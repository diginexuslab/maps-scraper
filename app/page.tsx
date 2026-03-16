'use client'

import { useState, useCallback, useRef } from 'react'
import { ParticleBackground } from '@/components/particle-background'
import { Header } from '@/components/header'
import { ScraperForm, ScrapeParams } from '@/components/scraper-form'
import { Counters } from '@/components/counters'
import { LogTerminal } from '@/components/log-terminal'
import { ResultsTable } from '@/components/results-table'
import { ExportSection } from '@/components/export-section'
import { Footer } from '@/components/footer'

export interface ScrapedBusiness {
  id: string
  name: string
  phone: string
  address: string
  website: string
  email?: string
  rating: number
  reviews: number
  category?: string
  latitude?: number
  longitude?: number
  placeId?: string
  openingHours?: string
}

export interface ScraperStats {
  businesses: number
  phones: number
  websites: number
  emails: number
}

export interface LogEntry {
  id: string
  type: 'info' | 'found' | 'error' | 'success' | 'warning'
  message: string
  timestamp: Date
}

export default function HomePage() {
  const [isScaping, setIsScraping] = useState(false)
  const [results, setResults] = useState<ScrapedBusiness[]>([])
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [stats, setStats] = useState<ScraperStats>({
    businesses: 0,
    phones: 0,
    websites: 0,
    emails: 0,
  })
  
  // AbortController ref to enable stopping the scraper
  const abortControllerRef = useRef<AbortController | null>(null)

  const addLog = useCallback((type: LogEntry['type'], message: string) => {
    setLogs((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        type,
        message,
        timestamp: new Date(),
      },
    ])
  }, [])

  const handleStartScraping = useCallback(
    async (formData: ScrapeParams) => {
      // Create new AbortController for this scraping session
      abortControllerRef.current = new AbortController()
      
      setIsScraping(true)
      setResults([])
      setLogs([])
      setStats({ businesses: 0, phones: 0, websites: 0, emails: 0 })

      addLog('info', 'Starting scraper...')
      addLog('info', `Searching for "${formData.businessType}" in "${formData.location}"`)
      addLog('info', `Radius: ${formData.radius}km | Max results: ${formData.maxResults}`)
      
      // Log user coordinates if available
      if (formData.userCoordinates) {
        addLog('success', `Using your location: ${formData.userCoordinates.latitude.toFixed(4)}, ${formData.userCoordinates.longitude.toFixed(4)}`)
      } else {
        addLog('warning', 'No browser location provided - will attempt to determine from search')
      }
      
      if (formData.filters.minRating > 0 || formData.filters.maxRating < 5) {
        addLog('info', `Rating filter: ${formData.filters.minRating} - ${formData.filters.maxRating} stars`)
      }
      if (formData.filters.categories.length > 0) {
        addLog('info', `Categories: ${formData.filters.categories.join(', ')}`)
      }

      try {
        const response = await fetch('/api/scrape', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
          signal: abortControllerRef.current.signal,
        })

        if (!response.ok) {
          throw new Error('Failed to start scraping')
        }

        const reader = response.body?.getReader()
        if (!reader) {
          throw new Error('No response body')
        }

        const decoder = new TextDecoder()

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value)
          const lines = chunk.split('\n').filter((line) => line.startsWith('data: '))

          for (const line of lines) {
            try {
              const data = JSON.parse(line.slice(6))

              if (data.type === 'log') {
                addLog(data.logType, data.message)
              } else if (data.type === 'result') {
                setResults((prev) => [...prev, data.business])
                setStats((prev) => ({
                  businesses: prev.businesses + 1,
                  phones: prev.phones + (data.business.phone ? 1 : 0),
                  websites: prev.websites + (data.business.website ? 1 : 0),
                  emails: prev.emails + (data.business.email ? 1 : 0),
                }))
              } else if (data.type === 'complete') {
                addLog('success', `Scraping completed! Found ${data.total} businesses.`)
              }
            } catch {
              // Skip malformed JSON
            }
          }
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          addLog('warning', 'Scraping stopped by user')
        } else {
          addLog('error', `Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
        }
      } finally {
        setIsScraping(false)
        abortControllerRef.current = null
      }
    },
    [addLog]
  )

  const handleStopScraping = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      addLog('info', 'Stopping scraper...')
    }
  }, [addLog])

  return (
    <div className="relative min-h-screen">
      <ParticleBackground />
      
      <div className="relative z-10">
        <Header />
        
        <main className="container mx-auto px-4 py-8 space-y-8">
          <div className="grid gap-8 lg:grid-cols-2">
            <ScraperForm
              onStart={handleStartScraping}
              onStop={handleStopScraping}
              isScaping={isScaping}
            />
            <Counters stats={stats} />
          </div>
          
          <LogTerminal logs={logs} />
          
          <ResultsTable results={results} />
          
          <ExportSection results={results} disabled={results.length === 0} />
        </main>
        
        <Footer />
      </div>
    </div>
  )
}
