const mongoose = require('mongoose');
const { Readable } = require('stream');

/**
 * Returns a MongoDB GridFSBucket for receipt images.
 */
function getReceiptsBucket() {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('MongoDB connection is not ready for GridFS');
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: 'receipts' });
}

/**
 * Uploads an in-memory Buffer to GridFS and returns the created file metadata.
 */
function uploadReceiptBuffer(buffer, { filename, contentType }) {
  return new Promise((resolve, reject) => {
    const bucket = getReceiptsBucket();
    const uploadStream = bucket.openUploadStream(filename, {
      contentType,
      metadata: { uploadedAt: new Date() },
    });

    uploadStream.on('error', reject);
    uploadStream.on('finish', () => {
      resolve({
        fileId: uploadStream.id,
        filename,
        contentType,
        size: buffer.length,
      });
    });

    Readable.from(buffer).pipe(uploadStream);
  });
}

/**
 * Opens a readable GridFS download stream for the given fileId.
 */
function openReceiptDownloadStream(fileId) {
  const bucket = getReceiptsBucket();
  const objectId =
    fileId instanceof mongoose.Types.ObjectId
      ? fileId
      : new mongoose.Types.ObjectId(fileId);
  return bucket.openDownloadStream(objectId);
}

/**
 * Deletes a GridFS file if it exists (ignores missing-file errors).
 */
async function deleteReceiptFile(fileId) {
  if (!fileId) return;
  try {
    const bucket = getReceiptsBucket();
    const objectId =
      fileId instanceof mongoose.Types.ObjectId
        ? fileId
        : new mongoose.Types.ObjectId(fileId);
    await bucket.delete(objectId);
  } catch (err) {
    if (!String(err.message).includes('File not found')) {
      console.error('[GridFS] Failed to delete receipt:', err.message);
    }
  }
}

module.exports = {
  uploadReceiptBuffer,
  openReceiptDownloadStream,
  deleteReceiptFile,
};
