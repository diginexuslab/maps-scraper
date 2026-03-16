'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ScrapedBusiness } from '@/app/page'

interface ExportSectionProps {
  results: ScrapedBusiness[]
  disabled: boolean
}

export function ExportSection({ results, disabled }: ExportSectionProps) {
  const [exporting, setExporting] = useState<string | null>(null)

  const handleExport = async (format: 'csv' | 'xlsx' | 'pdf') => {
    if (results.length === 0) return

    setExporting(format)

    try {
      const response = await fetch(`/api/export/${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ results }),
      })

      if (!response.ok) {
        throw new Error('Export failed')
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `scraped-businesses.${format}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Export error:', error)
    } finally {
      setExporting(null)
    }
  }

  const buttonVariants = {
    hover: { scale: 1.03, y: -2 },
    tap: { scale: 0.97 },
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.7 }}
      className="glass-strong rounded-2xl p-6 neon-border-green"
    >
      <h2 className="text-xl font-semibold text-foreground mb-6 flex items-center gap-2">
        <motion.div
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        >
          <Download className="w-5 h-5 text-neon-green" />
        </motion.div>
        Export Data
      </h2>

      <div className="flex flex-wrap gap-4">
        <motion.div 
          className="flex-1 min-w-[140px]"
          variants={buttonVariants}
          whileHover="hover"
          whileTap="tap"
        >
          <Button
            onClick={() => handleExport('csv')}
            disabled={disabled || exporting !== null}
            className="w-full bg-neon-cyan/20 border border-neon-cyan/60 text-neon-cyan hover:bg-neon-cyan/30 hover:neon-glow-cyan transition-all duration-300 disabled:opacity-50"
          >
            {exporting === 'csv' ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <FileText className="w-4 h-4 mr-2" />
            )}
            Download CSV
          </Button>
        </motion.div>

        <motion.div 
          className="flex-1 min-w-[140px]"
          variants={buttonVariants}
          whileHover="hover"
          whileTap="tap"
        >
          <Button
            onClick={() => handleExport('xlsx')}
            disabled={disabled || exporting !== null}
            className="w-full bg-neon-green/20 border border-neon-green/60 text-neon-green hover:bg-neon-green/30 hover:neon-glow-green transition-all duration-300 disabled:opacity-50"
          >
            {exporting === 'xlsx' ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4 mr-2" />
            )}
            Download Excel
          </Button>
        </motion.div>

        <motion.div 
          className="flex-1 min-w-[140px]"
          variants={buttonVariants}
          whileHover="hover"
          whileTap="tap"
        >
          <Button
            onClick={() => handleExport('pdf')}
            disabled={disabled || exporting !== null}
            className="w-full bg-neon-pink/20 border border-neon-pink/60 text-neon-pink hover:bg-neon-pink/30 hover:neon-glow-pink transition-all duration-300 disabled:opacity-50"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <FileText className="w-4 h-4 mr-2" />
            )}
            Download PDF
          </Button>
        </motion.div>
      </div>

      {disabled && (
        <motion.p 
          className="mt-4 text-sm text-muted-foreground text-center"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          Start scraping to enable exports
        </motion.p>
      )}
    </motion.div>
  )
}
