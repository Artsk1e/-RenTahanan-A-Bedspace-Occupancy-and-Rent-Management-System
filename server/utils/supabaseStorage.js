// server/utils/supabaseStorage.js
// Supabase Storage client wrapper for handling secure document uploads (leases, IDs, receipts)

const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

let supabase = null;

if (supabaseUrl && supabaseServiceKey) {
    supabase = createClient(supabaseUrl, supabaseServiceKey);
}

/**
 * Upload a file buffer to Supabase Storage.
 * @param {string} bucket - Storage bucket name (e.g., 'rentahanan-docs')
 * @param {string} filePath - Destination path in bucket (e.g., 'contracts/contract_12.pdf')
 * @param {Buffer} buffer - File buffer
 * @param {string} contentType - MIME type (e.g., 'application/pdf', 'image/jpeg')
 */
async function uploadFile(bucket, filePath, buffer, contentType) {
    if (!supabase) {
        throw new Error('Supabase Storage is not configured (missing SUPABASE_URL or service key).');
    }

    const { data, error } = await supabase.storage
        .from(bucket)
        .upload(filePath, buffer, {
            contentType,
            upsert: true
        });

    if (error) {
        throw new Error(`Supabase Storage upload failed: ${error.message}`);
    }

    return data.path;
}

/**
 * Generate a signed public/private URL for secure temporary file access.
 * @param {string} bucket - Storage bucket name
 * @param {string} filePath - Path in bucket
 * @param {number} expiresIn - Expiry time in seconds (default: 3600 = 1 hour)
 */
async function getSignedUrl(bucket, filePath, expiresIn = 3600) {
    if (!supabase) {
        throw new Error('Supabase Storage is not configured.');
    }

    const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(filePath, expiresIn);

    if (error) {
        throw new Error(`Failed to generate signed URL: ${error.message}`);
    }

    return data.signedUrl;
}

/**
 * Delete a file from Supabase Storage.
 */
async function deleteFile(bucket, filePath) {
    if (!supabase) {
        throw new Error('Supabase Storage is not configured.');
    }

    const { data, error } = await supabase.storage
        .from(bucket)
        .remove([filePath]);

    if (error) {
        throw new Error(`Failed to delete file: ${error.message}`);
    }

    return data;
}

module.exports = {
    supabase,
    uploadFile,
    getSignedUrl,
    deleteFile
};
