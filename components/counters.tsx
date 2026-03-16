'use client'

import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Building2, Phone, Globe, Mail } from 'lucide-react'
import type { ScraperStats } from '@/app/page'

interface CounterCardProps {
  icon: React.ElementType
  label: string
  value: number
  color: 'cyan' | 'green' | 'pink' | 'yellow'
  index: number
}

function CounterCard({ icon: Icon, label, value, color, index }: CounterCardProps) {
  const prevValueRef = useRef(0)
  const displayRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const display = displayRef.current
    if (!display) return

    const start = prevValueRef.current
    const end = value
    const duration = 500
    const startTime = performance.now()

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Math.floor(start + (end - start) * eased)
      display.textContent = current.toLocaleString()

      if (progress < 1) {
        requestAnimationFrame(animate)
      } else {
        prevValueRef.current = end
      }
    }

    requestAnimationFrame(animate)
  }, [value])

  const colorClasses = {
    cyan: 'text-neon-cyan neon-border-cyan',
    green: 'text-neon-green neon-border-green',
    pink: 'text-neon-pink neon-border-pink',
    yellow: 'text-chart-4 border-chart-4/50',
  }

  const iconBgClasses = {
    cyan: 'bg-neon-cyan/20',
    green: 'bg-neon-green/20',
    pink: 'bg-neon-pink/20',
    yellow: 'bg-chart-4/20',
  }

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, delay: 0.4 + index * 0.1 }}
      whileHover={{ scale: 1.05, y: -4 }}
      className={`glass-strong rounded-xl p-4 border ${colorClasses[color]} transition-all duration-300`}
    >
      <div className="flex items-center gap-3">
        <motion.div 
          className={`p-2 rounded-lg ${iconBgClasses[color]}`}
          animate={{ rotate: [0, 5, -5, 0] }}
          transition={{ duration: 4, repeat: Infinity, delay: index * 0.5 }}
        >
          <Icon className={`w-5 h-5 ${colorClasses[color].split(' ')[0]}`} />
        </motion.div>
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
          <p className={`text-2xl font-bold font-mono ${colorClasses[color].split(' ')[0]}`}>
            <span ref={displayRef}>0</span>
          </p>
        </div>
      </div>
    </motion.div>
  )
}

interface CountersProps {
  stats: ScraperStats
}

export function Counters({ stats }: CountersProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="glass-strong rounded-2xl p-6 neon-border-green"
    >
      <h2 className="text-xl font-semibold text-foreground mb-6 flex items-center gap-2">
        <motion.span 
          className="w-2 h-2 rounded-full bg-neon-green"
          animate={{ scale: [1, 1.3, 1], opacity: [1, 0.6, 1] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
        Live Statistics
      </h2>

      <div className="grid grid-cols-2 gap-4">
        <CounterCard
          icon={Building2}
          label="Businesses Found"
          value={stats.businesses}
          color="cyan"
          index={0}
        />
        <CounterCard
          icon={Phone}
          label="Phone Numbers"
          value={stats.phones}
          color="green"
          index={1}
        />
        <CounterCard
          icon={Globe}
          label="Websites Found"
          value={stats.websites}
          color="pink"
          index={2}
        />
        <CounterCard
          icon={Mail}
          label="Emails Found"
          value={stats.emails}
          color="yellow"
          index={3}
        />
      </div>
    </motion.div>
  )
}
