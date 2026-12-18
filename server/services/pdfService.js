const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const dayjs = require('dayjs');

const generateQRDataUrl = async (text) => {
  return QRCode.toDataURL(text, {
    width: 240,
    margin: 1,
    color: {
      dark: '#09090F',
      light: '#FFFFFF',
    },
  });
};

const generateTicketPDFBuffer = async ({ booking, payment }) => {
  const qrPayload = booking.qrVerificationToken || booking.bookingId;
  const qrBuffer = await QRCode.toBuffer(qrPayload, {
    width: 220,
    margin: 1,
    color: {
      dark: '#09090F',
      light: '#FFFFFF',
    },
  });

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 40,
        info: {
          Title: `IMovies Ticket - ${booking.bookingId}`,
          Author: 'IMovies Ticketing Platform',
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width - 80;

      // Dark outer card background
      doc.rect(30, 30, doc.page.width - 60, 740).fill('#09090F');
      doc.rect(40, 40, pageWidth, 100).fill('#141420');

      // Crimson accent bar
      doc.rect(40, 40, 8, 100).fill('#E50935');

      // IMovies Logo Badge
      doc.roundedRect(64, 62, 42, 42, 8).fill('#E50935');
      doc
        .fillColor('#FFFFFF')
        .fontSize(22)
        .font('Helvetica-Bold')
        .text('I', 80, 71);

      doc
        .fillColor('#FFFFFF')
        .fontSize(24)
        .font('Helvetica-Bold')
        .text('IMovies', 118, 64);

      doc
        .fillColor('#A1A1AA')
        .fontSize(10)
        .font('Helvetica')
        .text('OFFICIAL DIGITAL E-TICKET', 118, 92);

      // Booking ID & Status pill on top right
      doc
        .fillColor('#A1A1AA')
        .fontSize(9)
        .text('BOOKING ID', 360, 62, { align: 'right', width: 175 });
      doc
        .fillColor('#FFFFFF')
        .fontSize(13)
        .font('Helvetica-Bold')
        .text(booking.bookingId, 360, 76, { align: 'right', width: 175 });
      doc
        .fillColor(booking.bookingStatus === 'confirmed' ? '#22C55E' : '#F59E0B')
        .fontSize(10)
        .font('Helvetica-Bold')
        .text(booking.bookingStatus.toUpperCase(), 360, 96, { align: 'right', width: 175 });

      // Movie & Show Card
      doc.roundedRect(40, 156, pageWidth, 210, 10).fill('#1C1C2A');

      doc
        .fillColor('#E50935')
        .fontSize(10)
        .font('Helvetica-Bold')
        .text(`${booking.show?.format || '2D'} • ${booking.show?.language || ''}`, 60, 174);

      doc
        .fillColor('#FFFFFF')
        .fontSize(22)
        .font('Helvetica-Bold')
        .text(booking.movie?.title || 'Movie Title', 60, 192, { width: 320 });

      doc
        .fillColor('#A1A1AA')
        .fontSize(11)
        .font('Helvetica')
        .text(
          `${booking.movie?.certification || 'UA'} • ${booking.movie?.duration || 120} mins`,
          60,
          230
        );

      // Theatre info
      doc
        .fillColor('#A1A1AA')
        .fontSize(9)
        .font('Helvetica-Bold')
        .text('THEATRE & SCREEN', 60, 260);
      doc
        .fillColor('#FFFFFF')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text(
          `${booking.theatre?.name || ''} — ${booking.screen?.name || ''}`,
          60,
          274,
          { width: 320 }
        );
      doc
        .fillColor('#A1A1AA')
        .fontSize(10)
        .font('Helvetica')
        .text(
          `${booking.theatre?.address || ''}, ${booking.theatre?.city || ''}`,
          60,
          292,
          { width: 320 }
        );

      // Date & Time
      const showDateStr = dayjs(booking.show?.showDate).format('ddd, DD MMM YYYY');
      doc
        .fillColor('#A1A1AA')
        .fontSize(9)
        .font('Helvetica-Bold')
        .text('SHOW DATE', 60, 324);
      doc
        .fillColor('#FFFFFF')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text(showDateStr, 60, 338);

      doc
        .fillColor('#A1A1AA')
        .fontSize(9)
        .font('Helvetica-Bold')
        .text('SHOW TIME', 220, 324);
      doc
        .fillColor('#FFFFFF')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text(booking.show?.startTime || '', 220, 338);

      // QR Box on Right
      doc.roundedRect(395, 174, 140, 174, 8).fill('#FFFFFF');
      doc.image(qrBuffer, 405, 182, { width: 120, height: 120 });
      doc
        .fillColor('#09090F')
        .fontSize(8)
        .font('Helvetica-Bold')
        .text('SCAN AT ENTRY GATE', 395, 310, { width: 140, align: 'center' });
      doc
        .fillColor('#52525B')
        .fontSize(7)
        .font('Helvetica')
        .text(booking.bookingId, 395, 324, { width: 140, align: 'center' });

      // Seats Section
      doc.roundedRect(40, 382, pageWidth, 120, 10).fill('#141420');
      doc
        .fillColor('#A1A1AA')
        .fontSize(9)
        .font('Helvetica-Bold')
        .text('PASSENGER / CUSTOMER', 60, 400);
      doc
        .fillColor('#FFFFFF')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text(`${booking.user?.name || ''} (${booking.user?.email || ''})`, 60, 414);

      const seatLabels = booking.seats.map((s) => `${s.seatNumber} (${s.category})`).join(', ');
      doc
        .fillColor('#A1A1AA')
        .fontSize(9)
        .font('Helvetica-Bold')
        .text(`SELECTED SEATS (${booking.seats.length})`, 60, 444);
      doc
        .fillColor('#FF4757')
        .fontSize(13)
        .font('Helvetica-Bold')
        .text(seatLabels, 60, 460, { width: pageWidth - 40 });

      // Payment Breakdown
      doc.roundedRect(40, 518, pageWidth, 168, 10).fill('#1C1C2A');
      doc
        .fillColor('#FFFFFF')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('PAYMENT SUMMARY', 60, 536);

      const lineY = [562, 582, 602, 622];
      const rows = [
        ['Tickets Subtotal', `INR ${booking.ticketAmount.toFixed(2)}`],
        ['Convenience Fee', `INR ${booking.convenienceFee.toFixed(2)}`],
        ['Taxes (GST)', `INR ${booking.tax.toFixed(2)}`],
        [
          booking.couponCode ? `Discount (${booking.couponCode})` : 'Discount',
          `- INR ${(booking.discount || 0).toFixed(2)}`,
        ],
      ];

      rows.forEach(([label, val], idx) => {
        doc.fillColor('#A1A1AA').fontSize(10).font('Helvetica').text(label, 60, lineY[idx]);
        doc
          .fillColor('#FFFFFF')
          .fontSize(10)
          .font('Helvetica')
          .text(val, 350, lineY[idx], { width: 180, align: 'right' });
      });

      doc.moveTo(60, 644).lineTo(pageWidth + 20, 644).strokeColor('#2E2E42').stroke();

      doc
        .fillColor('#FFFFFF')
        .fontSize(13)
        .font('Helvetica-Bold')
        .text('Total Paid', 60, 656);
      doc
        .fillColor('#22C55E')
        .fontSize(14)
        .font('Helvetica-Bold')
        .text(`INR ${booking.totalAmount.toFixed(2)}`, 350, 655, { width: 180, align: 'right' });

      // Footer Metadata
      const txId = payment?.utrNumber || payment?.orderRef || 'N/A';
      doc
        .fillColor('#A1A1AA')
        .fontSize(8)
        .font('Helvetica')
        .text(
          `Transaction ID: ${txId}  |  Booked On: ${dayjs(booking.createdAt).format(
            'DD MMM YYYY, HH:mm'
          )}  |  Payment Status: ${booking.paymentStatus.toUpperCase()}`,
          40,
          708,
          { width: pageWidth, align: 'center' }
        );

      doc
        .fillColor('#71717A')
        .fontSize(8)
        .text(
          'Please arrive 20 minutes prior to showtime. Present this QR code at the theatre entrance.',
          40,
          726,
          { width: pageWidth, align: 'center' }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = { generateTicketPDFBuffer, generateQRDataUrl };
