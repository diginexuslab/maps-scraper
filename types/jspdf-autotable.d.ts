declare module 'jspdf-autotable' {
  import { jsPDF } from 'jspdf'

  interface UserOptions {
    head?: Array<Array<string | number>>
    body?: Array<Array<string | number>>
    foot?: Array<Array<string | number>>
    startY?: number
    margin?: number | { top?: number; right?: number; bottom?: number; left?: number }
    pageBreak?: 'auto' | 'avoid' | 'always'
    rowPageBreak?: 'auto' | 'avoid'
    tableWidth?: 'auto' | 'wrap' | number
    showHead?: 'everyPage' | 'firstPage' | 'never'
    showFoot?: 'everyPage' | 'lastPage' | 'never'
    tableLineColor?: number | number[]
    tableLineWidth?: number
    styles?: Partial<CellStyles>
    headStyles?: Partial<CellStyles>
    bodyStyles?: Partial<CellStyles>
    footStyles?: Partial<CellStyles>
    alternateRowStyles?: Partial<CellStyles>
    columnStyles?: { [key: string]: Partial<CellStyles> }
    theme?: 'striped' | 'grid' | 'plain'
  }

  interface CellStyles {
    font?: string
    fontStyle?: 'normal' | 'bold' | 'italic' | 'bolditalic'
    overflow?: 'linebreak' | 'ellipsize' | 'visible' | 'hidden'
    fillColor?: number | number[] | false
    textColor?: number | number[]
    cellWidth?: 'auto' | 'wrap' | number
    minCellWidth?: number
    minCellHeight?: number
    halign?: 'left' | 'center' | 'right' | 'justify'
    valign?: 'top' | 'middle' | 'bottom'
    fontSize?: number
    cellPadding?: number | { top?: number; right?: number; bottom?: number; left?: number }
    lineColor?: number | number[]
    lineWidth?: number
  }

  function autoTable(doc: jsPDF, options: UserOptions): void

  export default autoTable
}
