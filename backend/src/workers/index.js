const { Worker, Queue } = require('bullmq');
const { Payment, Merchant, sequelize } = require('../models'); // Added Merchant import
const axios = require('axios');
const crypto = require('crypto');

console.log("Worker Service Starting...");

const REDIS_CONNECTION = {
    host: process.env.REDIS_HOST || 'redis',
    port: process.env.REDIS_PORT || 6379
};

// 1. Initialize Queue to send webhooks
const webhookQueue = new Queue('webhook-queue', { connection: REDIS_CONNECTION });

// === WORKER 1: PROCESS PAYMENTS ===
const paymentWorker = new Worker('payment-queue', async job => {
    const { paymentId } = job.data;
    console.log(`💸 Processing Payment: ${paymentId}`);

    const payment = await Payment.findByPk(paymentId);
    if (!payment) return;

    // Simulate Bank Delay (2 seconds)
    await new Promise(r => setTimeout(r, 2000));

    // Determine Outcome (90% success)
    const success = Math.random() < 0.9;
    
    if (success) {
        payment.status = 'success';
    } else {
        payment.status = 'failed';
        payment.error_code = 'BANK_DECLINE';
    }
    
    await payment.save();
    console.log(`✅ Payment ${paymentId} finished: ${payment.status}`);

    // --- TRIGGER WEBHOOK ---
    // Now that payment is done, tell the webhook worker to notify the merchant
    await webhookQueue.add('send-webhook', { 
        paymentId: payment.id,
        status: payment.status
    });

}, { connection: REDIS_CONNECTION });


// === WORKER 2: SEND WEBHOOKS ===
const webhookWorker = new Worker('webhook-queue', async job => {
    const { paymentId, status } = job.data;
    console.log(`🔔 Preparing Webhook for ${paymentId}`);

    const payment = await Payment.findByPk(paymentId);
    
    // Safety check: Ensure payment exists
    if (!payment) {
        console.error(`❌ Payment ${paymentId} not found for webhook`);
        return;
    }

    const merchant = await Merchant.findByPk(payment.merchant_id);

    if (!merchant || !merchant.webhook_url) {
        console.log(`⚠️ No webhook URL configured for merchant ${merchant ? merchant.id : 'unknown'}`);
        return;
    }

    // 1. Construct Payload
    const payload = {
        event: `payment.${status}`,
        data: {
            id: payment.id,
            amount: payment.amount,
            currency: payment.currency,
            status: payment.status,
            order_id: payment.order_id
        }
    };

    // 2. Generate HMAC Signature (Security Requirement)
    const signature = crypto
        .createHmac('sha256', merchant.api_key) 
        .update(JSON.stringify(payload))
        .digest('hex');

    try {
        // 3. Send Request
        console.log(`🚀 Sending webhook to ${merchant.webhook_url}...`);
        await axios.post(merchant.webhook_url, payload, {
            headers: {
                'Content-Type': 'application/json',
                'X-Webhook-Signature': signature
            },
            timeout: 5000
        });
        console.log(`✅ Webhook delivered successfully!`);
    } catch (error) {
        console.error(`❌ Webhook delivery failed: ${error.message}`);
    }

}, { connection: REDIS_CONNECTION });