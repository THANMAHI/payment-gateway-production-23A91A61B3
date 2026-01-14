// The Embeddable SDK
(function() {
    class PaymentGateway {
        constructor(config) {
            this.config = config;
            this.iframeUrl = 'http://localhost:8000/checkout-form.html'; // Points to your backend
        }

        open() {
            // 1. Create Modal Overlay
            this.modal = document.createElement('div');
            Object.assign(this.modal.style, {
                position: 'fixed', top: '0', left: '0', width: '100%', height: '100%',
                backgroundColor: 'rgba(0,0,0,0.6)', zIndex: '9999',
                display: 'flex', justifyContent: 'center', alignItems: 'center'
            });

            // 2. Create Iframe Container
            const container = document.createElement('div');
            Object.assign(container.style, {
                background: 'white', padding: '0', borderRadius: '12px',
                width: '400px', height: '400px', overflow: 'hidden', position: 'relative'
            });

            // 3. Create Close Button
            const closeBtn = document.createElement('button');
            closeBtn.innerText = '×';
            Object.assign(closeBtn.style, {
                position: 'absolute', top: '10px', right: '15px',
                background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer'
            });
            closeBtn.onclick = () => this.close();

            // 4. Create Iframe
            const iframe = document.createElement('iframe');
            const params = new URLSearchParams({
                key: this.config.apiKey,
                amount: this.config.amount,
                currency: this.config.currency || 'INR',
                orderId: this.config.orderId
            });
            iframe.src = `${this.iframeUrl}?${params.toString()}`;
            Object.assign(iframe.style, {
                width: '100%', height: '100%', border: 'none'
            });

            // Assemble
            container.appendChild(closeBtn);
            container.appendChild(iframe);
            this.modal.appendChild(container);
            document.body.appendChild(this.modal);

            // 5. Listen for Messages from Iframe
            window.addEventListener('message', this.handleMessage.bind(this));
        }

        handleMessage(event) {
            // Security: In production, check event.origin here!
            if (event.data.type === 'payment.success') {
                if (this.config.onSuccess) this.config.onSuccess(event.data.data);
                this.close();
            } else if (event.data.type === 'payment.failed') {
                if (this.config.onFailure) this.config.onFailure(event.data.error);
            }
        }

        close() {
            if (this.modal) {
                document.body.removeChild(this.modal);
                this.modal = null;
                window.removeEventListener('message', this.handleMessage);
            }
        }
    }

    // Expose to Global Scope
    window.PaymentGateway = PaymentGateway;
})();