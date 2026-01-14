import { useState, useEffect } from 'react';
import axios from 'axios';

function WebhookConfig() {
  const [logs, setLogs] = useState([]);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [secret, setSecret] = useState('whsec_test_abc123'); // Default for demo

  const fetchLogs = async () => {
    try {
      // Fetch logs from the backend endpoint we added
      const res = await axios.get('http://localhost:8000/api/v1/webhooks', {
        headers: { 'X-Api-Key': 'key_test_123' }
      });
      setLogs(res.data.data);
    } catch (err) {
      console.error("Failed to fetch webhook logs", err);
    }
  };

  const handleRetry = async (logId) => {
    try {
      await axios.post(`http://localhost:8000/api/v1/webhooks/${logId}/retry`, {}, {
        headers: { 'X-Api-Key': 'key_test_123' }
      });
      alert("Retry scheduled!");
      fetchLogs();
    } catch (err) {
      alert("Retry failed");
    }
  };

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, []);

  return (
    <div data-test-id="webhook-config" className="page-container">
      <h2>Webhook Configuration</h2>
      
      <div className="config-card">
        <form data-test-id="webhook-config-form" onSubmit={(e) => e.preventDefault()}>
          <div className="form-group">
            <label>Webhook URL</label>
            <input 
              data-test-id="webhook-url-input"
              type="url" 
              placeholder="https://yoursite.com/webhook"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
          </div>
          
          <div className="form-group">
            <label>Webhook Secret</label>
            <div className="secret-row">
              <span data-test-id="webhook-secret" className="mono-badge">{secret}</span>
              <button data-test-id="regenerate-secret-button" className="secondary-btn">
                Regenerate
              </button>
            </div>
          </div>
          
          <div className="button-row">
            <button data-test-id="save-webhook-button" type="submit" className="primary-btn">
              Save Configuration
            </button>
            <button data-test-id="test-webhook-button" type="button" className="secondary-btn">
              Send Test Webhook
            </button>
          </div>
        </form>
      </div>

      <h3>Webhook Logs</h3>
      <table data-test-id="webhook-logs-table" className="logs-table">
        <thead>
          <tr>
            <th>Event</th>
            <th>Status</th>
            <th>Attempts</th>
            <th>Last Attempt</th>
            <th>Response</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {logs.map(log => (
            <tr key={log.id} data-test-id="webhook-log-item" data-webhook-id={log.id}>
              <td data-test-id="webhook-event">{log.event}</td>
              <td data-test-id="webhook-status">
                <span className={`status-badge ${log.status}`}>{log.status}</span>
              </td>
              <td data-test-id="webhook-attempts">{log.attempts}</td>
              <td data-test-id="webhook-last-attempt">
                {new Date(log.last_attempt_at || log.created_at).toLocaleTimeString()}
              </td>
              <td data-test-id="webhook-response-code">{log.response_code || '-'}</td>
              <td>
                <button 
                  data-test-id="retry-webhook-button" 
                  data-webhook-id={log.id}
                  onClick={() => handleRetry(log.id)}
                  className="retry-btn"
                >
                  Retry
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default WebhookConfig;