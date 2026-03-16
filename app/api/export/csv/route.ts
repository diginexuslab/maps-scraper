import { NextRequest, NextResponse } from 'next/server'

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

    // Create CSV content with all fields including coordinates
    const headers = [
      'Business Name',
      'Phone',
      'Email',
      'Address',
      'Website',
      'Category',
      'Rating',
      'Reviews',
      'Latitude',
      'Longitude',
      'Place ID',
      'Opening Hours'
    ]
    
    const csvRows = [
      headers.join(','),
      ...results.map((business) =>
        [
          `"${(business.name || '').replace(/"/g, '""')}"`,
          `"${(business.phone || '').replace(/"/g, '""')}"`,
          `"${(business.email || '').replace(/"/g, '""')}"`,
          `"${(business.address || '').replace(/"/g, '""')}"`,
          `"${(business.website || '').replace(/"/g, '""')}"`,
          `"${(business.category || '').replace(/"/g, '""')}"`,
          business.rating || '',
          business.reviews || '',
          business.latitude || '',
          business.longitude || '',
          `"${(business.placeId || '').replace(/"/g, '""')}"`,
          `"${(business.openingHours || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ]

    const csvContent = csvRows.join('\n')

    return new Response(csvContent, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="scraped-businesses-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    })
  } catch (error) {
    console.error('CSV export error:', error)
    return NextResponse.json({ error: 'Export failed' }, { status: 500 })
  }
}
