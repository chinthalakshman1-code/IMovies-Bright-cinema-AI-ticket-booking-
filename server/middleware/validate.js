const { sanitizeObject } = require('../utils/sanitize');
const { AppError } = require('./errorHandler');

const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeObject(req.params);
  }
  next();
};

const validateBody = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }));
    return next(new AppError(issues[0]?.message || 'Validation failed', 400, issues));
  }
  req.body = parsed.data;
  next();
};

module.exports = { sanitizeRequest, validateBody };
