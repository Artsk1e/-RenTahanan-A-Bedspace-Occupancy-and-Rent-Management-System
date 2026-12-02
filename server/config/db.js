// server/config/db.js
const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const connectionString = process.env.DATABASE_URL;

const pool = new Pool(
    connectionString
        ? {
              connectionString,
              ssl: {
                  rejectUnauthorized: false,
              },
          }
        : {
              user: process.env.DB_USER,
              host: process.env.DB_HOST,
              database: process.env.DB_NAME,
              password: process.env.DB_PASSWORD,
              port: process.env.DB_PORT,
          }
);

// Test connection on startup
pool.connect((err, client, release) => {
    if (err) {
        return console.error('Error acquiring Supabase PostgreSQL client', err.stack);
    }
    console.log('Connected to Supabase PostgreSQL successfully!');
    release();
});

module.exports = pool;
