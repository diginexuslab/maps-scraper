'use client'

import { motion } from 'framer-motion'
import { MapPin, Zap, Download, Filter } from 'lucide-react'

const features = [
  { icon: MapPin, label: 'Geo-targeted Results' },
  { icon: Zap, label: 'Real-time Scraping' },
  { icon: Download, label: 'Export to CSV, XLSX, PDF' },
  { icon: Filter, label: 'Smart Filtering' },
]

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
}

export function Header() {
  return (
    <header className="relative py-12 px-4 text-center overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-neon-cyan/5 via-transparent to-transparent pointer-events-none" />
      
      <motion.div 
        className="relative z-10 max-w-4xl mx-auto"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div 
          variants={itemVariants}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass neon-border-cyan mb-6"
        >
          <span className="w-2 h-2 rounded-full bg-neon-green animate-pulse" />
          <span className="text-sm text-neon-cyan font-mono">Lead Generation Tool</span>
        </motion.div>
        
        <motion.h1 
          variants={itemVariants}
          className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4 text-balance"
        >
          <span className="text-foreground">Welcome to </span>
          <motion.span 
            className="text-neon-cyan text-glow-cyan inline-block"
            animate={{ 
              textShadow: [
                '0 0 10px oklch(0.8 0.18 190 / 0.8), 0 0 20px oklch(0.8 0.18 190 / 0.4)',
                '0 0 20px oklch(0.8 0.18 190 / 1), 0 0 40px oklch(0.8 0.18 190 / 0.6)',
                '0 0 10px oklch(0.8 0.18 190 / 0.8), 0 0 20px oklch(0.8 0.18 190 / 0.4)',
              ]
            }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            Google Maps Scraper
          </motion.span>
        </motion.h1>
        
        <motion.p 
          variants={itemVariants}
          className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8 text-pretty"
        >
          Extract business data from Google Maps with precision. Get phone numbers, addresses, 
          websites, and more with our powerful scraping engine.
        </motion.p>
        
        <motion.div 
          variants={itemVariants}
          className="flex flex-wrap items-center justify-center gap-4"
        >
          {features.map((feature, index) => (
            <motion.div
              key={feature.label}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.4 + index * 0.1 }}
              whileHover={{ scale: 1.05, y: -2 }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg glass hover:neon-border-green transition-all duration-300"
            >
              <feature.icon className="w-4 h-4 text-neon-green" />
              <span className="text-sm text-foreground">{feature.label}</span>
            </motion.div>
          ))}
        </motion.div>
      </motion.div>
    </header>
  )
}
