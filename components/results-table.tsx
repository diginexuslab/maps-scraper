'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, ArrowUpDown, Star, ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ScrapedBusiness } from '@/app/page'

interface ResultsTableProps {
  results: ScrapedBusiness[]
}

type SortKey = keyof ScrapedBusiness
type SortDirection = 'asc' | 'desc'

const ITEMS_PER_PAGE = 10

export function ResultsTable({ results }: ResultsTableProps) {
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const [currentPage, setCurrentPage] = useState(1)

  const filteredAndSorted = useMemo(() => {
    let data = [...results]

    // Filter
    if (search) {
      const searchLower = search.toLowerCase()
      data = data.filter(
        (item) =>
          item.name.toLowerCase().includes(searchLower) ||
          item.phone.toLowerCase().includes(searchLower) ||
          item.address.toLowerCase().includes(searchLower) ||
          item.website.toLowerCase().includes(searchLower)
      )
    }

    // Sort
    data.sort((a, b) => {
      const aVal = a[sortKey]
      const bVal = b[sortKey]

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal
      }

      const aStr = String(aVal).toLowerCase()
      const bStr = String(bVal).toLowerCase()
      return sortDirection === 'asc'
        ? aStr.localeCompare(bStr)
        : bStr.localeCompare(aStr)
    })

    return data
  }, [results, search, sortKey, sortDirection])

  const totalPages = Math.ceil(filteredAndSorted.length / ITEMS_PER_PAGE)
  const paginatedData = filteredAndSorted.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDirection('asc')
    }
  }

  const SortableHeader = ({
    column,
    label,
  }: {
    column: SortKey
    label: string
  }) => (
    <TableHead
      className="cursor-pointer hover:text-neon-cyan transition-colors text-foreground"
      onClick={() => handleSort(column)}
    >
      <div className="flex items-center gap-1">
        {label}
        <ArrowUpDown
          className={`w-3 h-3 ${sortKey === column ? 'text-neon-cyan' : 'text-muted-foreground'}`}
        />
      </div>
    </TableHead>
  )

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.6 }}
      className="glass-strong rounded-2xl p-6 neon-border-cyan"
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <motion.span 
            className="w-2 h-2 rounded-full bg-neon-cyan"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
          Scraped Results
          <span className="text-sm font-normal text-muted-foreground">
            ({filteredAndSorted.length} businesses)
          </span>
        </h2>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search results..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setCurrentPage(1)
            }}
            className="pl-9 bg-secondary/50 border-border/50 focus:neon-border-cyan text-foreground placeholder:text-muted-foreground"
          />
        </div>
      </div>

      {results.length === 0 ? (
        <motion.div 
          className="flex flex-col items-center justify-center py-16 text-center"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          <div className="w-16 h-16 rounded-full bg-secondary/50 flex items-center justify-center mb-4">
            <Search className="w-8 h-8 text-muted-foreground/50" />
          </div>
          <p className="text-muted-foreground">No results yet</p>
          <p className="text-sm text-muted-foreground/50">
            Start scraping to see business data here
          </p>
        </motion.div>
      ) : (
        <>
          <div className="rounded-lg border border-border/50 overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-secondary/30 sticky top-0">
                  <TableRow className="border-border/50 hover:bg-transparent">
                    <SortableHeader column="name" label="Business Name" />
                    <SortableHeader column="phone" label="Phone" />
                    <TableHead className="text-foreground">Address</TableHead>
                    <TableHead className="text-foreground">Website</TableHead>
                    <TableHead className="text-foreground">Email</TableHead>
                    <SortableHeader column="rating" label="Rating" />
                    <SortableHeader column="reviews" label="Reviews" />
                    <TableHead className="text-foreground">Category</TableHead>
                    <TableHead className="text-foreground">Coordinates</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <AnimatePresence mode="popLayout">
                    {paginatedData.map((business, index) => (
                      <motion.tr
                        key={business.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ duration: 0.2, delay: index * 0.03 }}
                        className="border-border/30 hover:bg-secondary/20 transition-colors"
                      >
                        <TableCell className="font-medium text-foreground">
                          {business.name}
                        </TableCell>
                        <TableCell className="text-neon-green font-mono text-sm">
                          {business.phone || '-'}
                        </TableCell>
                        <TableCell className="text-muted-foreground max-w-[200px] truncate">
                          {business.address || '-'}
                        </TableCell>
                        <TableCell>
                          {business.website ? (
                            <a
                              href={business.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-neon-cyan hover:text-glow-cyan transition-all text-sm truncate block max-w-[150px]"
                            >
                              {business.website.replace(/^https?:\/\//, '')}
                            </a>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {business.email ? (
                            <a
                              href={`mailto:${business.email}`}
                              className="text-neon-green hover:text-glow-green transition-all text-sm truncate block max-w-[180px]"
                            >
                              {business.email}
                            </a>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Star className="w-4 h-4 text-chart-4 fill-chart-4" />
                            <span className="text-foreground">
                              {business.rating?.toFixed(1) || '-'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {business.reviews?.toLocaleString() || '-'}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm max-w-[120px] truncate">
                          {business.category || '-'}
                        </TableCell>
                        <TableCell>
                          {business.latitude && business.longitude ? (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground font-mono">
                              <MapPin className="w-3 h-3 text-neon-pink" />
                              {business.latitude.toFixed(4)}, {business.longitude.toFixed(4)}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </TableBody>
              </Table>
            </div>
          </div>

          {totalPages > 1 && (
            <motion.div 
              className="flex items-center justify-between mt-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <p className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="bg-secondary/30 border-border/50 hover:neon-border-cyan text-foreground"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="bg-secondary/30 border-border/50 hover:neon-border-cyan text-foreground"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}
        </>
      )}
    </motion.div>
  )
}
