import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import CustomerChat from "./pages/CustomerChat";
import AgentConsole from "./pages/AgentConsole";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/console" replace />} />
        <Route path="/console" element={<AgentConsole />} />
        <Route path="/chat" element={<CustomerChat />} />
        <Route path="*" element={<Navigate to="/console" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
