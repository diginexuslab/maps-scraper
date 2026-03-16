"use client"

import { motion } from "framer-motion"
import { Globe, Zap } from "lucide-react"

export function Footer() {
  return (
    <motion.footer 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.8 }}
      className="relative mt-16 border-t border-cyan-500/20 py-8"
    >
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-cyan-500/5 via-transparent to-transparent" />
      
      <div className="container relative z-10 mx-auto px-4">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Globe className="h-5 w-5 text-cyan-400" />
              <div className="absolute inset-0 animate-ping">
                <Globe className="h-5 w-5 text-cyan-400 opacity-30" />
              </div>
            </div>
            <span className="bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-lg font-bold text-transparent">
              Diginexus Lab
            </span>
          </div>
          
          <div className="flex items-center gap-6 text-sm text-slate-400">
            <motion.a 
              href="#" 
              className="transition-colors hover:text-cyan-400"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Documentation
            </motion.a>
            <motion.a 
              href="#" 
              className="transition-colors hover:text-cyan-400"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              API Reference
            </motion.a>
            <motion.a 
              href="#" 
              className="transition-colors hover:text-cyan-400"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Support
            </motion.a>
          </div>
          
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Zap className="h-4 w-4 text-yellow-400" />
            <span>Powered by Next.js & Playwright</span>
          </div>
        </div>
        
        <div className="mt-6 text-center text-xs text-slate-600">
          <p>&copy; {new Date().getFullYear()} Google Maps Scraper. Built with precision by Diginexus Lab.</p>
        </div>
      </div>
    </motion.footer>
  )
}
