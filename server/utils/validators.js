const { z } = require('zod');

const passwordStrength = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(80),
    email: z.string().trim().email('Please provide a valid email address'),
    phone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number'),
    password: passwordStrength,
    confirmPassword: z.string(),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms and conditions' }),
    }),
    city: z.string().trim().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
});

const resetPasswordSchema = z
  .object({
    token: z.string().min(10, 'Reset token is required'),
    password: passwordStrength,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordStrength,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const reservationSchema = z.object({
  showId: z.string().min(1, 'Show ID is required'),
  seats: z.array(z.string().min(2)).min(1, 'Select at least 1 seat').max(10, 'Maximum 10 seats'),
});

const createBookingSchema = z.object({
  reservationId: z.string().min(1, 'Reservation ID is required'),
  couponCode: z.string().trim().optional().default(''),
});

const createOrderSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required'),
});

const submitQrPaymentSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required'),
  orderRef: z.string().min(1, 'Payment reference is required'),
  utrNumber: z
    .string()
    .trim()
    .min(8, 'UTR / Transaction ID must be at least 8 characters')
    .max(40, 'UTR / Transaction ID cannot exceed 40 characters')
    .regex(/^[A-Za-z0-9_-]+$/, 'UTR must contain only letters and numbers'),
  payerUpiId: z.string().trim().max(100).optional().default(''),
});

const validateCouponSchema = z.object({
  code: z.string().trim().min(2, 'Coupon code is required'),
  ticketAmount: z.number().nonnegative(),
});

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  reservationSchema,
  createBookingSchema,
  createOrderSchema,
  submitQrPaymentSchema,
  validateCouponSchema,
};
