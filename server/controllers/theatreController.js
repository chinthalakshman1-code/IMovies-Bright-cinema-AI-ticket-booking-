const Theatre = require('../models/Theatre');
const Screen = require('../models/Screen');
const Show = require('../models/Show');
const City = require('../models/City');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { buildSeatLayout } = require('../utils/seatLayout');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getCities = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const filter = req.query.includeInactive === 'true' ? {} : { isActive: true };
  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: regex }, { state: regex }];
  }
  const cities = await City.find(filter).sort({ isPopular: -1, name: 1 });
  res.json({ success: true, cities });
});

const createCity = asyncHandler(async (req, res) => {
  const city = await City.create(req.body);
  res.status(201).json({ success: true, message: 'City added', city });
});

const updateCity = asyncHandler(async (req, res) => {
  const city = await City.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!city) throw new AppError('City not found', 404);
  res.json({ success: true, message: 'City updated', city });
});

const deleteCity = asyncHandler(async (req, res) => {
  const city = await City.findByIdAndDelete(req.params.id);
  if (!city) throw new AppError('City not found', 404);
  res.json({ success: true, message: 'City deleted' });
});

const getTheatres = asyncHandler(async (req, res) => {
  const { city, movieId, search, includeInactive } = req.query;
  const filter = {};

  if (includeInactive !== 'true') {
    filter.isActive = true;
  }

  if (city && city !== 'All') {
    filter.city = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { address: regex }, { city: regex }];
  }

  if (movieId) {
    const now = new Date();
    const shows = await Show.find({
      movie: movieId,
      status: 'scheduled',
      showDateTime: { $gte: now },
    }).distinct('theatre');
    filter._id = { $in: shows };
  }

  const theatres = await Theatre.find(filter)
    .populate('screens', 'name totalSeats supportedFormats seatCategories isActive')
    .sort({ rating: -1, name: 1 });

  res.json({ success: true, theatres });
});

const getTheatreById = asyncHandler(async (req, res) => {
  const theatre = await Theatre.findById(req.params.id).populate('screens');
  if (!theatre) {
    throw new AppError('Theatre not found', 404);
  }
  res.json({ success: true, theatre });
});

const createTheatre = asyncHandler(async (req, res) => {
  const theatre = await Theatre.create(req.body);
  // Ensure city exists in City collection
  await City.updateOne(
    { name: new RegExp(`^${theatre.city}$`, 'i') },
    { $setOnInsert: { name: theatre.city, isPopular: true, isActive: true } },
    { upsert: true }
  );

  res.status(201).json({
    success: true,
    message: 'Theatre created successfully',
    theatre,
  });
});

const updateTheatre = asyncHandler(async (req, res) => {
  const theatre = await Theatre.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!theatre) {
    throw new AppError('Theatre not found', 404);
  }
  res.json({
    success: true,
    message: 'Theatre updated successfully',
    theatre,
  });
});

const deleteTheatre = asyncHandler(async (req, res) => {
  const theatre = await Theatre.findById(req.params.id);
  if (!theatre) {
    throw new AppError('Theatre not found', 404);
  }
  await Screen.deleteMany({ theatre: theatre._id });
  await theatre.deleteOne();
  res.json({
    success: true,
    message: 'Theatre and its screens deleted',
  });
});

const createScreen = asyncHandler(async (req, res) => {
  const theatre = await Theatre.findById(req.params.theatreId);
  if (!theatre) {
    throw new AppError('Theatre not found', 404);
  }

  const {
    name,
    rows = 6,
    cols = 10,
    aisleAfterCols = [5],
    platinumRows = 1,
    goldRows = 2,
    blockedSeats = [],
    prices = { Platinum: 350, Gold: 250, Silver: 180 },
    supportedFormats = ['2D'],
    customRowConfigs = null,
  } = req.body;

  let seatLayout;
  let totalSeats;
  let categories;

  if (Array.isArray(customRowConfigs) && customRowConfigs.length > 0) {
    categories = { Platinum: [], Gold: [], Silver: [] };
    totalSeats = 0;
    for (const r of customRowConfigs) {
      categories[r.category]?.push(r.rowLabel);
      totalSeats += (r.seats || []).filter((s) => !s.isBlocked).length;
    }
    seatLayout = {
      rows: customRowConfigs.length,
      cols: cols || (customRowConfigs[0]?.seats?.length || 10),
      aisleAfterCols,
      rowConfigs: customRowConfigs,
    };
  } else {
    const built = buildSeatLayout({
      rows: Number(rows),
      cols: Number(cols),
      aisleAfterCols,
      platinumRows: Number(platinumRows),
      goldRows: Number(goldRows),
      blockedSeats,
    });
    seatLayout = built.seatLayout;
    totalSeats = built.totalSeats;
    categories = built.categories;
  }

  const screen = await Screen.create({
    theatre: theatre._id,
    name,
    totalSeats,
    seatLayout,
    seatCategories: {
      Platinum: { price: prices.Platinum || 350, rows: categories.Platinum },
      Gold: { price: prices.Gold || 250, rows: categories.Gold },
      Silver: { price: prices.Silver || 180, rows: categories.Silver },
    },
    supportedFormats,
  });

  theatre.screens.push(screen._id);
  await theatre.save();

  res.status(201).json({
    success: true,
    message: 'Screen created successfully',
    screen,
  });
});

const updateScreen = asyncHandler(async (req, res) => {
  const screen = await Screen.findById(req.params.screenId);
  if (!screen) {
    throw new AppError('Screen not found', 404);
  }

  const {
    name,
    rows,
    cols,
    aisleAfterCols,
    platinumRows,
    goldRows,
    blockedSeats,
    prices,
    supportedFormats,
    isActive,
    customRowConfigs,
  } = req.body;

  if (name) screen.name = name;
  if (typeof isActive === 'boolean') screen.isActive = isActive;
  if (supportedFormats) screen.supportedFormats = supportedFormats;

  if (Array.isArray(customRowConfigs) && customRowConfigs.length > 0) {
    const categories = { Platinum: [], Gold: [], Silver: [] };
    let totalSeats = 0;
    for (const r of customRowConfigs) {
      categories[r.category]?.push(r.rowLabel);
      totalSeats += (r.seats || []).filter((s) => !s.isBlocked).length;
    }
    screen.totalSeats = totalSeats;
    screen.seatLayout = {
      rows: customRowConfigs.length,
      cols: cols || (customRowConfigs[0]?.seats?.length || screen.seatLayout.cols),
      aisleAfterCols: aisleAfterCols ?? screen.seatLayout.aisleAfterCols,
      rowConfigs: customRowConfigs,
    };
    screen.seatCategories = {
      Platinum: {
        price: prices?.Platinum ?? screen.seatCategories.Platinum.price,
        rows: categories.Platinum,
      },
      Gold: {
        price: prices?.Gold ?? screen.seatCategories.Gold.price,
        rows: categories.Gold,
      },
      Silver: {
        price: prices?.Silver ?? screen.seatCategories.Silver.price,
        rows: categories.Silver,
      },
    };
  } else if (rows && cols) {
    const built = buildSeatLayout({
      rows: Number(rows),
      cols: Number(cols),
      aisleAfterCols: aisleAfterCols ?? screen.seatLayout.aisleAfterCols,
      platinumRows: Number(platinumRows ?? 1),
      goldRows: Number(goldRows ?? 2),
      blockedSeats: blockedSeats || [],
    });
    screen.totalSeats = built.totalSeats;
    screen.seatLayout = built.seatLayout;
    screen.seatCategories = {
      Platinum: {
        price: prices?.Platinum ?? screen.seatCategories.Platinum.price,
        rows: built.categories.Platinum,
      },
      Gold: {
        price: prices?.Gold ?? screen.seatCategories.Gold.price,
        rows: built.categories.Gold,
      },
      Silver: {
        price: prices?.Silver ?? screen.seatCategories.Silver.price,
        rows: built.categories.Silver,
      },
    };
  } else if (prices) {
    if (prices.Platinum) screen.seatCategories.Platinum.price = prices.Platinum;
    if (prices.Gold) screen.seatCategories.Gold.price = prices.Gold;
    if (prices.Silver) screen.seatCategories.Silver.price = prices.Silver;
  }

  await screen.save();
  res.json({ success: true, message: 'Screen updated successfully', screen });
});

const deleteScreen = asyncHandler(async (req, res) => {
  const screen = await Screen.findById(req.params.screenId);
  if (!screen) throw new AppError('Screen not found', 404);
  await Theatre.findByIdAndUpdate(screen.theatre, { $pull: { screens: screen._id } });
  await screen.deleteOne();
  res.json({ success: true, message: 'Screen deleted successfully' });
});

module.exports = {
  getCities,
  createCity,
  updateCity,
  deleteCity,
  getTheatres,
  getTheatreById,
  createTheatre,
  updateTheatre,
  deleteTheatre,
  createScreen,
  updateScreen,
  deleteScreen,
};
