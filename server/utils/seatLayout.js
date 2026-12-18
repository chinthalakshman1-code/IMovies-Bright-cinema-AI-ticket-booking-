const buildSeatLayout = ({
  rows = 6,
  cols = 10,
  aisleAfterCols = [5],
  platinumRows = 1,
  goldRows = 2,
  blockedSeats = [],
} = {}) => {
  const blockedSet = new Set(blockedSeats);
  const rowConfigs = [];
  const categories = {
    Platinum: [],
    Gold: [],
    Silver: [],
  };

  for (let r = 0; r < rows; r++) {
    const rowLabel = String.fromCharCode(65 + r);
    let category = 'Silver';
    if (r < platinumRows) {
      category = 'Platinum';
    } else if (r < platinumRows + goldRows) {
      category = 'Gold';
    }
    categories[category].push(rowLabel);

    const seats = [];
    for (let c = 1; c <= cols; c++) {
      const seatNumber = `${rowLabel}${c}`;
      seats.push({
        seatNumber,
        row: rowLabel,
        col: c,
        category,
        isBlocked: blockedSet.has(seatNumber),
      });
    }

    rowConfigs.push({
      rowLabel,
      category,
      seats,
    });
  }

  const totalSeats = rowConfigs.reduce(
    (sum, row) => sum + row.seats.filter((s) => !s.isBlocked).length,
    0
  );

  return {
    totalSeats,
    seatLayout: {
      rows,
      cols,
      aisleAfterCols,
      rowConfigs,
    },
    categories,
  };
};

module.exports = { buildSeatLayout };
