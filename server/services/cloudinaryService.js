const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');
const { AppError } = require('../middleware/errorHandler');

const uploadImageBuffer = (buffer, folder = 'imovies/posters') =>
  new Promise((resolve, reject) => {
    if (!isCloudinaryConfigured) {
      return reject(
        new AppError(
          'Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env.',
          503
        )
      );
    }

    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error) {
          return reject(new AppError(`Cloudinary upload failed: ${error.message}`, 502));
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });

const deleteCloudinaryAsset = async (publicId) => {
  if (!publicId || !isCloudinaryConfigured) return null;
  try {
    return await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error('Cloudinary delete failed:', err.message);
    return null;
  }
};

module.exports = { uploadImageBuffer, deleteCloudinaryAsset };
