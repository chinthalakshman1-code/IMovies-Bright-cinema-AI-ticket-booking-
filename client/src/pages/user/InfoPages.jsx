import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Film, ShieldCheck, Mail, Phone, MapPin, Send } from 'lucide-react';
import { toast } from 'sonner';

export const AboutUs = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
    <div className="flex items-center gap-3">
      <div className="h-12 w-12 rounded-2xl bg-rose-50 text-[#E11D48] flex items-center justify-center">
        <Film className="h-6 w-6" />
      </div>
      <div>
        <h1 className="text-3xl font-display font-extrabold text-slate-900">About IMovies</h1>
        <p className="text-sm text-slate-500">Next-generation cinema discovery &amp; ticketing</p>
      </div>
    </div>
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 text-sm text-slate-600 leading-relaxed shadow-sm">
      <p>
        IMovies connects film lovers with premier IMAX, Dolby Atmos, 4DX, and boutique theatres
        across major Indian cities. Our AI Voice Assistant and real-time seat reservation engine make
        booking seats fast and effortless.
      </p>
      <p>
        Every confirmed reservation generates a cryptographically signed QR pass and downloadable
        PDF e-ticket for seamless gate entry.
      </p>
    </div>
  </div>
);

export const ContactUs = () => {
  const [form, setForm] = useState({ name: '', email: '', message: '' });

  const handleSubmit = (e) => {
    e.preventDefault();
    toast.success('Thanks for reaching out! Our support team will reply shortly.');
    setForm({ name: '', email: '', message: '' });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 gap-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-display font-extrabold text-slate-900">Contact IMovies</h1>
        <p className="text-sm text-slate-600">
          Need assistance with a booking, refund, or theatre partnership? Write to us anytime.
        </p>
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-sm text-slate-700 shadow-sm">
          <p className="flex items-center gap-3">
            <Mail className="h-4 w-4 text-[#E11D48]" /> support@imovies.app
          </p>
          <p className="flex items-center gap-3">
            <Phone className="h-4 w-4 text-[#E11D48]" /> +91 40 2345 1000
          </p>
          <p className="flex items-center gap-3">
            <MapPin className="h-4 w-4 text-[#E11D48]" /> HITEC City, Hyderabad, Telangana
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm"
      >
        <input
          type="text"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Your Name"
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900"
        />
        <input
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="Email Address"
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900"
        />
        <textarea
          rows={4}
          required
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="How can we help?"
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl btn-primary-glow text-white text-sm font-bold"
        >
          <Send className="h-4 w-4" /> Send Message
        </button>
      </form>
    </div>
  );
};

export const PrivacyPolicy = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
    <h1 className="text-3xl font-display font-extrabold text-slate-900 flex items-center gap-2.5">
      <ShieldCheck className="h-7 w-7 text-[#E11D48]" /> Privacy Policy
    </h1>
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 text-sm text-slate-600 leading-relaxed shadow-sm">
      <p>
        IMovies collects only the personal details required to issue movie tickets, verify your
        identity, and send booking confirmations (name, email, mobile number, and city preference).
      </p>
      <p>
        Passwords are hashed with bcrypt, sessions use HTTP-only cookies, and My QR UPI payments
        never store card or bank credentials on IMovies servers.
      </p>
    </div>
  </div>
);

export const TermsAndConditions = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
    <h1 className="text-3xl font-display font-extrabold text-slate-900">
      Terms &amp; Conditions
    </h1>
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 text-sm text-slate-600 leading-relaxed shadow-sm">
      <p>
        Tickets once confirmed are valid exclusively for the booked movie, theatre, screen, date,
        and showtime. Entry requires a valid scannable QR e-ticket.
      </p>
      <p>
        Cancellations and refunds are governed by the platform cancellation policy configured by the
        theatre administrator. Tickets already scanned and checked in cannot be cancelled.
      </p>
    </div>
  </div>
);

export const NotFound = () => (
  <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 text-center space-y-4">
    <span className="text-6xl font-display font-extrabold text-[#E11D48]">404</span>
    <h1 className="text-2xl font-display font-bold text-slate-900">Page Not Found</h1>
    <p className="text-sm text-slate-500 max-w-md">
      The show or page you are looking for doesn&apos;t exist or may have moved.
    </p>
    <Link
      to="/"
      className="px-5 py-2.5 rounded-xl btn-primary-glow text-white text-sm font-bold"
    >
      Return Home
    </Link>
  </div>
);
