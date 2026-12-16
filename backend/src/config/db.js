const dns = require('dns');
const mongoose = require('mongoose');

/**
 * Connects to MongoDB using the MONGO_URI environment variable.
 * Works identically for local MongoDB and MongoDB Atlas (M0).
 *
 * @returns {Promise<mongoose.Connection>} Active Mongoose connection
 */
async function connectDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    const err = new Error('MONGO_URI is not defined in environment variables.');
    console.error('[DB] Configuration error:', err.message);
    throw err;
  }

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(
      `[DB] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`
    );
    return conn.connection;
  } catch (error) {
    // Some Windows/local routers refuse SRV DNS queries needed by mongodb+srv://.
    // Only in that specific case, retry once using public DNS resolvers.
    if (
      mongoUri.startsWith('mongodb+srv://') &&
      error.syscall === 'querySrv' &&
      error.code === 'ECONNREFUSED'
    ) {
      console.warn(
        '[DB] Local DNS refused SRV lookup; retrying with public DNS (8.8.8.8, 1.1.1.1)...'
      );
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      const conn = await mongoose.connect(mongoUri);
      console.log(
        `[DB] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`
      );
      return conn.connection;
    }

    console.error('[DB] MongoDB connection failed:', error.message);
    throw error;
  }
}

module.exports = { connectDB };
