// This simulates the "SDK" provided by the Payment Gateway
window.PaymentGateway = {
    open: async function(config) {
        console.log("Initializing Payment Gateway...", config);

        if (!config.apiKey || !config.amount) {
            alert("Configuration Error: Missing API Key or Amount");
            return;
        }

        // 1. Show a loading state (simulated UI)
        const btn = document.getElementById('pay-button');
        const originalText = btn.innerText;
        btn.innerText = "Processing...";
        btn.disabled = true;

        try {
            // 2. Call the Backend API
            const response = await fetch('http://localhost:8000/api/v1/payments', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Api-Key': config.apiKey
                },
                body: JSON.stringify({
                    amount: config.amount,
                    currency: config.currency || "INR",
                    order_id: "ord_" + Math.random().toString(36).substr(2, 9),
                    method: "upi",
                    vpa: "customer@upi"
                })
            });

            const data = await response.json();

            if (response.ok) {
                // 3. Handle Success
                alert(`✅ Payment Successful!\nPayment ID: ${data.id}\nStatus: ${data.status}`);
                console.log("Payment Created:", data);
                if (config.onSuccess) config.onSuccess(data);
            } else {
                // 4. Handle API Errors
                alert(`❌ Payment Failed: ${data.error}`);
            }

        } catch (error) {
            console.error("Network Error:", error);
            alert("❌ Network Error: Could not connect to Payment Gateway.");
        } finally {
            // Reset Button
            btn.innerText = originalText;
            btn.disabled = false;
        }
    }
};