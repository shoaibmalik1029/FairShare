require('dotenv').config();

const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const morgan = require('morgan');
const mongoose = require('mongoose');
const cron = require('node-cron');
const { connectDB } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const householdRoutes = require('./routes/householdRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const balanceRoutes = require('./routes/balanceRoutes');
const settlementRoutes = require('./routes/settlementRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const recurringRoutes = require('./routes/recurringRoutes');
const choreRoutes = require('./routes/choreRoutes');
const shoppingRoutes = require('./routes/shoppingRoutes');
const savedFilterRoutes = require('./routes/savedFilterRoutes');
const exchangeRateRoutes = require('./routes/exchangeRateRoutes');
const { processDueRecurringExpenses } = require('./services/recurringService');
const { initSocket } = require('./services/socketService');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Parse allowed origins from CLIENT_URL (supports comma-separated list for Vercel + local dev)
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(mongoSanitize());

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many authentication attempts. Please try again later.',
    },
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api/auth/forgot-password', authLimiter);
}

/**
 * Health check endpoint to verify the API server, uptime, and MongoDB connection.
 */
app.get('/api/health', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;

  res.status(200).json({
    success: true,
    message: 'Fairshare API is running',
    data: {
      status: 'ok',
      database: isDbConnected ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/exchange-rates', exchangeRateRoutes);
app.use('/api/households', householdRoutes);
app.use('/api/households/:id/expenses', expenseRoutes);
app.use('/api/households/:id/balances', balanceRoutes);
app.use('/api/households/:id/settlements', settlementRoutes);
app.use('/api/households/:id/recurring', recurringRoutes);
app.use('/api/households/:id/chores', choreRoutes);
app.use('/api/households/:id/shopping', shoppingRoutes);
app.use('/api/households/:id/saved-filters', savedFilterRoutes);
app.use('/api/households/:id', dashboardRoutes);

// 404 and centralized error handlers
app.use(notFoundHandler);
app.use(errorHandler);

// Start the server only when executed directly (allows importing `app` in Jest tests)
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  const server = http.createServer(app);
  initSocket(server, allowedOrigins);

  connectDB()
    .then(() => {
      // Hourly cron for recurring expenses (plus catch-up on login & dashboard load)
      cron.schedule('0 * * * *', () => {
        processDueRecurringExpenses().catch((err) => {
          console.error('[Cron] Recurring expense job failed:', err.message);
        });
      });

      server.listen(PORT, () => {
        console.log(`[Server] Listening on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[Server] Failed to start:', err.message);
      process.exit(1);
    });
}

module.exports = app;
