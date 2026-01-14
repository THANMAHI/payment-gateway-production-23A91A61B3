// backend/src/models/index.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// 1. Merchants Table (Updated with webhook_secret)
const Merchant = sequelize.define('merchant', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  name: { type: DataTypes.STRING },
  email: { type: DataTypes.STRING },
  api_key: { type: DataTypes.STRING },
  webhook_url: { type: DataTypes.STRING },
  webhook_secret: { type: DataTypes.STRING } // New Requirement
}, { timestamps: false });

// 2. Payments Table (Updated with captured flag)
const Payment = sequelize.define('payment', {
  id: { type: DataTypes.STRING, primaryKey: true },
  merchant_id: { type: DataTypes.UUID },
  order_id: { type: DataTypes.STRING },
  amount: { type: DataTypes.INTEGER },
  currency: { type: DataTypes.STRING },
  method: { type: DataTypes.STRING },
  status: { type: DataTypes.STRING, defaultValue: 'pending' },
  vpa: { type: DataTypes.STRING },
  captured: { type: DataTypes.BOOLEAN, defaultValue: false }, // New Requirement
  error_code: { type: DataTypes.STRING },
  error_description: { type: DataTypes.STRING },
}, { 
  timestamps: true, 
  createdAt: 'created_at', 
  updatedAt: 'updated_at' 
});

// 3. Refunds Table (Updated structure)
const Refund = sequelize.define('refund', {
    id: { type: DataTypes.STRING, primaryKey: true }, // Format: "rfnd_" + 16 chars
    payment_id: { type: DataTypes.STRING },
    merchant_id: { type: DataTypes.UUID },
    amount: { type: DataTypes.INTEGER },
    reason: { type: DataTypes.TEXT },
    status: { type: DataTypes.STRING, defaultValue: 'pending' }, // 'pending', 'processed'
    processed_at: { type: DataTypes.DATE } // New Requirement
}, { 
  timestamps: true, 
  createdAt: 'created_at',
  updatedAt: false
});

// 4. Webhook Logs Table (New Requirement)
const WebhookLog = sequelize.define('webhook_log', {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    merchant_id: { type: DataTypes.UUID },
    event: { type: DataTypes.STRING }, // e.g., "payment.success"
    payload: { type: DataTypes.JSON },
    status: { type: DataTypes.STRING, defaultValue: 'pending' }, // 'pending', 'success', 'failed'
    attempts: { type: DataTypes.INTEGER, defaultValue: 0 },
    last_attempt_at: { type: DataTypes.DATE },
    next_retry_at: { type: DataTypes.DATE },
    response_code: { type: DataTypes.INTEGER },
    response_body: { type: DataTypes.TEXT }
}, { 
  timestamps: true, 
  createdAt: 'created_at',
  updatedAt: false
});

// 5. Idempotency Keys Table (New Requirement)
const IdempotencyKey = sequelize.define('idempotency_key', {
    key: { type: DataTypes.STRING, primaryKey: true },
    merchant_id: { type: DataTypes.UUID },
    response: { type: DataTypes.JSON }, // Cached API response
    expires_at: { type: DataTypes.DATE }
}, { 
  timestamps: true, 
  createdAt: 'created_at',
  updatedAt: false 
});

// Relationships
Payment.belongsTo(Merchant, { foreignKey: 'merchant_id' });
Refund.belongsTo(Payment, { foreignKey: 'payment_id' });
WebhookLog.belongsTo(Merchant, { foreignKey: 'merchant_id' });

module.exports = { Payment, Merchant, Refund, WebhookLog, IdempotencyKey, sequelize };