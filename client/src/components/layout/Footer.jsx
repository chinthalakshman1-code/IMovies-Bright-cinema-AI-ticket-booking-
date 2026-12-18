import { Link } from 'react-router-dom';
import Logo from '../common/Logo';

const Footer = () => (
  <footer className="bg-white border-t border-slate-200 mt-16 pb-20 md:pb-0 no-print">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-4">
          <Logo size="lg" />
          <p className="text-sm text-slate-600 leading-relaxed">
            Your premier destination for AI voice-powered movie booking, IMAX &amp; Dolby Atmos
            showtimes, and instant QR digital tickets.
          </p>
        </div>

        <div>
          <h4 className="font-display font-bold text-slate-900 mb-4">Discover</h4>
          <ul className="space-y-2.5 text-sm text-slate-600">
            <li>
              <Link to="/movies?status=now_showing" className="hover:text-[#E11D48] transition">
                Now Showing
              </Link>
            </li>
            <li>
              <Link to="/movies?status=coming_soon" className="hover:text-[#E11D48] transition">
                Coming Soon
              </Link>
            </li>
            <li>
              <Link to="/theatres" className="hover:text-[#E11D48] transition">
                Popular Theatres
              </Link>
            </li>
            <li>
              <Link to="/cities" className="hover:text-[#E11D48] transition">
                Browse Cities
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-bold text-slate-900 mb-4">Account &amp; Help</h4>
          <ul className="space-y-2.5 text-sm text-slate-600">
            <li>
              <Link to="/dashboard/bookings" className="hover:text-[#E11D48] transition">
                My Bookings
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-[#E11D48] transition">
                About IMovies
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-[#E11D48] transition">
                Contact Us
              </Link>
            </li>
            <li>
              <Link to="/admin/login" className="hover:text-[#E11D48] transition">
                Admin Portal
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-bold text-slate-900 mb-4">Legal &amp; Security</h4>
          <ul className="space-y-2.5 text-sm text-slate-600">
            <li>
              <Link to="/privacy-policy" className="hover:text-[#E11D48] transition">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-[#E11D48] transition">
                Terms &amp; Conditions
              </Link>
            </li>
          </ul>
          <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Secured by My QR UPI &amp; 256-bit TLS
          </div>
        </div>
      </div>

      <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <p>© {new Date().getFullYear()} IMovies Entertainment Pvt. Ltd. All rights reserved.</p>
        <p>Built for seamless theatrical experiences across India.</p>
      </div>
    </div>
  </footer>
);

export default Footer;
