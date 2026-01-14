import { useEffect, useState } from 'react';
import axios from 'axios';
import './App.css'; // We'll style it in a second

function Dashboard() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Function to fetch data
  const fetchPayments = async () => {
    try {
      const response = await axios.get('http://localhost:8000/api/v1/payments');
      setPayments(response.data);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching payments:", error);
      setLoading(false);
    }
  };

  // Fetch immediately, then every 2 seconds (Real-time feel!)
  useEffect(() => {
    fetchPayments();
    const interval = setInterval(fetchPayments, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="dashboard">
      <header>
        <h1>🚀 Payment Gateway Dashboard</h1>
        <div className="status-badge">System Online</div>
      </header>

      <main>
        {loading ? <p>Loading transactions...</p> : (
          <table className="payment-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {payments.map(payment => (
                <tr key={payment.id}>
                  <td className="mono">{payment.id}</td>
                  <td>{payment.currency} {payment.amount}</td>
                  <td>{payment.method.toUpperCase()}</td>
                  <td>
                    <span className={`status ${payment.status}`}>
                      {payment.status.toUpperCase()}
                    </span>
                  </td>
                  <td>{new Date(payment.created_at).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>
    </div>
  );
}

export default Dashboard;