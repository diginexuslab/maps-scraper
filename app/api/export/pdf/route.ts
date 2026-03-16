import { NextRequest, NextResponse } from 'next/server'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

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

    // Create PDF document
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    })

    // Add title with gradient effect simulation
    doc.setFontSize(22)
    doc.setTextColor(0, 200, 200)
    doc.text('Google Maps Scraper', 14, 18)
    
    doc.setFontSize(12)
    doc.setTextColor(180, 100, 255)
    doc.text('Export Report', 14, 26)

    // Add subtitle with date and stats
    doc.setFontSize(9)
    doc.setTextColor(120, 120, 120)
    doc.text(`Generated: ${new Date().toLocaleString()} | Total Records: ${results.length} businesses`, 14, 33)

    // Prepare table data with full details (no truncation)
    const tableData = results.map((business) => [
      business.name || '-',
      business.phone || '-',
      business.email || '-',
      business.address || '-',  // Full address
      business.website?.replace(/^https?:\/\//, '') || '-',  // Full website
      business.category || '-',
      business.rating?.toFixed(1) || '-',
      business.reviews?.toString() || '-',
      business.latitude && business.longitude 
        ? `${business.latitude.toFixed(4)}, ${business.longitude.toFixed(4)}`
        : '-',
      business.openingHours || '-',
    ])

    // Add table with enhanced styling - auto column widths for full content
    autoTable(doc, {
      head: [['Business Name', 'Phone', 'Email', 'Address', 'Website', 'Category', 'Rating', 'Reviews', 'Coordinates', 'Hours']],
      body: tableData,
      startY: 38,
      styles: {
        fontSize: 6,
        cellPadding: 1.5,
        overflow: 'linebreak',
        cellWidth: 'wrap',
      },
      headStyles: {
        fillColor: [0, 180, 180],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7,
      },
      alternateRowStyles: {
        fillColor: [248, 248, 252],
      },
      columnStyles: {
        0: { cellWidth: 32 },  // Business Name
        1: { cellWidth: 24 },  // Phone
        2: { cellWidth: 32 },  // Email
        3: { cellWidth: 45 },  // Address - wider for full address
        4: { cellWidth: 30 },  // Website
        5: { cellWidth: 20 },  // Category
        6: { cellWidth: 12, halign: 'center' },  // Rating
        7: { cellWidth: 12, halign: 'center' },  // Reviews
        8: { cellWidth: 28 },  // Coordinates
        9: { cellWidth: 22 },  // Hours
      },
      margin: { left: 5, right: 5 },
      tableWidth: 'auto',
    })

    // Add footer to all pages
    const pageCount = doc.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i)
      doc.setFontSize(8)
      doc.setTextColor(150, 150, 150)
      doc.text(
        `Page ${i} of ${pageCount}`,
        doc.internal.pageSize.width / 2 - 20,
        doc.internal.pageSize.height - 8,
        { align: 'center' }
      )
      doc.setTextColor(0, 180, 180)
      doc.text(
        'Powered by Diginexus Lab',
        doc.internal.pageSize.width - 14,
        doc.internal.pageSize.height - 8,
        { align: 'right' }
      )
    }

    // Generate buffer
    const pdfBuffer = doc.output('arraybuffer')

    return new Response(pdfBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="scraped-businesses-${new Date().toISOString().split('T')[0]}.pdf"`,
      },
    })
  } catch (error) {
    console.error('PDF export error:', error)
    return NextResponse.json({ error: 'Export failed' }, { status: 500 })
  }
}
