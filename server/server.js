const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables before importing db/jwt/routes
dotenv.config({ path: path.join(__dirname, '.env') });

const pool = require('./config/db');

// Import routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const roomRoutes = require('./routes/rooms');
const bedRoutes = require('./routes/beds');
const tenantRoutes = require('./routes/tenants');
const contractRoutes = require('./routes/contracts');
const billingRoutes = require('./routes/billing');
const paymentRoutes = require('./routes/payments');
const notificationRoutes = require('./routes/notifications');
const auditRoutes = require('./routes/audit');

const app = express();
const PORT = process.env.PORT || 3001;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    database: 'PostgreSQL'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/beds', bedRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/contracts', contractRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', auditRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload too large' });
  }
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Automatic 1st-of-month billing scheduler (Asia/Manila, idempotent)
// Checks hourly; only triggers on day 01 of each new month so mid-month restarts never surprise staff.
if (process.env.AUTO_BILLING_ENABLED !== 'false') {
  const BillingService = require('./services/billingService');
  const autoBillingService = new BillingService(pool);
  let lastAutoBilledYm = null;

  const checkAutoMonthlyBilling = async () => {
    try {
      const manilaToday = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
      const ym = manilaToday.slice(0, 7);
      const day = manilaToday.slice(8, 10);
      if (day === '01' && lastAutoBilledYm !== ym) {
        const res = await autoBillingService.generateMonthly({ role: 'OWNER', userId: 1 });
        lastAutoBilledYm = ym;
        if (res.createdCount > 0) {
          console.log(`[AutoBilling] Generated ${res.createdCount} bill(s) for ${res.billingMonth}`);
        }
      }
    } catch (err) {
      console.error('[AutoBilling] Scheduled check failed:', err.message);
    }
  };

  setInterval(checkAutoMonthlyBilling, 60 * 60 * 1000).unref();
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  pool.end(() => {
    console.log('PostgreSQL pool closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.error('SIGINT received, shutting down gracefully');
  pool.end(() => {
    console.log('PostgreSQL pool closed');
    process.exit(0);
});
});

module.exports = app;