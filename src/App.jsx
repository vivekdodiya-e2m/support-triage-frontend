
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { MessageSquare, LayoutDashboard } from "lucide-react";

import CustomerChat from "./pages/CustomerChat";
import AgentConsole from "./pages/AgentConsole";
import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">

        <aside className="sidebar">
          <div className="brand">
            <div className="brand-icon">S</div>
            <div>
              <h2>SupportFlow</h2>
              <span>AI Support Platform</span>
            </div>
          </div>

          <p className="nav-heading">WORKSPACE</p>

          <nav>
            <Link to="/" className="nav-link">
              <MessageSquare size={18} />
              Customer Chat
            </Link>

            <Link to="/console" className="nav-link">
              <LayoutDashboard size={18} />
              Agent Console
            </Link>
          </nav>

          <div className="sidebar-footer">
            <span className="status-dot"></span>
            Backend integration pending
          </div>
        </aside>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<CustomerChat />} />
            <Route path="/console" element={<AgentConsole />} />
          </Routes>
        </main>

      </div>
    </BrowserRouter>
  );
}

export default App;
