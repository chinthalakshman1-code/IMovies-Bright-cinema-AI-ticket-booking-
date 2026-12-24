const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Notification = require('../models/Notification');
const env = require('../config/env');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const {
  signAccessToken,
  signRefreshToken,
  hashToken,
  setAuthCookies,
  clearAuthCookies,
  createPasswordResetToken,
} = require('../utils/tokens');
const { sendRegistrationEmail, sendPasswordResetEmail } = require('../services/emailService');

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  profileImage: user.profileImage,
  city: user.city,
  savedMovies: user.savedMovies,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password, city } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    phone,
    password,
    city: city || 'Hyderabad',
    role: 'user',
  });

  const accessToken = signAccessToken(user._id, user.role);
  const refreshToken = signRefreshToken(user._id, user.role);
  user.refreshTokenHash = hashToken(refreshToken);
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, accessToken, refreshToken, false);

  await Notification.create({
    user: user._id,
    title: 'Welcome to IMovies!',
    message: 'Your account is ready. Book your first movie ticket seamlessly.',
    type: 'account',
  });

  sendRegistrationEmail(user).catch(() => {});

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password, rememberMe = false } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Please contact support.', 403);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401);
  }

  const accessToken = signAccessToken(user._id, user.role);
  const refreshToken = signRefreshToken(user._id, user.role);
  user.refreshTokenHash = hashToken(refreshToken);
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, accessToken, refreshToken, Boolean(rememberMe));

  res.json({
    success: true,
    message: 'Logged in successfully',
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  });
});

const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    await User.findByIdAndUpdate(req.user._id, { $unset: { refreshTokenHash: 1 } });
  }
  clearAuthCookies(res);
  res.json({ success: true, message: 'Logged out successfully' });
});

const refresh = asyncHandler(async (req, res) => {
  const refreshToken =
    req.cookies?.imovies_refresh_token ||
    req.body?.refreshToken ||
    req.headers['x-refresh-token'];
  if (!refreshToken) {
    throw new AppError('Refresh token missing', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch {
    clearAuthCookies(res);
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const user = await User.findById(decoded.id).select('+refreshTokenHash');
  if (!user || !user.isActive || user.refreshTokenHash !== hashToken(refreshToken)) {
    clearAuthCookies(res);
    throw new AppError('Session invalidated. Please log in again.', 401);
  }

  const newAccessToken = signAccessToken(user._id, user.role);
  const newRefreshToken = signRefreshToken(user._id, user.role);
  user.refreshTokenHash = hashToken(newRefreshToken);
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, newAccessToken, newRefreshToken, true);

  res.json({
    success: true,
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    user: sanitizeUser(user),
  });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate(
    'savedMovies',
    'title slug poster genre language duration rating releaseDate status'
  );
  res.json({
    success: true,
    user: sanitizeUser(user),
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, city, profileImage } = req.body;
  const user = await User.findById(req.user._id);

  if (name) user.name = name;
  if (phone) user.phone = phone;
  if (city) user.city = city;
  if (profileImage && typeof profileImage === 'object') {
    user.profileImage = {
      url: profileImage.url || user.profileImage.url,
      publicId: profileImage.publicId || user.profileImage.publicId,
    };
  }

  await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully',
    user: sanitizeUser(user),
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 400);
  }

  user.password = newPassword;
  await user.save();

  const accessToken = signAccessToken(user._id, user.role);
  const refreshToken = signRefreshToken(user._id, user.role);
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save({ validateBeforeSave: false });
  setAuthCookies(res, accessToken, refreshToken, false);

  res.json({
    success: true,
    message: 'Password updated successfully',
    accessToken,
    refreshToken,
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  // Always return neutral success message to avoid account enumeration
  if (!user) {
    return res.json({
      success: true,
      message: 'If an account exists with this email, a password reset link has been sent.',
    });
  }

  const { resetToken, hashedToken } = createPasswordResetToken();
  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const primaryClientUrl =
    env.clientUrl
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .find((s) => s && !s.includes('*')) || 'http://localhost:5173';
  const resetUrl = `${primaryClientUrl}/reset-password/${resetToken}`;
  await sendPasswordResetEmail(user, resetUrl);

  res.json({
    success: true,
    message: 'If an account exists with this email, a password reset link has been sent.',
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const hashedToken = hashToken(token);

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: new Date() },
  }).select('+resetPasswordToken +resetPasswordExpire');

  if (!user) {
    throw new AppError('Invalid or expired password reset token', 400);
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();

  res.json({
    success: true,
    message: 'Password reset successful. You can now log in with your new password.',
  });
});

const toggleSavedMovie = asyncHandler(async (req, res) => {
  const { movieId } = req.params;
  const user = await User.findById(req.user._id);
  const exists = user.savedMovies.some((id) => String(id) === String(movieId));

  if (exists) {
    user.savedMovies = user.savedMovies.filter((id) => String(id) !== String(movieId));
  } else {
    user.savedMovies.push(movieId);
  }
  await user.save();

  res.json({
    success: true,
    saved: !exists,
    savedMovies: user.savedMovies,
  });
});

module.exports = {
  register,
  login,
  logout,
  refresh,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  toggleSavedMovie,
};
