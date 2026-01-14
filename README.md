# 🚀 High-Scale Payment Gateway

A production-ready asynchronous payment gateway built with **Node.js, Express, Redis (BullMQ), and PostgreSQL**. This system mimics real-world architectures used by Stripe and Razorpay, featuring background job processing, resilient webhooks, and an embeddable checkout SDK.

---

## 🌟 Features

* **Asynchronous Architecture:** Uses Redis queues to handle high-throughput payment processing without blocking the API.
* **Resilient Webhooks:** Automatic retry logic (Exponential Backoff) for failed webhook deliveries.
* **Embeddable SDK:** A drop-in JavaScript SDK (`checkout.js`) for seamless merchant integration via secure Iframe.
* **Idempotency:** Prevents duplicate charges using cached API responses.
* **Refund Management:** Full support for partial and full refunds with validation.
* **Real-time Dashboard:** React-based dashboard to monitor transactions and webhook logs.
* **Security:** API Key authentication and HMAC-SHA256 signature verification for webhooks.

---

## 🛠️ Tech Stack

* **Backend:** Node.js, Express.js
* **Database:** PostgreSQL (Sequelize ORM)
* **Queue System:** Redis + BullMQ
* **Frontend:** React (Vite)
* **Infrastructure:** Docker & Docker Compose

---

## 🏃‍♂️ Quick Start (Setup)

### Prerequisites
* Docker & Docker Compose installed on your machine.

### 1. Start the System
Run the following command in the root directory:

```bash
docker-compose up -d --build
```
Wait about 15-30 seconds for the database to initialize.

2. Access the Services

- API Server: http://localhost:8000

- Merchant Dashboard: http://localhost:5173

- Checkout SDK: http://localhost:3001/checkout.js

- Redis (Internal): Port 6379

- PostgreSQL (Internal): Port 5432

## Testing Instructions

1. Initialize Test Data
The database tables are created automatically. To create a Test Merchant, run this command:

```bash
docker exec -it gateway_db psql -U gateway_user -d payment_gateway -c "INSERT INTO merchants (id, name, email, api_key, webhook_url, webhook_secret) VALUES (gen_random_uuid(), 'Test Merchant', 'test@example.com', 'key_test_123', '[http://host.docker.internal:4000/webhook](http://host.docker.internal:4000/webhook)', 'whsec_test_abc123');"
```

- API Key: key_test_123
- Webhook Secret: whsec_test_abc123

2. Verify System Health
Check if the Job Queues are active:
- Method: GET
- URL: http://localhost:8000/api/v1/test/jobs/status

## API Documentation

### Create Payment:
**Endpoint:** POST /api/v1/payments
**Headers**: X-Api-Key: key_test_123
**Idempotency-Key**: unique_req_id_001 (Optional)
**Body:** JSON
```bash
{
  "amount": 5000,
  "currency": "INR",
  "method": "upi",
  "vpa": "customer@upi"
}
```
### Capture Payment
**Endpoint:** POST /api/v1/payments/{id}/capture

**Body:** 
```
{ "amount": 5000 }
```

### Initiate Refund
**Endpoint:** POST /api/v1/payments/{id}/refunds

**Body:** JSON

```bash
{
  "amount": 1000,
  "reason": "Customer requested return"
}
```
### List Webhook Logs
**Endpoint:** GET /api/v1/webhooks

## SDK Integration Guide
Merchants can integrate the checkout flow by adding the following script to their frontend:
```bash
<script src="http://localhost:3001/checkout.js"></script>

<button id="pay-button">Pay Now</button>

<script>
  document.getElementById('pay-button').addEventListener('click', function() {
    // Initialize Payment Gateway
    const pg = new PaymentGateway({
      apiKey: "key_test_123",
      amount: 5000,
      currency: "INR",
      orderId: "ord_" + Date.now(),
      onSuccess: function(data) {
        console.log("Payment Successful:", data);
        alert("Payment ID: " + data.id);
      },
      onFailure: function(error) {
        console.error("Payment Failed:", error);
      }
    });

    // Open Checkout Modal
    pg.open();
  });
</script>
```

## Webhook Integration
Configure your webhook URL in the Dashboard (http://localhost:5173/webhooks).

Security: Verify the X-Webhook-Signature header using HMAC-SHA256 and your Webhook Secret.

Payload Example:
```bash
{
  "event": "payment.success",
  "data": {
    "id": "pay_1234567890",
    "amount": 5000,
    "status": "success",
    "order_id": "ord_999"
  }
} 
```

## Project Structure
├── backend/
│   ├── src/
│   │   ├── api/          # Express Server & Routes
│   │   ├── workers/      # BullMQ Workers (Payment, Refund, Webhook)
│   │   ├── models/       # Sequelize Database Models
│   │   └── config/       # Database & Redis Config
│   ├── public/           # Static SDK Files (checkout.js)
│   ├── Dockerfile
│   └── Dockerfile.worker
├── frontend/             # React Dashboard
├── merchant-demo/        # Simple HTML page to test SDK
├── docker-compose.yml
└── submission.yml

## Shutdown
To stop all services and clean up:
Bash
```bash
docker-compose down
```