import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import Dashboard from './Dashboard';
import WebhookConfig from './WebhookConfig';
import ApiDocs from './ApiDocs';
import './App.css';

function App() {
  return (
    <Router>
      <div className="app-layout">
        <aside className="sidebar">
          <div className="brand">🚀 Gateway</div>
          <nav>
            <Link to="/">Transactions</Link>
            <Link to="/webhooks">Webhooks</Link>
            <Link to="/docs">API Docs</Link>
          </nav>
        </aside>
        
        <main className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/webhooks" element={<WebhookConfig />} />
            <Route path="/docs" element={<ApiDocs />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;