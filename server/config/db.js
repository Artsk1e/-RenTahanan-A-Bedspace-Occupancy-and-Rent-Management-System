// server/config/db.js
const { Pool, types } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

// Return PostgreSQL DATE (OID 1082) as raw 'YYYY-MM-DD' string so local timezones (e.g. UTC+8)
// never shift calendar dates backward by one day during JSON serialization.
types.setTypeParser(1082, (val) => val);

// Return PostgreSQL TIMESTAMP WITHOUT TIME ZONE (OID 1114) as an ISO-like local string
// (space -> 'T', no 'Z') so UTC+8 servers never shift midnight dates like payments.payment_date
// backward by one day during JSON serialization.
types.setTypeParser(1114, (val) => (typeof val === 'string' ? val.replace(' ', 'T') : val));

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
