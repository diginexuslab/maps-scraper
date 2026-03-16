'use client'

import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Terminal } from 'lucide-react'
import type { LogEntry } from '@/app/page'

interface LogTerminalProps {
  logs: LogEntry[]
}

export function LogTerminal({ logs }: LogTerminalProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs])

  const getLogColor = (type: LogEntry['type']) => {
    switch (type) {
      case 'info':
        return 'text-neon-cyan'
      case 'found':
        return 'text-neon-green'
      case 'error':
        return 'text-neon-pink'
      case 'success':
        return 'text-chart-4'
      case 'warning':
        return 'text-amber-400'
      default:
        return 'text-terminal-green'
    }
  }

  const getLogPrefix = (type: LogEntry['type']) => {
    switch (type) {
      case 'info':
        return '[INFO]'
      case 'found':
        return '[FOUND]'
      case 'error':
        return '[ERROR]'
      case 'success':
        return '[SUCCESS]'
      case 'warning':
        return '[WARNING]'
      default:
        return '[LOG]'
    }
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.5 }}
      className="glass-strong rounded-2xl p-6 neon-border-pink"
    >
      <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
        <motion.div
          animate={{ rotate: [0, 10, -10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <Terminal className="w-5 h-5 text-neon-pink" />
        </motion.div>
        Scraper Logs
      </h2>

      <div
        ref={scrollRef}
        className="h-64 overflow-y-auto rounded-lg bg-[oklch(0.05_0.01_260)] border border-border/30 p-4 font-mono text-sm"
      >
        {logs.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <motion.p 
              className="text-muted-foreground/50"
              animate={{ opacity: [0.3, 0.6, 0.3] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              Waiting for scraper to start...
            </motion.p>
          </div>
        ) : (
          <div className="space-y-1">
            <AnimatePresence mode="popLayout">
              {logs.map((log) => (
                <motion.div 
                  key={log.id} 
                  className="flex gap-2 leading-relaxed"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <span className="text-muted-foreground/50 shrink-0">
                    {formatTime(log.timestamp)}
                  </span>
                  <span className={`shrink-0 ${getLogColor(log.type)}`}>
                    {getLogPrefix(log.type)}
                  </span>
                  <span className={getLogColor(log.type)}>{log.message}</span>
                </motion.div>
              ))}
            </AnimatePresence>
            <motion.div 
              className="flex items-center gap-1 text-terminal-green"
              animate={{ opacity: [1, 0, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
            >
              <span className="inline-block w-2 h-4 bg-terminal-green" />
            </motion.div>
          </div>
        )}
      </div>
    </motion.div>
  )
}
