import { Armchair } from 'lucide-react';

const SeatMap = ({ rows = [], aisleAfterCols = [], selectedSeats = [], onToggleSeat }) => {
  const aisleSet = new Set(aisleAfterCols);

  const getSeatClasses = (seat, isSelected) => {
    if (seat.status === 'blocked') {
      return 'invisible pointer-events-none';
    }
    if (seat.status === 'booked') {
      return 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed';
    }
    if (seat.status === 'locked' && !seat.lockedByMe) {
      return 'bg-amber-100 border-amber-400 text-amber-700 cursor-not-allowed';
    }
    if (isSelected) {
      return 'bg-gradient-to-br from-[#E11D48] to-[#F43F5E] border-rose-700 text-white shadow-lg shadow-rose-500/35 scale-110 -translate-y-0.5';
    }
    return 'bg-emerald-50 border-emerald-500 text-emerald-700 hover:bg-emerald-500 hover:text-white hover:scale-105 cursor-pointer';
  };

  let lastCategory = null;

  return (
    <div className="w-full overflow-x-auto pb-4">
      <div className="min-w-[600px] flex flex-col items-center">
        {/* Curved Bright Screen */}
        <div className="w-4/5 max-w-xl mb-11 text-center relative">
          <div className="h-3.5 rounded-t-[100%] neon-screen-glow opacity-95" />
          <div className="h-7 w-full bg-gradient-to-b from-rose-200/60 to-transparent blur-sm -mt-1 pointer-events-none" />
          <p className="-mt-2 text-[11px] tracking-[0.4em] uppercase text-slate-500 font-bold">
            All Eyes This Way • Cinema Screen
          </p>
        </div>

        {/* Rows */}
        <div className="space-y-2.5">
          {rows.map((row) => {
            const showCategoryHeader = row.category !== lastCategory;
            lastCategory = row.category;

            return (
              <div key={row.rowLabel} className="space-y-2">
                {showCategoryHeader && (
                  <div className="flex items-center justify-center gap-3 pt-3 pb-1">
                    <span className="h-px w-20 bg-slate-200" />
                    <span className="px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      {row.category} • ₹{row.price}
                    </span>
                    <span className="h-px w-20 bg-slate-200" />
                  </div>
                )}

                <div className="flex items-center justify-center gap-2">
                  <span className="w-6 text-xs font-extrabold text-slate-500 text-right mr-2">
                    {row.rowLabel}
                  </span>

                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {row.seats.map((seat) => {
                      const isSelected = selectedSeats.includes(seat.seatNumber);
                      const disabled =
                        seat.status === 'blocked' ||
                        seat.status === 'booked' ||
                        (seat.status === 'locked' && !seat.lockedByMe);

                      return (
                        <div key={seat.seatNumber} className="flex items-center">
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => onToggleSeat(seat)}
                            title={`${seat.seatNumber} • ${seat.category} • ₹${seat.price} (${seat.status})`}
                            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center transition-all duration-200 ${getSeatClasses(
                              seat,
                              isSelected
                            )}`}
                          >
                            <Armchair className="h-3.5 w-3.5 hidden sm:block" />
                            <span className="leading-none">{seat.col}</span>
                          </button>
                          {aisleSet.has(seat.col) && <div className="w-5 sm:w-8" />}
                        </div>
                      );
                    })}
                  </div>

                  <span className="w-6 text-xs font-extrabold text-slate-500 text-left ml-2">
                    {row.rowLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 px-6 py-3.5 rounded-2xl">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-md bg-emerald-50 border border-emerald-500" />
            <span>Available</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-md bg-gradient-to-br from-[#E11D48] to-[#F43F5E]" />
            <span>Selected</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-md bg-slate-200 border border-slate-300" />
            <span>Booked</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-md bg-amber-100 border border-amber-400" />
            <span>Temporarily Locked</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SeatMap;
