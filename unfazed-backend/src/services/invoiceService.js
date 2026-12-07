const PDFDocument = require('pdfkit');

/**
 * Generates a GST-style Indian tax invoice PDF buffer using pdfkit.
 */
function generateInvoicePDF({ payment, therapist, client }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc
      .fillColor('#0F172A')
      .fontSize(22)
      .font('Helvetica-Bold')
      .text('UNFAZED', 50, 50)
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#64748B')
      .text('Practice Management & Clinical Billing', 50, 76);

    doc
      .fillColor('#0F172A')
      .fontSize(16)
      .font('Helvetica-Bold')
      .text('TAX INVOICE', 400, 50, { align: 'right' })
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#334155')
      .text(`Invoice #: ${payment.invoice_number || 'INV-PENDING'}`, 350, 72, { align: 'right' })
      .text(
        `Date: ${new Date(payment.paid_at || payment.createdAt).toLocaleDateString('en-IN')}`,
        350,
        88,
        { align: 'right' }
      );

    doc.moveTo(50, 115).lineTo(545, 115).strokeColor('#E2E8F0').stroke();

    // Provider & Client columns
    doc
      .fillColor('#64748B')
      .fontSize(9)
      .font('Helvetica-Bold')
      .text('BILLED BY (PRACTITIONER)', 50, 132)
      .text('BILLED TO (CLIENT)', 320, 132);

    doc
      .fillColor('#0F172A')
      .fontSize(11)
      .font('Helvetica-Bold')
      .text(therapist?.name || 'Therapist', 50, 148)
      .text(client?.name || 'Client', 320, 148);

    doc
      .fillColor('#475569')
      .fontSize(9.5)
      .font('Helvetica')
      .text(therapist?.credentials || '', 50, 164)
      .text(therapist?.email || '', 50, 178)
      .text(therapist?.gstin ? `GSTIN: ${therapist.gstin}` : 'GSTIN: Unregistered / Exempt', 50, 192)
      .text(client?.email || '', 320, 164)
      .text(client?.phone || '', 320, 178);

    // Line item table header
    const tableTop = 240;
    doc.rect(50, tableTop, 495, 26).fill('#F1F5F9');
    doc
      .fillColor('#0F172A')
      .fontSize(9.5)
      .font('Helvetica-Bold')
      .text('DESCRIPTION', 60, tableTop + 8)
      .text('SAC / HSN', 300, tableTop + 8)
      .text('AMOUNT (INR)', 430, tableTop + 8, { width: 105, align: 'right' });

    const itemTitle =
      payment.purpose === 'package'
        ? payment.metadata?.description || 'Therapy Session Package'
        : payment.metadata?.description || 'Individual Counseling / Therapy Session';

    const rowY = tableTop + 38;
    doc
      .fillColor('#1E293B')
      .font('Helvetica')
      .fontSize(10)
      .text(itemTitle, 60, rowY, { width: 230 })
      .text('999312', 300, rowY)
      .text(`INR ${Number(payment.amount).toFixed(2)}`, 430, rowY, {
        width: 105,
        align: 'right',
      });

    doc.moveTo(50, rowY + 30).lineTo(545, rowY + 30).strokeColor('#E2E8F0').stroke();

    // Summary totals
    const summaryTop = rowY + 45;
    const gstHalf = Number(payment.gst_amount || 0) / 2;

    doc
      .fontSize(10)
      .fillColor('#475569')
      .text('Taxable Subtotal:', 330, summaryTop)
      .text(`INR ${Number(payment.amount).toFixed(2)}`, 430, summaryTop, {
        width: 105,
        align: 'right',
      });

    doc
      .text(`CGST (${((payment.gst_rate || 0) * 50).toFixed(1)}%):`, 330, summaryTop + 20)
      .text(`INR ${gstHalf.toFixed(2)}`, 430, summaryTop + 20, {
        width: 105,
        align: 'right',
      });

    doc
      .text(`SGST (${((payment.gst_rate || 0) * 50).toFixed(1)}%):`, 330, summaryTop + 40)
      .text(`INR ${gstHalf.toFixed(2)}`, 430, summaryTop + 40, {
        width: 105,
        align: 'right',
      });

    doc.moveTo(330, summaryTop + 62).lineTo(545, summaryTop + 62).strokeColor('#CBD5E1').stroke();

    doc
      .font('Helvetica-Bold')
      .fontSize(11.5)
      .fillColor('#0F172A')
      .text('Total Paid:', 330, summaryTop + 72)
      .text(`INR ${Number(payment.total_amount).toFixed(2)}`, 430, summaryTop + 72, {
        width: 105,
        align: 'right',
      });

    // Payment metadata footer
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#64748B')
      .text(`Payment Status: ${String(payment.status).toUpperCase()}`, 50, summaryTop + 120)
      .text(`Gateway Transaction ID: ${payment.gateway_transaction_id || 'N/A'}`, 50, summaryTop + 135)
      .text(
        'This is a computer-generated GST invoice issued via Unfazed Practice OS.',
        50,
        740,
        { align: 'center', width: 495 }
      );

    doc.end();
  });
}

module.exports = { generateInvoicePDF };
