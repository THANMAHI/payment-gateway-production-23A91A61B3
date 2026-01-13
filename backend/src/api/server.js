const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { Payment, Merchant, sequelize } = require('../models');
const { Queue } = require('bullmq');
const { Redis } = require('ioredis'); // We use this to test the connection first

const app = express();
app.use(express.json());

let paymentQueue;

// Endpoint: Create Payment
app.post('/api/v1/payments', async (req, res) => {
    try {
        if (!paymentQueue) {
            return res.status(503).json({ error: 'System initializing, please wait...' });
        }

        const apiKey = req.headers['x-api-key'];

        if (!apiKey) {
            return res.status(401).json({ error: 'Missing X-Api-Key header' });
        }

        const merchant = await Merchant.findOne({ where: { api_key: apiKey } });
        
        if (!merchant) return res.status(401).json({ error: 'Invalid API Key' });

        const { amount, currency, order_id, method, vpa } = req.body;
        const paymentId = `pay_${uuidv4().replace(/-/g, '').substring(0, 16)}`;

        const payment = await Payment.create({
            id: paymentId,
            merchant_id: merchant.id,
            amount, currency, order_id, method, vpa,
            status: 'pending'
        });

        await paymentQueue.add('process-payment', { paymentId });

        res.status(201).json(payment);

    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

// === SAFER STARTUP LOGIC ===
const PORT = process.env.PORT || 8000;
const REDIS_HOST = process.env.REDIS_HOST || 'redis';
const REDIS_PORT = process.env.REDIS_PORT || 6379;

async function startServer() {
    let retries = 20; 
    
    while (retries > 0) {
        try {
            console.log(`⏳ Startup attempt ${21 - retries}/20...`);

            // 1. Check Database
            await sequelize.authenticate();
            console.log('✅ Database connected.');
            
            // 2. Check Redis Connectivity (The Fix)
            const redisTest = new Redis({ host: REDIS_HOST, port: REDIS_PORT, maxRetriesPerRequest: 1 });
            await new Promise((resolve, reject) => {
                redisTest.on('ready', () => {
                    console.log('✅ Redis is reachable.');
                    redisTest.disconnect();
                    resolve();
                });
                redisTest.on('error', (err) => {
                    redisTest.disconnect();
                    reject(err);
                });
            });

            // 3. Initialize Queue (Only if Redis is reachable)
            paymentQueue = new Queue('payment-queue', {
                connection: { host: REDIS_HOST, port: REDIS_PORT }
            });

            // 4. Start API
            app.listen(PORT, () => {
                console.log(`🚀 API Server running on port ${PORT}`);
            });
            
            // Run Table Sync *after* server starts to prevent blocking
            sequelize.sync().then(() => console.log('✅ Tables synced.'));
            
            break; // Success!

        } catch (error) {
            console.error(`❌ Waiting for services... (${error.message})`);
            retries -= 1;
            await new Promise(res => setTimeout(res, 3000)); // Wait 3s
        }
    }
}

startServer();