const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const request = require('supertest');
const mongoose = require('mongoose');
const dayjs = require('dayjs');

process.env.NODE_ENV = 'test';
process.env.RAZORPAY_KEY_SECRET = 'test_rzp_secret_12345';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_rzp_webhook_secret_12345';

const app = require('../app');
const connectDB = require('../config/db');
const User = require('../models/User');
const Movie = require('../models/Movie');
const Theatre = require('../models/Theatre');
const Screen = require('../models/Screen');
const Show = require('../models/Show');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const SeatReservation = require('../models/SeatReservation');
const { buildSeatLayout } = require('../utils/seatLayout');

describe('IMovies Full-Stack API Integration Tests', () => {
  let userAgent1;
  let userAgent2;
  let winnerAgent;
  let adminAgent;
  let testMovie;
  let testTheatre;
  let testScreen;
  let testShow;
  let testBooking;

  before(async () => {
    await connectDB();
    await Payment.deleteMany({ $or: [{ orderRef: null }, { orderRef: { $exists: false } }] });
    await Payment.collection.dropIndexes().catch(() => {});
    await Payment.syncIndexes();

    // Ensure clean test fixtures
    await User.deleteMany({ email: { $in: ['testuser1@imovies.test', 'testuser2@imovies.test', 'testadmin@imovies.test'] } });

    const built = buildSeatLayout({ rows: 4, cols: 6, platinumRows: 1, goldRows: 1 });
    testTheatre = await Theatre.findOneAndUpdate(
      { name: 'Test Cinema Arena', city: 'Hyderabad' },
      {
        $set: {
          name: 'Test Cinema Arena',
          address: 'Test Road 1',
          city: 'Hyderabad',
          contactNumber: '0401234567',
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );

    testScreen = await Screen.findOneAndUpdate(
      { theatre: testTheatre._id, name: 'Test Screen 1' },
      {
        $set: {
          theatre: testTheatre._id,
          name: 'Test Screen 1',
          totalSeats: built.totalSeats,
          seatLayout: built.seatLayout,
          seatCategories: {
            Platinum: { price: 400, rows: built.categories.Platinum },
            Gold: { price: 300, rows: built.categories.Gold },
            Silver: { price: 200, rows: built.categories.Silver },
          },
          supportedFormats: ['2D', 'IMAX'],
        },
      },
      { upsert: true, new: true }
    );

    testMovie = await Movie.findOneAndUpdate(
      { slug: 'test-cinema-epic' },
      {
        $set: {
          title: 'Test Cinema Epic',
          slug: 'test-cinema-epic',
          description: 'Automated test movie description.',
          poster: 'https://example.com/poster.jpg',
          backdrop: 'https://example.com/backdrop.jpg',
          genre: ['Action'],
          language: ['English'],
          duration: 120,
          releaseDate: new Date(),
          director: 'Test Director',
          rating: 8.8,
          status: 'now_showing',
        },
      },
      { upsert: true, new: true }
    );

    const tomorrow = dayjs().add(2, 'day').startOf('day').toDate();
    const tomorrowStr = dayjs().add(2, 'day').format('YYYY-MM-DD');

    await Show.deleteMany({ theatre: testTheatre._id, screen: testScreen._id, showDate: tomorrow });
    testShow = await Show.create({
      movie: testMovie._id,
      theatre: testTheatre._id,
      screen: testScreen._id,
      showDate: tomorrow,
      startTime: '19:00',
      endTime: '21:20',
      showDateTime: new Date(`${tomorrowStr}T19:00:00`),
      language: 'English',
      format: 'IMAX',
      seatPricing: { Platinum: 400, Gold: 300, Silver: 200 },
      status: 'scheduled',
    });

    await User.create({
      name: 'Test Admin',
      email: 'testadmin@imovies.test',
      phone: '9111111111',
      password: 'Password@123',
      role: 'admin',
    });

    userAgent1 = request.agent(app);
    userAgent2 = request.agent(app);
    adminAgent = request.agent(app);
  });

  after(async () => {
    if (testShow) {
      await Payment.deleteMany({ booking: testBooking?._id });
      await Booking.deleteMany({ show: testShow._id });
      await SeatReservation.deleteMany({ show: testShow._id });
      await Show.deleteOne({ _id: testShow._id });
    }
    if (testScreen) await Screen.deleteOne({ _id: testScreen._id });
    if (testTheatre) await Theatre.deleteOne({ _id: testTheatre._id });
    if (testMovie) await Movie.deleteOne({ _id: testMovie._id });
    await User.deleteMany({ email: { $in: ['testuser1@imovies.test', 'testuser2@imovies.test', 'testadmin@imovies.test'] } });
    await mongoose.connection.close();
  });

  it('GET /api/health returns healthy DB status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'connected');
  });

  it('registers users, prevents duplicate emails, and enforces admin RBAC', async () => {
    const r1 = await userAgent1.post('/api/auth/register').send({
      name: 'Test Customer One',
      email: 'testuser1@imovies.test',
      phone: '9888888881',
      password: 'Password@123',
      confirmPassword: 'Password@123',
      termsAccepted: true,
    });
    assert.equal(r1.status, 201);
    assert.equal(r1.body.user.role, 'user');

    // Duplicate email rejected
    const dup = await request(app).post('/api/auth/register').send({
      name: 'Duplicate',
      email: 'testuser1@imovies.test',
      phone: '9888888882',
      password: 'Password@123',
      confirmPassword: 'Password@123',
      termsAccepted: true,
    });
    assert.equal(dup.status, 409);

    // Second user registers
    const r2 = await userAgent2.post('/api/auth/register').send({
      name: 'Test Customer Two',
      email: 'testuser2@imovies.test',
      phone: '9888888883',
      password: 'Password@123',
      confirmPassword: 'Password@123',
      termsAccepted: true,
    });
    assert.equal(r2.status, 201);

    // Regular user cannot access admin dashboard
    const forbidden = await userAgent1.get('/api/admin/dashboard');
    assert.equal(forbidden.status, 403);

    // Admin logs in
    const adminLogin = await adminAgent.post('/api/auth/login').send({
      email: 'testadmin@imovies.test',
      password: 'Password@123',
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.user.role, 'admin');
  });

  it('prevents double booking when two users race to lock the same seat', async () => {
    const [res1, res2] = await Promise.all([
      userAgent1.post('/api/reservations').send({ showId: String(testShow._id), seats: ['A1', 'A2'] }),
      userAgent2.post('/api/reservations').send({ showId: String(testShow._id), seats: ['A1'] }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    const winnerRes = res1.status === 201 ? res1 : res2;
    winnerAgent = res1.status === 201 ? userAgent1 : userAgent2;

    // Create pending booking on backend (server computes authoritative price)
    const bookingRes = await winnerAgent.post('/api/bookings').send({
      reservationId: winnerRes.body.reservation._id,
    });
    assert.equal(bookingRes.status, 201);
    testBooking = bookingRes.body.booking;
    assert.ok(testBooking.totalAmount > 0);
  });

  it('creates My QR UPI session, submits UTR, approves via admin, generates PDF, and verifies QR check-in', async () => {
    const qrRes = await winnerAgent.post('/api/payments/create-qr').send({
      bookingId: String(testBooking._id),
    });
    assert.equal(qrRes.status, 200);
    assert.ok(qrRes.body.qrSession.generatedQrDataUrl.startsWith('data:image/png;base64,'));
    assert.ok(qrRes.body.qrSession.upiDeepLink.startsWith('upi://pay?'));

    const orderRef = qrRes.body.qrSession.orderRef;
    const utr = `TESTUTR${Date.now()}`;

    // Non-admin cannot approve payment
    const unauthApprove = await winnerAgent.post(
      `/api/admin/payments/${qrRes.body.payment._id}/approve`
    );
    assert.equal(unauthApprove.status, 403);

    // Customer submits UTR
    const submitRes = await winnerAgent.post('/api/payments/submit-utr').send({
      bookingId: String(testBooking._id),
      orderRef,
      utrNumber: utr,
      payerUpiId: 'customer@okaxis',
    });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.body.payment.paymentStatus, 'pending_verification');

    // Admin approves payment and confirms ticket
    const approveRes = await adminAgent.post(
      `/api/admin/payments/${qrRes.body.payment._id}/approve`
    );
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.booking.bookingStatus, 'confirmed');
    const qrToken = approveRes.body.booking.qrVerificationToken;
    assert.ok(qrToken.startsWith('IMV.'));

    // Idempotent second approval returns confirmed
    const dupApprove = await adminAgent.post(
      `/api/admin/payments/${qrRes.body.payment._id}/approve`
    );
    assert.equal(dupApprove.status, 200);

    // PDF ticket downloads cleanly
    const pdfRes = await winnerAgent.get(`/api/bookings/${testBooking._id}/ticket`);
    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);

    // Admin verifies QR ticket & checks in
    const check1 = await adminAgent.post('/api/admin/verify-ticket').send({
      code: qrToken,
      markCheckedIn: true,
    });
    assert.equal(check1.status, 200);
    assert.equal(check1.body.status, 'checked_in');

    // Second scan reports already_checked_in
    const check2 = await adminAgent.post('/api/admin/verify-ticket').send({
      code: qrToken,
      markCheckedIn: true,
    });
    assert.equal(check2.status, 200);
    assert.equal(check2.body.status, 'already_checked_in');

    // Checked-in ticket cannot be cancelled
    const cancelCheckedIn = await winnerAgent.post(`/api/bookings/${testBooking._id}/cancel`);
    assert.equal(cancelCheckedIn.status, 400);

    // Invalid QR rejected
    const invalidQR = await adminAgent.post('/api/admin/verify-ticket').send({
      code: 'IMV.FAKE-ID.000000',
    });
    assert.equal(invalidQR.body.status, 'invalid');
  });
});
