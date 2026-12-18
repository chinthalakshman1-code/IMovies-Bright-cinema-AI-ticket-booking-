export const MovieCardSkeleton = () => (
  <div className="bg-white rounded-2xl overflow-hidden border border-slate-200 animate-pulse shadow-sm">
    <div className="aspect-[2/3] bg-slate-200" />
    <div className="p-4 space-y-3">
      <div className="h-5 bg-slate-200 rounded w-3/4" />
      <div className="h-3.5 bg-slate-100 rounded w-1/2" />
      <div className="h-9 bg-slate-200 rounded-xl w-full mt-2" />
    </div>
  </div>
);

export const SectionSkeleton = ({ count = 4 }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
    {Array.from({ length: count }).map((_, idx) => (
      <MovieCardSkeleton key={idx} />
    ))}
  </div>
);

export const PageLoader = ({ label = 'Loading IMovies...' }) => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
    <div className="h-10 w-10 rounded-full border-3 border-[#E11D48] border-t-transparent animate-spin" />
    <p className="text-sm font-medium text-slate-600">{label}</p>
  </div>
);
