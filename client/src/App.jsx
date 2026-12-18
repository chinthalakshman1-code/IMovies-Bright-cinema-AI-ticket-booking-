import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { CityProvider } from './context/CityContext';
import { VoiceAssistantProvider } from './context/VoiceAssistantContext';
import { ProtectedRoute, AdminRoute } from './routes/ProtectedRoute';
import VoiceAssistant from './components/common/VoiceAssistant';

import CustomerLayout from './components/layout/CustomerLayout';
import AdminLayout from './components/admin/AdminLayout';

import Home from './pages/user/Home';
import Movies from './pages/user/Movies';
import MovieDetails from './pages/user/MovieDetails';
import Cities from './pages/user/Cities';
import Theatres from './pages/user/Theatres';
import ShowSelection from './pages/user/ShowSelection';
import SeatSelection from './pages/user/SeatSelection';
import BookingSummary from './pages/user/BookingSummary';
import Payment from './pages/user/Payment';
import BookingConfirmation from './pages/user/BookingConfirmation';
import MyBookings from './pages/user/MyBookings';
import BookingDetails from './pages/user/BookingDetails';
import Login from './pages/user/Login';
import Register from './pages/user/Register';
import ForgotPassword from './pages/user/ForgotPassword';
import ResetPassword from './pages/user/ResetPassword';
import Profile from './pages/user/Profile';
import AccountSettings from './pages/user/AccountSettings';
import {
  AboutUs,
  ContactUs,
  PrivacyPolicy,
  TermsAndConditions,
  NotFound,
} from './pages/user/InfoPages';

import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';
import ManageMovies from './pages/admin/ManageMovies';
import ManageTheatres from './pages/admin/ManageTheatres';
import ManageShows from './pages/admin/ManageShows';
import ManageBookings from './pages/admin/ManageBookings';
import ManageUsers from './pages/admin/ManageUsers';
import ManagePayments from './pages/admin/ManagePayments';
import ManageCoupons from './pages/admin/ManageCoupons';
import VerifyTicket from './pages/admin/VerifyTicket';
import AdminReports from './pages/admin/AdminReports';
import AdminSettings from './pages/admin/AdminSettings';

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <CityProvider>
        <VoiceAssistantProvider>
          <Toaster
            theme="light"
            position="top-right"
            richColors
            toastOptions={{
              style: { background: '#FFFFFF', border: '1px solid #E2E8F0', color: '#0F172A' },
            }}
          />
          <VoiceAssistant />
          <Routes>
          {/* Customer Routes */}
          <Route element={<CustomerLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/movies" element={<Movies />} />
            <Route path="/movies/:id" element={<MovieDetails />} />
            <Route path="/movies/:id/shows" element={<ShowSelection />} />
            <Route path="/cities" element={<Cities />} />
            <Route path="/theatres" element={<Theatres />} />
            <Route path="/shows/:showId/seats" element={<SeatSelection />} />

            <Route
              path="/booking/summary/:reservationId"
              element={
                <ProtectedRoute>
                  <BookingSummary />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payment/:bookingId"
              element={
                <ProtectedRoute>
                  <Payment />
                </ProtectedRoute>
              }
            />
            <Route
              path="/booking/confirmation/:bookingId"
              element={
                <ProtectedRoute>
                  <BookingConfirmation />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/bookings"
              element={
                <ProtectedRoute>
                  <MyBookings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/bookings/:id"
              element={
                <ProtectedRoute>
                  <BookingDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tickets/:bookingId"
              element={
                <ProtectedRoute>
                  <BookingConfirmation />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/settings"
              element={
                <ProtectedRoute>
                  <AccountSettings />
                </ProtectedRoute>
              }
            />

            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password/:token" element={<ResetPassword />} />

            <Route path="/about" element={<AboutUs />} />
            <Route path="/contact" element={<ContactUs />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsAndConditions />} />
          </Route>

          {/* Admin Routes */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminLayout />
              </AdminRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="movies" element={<ManageMovies />} />
            <Route path="theatres" element={<ManageTheatres />} />
            <Route path="shows" element={<ManageShows />} />
            <Route path="bookings" element={<ManageBookings />} />
            <Route path="users" element={<ManageUsers />} />
            <Route path="payments" element={<ManagePayments />} />
            <Route path="coupons" element={<ManageCoupons />} />
            <Route path="verify-ticket" element={<VerifyTicket />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>

          <Route element={<CustomerLayout />}>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        </VoiceAssistantProvider>
      </CityProvider>
    </AuthProvider>
  </BrowserRouter>
);

export default App;
