import { Outlet, NavLink } from 'react-router-dom';
import { Home, Film, Mic, Ticket, Share2 } from 'lucide-react';
import Navbar from './Navbar';
import Footer from './Footer';
import CityModal from '../common/CityModal';
import ShareMobileModal from '../common/ShareMobileModal';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';

const CustomerLayout = () => {
  const { startListening, setShareModalOpen } = useVoiceAssistant();

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FC] text-[#0F172A]">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CityModal />
      <ShareMobileModal />

      {/* Mobile Bottom App Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-panel border-t border-slate-200 px-2 py-1.5 flex items-center justify-around no-print">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
              isActive ? 'text-[#E11D48]' : 'text-slate-500'
            }`
          }
        >
          <Home className="h-5 w-5" />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/movies"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
              isActive ? 'text-[#E11D48]' : 'text-slate-500'
            }`
          }
        >
          <Film className="h-5 w-5" />
          <span>Movies</span>
        </NavLink>
        <button
          type="button"
          onClick={startListening}
          className="flex flex-col items-center -mt-5 px-3"
        >
          <span className="h-12 w-12 rounded-full btn-primary-glow text-white flex items-center justify-center shadow-lg">
            <Mic className="h-5 w-5" />
          </span>
          <span className="text-[10px] font-bold text-[#E11D48] mt-0.5">Voice</span>
        </button>
        <NavLink
          to="/dashboard/bookings"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
              isActive ? 'text-[#E11D48]' : 'text-slate-500'
            }`
          }
        >
          <Ticket className="h-5 w-5" />
          <span>Tickets</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setShareModalOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold text-slate-500"
        >
          <Share2 className="h-5 w-5" />
          <span>Share</span>
        </button>
      </nav>
    </div>
  );
};

export default CustomerLayout;
