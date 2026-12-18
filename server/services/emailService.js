const { getTransporter, isMailerConfigured } = require('../config/mailer');
const env = require('../config/env');
const dayjs = require('dayjs');

const wrapEmailLayout = (title, bodyHtml) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#09090F;color:#FFFFFF;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#09090F;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#141420;border:1px solid #26263A;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#1C1C2A 0%,#141420 100%);padding:24px 28px;border-bottom:2px solid #E50935;">
              <span style="display:inline-block;background:#E50935;color:#FFFFFF;font-weight:800;font-size:18px;padding:6px 12px;border-radius:8px;margin-right:10px;">I</span>
              <span style="color:#FFFFFF;font-weight:800;font-size:22px;vertical-align:middle;">IMovies</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#0F0F18;padding:18px 28px;color:#A1A1AA;font-size:12px;text-align:center;border-top:1px solid #26263A;">
              © ${new Date().getFullYear()} IMovies Cinemas &amp; Ticketing. All rights reserved.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const sendEmail = async ({ to, subject, html, attachments = [] }) => {
  if (!isMailerConfigured) {
    if (env.nodeEnv !== 'test') {
      console.info(`[Mailer skipped - SMTP credentials not configured] To: ${to} | Subject: ${subject}`);
    }
    return { sent: false, reason: 'SMTP not configured' };
  }

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: env.emailFrom,
      to,
      subject,
      html,
      attachments,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error(`Failed to send email to ${to}:`, err.message);
    return { sent: false, reason: err.message };
  }
};

const sendRegistrationEmail = async (user) => {
  const html = wrapEmailLayout(
    'Welcome to IMovies',
    `
      <h2 style="margin:0 0 12px;color:#FFFFFF;">Welcome to IMovies, ${user.name}!</h2>
      <p style="color:#A1A1AA;line-height:1.6;">Your account has been created successfully. Explore the latest blockbusters, lock your favourite seats in real time, and enjoy seamless digital tickets.</p>
      <div style="margin:24px 0;">
        <a href="${env.clientUrl}/movies" style="display:inline-block;background:#E50935;color:#FFFFFF;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;">Browse Movies Now</a>
      </div>
      <p style="color:#71717A;font-size:12px;">Preferred City: ${user.city || 'Hyderabad'}</p>
    `
  );

  return sendEmail({
    to: user.email,
    subject: 'Welcome to IMovies — Your Cinema Pass Awaits',
    html,
  });
};

const sendPasswordResetEmail = async (user, resetUrl) => {
  const html = wrapEmailLayout(
    'Password Reset Request',
    `
      <h2 style="margin:0 0 12px;color:#FFFFFF;">Reset Your IMovies Password</h2>
      <p style="color:#A1A1AA;line-height:1.6;">Hi ${user.name}, we received a request to reset your password. This link is valid for 15 minutes.</p>
      <div style="margin:24px 0;">
        <a href="${resetUrl}" style="display:inline-block;background:#E50935;color:#FFFFFF;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;">Reset Password</a>
      </div>
      <p style="color:#71717A;font-size:12px;">If you did not request this, you can safely ignore this email.</p>
    `
  );

  return sendEmail({
    to: user.email,
    subject: 'IMovies Password Reset Link (Valid 15 mins)',
    html,
  });
};

const sendBookingConfirmationEmail = async ({ user, booking, payment, pdfBuffer }) => {
  const seatsList = booking.seats.map((s) => s.seatNumber).join(', ');
  const showDateStr = dayjs(booking.show?.showDate).format('ddd, DD MMM YYYY');

  const html = wrapEmailLayout(
    'Booking Confirmed',
    `
      <h2 style="margin:0 0 8px;color:#22C55E;">Booking Confirmed!</h2>
      <p style="color:#A1A1AA;margin:0 0 20px;">Hi ${user.name}, your tickets for <strong style="color:#FFFFFF;">${booking.movie?.title}</strong> are confirmed.</p>
      <div style="background:#1C1C2A;border-radius:12px;padding:18px;margin-bottom:20px;">
        <p style="margin:4px 0;color:#A1A1AA;">Booking ID: <strong style="color:#FFFFFF;">${booking.bookingId}</strong></p>
        <p style="margin:4px 0;color:#A1A1AA;">Theatre: <strong style="color:#FFFFFF;">${booking.theatre?.name} (${booking.screen?.name})</strong></p>
        <p style="margin:4px 0;color:#A1A1AA;">Date & Time: <strong style="color:#FFFFFF;">${showDateStr} at ${booking.show?.startTime}</strong></p>
        <p style="margin:4px 0;color:#A1A1AA;">Seats: <strong style="color:#FF4757;">${seatsList}</strong></p>
        <p style="margin:4px 0;color:#A1A1AA;">Amount Paid: <strong style="color:#22C55E;">₹${booking.totalAmount}</strong></p>
        <p style="margin:4px 0;color:#A1A1AA;">Transaction / UTR ID: <strong style="color:#FFFFFF;">${payment?.utrNumber || payment?.orderRef || 'Verified'}</strong></p>
      </div>
      <p style="color:#A1A1AA;font-size:13px;">Your PDF e-ticket with QR code is attached to this email.</p>
    `
  );

  const attachments = pdfBuffer
    ? [
        {
          filename: `IMovies-Ticket-${booking.bookingId}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ]
    : [];

  return sendEmail({
    to: user.email,
    subject: `Ticket Confirmed: ${booking.movie?.title} (${booking.bookingId})`,
    html,
    attachments,
  });
};

const sendCancellationEmail = async ({ user, booking, refundAmount }) => {
  const html = wrapEmailLayout(
    'Booking Cancelled & Refund Update',
    `
      <h2 style="margin:0 0 12px;color:#F59E0B;">Booking Cancelled</h2>
      <p style="color:#A1A1AA;line-height:1.6;">Hi ${user.name}, your booking <strong style="color:#FFFFFF;">${booking.bookingId}</strong> for <strong style="color:#FFFFFF;">${booking.movie?.title}</strong> has been cancelled.</p>
      <div style="background:#1C1C2A;border-radius:12px;padding:16px;margin:16px 0;">
        <p style="margin:4px 0;color:#A1A1AA;">Original Amount: <strong style="color:#FFFFFF;">₹${booking.totalAmount}</strong></p>
        <p style="margin:4px 0;color:#A1A1AA;">Refund Amount: <strong style="color:#22C55E;">₹${refundAmount}</strong></p>
      </div>
      <p style="color:#71717A;font-size:12px;">Eligible refunds are processed to your original payment method within 5–7 business days.</p>
    `
  );

  return sendEmail({
    to: user.email,
    subject: `Booking Cancelled: ${booking.bookingId}`,
    html,
  });
};

module.exports = {
  sendEmail,
  sendRegistrationEmail,
  sendPasswordResetEmail,
  sendBookingConfirmationEmail,
  sendCancellationEmail,
};
