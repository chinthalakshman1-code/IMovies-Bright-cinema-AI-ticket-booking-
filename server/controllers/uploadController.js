const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { uploadImageBuffer } = require('../services/cloudinaryService');
const { isCloudinaryConfigured } = require('../config/cloudinary');

const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please attach an image file (JPEG, PNG, or WebP, max 5MB)', 400);
  }

  if (isCloudinaryConfigured) {
    const folder = req.body.folder || 'imovies/uploads';
    const result = await uploadImageBuffer(req.file.buffer, folder);
    return res.status(201).json({
      success: true,
      message: 'Image uploaded successfully',
      url: result.url,
      publicId: result.publicId,
    });
  }

  // Fallback to inline optimized Data URI when Cloudinary credentials are not set
  const base64 = req.file.buffer.toString('base64');
  const dataUri = `data:${req.file.mimetype};base64,${base64}`;
  res.status(201).json({
    success: true,
    message: 'Image processed locally (configure Cloudinary for cloud hosting)',
    url: dataUri,
    publicId: '',
  });
});

module.exports = { uploadImage };
