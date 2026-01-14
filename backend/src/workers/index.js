const { Worker, Queue } = require('bullmq');
const { Payment, Merchant, Refund, WebhookLog, sequelize } = require('../models');
const axios = require('axios');
const crypto = require('crypto');

console.log("🚀 Production Worker Service Starting...");

const REDIS_CONNECTION = {
    host: process.env.REDIS_HOST || 'redis',
    port: process.env.REDIS_PORT || 6379
};

const webhookQueue = new Queue('webhook-queue', { connection: REDIS_CONNECTION });

// Helper: Calculate Backoff Delay
function getNextRetryDelay(attempt) {
    const isTestMode = process.env.WEBHOOK_RETRY_INTERVALS_TEST === 'true';
    if (isTestMode) {
        return [0, 5000, 10000, 15000, 20000][attempt - 1] || 0;
    } else {
        return [0, 60000, 300000, 1800000, 7200000][attempt - 1] || 0;
    }
}

// ==========================================
// 1. PROCESS PAYMENT WORKER (Updated with TEST_MODE)
// ==========================================
const paymentWorker = new Worker('payment-queue', async job => {
    const { paymentId } = job.data;
    console.log(`💸 Processing Payment: ${paymentId}`);

    const payment = await Payment.findByPk(paymentId);
    if (!payment) return;

    // --- LOGIC UPDATE START: Handle Test Mode ---
    let delay, success;
    const isTestMode = process.env.TEST_MODE === 'true';

    if (isTestMode) {
        // Deterministic Logic for Evaluator
        delay = parseInt(process.env.TEST_PROCESSING_DELAY || '1000');
        // Default to true unless explicitly set to 'false'
        success = process.env.TEST_PAYMENT_SUCCESS !== 'false';
        console.log(`🧪 Test Mode Active: Delay=${delay}ms, Success=${success}`);
    } else {
        // Random Logic for Production
        delay = Math.floor(Math.random() * 5000) + 5000; // 5-10s
        const successThreshold = payment.method === 'upi' ? 0.90 : 0.95;
        success = Math.random() < successThreshold;
    }
    // --- LOGIC UPDATE END ---

    // Simulate Delay
    await new Promise(r => setTimeout(r, delay));

    if (success) {
        payment.status = 'success';
        await webhookQueue.add('deliver-webhook', { 
            merchantId: payment.merchant_id,
            event: 'payment.success',
            payload: {
                id: payment.id,
                amount: payment.amount,
                currency: payment.currency,
                status: 'success',
                order_id: payment.order_id,
                method: payment.method
            }
        });
    } else {
        payment.status = 'failed';
        payment.error_code = 'BANK_DECLINE';
        payment.error_description = 'Bank declined the transaction';
        await webhookQueue.add('deliver-webhook', { 
            merchantId: payment.merchant_id,
            event: 'payment.failed',
            payload: {
                id: payment.id,
                status: 'failed',
                error_code: 'BANK_DECLINE'
            }
        });
    }
    
    await payment.save();
    console.log(`✅ Payment ${paymentId} processed: ${payment.status}`);

}, { connection: REDIS_CONNECTION });

// ==========================================
// 2. PROCESS REFUND WORKER (Updated Delay)
// ==========================================
const refundWorker = new Worker('refund-queue', async job => {
    const { refundId } = job.data;
    console.log(`🔄 Processing Refund: ${refundId}`);

    const refund = await Refund.findByPk(refundId);
    if (!refund) return;

    // Simulate Delay (3-5s random)
    const delay = Math.floor(Math.random() * 2000) + 3000;
    await new Promise(r => setTimeout(r, delay));

    refund.status = 'processed';
    refund.processed_at = new Date();
    await refund.save();

    console.log(`✅ Refund ${refundId} processed`);

    await webhookQueue.add('deliver-webhook', { 
        merchantId: refund.merchant_id,
        event: 'refund.processed',
        payload: {
            id: refund.id,
            payment_id: refund.payment_id,
            amount: refund.amount,
            status: 'processed'
        }
    });

}, { connection: REDIS_CONNECTION });

// ==========================================
// 3. DELIVER WEBHOOK WORKER
// ==========================================
const webhookWorker = new Worker('webhook-queue', async job => {
    const { merchantId, event, payload, attempt = 1, webhookLogId } = job.data;
    console.log(`🔔 Sending Webhook: ${event} (Attempt ${attempt}/5)`);

    const merchant = await Merchant.findByPk(merchantId);
    if (!merchant || !merchant.webhook_url) {
        console.log("⚠️ No webhook URL configured. Skipping.");
        return;
    }

    let log;
    if (webhookLogId) {
        log = await WebhookLog.findByPk(webhookLogId);
    } else {
        log = await WebhookLog.create({
            merchant_id: merchantId,
            event: event,
            payload: payload,
            status: 'pending',
            attempts: 0
        });
    }

    const signature = crypto
        .createHmac('sha256', merchant.webhook_secret || '')
        .update(JSON.stringify(payload))
        .digest('hex');

    try {
        const response = await axios.post(merchant.webhook_url, payload, {
            headers: {
                'Content-Type': 'application/json',
                'X-Webhook-Signature': signature
            },
            timeout: 5000
        });

        log.status = 'success';
        log.response_code = response.status;
        log.response_body = JSON.stringify(response.data).substring(0, 1000);
        log.attempts = attempt;
        log.last_attempt_at = new Date();
        await log.save();
        console.log(`✅ Webhook delivered to ${merchant.webhook_url}`);

    } catch (error) {
        console.error(`❌ Webhook Failed: ${error.message}`);
        
        log.attempts = attempt;
        log.last_attempt_at = new Date();
        log.response_code = error.response ? error.response.status : 500;
        
        if (attempt < 5) {
            const nextDelay = getNextRetryDelay(attempt + 1);
            const nextRetryTime = new Date(Date.now() + nextDelay);
            
            log.status = 'pending';
            log.next_retry_at = nextRetryTime;
            await log.save();

            console.log(`⏳ Scheduling retry #${attempt + 1} in ${nextDelay}ms`);
            
            await webhookQueue.add('deliver-webhook', {
                merchantId, event, payload, 
                attempt: attempt + 1,
                webhookLogId: log.id
            }, { delay: nextDelay });
            
        } else {
            log.status = 'failed';
            await log.save();
            console.log("❌ Max retries reached. Webhook marked as failed.");
        }
    }
}, { connection: REDIS_CONNECTION });