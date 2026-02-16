import PdfPrinter from 'pdfmake';
import { TDocumentDefinitions, Content, TableCell } from 'pdfmake/interfaces';
import { Document, Packer, Paragraph, Table, TableRow, TableCell as DocxTableCell, WidthType, TextRun, HeadingLevel } from 'docx';
import { EmailAttributes } from '../models';

/**
 * Filtros aplicados para incluir en el documento
 */
export interface AppliedFilters {
  searchQuery?: string;
  filterType?: 'numbers' | 'text' | 'both' | 'all';
  accountIds?: number[];
  dateRange?: { start: Date; end: Date };
}

/**
 * Opciones de exportación
 */
export interface ExportOptions {
  emails: EmailAttributes[];
  filters: AppliedFilters;
}

/**
 * Interfaz para el servicio de exportación
 */
export interface IExportService {
  exportToPDF(options: ExportOptions): Promise<Buffer>;
  exportToWord(options: ExportOptions): Promise<Buffer>;
}

/**
 * Servicio para exportar correos a PDF y Word
 */
export class ExportService implements IExportService {
  private fonts = {
    Roboto: {
      normal: 'Helvetica',
      bold: 'Helvetica-Bold',
      italics: 'Helvetica-Oblique',
      bolditalics: 'Helvetica-BoldOblique',
    },
  };

  /**
   * Exporta correos a PDF
   */
  async exportToPDF(options: ExportOptions): Promise<Buffer> {
    const { emails, filters } = options;
    const printer = new PdfPrinter(this.fonts);

    // Crear contenido del documento
    const content: Content[] = [];

    // Título
    content.push({
      text: 'Reporte de Correos Extraídos',
      style: 'header',
      alignment: 'center',
      margin: [0, 0, 0, 10],
    });

    // Metadatos
    content.push({
      text: `Fecha de generación: ${new Date().toLocaleString('es-ES')}`,
      style: 'subheader',
      margin: [0, 0, 0, 5],
    });

    // Filtros aplicados
    const filtersText = this.formatFiltersText(filters);
    if (filtersText) {
      content.push({
        text: `Filtros aplicados: ${filtersText}`,
        style: 'subheader',
        margin: [0, 0, 0, 10],
      });
    }

    content.push({
      text: `Total de correos: ${emails.length}`,
      style: 'subheader',
      margin: [0, 0, 0, 15],
    });

    // Tabla de correos
    if (emails.length > 0) {
      const tableBody: TableCell[][] = [
        // Encabezados
        [
          { text: 'Fecha', style: 'tableHeader' },
          { text: 'Remitente', style: 'tableHeader' },
          { text: 'Destinatarios', style: 'tableHeader' },
          { text: 'Asunto', style: 'tableHeader' },
          { text: 'Extracto', style: 'tableHeader' },
        ],
      ];

      // Filas de datos
      for (const email of emails) {
        tableBody.push([
          { text: this.formatDate(email.date), style: 'tableCell' },
          { text: email.from || '', style: 'tableCell' },
          { text: this.parseToAddresses(email.to).join(', '), style: 'tableCell' },
          { text: email.subject || '(Sin asunto)', style: 'tableCell' },
          { text: this.getExcerpt(email.body, 100), style: 'tableCell' },
        ]);
      }

      content.push({
        table: {
          headerRows: 1,
          widths: ['auto', '*', '*', '*', '*'],
          body: tableBody,
        },
        layout: {
          fillColor: (rowIndex: number) => (rowIndex === 0 ? '#4472C4' : null),
        },
      });
    } else {
      content.push({
        text: 'No hay correos para mostrar.',
        style: 'noData',
        margin: [0, 20, 0, 0],
      });
    }

    // Definición del documento
    const docDefinition: TDocumentDefinitions = {
      content,
      styles: {
        header: {
          fontSize: 18,
          bold: true,
          color: '#2E75B6',
        },
        subheader: {
          fontSize: 10,
          color: '#666666',
        },
        tableHeader: {
          bold: true,
          fontSize: 9,
          color: 'white',
          fillColor: '#4472C4',
        },
        tableCell: {
          fontSize: 8,
        },
        noData: {
          fontSize: 12,
          italics: true,
          color: '#999999',
        },
      },
      defaultStyle: {
        font: 'Roboto',
      },
      pageSize: 'A4',
      pageOrientation: 'landscape',
      pageMargins: [40, 60, 40, 60],
    };

    // Generar PDF
    return new Promise((resolve, reject) => {
      try {
        const pdfDoc = printer.createPdfKitDocument(docDefinition);
        const chunks: Buffer[] = [];

        pdfDoc.on('data', (chunk: Buffer) => chunks.push(chunk));
        pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
        pdfDoc.on('error', reject);
        pdfDoc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Exporta correos a Word (DOCX)
   */
  async exportToWord(options: ExportOptions): Promise<Buffer> {
    const { emails, filters } = options;

    // Crear filas de la tabla
    const tableRows: TableRow[] = [];

    // Encabezados
    tableRows.push(
      new TableRow({
        tableHeader: true,
        children: [
          this.createHeaderCell('Fecha'),
          this.createHeaderCell('Remitente'),
          this.createHeaderCell('Destinatarios'),
          this.createHeaderCell('Asunto'),
          this.createHeaderCell('Extracto'),
        ],
      })
    );

    // Filas de datos
    for (const email of emails) {
      tableRows.push(
        new TableRow({
          children: [
            this.createDataCell(this.formatDate(email.date)),
            this.createDataCell(email.from || ''),
            this.createDataCell(this.parseToAddresses(email.to).join(', ')),
            this.createDataCell(email.subject || '(Sin asunto)'),
            this.createDataCell(this.getExcerpt(email.body, 100)),
          ],
        })
      );
    }

    // Crear documento
    const doc = new Document({
      sections: [
        {
          children: [
            // Título
            new Paragraph({
              text: 'Reporte de Correos Extraídos',
              heading: HeadingLevel.HEADING_1,
              alignment: 'center',
            }),
            // Fecha de generación
            new Paragraph({
              children: [
                new TextRun({
                  text: `Fecha de generación: ${new Date().toLocaleString('es-ES')}`,
                  size: 20,
                  color: '666666',
                }),
              ],
            }),
            // Filtros aplicados
            ...(this.formatFiltersText(filters)
              ? [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `Filtros aplicados: ${this.formatFiltersText(filters)}`,
                        size: 20,
                        color: '666666',
                      }),
                    ],
                  }),
                ]
              : []),
            // Total de correos
            new Paragraph({
              children: [
                new TextRun({
                  text: `Total de correos: ${emails.length}`,
                  size: 20,
                  color: '666666',
                }),
              ],
            }),
            // Espacio
            new Paragraph({ text: '' }),
            // Tabla
            ...(emails.length > 0
              ? [
                  new Table({
                    width: {
                      size: 100,
                      type: WidthType.PERCENTAGE,
                    },
                    rows: tableRows,
                  }),
                ]
              : [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: 'No hay correos para mostrar.',
                        italics: true,
                        color: '999999',
                      }),
                    ],
                  }),
                ]),
          ],
        },
      ],
    });

    // Generar buffer
    return await Packer.toBuffer(doc);
  }

  /**
   * Crea una celda de encabezado para Word
   */
  private createHeaderCell(text: string): DocxTableCell {
    return new DocxTableCell({
      children: [
        new Paragraph({
          children: [
            new TextRun({
              text,
              bold: true,
              color: 'FFFFFF',
              size: 18,
            }),
          ],
        }),
      ],
      shading: {
        fill: '4472C4',
      },
    });
  }

  /**
   * Crea una celda de datos para Word
   */
  private createDataCell(text: string): DocxTableCell {
    return new DocxTableCell({
      children: [
        new Paragraph({
          children: [
            new TextRun({
              text,
              size: 16,
            }),
          ],
        }),
      ],
    });
  }

  /**
   * Formatea los filtros aplicados como texto
   */
  private formatFiltersText(filters: AppliedFilters): string {
    const parts: string[] = [];

    if (filters.filterType && filters.filterType !== 'all') {
      const typeLabels: Record<string, string> = {
        numbers: 'Solo números',
        text: 'Solo texto',
        both: 'Números y texto',
      };
      parts.push(`Tipo: ${typeLabels[filters.filterType] || filters.filterType}`);
    }

    if (filters.searchQuery) {
      parts.push(`Búsqueda: "${filters.searchQuery}"`);
    }

    if (filters.dateRange) {
      parts.push(
        `Fechas: ${this.formatDate(filters.dateRange.start)} - ${this.formatDate(filters.dateRange.end)}`
      );
    }

    if (filters.accountIds && filters.accountIds.length > 0) {
      parts.push(`Cuentas: ${filters.accountIds.join(', ')}`);
    }

    return parts.join(' | ');
  }

  /**
   * Formatea una fecha
   */
  private formatDate(date: Date | string): string {
    const d = new Date(date);
    return d.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  }

  /**
   * Parsea el campo 'to' de JSON string a array
   */
  private parseToAddresses(to: string): string[] {
    try {
      return JSON.parse(to);
    } catch {
      return [];
    }
  }

  /**
   * Obtiene un extracto del texto
   */
  private getExcerpt(text: string, maxLength: number): string {
    if (!text) return '';
    const cleanText = text.replace(/\s+/g, ' ').trim();
    return cleanText.length > maxLength
      ? cleanText.substring(0, maxLength) + '...'
      : cleanText;
  }
}

export default new ExportService();
