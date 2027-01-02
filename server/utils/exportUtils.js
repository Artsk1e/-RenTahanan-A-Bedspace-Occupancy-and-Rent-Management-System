// server/utils/exportUtils.js
// CSV and PDF export builders — pure functions, no DB access

const PDFDocument = require('pdfkit');

/**
 * Build CSV content from rows + column definitions.
 * @param {Array<{key: string, header: string}>} columns
 * @param {Array<Object>} rows
 * @returns {string} CSV content
 */
function buildCsv(columns, rows) {
    const escape = (val) => {
        if (val === null || val === undefined) return '';
        let str = typeof val === 'object' ? JSON.stringify(val) : String(val);
        // Prevent CSV formula injection (CWE-1236) in spreadsheet software
        if (/^[\t\r\n]*[=+\-@]/.test(str)) {
            str = `'${str}`;
        }
        // Quote if contains comma, quote, or newline
        if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };
    const header = columns.map(c => escape(c.header)).join(',');
    const lines = rows.map(row => columns.map(c => escape(row[c.key])).join(','));
    return [header, ...lines].join('\n');
}

/**
 * Build a PDF document with a title, metadata, and a simple table.
 * Returns a Buffer. Used by audit/report export endpoints.
 * @param {string} title
 * @param {Object} meta - key/value metadata lines (e.g., { Period: '2026-12', Generated: '...' })
 * @param {Array<{header: string, key: string}>} columns
 * @param {Array<Object>} rows
 * @returns {Promise<Buffer>}
 */
function buildPdf(title, meta, columns, rows) {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ margin: 40, size: 'A4' });
            const chunks = [];
            doc.on('data', chunk => chunks.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            doc.on('error', reject);

            // Title
            doc.fontSize(16).font('Helvetica-Bold').text('RenTahanan', { align: 'center' });
            doc.fontSize(12).font('Helvetica').text(title, { align: 'center' });
            doc.moveDown(0.5);

            // Metadata
            doc.fontSize(9).fillColor('#444444');
            for (const [key, value] of Object.entries(meta || {})) {
                doc.text(`${key}: ${value}`);
            }
            doc.fillColor('#000000').moveDown(1);

            if (!rows || rows.length === 0) {
                doc.fontSize(10).text('No records found.', { align: 'center' });
                doc.end();
                return;
            }

            // Table layout
            const pageWidth = doc.page.width - 80;
            const colWidth = pageWidth / columns.length;
            const truncate = (val, max) => {
                const str = val === null || val === undefined ? '' : String(val);
                return str.length > max ? str.slice(0, max - 3) + '...' : str;
            };

            const drawHeader = () => {
                const y = doc.y;
                doc.font('Helvetica-Bold').fontSize(8);
                columns.forEach((col, i) => {
                    doc.text(col.header, 40 + i * colWidth, y, { width: colWidth, ellipsis: true });
                });
                doc.moveDown(0.4);
                doc.moveTo(40, doc.y).lineTo(40 + pageWidth, doc.y).strokeColor('#CCCCCC').stroke();
                doc.moveDown(0.2);
                doc.font('Helvetica');
            };

            drawHeader();

            doc.fontSize(7.5);
            for (const row of rows) {
                // Page break if near bottom
                if (doc.y > doc.page.height - 60) {
                    doc.addPage();
                    drawHeader();
                    doc.fontSize(7.5);
                }
                const y = doc.y;
                columns.forEach((col, i) => {
                    const val = typeof row[col.key] === 'object' && row[col.key] !== null
                        ? JSON.stringify(row[col.key])
                        : row[col.key];
                    doc.text(truncate(val, 40), 40 + i * colWidth, y, { width: colWidth, ellipsis: true });
                });
                doc.moveDown(0.35);
            }

            doc.end();
        } catch (err) {
            reject(err);
        }
    });
}

module.exports = { buildCsv, buildPdf };