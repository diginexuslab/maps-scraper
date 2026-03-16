'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Play, Square, Loader2, Filter, ChevronDown, ChevronUp, MapPin, Navigation } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Checkbox } from '@/components/ui/checkbox'

const dataFields = [
  { id: 'name', label: 'Business Name' },
  { id: 'phone', label: 'Phone Number' },
  { id: 'email', label: 'Email Address' },
  { id: 'address', label: 'Address' },
  { id: 'website', label: 'Website' },
  { id: 'rating', label: 'Rating' },
  { id: 'reviews', label: 'Reviews Count' },
  { id: 'coordinates', label: 'Coordinates (Lat/Lng)' },
  { id: 'category', label: 'Category' },
  { id: 'hours', label: 'Opening Hours' },
]

const defaultCategories = [
  'Restaurant',
  'Hospital',
  'Pharmacy',
  'Hotel',
  'Gym',
  'Bank',
  'School',
  'Store',
  'Clinic',
  'Salon',
]

export interface ScrapeFilters {
  minRating: number
  maxRating: number
  minReviews: number
  maxReviews: number
  categories: string[]
}

export interface UserCoordinates {
  latitude: number
  longitude: number
}

export interface ScrapeParams {
  businessType: string
  location: string
  maxResults: number
  radius: number
  fields: string[]
  filters: ScrapeFilters
  userCoordinates?: UserCoordinates
}

interface ScraperFormProps {
  onStart: (data: ScrapeParams) => void
  onStop: () => void
  isScaping: boolean
}

export function ScraperForm({ onStart, onStop, isScaping }: ScraperFormProps) {
  const [businessType, setBusinessType] = useState('')
  const [location, setLocation] = useState('')
  const [maxResults, setMaxResults] = useState(50)
  const [radius, setRadius] = useState([10])
  const [showFilters, setShowFilters] = useState(false)
  
  // Geolocation state
  const [userCoordinates, setUserCoordinates] = useState<UserCoordinates | null>(null)
  const [locationStatus, setLocationStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable'>('idle')
  const [locationError, setLocationError] = useState<string | null>(null)
  
  // Filters state
  const [minRating, setMinRating] = useState([0])
  const [maxRating, setMaxRating] = useState([5])
  const [minReviews, setMinReviews] = useState(0)
  const [maxReviews, setMaxReviews] = useState(10000)
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [customCategory, setCustomCategory] = useState('')

  const [selectedFields, setSelectedFields] = useState<string[]>([
    'name',
    'phone',
    'email',
    'address',
    'website',
    'rating',
    'reviews',
    'coordinates',
    'category',
    'hours',
  ])

  // Request user's location for accurate radius-based search
  const requestUserLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationStatus('unavailable')
      setLocationError('Geolocation is not supported by your browser')
      return
    }

    setLocationStatus('requesting')
    setLocationError(null)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: UserCoordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        }
        setUserCoordinates(coords)
        setLocationStatus('granted')
        setLocationError(null)
        // Auto-fill location with "near me" or coordinates
        if (!location || location === '') {
          setLocation('Current Location')
        }
      },
      (error) => {
        setLocationStatus('denied')
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setLocationError('Location permission denied. Please enable location access.')
            break
          case error.POSITION_UNAVAILABLE:
            setLocationError('Location information unavailable.')
            break
          case error.TIMEOUT:
            setLocationError('Location request timed out.')
            break
          default:
            setLocationError('An unknown error occurred.')
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // Cache for 5 minutes
      }
    )
  }, [location])

  // Check if location is already granted on mount
  useEffect(() => {
    if (navigator.permissions) {
      navigator.permissions.query({ name: 'geolocation' }).then((result) => {
        if (result.state === 'granted') {
          requestUserLocation()
        }
      }).catch(() => {
        // Permissions API not supported, will request on user action
      })
    }
  }, [requestUserLocation])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!businessType || !location) return

    onStart({
      businessType,
      location,
      maxResults,
      radius: radius[0],
      fields: selectedFields,
      filters: {
        minRating: minRating[0],
        maxRating: maxRating[0],
        minReviews,
        maxReviews,
        categories: selectedCategories,
      },
      // Include user coordinates if available for accurate radius filtering
      userCoordinates: userCoordinates || undefined,
    })
  }

  const toggleField = (fieldId: string) => {
    setSelectedFields((prev) =>
      prev.includes(fieldId) ? prev.filter((f) => f !== fieldId) : [...prev, fieldId]
    )
  }

  const toggleCategory = (category: string) => {
    setSelectedCategories((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]
    )
  }

  const addCustomCategory = () => {
    if (customCategory.trim() && !selectedCategories.includes(customCategory.trim())) {
      setSelectedCategories((prev) => [...prev, customCategory.trim()])
      setCustomCategory('')
    }
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="glass-strong rounded-2xl p-6 neon-border-cyan"
    >
      <h2 className="text-xl font-semibold text-foreground mb-6 flex items-center gap-2">
        <motion.span 
          className="w-2 h-2 rounded-full bg-neon-cyan"
          animate={{ scale: [1, 1.2, 1], opacity: [1, 0.7, 1] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
        Scraper Configuration
      </h2>

      <form onSubmit={handleSubmit} className="space-y-6">
        <motion.div 
          className="space-y-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          <Label htmlFor="businessType" className="text-foreground">
            Business Type
          </Label>
          <Input
            id="businessType"
            placeholder="Hospitals, Restaurants, Gyms..."
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
            className="bg-secondary/50 border-border/50 focus:neon-border-cyan text-foreground placeholder:text-muted-foreground transition-all duration-300"
          />
        </motion.div>

        <motion.div 
          className="space-y-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <Label htmlFor="location" className="text-foreground">
            Location
          </Label>
          <div className="flex gap-2">
            <Input
              id="location"
              placeholder="Lahore, Pakistan"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="bg-secondary/50 border-border/50 focus:neon-border-cyan text-foreground placeholder:text-muted-foreground transition-all duration-300"
            />
            <Button
              type="button"
              onClick={requestUserLocation}
              disabled={locationStatus === 'requesting'}
              className={`px-3 transition-all duration-300 ${
                locationStatus === 'granted'
                  ? 'bg-neon-green/20 border border-neon-green/60 text-neon-green hover:bg-neon-green/30'
                  : locationStatus === 'denied'
                  ? 'bg-neon-pink/20 border border-neon-pink/60 text-neon-pink hover:bg-neon-pink/30'
                  : 'bg-neon-cyan/20 border border-neon-cyan/60 text-neon-cyan hover:bg-neon-cyan/30'
              }`}
              title={
                locationStatus === 'granted'
                  ? `Location: ${userCoordinates?.latitude.toFixed(4)}, ${userCoordinates?.longitude.toFixed(4)}`
                  : locationStatus === 'denied'
                  ? 'Location denied - click to retry'
                  : 'Click to use your current location'
              }
            >
              {locationStatus === 'requesting' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : locationStatus === 'granted' ? (
                <Navigation className="w-4 h-4" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
            </Button>
          </div>
          {/* Location status message */}
          {locationStatus === 'granted' && userCoordinates && (
            <motion.p 
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-xs text-neon-green"
            >
              Using your location: {userCoordinates.latitude.toFixed(4)}, {userCoordinates.longitude.toFixed(4)}
            </motion.p>
          )}
          {locationError && (
            <motion.p 
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-xs text-neon-pink"
            >
              {locationError}
            </motion.p>
          )}
          {locationStatus === 'idle' && (
            <p className="text-xs text-muted-foreground">
              Click the location button to enable accurate radius-based search
            </p>
          )}
        </motion.div>

        <motion.div 
          className="space-y-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
        >
          <Label htmlFor="maxResults" className="text-foreground">
            Number of Results
          </Label>
          <Input
            id="maxResults"
            type="number"
            min={1}
            max={500}
            value={maxResults}
            onChange={(e) => setMaxResults(Number(e.target.value))}
            className="bg-secondary/50 border-border/50 focus:neon-border-cyan text-foreground transition-all duration-300"
          />
        </motion.div>

        <motion.div 
          className="space-y-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
        >
          <div className="flex items-center justify-between">
            <Label className="text-foreground">Search Radius</Label>
            <span className="text-sm text-neon-cyan font-mono">{radius[0]} km</span>
          </div>
          <Slider
            value={radius}
            onValueChange={setRadius}
            min={1}
            max={50}
            step={1}
            className="[&_[role=slider]]:bg-neon-cyan [&_[role=slider]]:border-neon-cyan [&_.relative]:bg-secondary/50"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>1 km</span>
            <span>50 km</span>
          </div>
        </motion.div>

        {/* Advanced Filters Toggle */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.75 }}
        >
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            className="w-full bg-secondary/30 border-border/50 text-foreground hover:bg-secondary/50 transition-all"
          >
            <Filter className="w-4 h-4 mr-2" />
            Advanced Filters
            {showFilters ? (
              <ChevronUp className="w-4 h-4 ml-auto" />
            ) : (
              <ChevronDown className="w-4 h-4 ml-auto" />
            )}
          </Button>
        </motion.div>

        {/* Advanced Filters Section */}
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-6 p-4 bg-secondary/20 rounded-xl border border-border/30"
          >
            {/* Rating Filter */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-foreground">Rating Range</Label>
                <span className="text-sm text-neon-green font-mono">
                  {minRating[0].toFixed(1)} - {maxRating[0].toFixed(1)} stars
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Min Rating</Label>
                  <Slider
                    value={minRating}
                    onValueChange={(val) => {
                      setMinRating(val)
                      if (val[0] > maxRating[0]) setMaxRating(val)
                    }}
                    min={0}
                    max={5}
                    step={0.5}
                    className="[&_[role=slider]]:bg-neon-green [&_[role=slider]]:border-neon-green"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Max Rating</Label>
                  <Slider
                    value={maxRating}
                    onValueChange={(val) => {
                      setMaxRating(val)
                      if (val[0] < minRating[0]) setMinRating(val)
                    }}
                    min={0}
                    max={5}
                    step={0.5}
                    className="[&_[role=slider]]:bg-neon-green [&_[role=slider]]:border-neon-green"
                  />
                </div>
              </div>
            </div>

            {/* Reviews Filter */}
            <div className="space-y-4">
              <Label className="text-foreground">Reviews Count Range</Label>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Min Reviews</Label>
                  <Input
                    type="number"
                    min={0}
                    value={minReviews}
                    onChange={(e) => setMinReviews(Number(e.target.value))}
                    className="bg-secondary/50 border-border/50 text-foreground"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Max Reviews</Label>
                  <Input
                    type="number"
                    min={0}
                    value={maxReviews}
                    onChange={(e) => setMaxReviews(Number(e.target.value))}
                    className="bg-secondary/50 border-border/50 text-foreground"
                  />
                </div>
              </div>
            </div>

            {/* Category Filter */}
            <div className="space-y-3">
              <Label className="text-foreground">Filter by Categories</Label>
              <div className="flex flex-wrap gap-2">
                {defaultCategories.map((category) => (
                  <motion.button
                    key={category}
                    type="button"
                    onClick={() => toggleCategory(category)}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`px-3 py-1 rounded-full text-xs transition-all ${
                      selectedCategories.includes(category)
                        ? 'bg-neon-pink/30 text-neon-pink border border-neon-pink/60'
                        : 'bg-secondary/50 text-muted-foreground border border-border/50 hover:border-neon-pink/40'
                    }`}
                  >
                    {category}
                  </motion.button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Add custom category..."
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomCategory())}
                  className="bg-secondary/50 border-border/50 text-foreground text-sm"
                />
                <Button
                  type="button"
                  onClick={addCustomCategory}
                  className="bg-neon-pink/20 border border-neon-pink/50 text-neon-pink hover:bg-neon-pink/30"
                >
                  Add
                </Button>
              </div>
              {selectedCategories.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {selectedCategories.filter(c => !defaultCategories.includes(c)).map((category) => (
                    <span
                      key={category}
                      className="px-2 py-0.5 rounded-full text-xs bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/40 flex items-center gap-1"
                    >
                      {category}
                      <button
                        type="button"
                        onClick={() => toggleCategory(category)}
                        className="hover:text-neon-pink"
                      >
                        x
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        <motion.div 
          className="space-y-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          <Label className="text-foreground">Data Fields to Scrape</Label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {dataFields.map((field, index) => (
              <motion.div
                key={field.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.8 + index * 0.05 }}
                whileHover={{ scale: 1.02 }}
                className="flex items-center gap-2 p-2 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors"
              >
                <Checkbox
                  id={field.id}
                  checked={selectedFields.includes(field.id)}
                  onCheckedChange={() => toggleField(field.id)}
                  className="border-border data-[state=checked]:bg-neon-cyan data-[state=checked]:border-neon-cyan"
                />
                <Label
                  htmlFor={field.id}
                  className="text-sm text-foreground cursor-pointer"
                >
                  {field.label}
                </Label>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div 
          className="flex gap-4 pt-4"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
        >
          <motion.div className="flex-1" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button
              type="submit"
              disabled={isScaping || !businessType || !location}
              className="w-full bg-neon-green/20 border border-neon-green/60 text-neon-green hover:bg-neon-green/30 hover:neon-glow-green transition-all duration-300 disabled:opacity-50"
            >
              {isScaping ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Scraping...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Start Scraping
                </>
              )}
            </Button>
          </motion.div>

          <motion.div className="flex-1" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button
              type="button"
              variant="outline"
              onClick={onStop}
              disabled={!isScaping}
              className="w-full bg-neon-pink/20 border border-neon-pink/60 text-neon-pink hover:bg-neon-pink/30 hover:neon-glow-pink transition-all duration-300 disabled:opacity-50"
            >
              <Square className="w-4 h-4 mr-2" />
              Stop Scraping
            </Button>
          </motion.div>
        </motion.div>
      </form>
    </motion.div>
  )
}
