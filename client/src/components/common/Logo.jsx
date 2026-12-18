import { Link } from 'react-router-dom';

const Logo = ({ to = '/', size = 'md', lightText = false }) => {
  const badgeSize = size === 'lg' ? 'h-10 w-10 text-xl' : 'h-8 w-8 text-base';
  const textSize = size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <span
        className={`${badgeSize} rounded-xl bg-gradient-to-br from-[#E11D48] via-[#F43F5E] to-[#4F46E5] text-white font-display font-extrabold flex items-center justify-center shadow-lg shadow-rose-500/25 group-hover:scale-105 transition-transform`}
      >
        I
      </span>
      <span
        className={`${textSize} font-display font-extrabold tracking-tight ${
          lightText ? 'text-white' : 'text-slate-900'
        }`}
      >
        IMovies
      </span>
    </Link>
  );
};

export default Logo;
