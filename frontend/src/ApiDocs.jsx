function ApiDocs() {
  return (
    <div data-test-id="api-docs" className="page-container">
      <h2>Integration Guide</h2>

      <section data-test-id="section-create-order" className="doc-section">
        <h3>1. Create Order</h3>
        <p>Send a POST request to create a new payment order.</p>
        <pre data-test-id="code-snippet-create-order">
{`curl -X POST http://localhost:8000/api/v1/payments \\
  -H "X-Api-Key: key_test_123" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 5000,
    "currency": "INR",
    "method": "upi",
    "vpa": "test@upi"
  }'`}
        </pre>
      </section>

      <section data-test-id="section-sdk-integration" className="doc-section">
        <h3>2. SDK Integration</h3>
        <p>Include our script and initialize the payment modal.</p>
        <pre data-test-id="code-snippet-sdk">
{`<script src="http://localhost:8000/checkout.js"></script>
<script>
  const checkout = new PaymentGateway({
    key: 'key_test_123',
    orderId: 'order_xyz',
    onSuccess: (response) => {
      console.log('Payment ID:', response.id);
    }
  });
  checkout.open();
</script>`}
        </pre>
      </section>

      <section data-test-id="section-webhook-verification" className="doc-section">
        <h3>3. Verify Webhook Signature</h3>
        <p>Secure your webhooks by verifying the HMAC signature.</p>
        <pre data-test-id="code-snippet-webhook">
{`const crypto = require('crypto');

function verifyWebhook(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
    
  return signature === expectedSignature;
}`}
        </pre>
      </section>
    </div>
  );
}

export default ApiDocs;