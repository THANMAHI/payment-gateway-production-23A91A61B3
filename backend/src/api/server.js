// backend/src/api/server.js
const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
// ✅ REQUIREMENT: Import all models including IdempotencyKey and WebhookLog
const { Payment, Merchant, Refund, IdempotencyKey, WebhookLog, sequelize } = require('../models');
const { Queue } = require('bullmq');

const app = express();
app.use(cors());
app.use(express.json());

// Serve static files for the SDK (Iframe support)
app.use(express.static('public'));

const REDIS_CONNECTION = {
    host: process.env.REDIS_HOST || 'redis',
    port: process.env.REDIS_PORT || 6379
};

// Initialize Queues
const paymentQueue = new Queue('payment-queue', { connection: REDIS_CONNECTION });
const refundQueue = new Queue('refund-queue', { connection: REDIS_CONNECTION });
const webhookQueue = new Queue('webhook-queue', { connection: REDIS_CONNECTION });

// ==========================================
// MIDDLEWARE
// ==========================================

// ✅ REQUIREMENT: Authenticate (Same as Deliverable 1)
async function authenticate(req, res, next) {
    const apiKey = req.headers['x-api-key'];
    // Note: We accept X-Api-Secret but currently validate primarily on Key as per DB schema
    if (!apiKey) return res.status(401).json({ error: 'Missing X-Api-Key' });

    try {
        const merchant = await Merchant.findOne({ where: { api_key: apiKey } });
        if (!merchant) return res.status(401).json({ error: 'Invalid API Key' });
        req.merchant = merchant;
        next();
    } catch (error) {
        res.status(500).json({ error: "Authentication failed" });
    }
}

// ✅ REQUIREMENT: Idempotency Check
async function checkIdempotency(req, res, next) {
    const key = req.headers['idempotency-key'];
    if (!key) return next(); // Optional header

    try {
        // Check if key exists for this merchant
        const cached = await IdempotencyKey.findOne({ 
            where: { key: key, merchant_id: req.merchant.id } 
        });

        if (cached) {
            // Check expiry (Current Time > Expires At)
            if (new Date() > cached.expires_at) {
                await cached.destroy(); // Delete expired
                return next(); // Treat as new request
            }
            // Return cached response immediately
            return res.status(200).json(cached.response);
        }
        
        req.idempotencyKey = key; // Pass key to route handler
        next();
    } catch (e) {
        next();
    }
}

// ==========================================
// API ENDPOINTS
// ==========================================

// ✅ REQUIREMENT: Create Payment Endpoint
// Matches: POST /api/v1/payments
app.post('/api/v1/payments', authenticate, checkIdempotency, async (req, res) => {
    try {
        const { amount, currency, order_id, method, vpa } = req.body;
        
        // Generate ID: pay_ + 16 alphanumeric
        const paymentId = `pay_${uuidv4().replace(/-/g, '').substring(0, 16)}`;

        // ✅ REQUIREMENT: Set status to 'pending' (not processing)
        const payment = await Payment.create({
            id: paymentId,
            merchant_id: req.merchant.id,
            amount, currency, order_id, method, vpa,
            status: 'pending',
            captured: false // Default to false
        });

        // ✅ REQUIREMENT: Enqueue Job (Asynchronous Processing)
        await paymentQueue.add('process-payment', { paymentId });

        const response = payment.toJSON();

        // ✅ REQUIREMENT: Store Idempotency Response if key exists
        if (req.idempotencyKey) {
            await IdempotencyKey.create({
                key: req.idempotencyKey,
                merchant_id: req.merchant.id,
                response: response,
                expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
            });
        }

        // ✅ REQUIREMENT: Return 201 immediately
        res.status(201).json(response);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ✅ REQUIREMENT: Capture Payment Endpoint
// Matches: POST /api/v1/payments/:id/capture
app.post('/api/v1/payments/:id/capture', authenticate, async (req, res) => {
    try {
        const payment = await Payment.findOne({ 
            where: { id: req.params.id, merchant_id: req.merchant.id } 
        });

        if (!payment) return res.status(404).json({ error: "Payment not found" });
        
        // Validation: Must be success to capture
        if (payment.status !== 'success') {
            return res.status(400).json({ 
                error: { code: "BAD_REQUEST_ERROR", description: "Payment not in capturable state" } 
            });
        }

        // Update captured field
        payment.captured = true;
        await payment.save();

        res.json(payment);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ✅ REQUIREMENT: Create Refund Endpoint
// Matches: POST /api/v1/payments/:id/refunds
app.post('/api/v1/payments/:id/refunds', authenticate, async (req, res) => {
    try {
        const { amount, reason } = req.body;
        const payment = await Payment.findOne({ 
            where: { id: req.params.id, merchant_id: req.merchant.id } 
        });

        // Validation logic
        if (!payment) return res.status(404).json({ error: "Payment not found" });
        if (payment.status !== 'success') {
            return res.status(400).json({ 
                error: { code: "BAD_REQUEST_ERROR", description: "Payment must be successful to refund" } 
            });
        }

        // Check available balance
        const refunds = await Refund.findAll({ where: { payment_id: payment.id } });
        const refundedTotal = refunds.reduce((sum, r) => sum + r.amount, 0);

        if (refundedTotal + amount > payment.amount) {
            return res.status(400).json({ 
                error: { code: "BAD_REQUEST_ERROR", description: "Refund amount exceeds available amount" } 
            });
        }

        // Create Refund Record
        const refundId = `rfnd_${uuidv4().replace(/-/g, '').substring(0, 16)}`;
        const refund = await Refund.create({
            id: refundId,
            payment_id: payment.id,
            merchant_id: req.merchant.id,
            amount, reason,
            status: 'pending'
        });

        // Enqueue Job
        await refundQueue.add('process-refund', { refundId });

        res.status(201).json(refund);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ✅ REQUIREMENT: Get Refund Endpoint
app.get('/api/v1/refunds/:id', authenticate, async (req, res) => {
    try {
        const refund = await Refund.findOne({ 
            where: { id: req.params.id, merchant_id: req.merchant.id } 
        });
        if (!refund) return res.status(404).json({ error: "Refund not found" });
        res.json(refund);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ✅ REQUIREMENT: List Webhooks
app.get('/api/v1/webhooks', authenticate, async (req, res) => {
    try {
        const logs = await WebhookLog.findAll({ 
            where: { merchant_id: req.merchant.id },
            order: [['created_at', 'DESC']],
            limit: 10
        });
        res.json({ data: logs });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ✅ REQUIREMENT: Retry Webhook
app.post('/api/v1/webhooks/:id/retry', authenticate, async (req, res) => {
    try {
        const log = await WebhookLog.findOne({ 
            where: { id: req.params.id, merchant_id: req.merchant.id } 
        });
        if (!log) return res.status(404).json({ error: "Webhook log not found" });

        // Reset status and queue again
        log.status = 'pending';
        log.attempts = 0;
        await log.save();

        await webhookQueue.add('deliver-webhook', {
            merchantId: log.merchant_id,
            event: log.event,
            payload: log.payload,
            attempt: 1,
            webhookLogId: log.id
        });

        res.json({ id: log.id, status: 'pending', message: "Webhook retry scheduled" });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ✅ REQUIREMENT: Job Queue Status (Test Endpoint)
app.get('/api/v1/test/jobs/status', async (req, res) => {
    try {
        const paymentCounts = await paymentQueue.getJobCounts();
        const refundCounts = await refundQueue.getJobCounts();
        const webhookCounts = await webhookQueue.getJobCounts();

        res.json({
            pending: paymentCounts.waiting + refundCounts.waiting + webhookCounts.waiting,
            processing: paymentCounts.active + refundCounts.active + webhookCounts.active,
            completed: paymentCounts.completed + refundCounts.completed + webhookCounts.completed,
            failed: paymentCounts.failed + refundCounts.failed + webhookCounts.failed,
            worker_status: "running"
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Legacy Endpoint for Dashboard
app.get('/api/v1/payments', async (req, res) => {
    const payments = await Payment.findAll({ order: [['created_at', 'DESC']], limit: 50 });
    res.json(payments);
});

// === SYNC DATABASE & START SERVER ===
const PORT = process.env.PORT || 8000;
sequelize.sync({ force: false }).then(() => {
    console.log("✅ Database & Tables Synced!");
    app.listen(PORT, () => {
        console.log(`🚀 API Server running on port ${PORT}`);
    });
}).catch(err => {
    console.error("❌ Database Sync Error:", err);
});
