import { Link } from 'react-router-dom';
import { Star, Clock, Calendar, Ticket, Eye } from 'lucide-react';
import { formatDuration, formatDate } from '../../utils/formatters';

const MovieCard = ({ movie }) => {
  const isComingSoon = movie.status === 'coming_soon';

  return (
    <div className="group cinema-card rounded-2xl overflow-hidden flex flex-col">
      <Link
        to={`/movies/${movie.slug || movie._id}`}
        className="relative aspect-[2/3] overflow-hidden poster-shine bg-slate-200"
      >
        <img
          src={movie.poster}
          alt={movie.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent opacity-90" />

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="px-2.5 py-0.5 rounded-lg bg-white/90 backdrop-blur-md text-[11px] font-extrabold text-slate-900 shadow-sm">
            {movie.certification || 'UA'}
          </span>
          {isComingSoon && (
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-extrabold shadow-sm">
              Coming Soon
            </span>
          )}
        </div>

        {movie.rating > 0 && (
          <div className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/95 backdrop-blur-md shadow-md">
            <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
            <span className="text-xs font-extrabold text-slate-900">{movie.rating.toFixed(1)}</span>
          </div>
        )}

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-white font-semibold">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/55 backdrop-blur">
            <Clock className="h-3 w-3 text-rose-400" />
            {formatDuration(movie.duration)}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/55 backdrop-blur">
            <Calendar className="h-3 w-3 text-slate-200" />
            {formatDate(movie.releaseDate, 'DD MMM')}
          </span>
        </div>
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3 bg-white">
        <div>
          <Link to={`/movies/${movie.slug || movie._id}`}>
            <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-[#E11D48] transition line-clamp-1">
              {movie.title}
            </h3>
          </Link>
          <p className="text-xs text-slate-500 mt-1 line-clamp-1 font-medium">
            {(movie.genre || []).join(' • ')}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
            {(movie.language || []).join(', ')}
          </p>
        </div>

        <div className="flex items-center gap-2 pt-1">
          {!isComingSoon ? (
            <Link
              to={`/movies/${movie.slug || movie._id}/shows`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl btn-primary-glow text-white text-xs font-bold"
            >
              <Ticket className="h-3.5 w-3.5" />
              Book Tickets
            </Link>
          ) : (
            <Link
              to={`/movies/${movie.slug || movie._id}`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
            >
              View Details
            </Link>
          )}
          <Link
            to={`/movies/${movie.slug || movie._id}`}
            title="View Details"
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-slate-700 hover:text-[#E11D48] transition"
          >
            <Eye className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default MovieCard;
