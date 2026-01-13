// backend/src/models/index.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// 1. Define Payment Table
const Payment = sequelize.define('payment', {
  id: { type: DataTypes.STRING, primaryKey: true },
  merchant_id: { type: DataTypes.UUID },
  order_id: { type: DataTypes.STRING },
  amount: { type: DataTypes.INTEGER },
  currency: { type: DataTypes.STRING },
  method: { type: DataTypes.STRING },
  status: { type: DataTypes.STRING, defaultValue: 'pending' },
  captured: { type: DataTypes.BOOLEAN, defaultValue: false },
  vpa: { type: DataTypes.STRING },
  error_code: { type: DataTypes.STRING },
  error_description: { type: DataTypes.STRING },
}, { 
  timestamps: true, 
  createdAt: 'created_at', 
  updatedAt: 'updated_at' 
});

// 2. Define Merchant Table
const Merchant = sequelize.define('merchant', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  name: { type: DataTypes.STRING },
  email: { type: DataTypes.STRING },
  api_key: { type: DataTypes.STRING },
  webhook_url: { type: DataTypes.STRING },
  webhook_secret: { type: DataTypes.STRING }
}, { 
  timestamps: false 
});

// 3. Define Refund Table
const Refund = sequelize.define('refund', {
    id: { type: DataTypes.STRING, primaryKey: true },
    payment_id: { type: DataTypes.STRING },
    amount: { type: DataTypes.INTEGER },
    reason: { type: DataTypes.STRING },
    status: { type: DataTypes.STRING, defaultValue: 'pending' }
}, { 
  timestamps: true, 
  createdAt: 'created_at', 
  updatedAt: 'processed_at' 
});

// Export everything so the Server can use it
module.exports = { Payment, Merchant, Refund, sequelize };