import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'

interface Business {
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

export async function POST(request: NextRequest) {
  try {
    const { results }: { results: Business[] } = await request.json()

    if (!results || results.length === 0) {
      return NextResponse.json({ error: 'No data to export' }, { status: 400 })
    }

    // Prepare data for Excel with all fields
    const data = results.map((business) => ({
      'Business Name': business.name || '',
      'Phone': business.phone || '',
      'Email': business.email || '',
      'Address': business.address || '',
      'Website': business.website || '',
      'Category': business.category || '',
      'Rating': business.rating || '',
      'Reviews': business.reviews || '',
      'Latitude': business.latitude || '',
      'Longitude': business.longitude || '',
      'Place ID': business.placeId || '',
      'Opening Hours': business.openingHours || '',
    }))

    // Create workbook and worksheet
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.json_to_sheet(data)

    // Set column widths - wider to fit full content
    worksheet['!cols'] = [
      { wch: 40 }, // Business Name
      { wch: 20 }, // Phone
      { wch: 35 }, // Email
      { wch: 60 }, // Address - wider for complete addresses
      { wch: 45 }, // Website - wider for full URLs
      { wch: 25 }, // Category
      { wch: 10 }, // Rating
      { wch: 10 }, // Reviews
      { wch: 15 }, // Latitude
      { wch: 15 }, // Longitude
      { wch: 35 }, // Place ID
      { wch: 40 }, // Opening Hours - wider for full hours
    ]

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Scraped Businesses')

    // Generate buffer
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })

    return new Response(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="scraped-businesses-${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    })
  } catch (error) {
    console.error('XLSX export error:', error)
    return NextResponse.json({ error: 'Export failed' }, { status: 500 })
  }
}
