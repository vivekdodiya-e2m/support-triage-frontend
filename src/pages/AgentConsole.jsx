import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutGrid,
  MessageSquare,
  ArrowLeftRight,
  Ticket,
  Search,
  ExternalLink,
  Sparkles,
  Activity,
  CheckCircle2,
  Users,
  ChevronRight,
  X,
  Bot,
  LogOut,
  LogIn,
} from "lucide-react";

import CustomerChat from "./CustomerChat";
import FormattedText from "../components/FormattedText";
import {
  getConversations,
  getTickets,
  getHandoffs,
  getConversationTimeline,
  getLlmMetrics,
  updateTicketStatus,
  assignTicket,
  updateTicketPriority,
  login,
  signup,
  logout,
  getStoredUser,
} from "../services/api";

const AGENT_LABELS = {
  billing: "Billing Agent",
  technical: "Technical Agent",
  sales: "Sales Agent",
  human: "Human Support",
  router: "Router",
};

const CATEGORY_LABELS = {
  billing: "Billing",
  technical: "Technical Support",
  sales: "Sales",
  human: "Human Support",
  router: "General",
};

function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "CU";
}

function formatRelativeTime(iso) {
  if (!iso) return "Just now";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function formatShortDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getTicketPreview(summary = "") {
  const reasonMatch = summary.match(/Reason:\s*(.+)/);
  const text = reasonMatch ? reasonMatch[1] : summary;
  return text.length > 100 ? `${text.slice(0, 100)}...` : text;
}

function getConversationStatusBadge(conv) {
  if (conv.status === "human_completed") {
    return { label: "Human Completed", cls: "resolved" };
  }
  if (conv.status === "resolved") {
    return { label: "AI Resolved", cls: "resolved" };
  }
  if (conv.current_agent === "human") {
    return { label: "Escalated", cls: "escalated" };
  }
  return { label: "Active", cls: "active" };
}

export default function AgentConsole() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [conversations, setConversations] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [handoffs, setHandoffs] = useState([]);
  const [llmMetrics, setLlmMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedConversation, setSelectedConversation] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [activeChatId, setActiveChatId] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  const [updatingTicketId, setUpdatingTicketId] = useState(null);

  const [currentUser, setCurrentUser] = useState(() => getStoredUser());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authRole, setAuthRole] = useState("customer");
  const [authName, setAuthName] = useState("");
  const [authCompany, setAuthCompany] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const userData =
        authMode === "login"
          ? await login(authEmail, authPassword, authRole)
          : await signup({
              name: authName,
              email: authEmail,
              company: authCompany,
              password: authPassword,
            });
      setCurrentUser(userData);
      setAuthModalOpen(false);
      await loadDashboard();
    } catch (err) {
      setAuthError(
        err?.response?.data?.detail || "Authentication failed. Please try again."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const refreshWorkspaceData = async () => {
    const token = localStorage.getItem("supportflow_token");
    const user = getStoredUser();
    if (!token || user?.role === "customer") return;
    try {
      const [convData, ticketData, handoffData, metricsData] = await Promise.all([
        getConversations(),
        getTickets(),
        getHandoffs(),
        getLlmMetrics().catch(() => null),
      ]);
      setConversations(convData.conversations || []);
      setTickets(ticketData.tickets || []);
      setHandoffs(handoffData.handoffs || []);
      if (metricsData) setLlmMetrics(metricsData);
    } catch {
      // ignore background refresh failures
    }
  };

  const switchTab = (tab) => {
    setActiveTab(tab);
    if (tab !== "chatbot") {
      refreshWorkspaceData();
    }
  };

  const handleLogout = () => {
    logout();
    setCurrentUser(null);
    setConversations([]);
    setTickets([]);
    setHandoffs([]);
    setActiveChatId(null);
  };

  const loadDashboard = async () => {
    const token = localStorage.getItem("supportflow_token");
    const user = getStoredUser();
    if (!token || user?.role === "customer") {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [convData, ticketData, handoffData, metricsData] = await Promise.all([
        getConversations(),
        getTickets(),
        getHandoffs(),
        getLlmMetrics().catch(() => null),
      ]);

      setConversations(convData.conversations || []);
      setTickets(ticketData.tickets || []);
      setHandoffs(handoffData.handoffs || []);
      if (metricsData) setLlmMetrics(metricsData);
    } catch (err) {
      console.error(err);
      setError("Could not load workspace data. Check backend connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const openConversation = async (conversationId) => {
    setSelectedConversation(conversationId);
    setTimelineLoading(true);
    try {
      const data = await getConversationTimeline(conversationId);
      setTimeline(data.timeline || []);
    } catch (err) {
      console.error(err);
      setTimeline([]);
    } finally {
      setTimelineLoading(false);
    }
  };

  const handleTicketStatusChange = async (ticketId, nextStatus) => {
    try {
      setUpdatingTicketId(ticketId);
      const updated = await updateTicketStatus(ticketId, nextStatus);
      setTickets((prev) =>
        nextStatus === "resolved"
          ? prev.filter((t) => t.id !== ticketId)
          : prev.map((t) => (t.id === ticketId ? { ...t, ...updated } : t))
      );
      if (nextStatus === "resolved" && selectedTicket?.id === ticketId) {
        setSelectedTicket(null);
      }
      await refreshWorkspaceData();
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const handleTicketAssign = async (ticketId, assignedTeam) => {
    try {
      setUpdatingTicketId(ticketId);
      const updated = await assignTicket(ticketId, assignedTeam);
      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, ...updated } : t))
      );
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const handleTicketPriorityChange = async (ticketId, priority) => {
    try {
      setUpdatingTicketId(ticketId);
      const updated = await updateTicketPriority(ticketId, priority);
      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, ...updated } : t))
      );
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const activeCount = useMemo(
    () => conversations.filter((c) => c.status === "open" && c.current_agent !== "human").length,
    [conversations]
  );
  const aiResolvedCount = useMemo(
    () => conversations.filter((c) => c.status === "resolved").length,
    [conversations]
  );
  const escalatedCount = useMemo(
    () => conversations.filter((c) => c.current_agent === "human" && c.status === "open").length,
    [conversations]
  );
  const openTickets = useMemo(
    () => tickets.filter((t) => t.status !== "resolved"),
    [tickets]
  );

  const activityChart = useMemo(() => {
    const days = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const label = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      days.push({ key, label, total: 0, resolved: 0 });
    }

    const byKey = Object.fromEntries(days.map((d) => [d.key, d]));
    for (const conv of conversations) {
      if (!conv.created_at) continue;
      const d = new Date(conv.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (byKey[key]) {
        byKey[key].total += 1;
        if (conv.status === "resolved") {
          byKey[key].resolved += 1;
        }
      }
    }

    const maxVal = Math.max(1, ...days.map((d) => d.total));
    const width = 600;
    const leftPad = 36;
    const rightPad = 20;
    const topPad = 16;
    const bottomY = 138;
    const plotH = bottomY - topPad;
    const stepX = (width - leftPad - rightPad) / (days.length - 1);

    const points = days.map((d, idx) => {
      const x = leftPad + idx * stepX;
      const yTotal = bottomY - (d.total / maxVal) * plotH;
      const yResolved = bottomY - (d.resolved / maxVal) * plotH;
      return { ...d, x, yTotal, yResolved };
    });

    return {
      points,
      maxVal,
      totalLine: points.map((p) => `${p.x},${p.yTotal}`).join(" "),
      resolvedLine: points.map((p) => `${p.x},${p.yResolved}`).join(" "),
    };
  }, [conversations]);

  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      const matchesSearch =
        !searchQuery ||
        c.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(c.conversation_id).includes(searchQuery);
      const badge = getConversationStatusBadge(c);
      const matchesStatus =
        statusFilter === "all" ||
        badge.cls === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [conversations, searchQuery, statusFilter]);

  const tabTitle =
    activeTab.charAt(0).toUpperCase() + activeTab.slice(1);

  if (!currentUser) {
    return (
      <div
        className="sf-chat-page"
        style={{ justifyContent: "center" }}
      >
        <div className="sf-card" style={{ width: 420, maxWidth: "92vw" }}>
          <div className="sf-brand" style={{ padding: "0 0 16px" }}>
            <div className="sf-brand-icon">
              <Sparkles size={16} />
            </div>
            <span>
              SupportFlow <span className="sf-brand-ai">AI</span>
            </span>
          </div>

          <p style={{ fontSize: 13.5, color: "#94a3b8", marginBottom: 16 }}>
            Sign in or create an account to access the SupportFlow workspace.
          </p>

          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <button
              className={authMode === "login" ? "sf-btn-primary" : "sf-btn-ghost"}
              onClick={() => {
                setAuthMode("login");
                setAuthError("");
              }}
            >
              Log In
            </button>
            <button
              className={authMode === "signup" ? "sf-btn-primary" : "sf-btn-ghost"}
              onClick={() => {
                setAuthMode("signup");
                setAuthError("");
              }}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {authMode === "signup" && (
              <>
                <input
                  className="sf-select"
                  placeholder="Full name"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  required
                />
                <input
                  className="sf-select"
                  placeholder="Company (optional)"
                  value={authCompany}
                  onChange={(e) => setAuthCompany(e.target.value)}
                />
              </>
            )}
            <input
              className="sf-select"
              type="email"
              placeholder="Email address"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              required
            />
            <input
              className="sf-select"
              type="password"
              placeholder="Password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              required
            />
            {authMode === "login" && (
              <select
                className="sf-select"
                value={authRole}
                onChange={(e) => setAuthRole(e.target.value)}
              >
                <option value="customer">Customer</option>
                <option value="admin">Admin</option>
              </select>
            )}
            {authError && (
              <div style={{ color: "#ef4444", fontSize: 13 }}>{authError}</div>
            )}
            <button
              type="submit"
              className="sf-btn-primary"
              style={{ justifyContent: "center" }}
              disabled={authLoading}
            >
              {authLoading
                ? "Please wait..."
                : authMode === "login"
                ? "Log In"
                : "Create Account"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (currentUser.role === "customer") {
    return (
      <CustomerChat
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="sf-shell">
      {/* Sidebar */}
      <aside className="sf-sidebar">
        <div className="sf-brand">
          <div className="sf-brand-icon">
            <Sparkles size={16} />
          </div>
          <span>
            SupportFlow <span className="sf-brand-ai">AI</span>
          </span>
        </div>

        <div className="sf-workspace-card">
          <div className="sf-workspace-avatar">H</div>
          <div>
            <div className="sf-workspace-title">Hosting Operations</div>
            <div className="sf-workspace-sub">Support workspace</div>
          </div>
        </div>

        <div className="sf-nav-label">WORKSPACE</div>
        <nav className="sf-nav">
          <button
            className={`sf-nav-item ${activeTab === "dashboard" ? "active" : ""}`}
            onClick={() => switchTab("dashboard")}
          >
            <LayoutGrid size={16} /> Dashboard
          </button>
          <button
            className={`sf-nav-item ${activeTab === "conversations" ? "active" : ""}`}
            onClick={() => switchTab("conversations")}
          >
            <MessageSquare size={16} /> Conversations
          </button>
          <button
            className={`sf-nav-item ${activeTab === "handoffs" ? "active" : ""}`}
            onClick={() => switchTab("handoffs")}
          >
            <ArrowLeftRight size={16} /> Handoffs
          </button>
          <button
            className={`sf-nav-item ${activeTab === "tickets" ? "active" : ""}`}
            onClick={() => switchTab("tickets")}
          >
            <Ticket size={16} /> Tickets
          </button>
          <button
            className={`sf-nav-item ${activeTab === "chatbot" ? "active" : ""}`}
            onClick={() => switchTab("chatbot")}
          >
            <Bot size={16} /> Chatbot
          </button>
        </nav>

        {conversations.length > 0 && (
          <div style={{ marginTop: 14, borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
            <div className="sf-nav-label">RECENT CHATS</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 160, overflowY: "auto" }}>
              {conversations.slice(0, 8).map((c) => (
                <button
                  key={c.conversation_id}
                  className={`sf-nav-item ${activeTab === "chatbot" && activeChatId === c.conversation_id ? "active" : ""}`}
                  style={{ padding: "6px 10px", fontSize: 12.5 }}
                  onClick={() => {
                    setActiveChatId(c.conversation_id);
                    setActiveTab("chatbot");
                  }}
                >
                  <MessageSquare size={13} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    #{c.conversation_id} · {c.customer_name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="sf-sidebar-footer">
          {currentUser ? (
            <div className="sf-user-card" style={{ justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div className="sf-user-avatar">{getInitials(currentUser.name || "AM")}</div>
                <div>
                  <div className="sf-user-name">{currentUser.name || "User"}</div>
                  <div className="sf-user-role" style={{ textTransform: "capitalize" }}>
                    {currentUser.role || "agent"}
                  </div>
                </div>
              </div>
              <button
                className="sf-btn-ghost"
                style={{ padding: "6px 8px" }}
                title="Log out"
                onClick={handleLogout}
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              className="sf-btn-primary"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => setAuthModalOpen(true)}
            >
              <LogIn size={14} /> Log In / Sign Up
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="sf-main">
        <header className="sf-topbar">
          <div className="sf-breadcrumb">
            <span>Workspace</span>
            <span>›</span>
            <strong>{tabTitle}</strong>
          </div>

          <div className="sf-topbar-actions">
            <Link to="/chat" className="sf-chat-link">
              <MessageSquare size={14} /> Customer Chat <ExternalLink size={13} />
            </Link>
          </div>
        </header>

        <main className="sf-content">
          {loading ? (
            <div className="sf-card">Loading workspace data...</div>
          ) : error ? (
            <div className="sf-card">
              <p style={{ marginBottom: 12 }}>{error}</p>
              <button className="sf-btn-primary" onClick={loadDashboard}>
                Try Again
              </button>
            </div>
          ) : (
            <>
              {/* DASHBOARD VIEW */}
              {activeTab === "dashboard" && (
                <>
                  <section className="sf-kpi-grid">
                    <div className="sf-kpi-card">
                      <div className="sf-kpi-top">
                        <span className="sf-kpi-icon"><MessageSquare size={15} /></span>
                        Total Conversations
                      </div>
                      <div className="sf-kpi-value">{conversations.length}</div>
                      <div className="sf-kpi-sub">Across all support channels</div>
                    </div>
                    <div className="sf-kpi-card">
                      <div className="sf-kpi-top">
                        <span className="sf-kpi-icon"><Activity size={15} /></span>
                        Active Conversations
                      </div>
                      <div className="sf-kpi-value">{activeCount}</div>
                      <div className="sf-kpi-sub">Currently in progress</div>
                    </div>
                    <div className="sf-kpi-card">
                      <div className="sf-kpi-top">
                        <span className="sf-kpi-icon"><CheckCircle2 size={15} /></span>
                        AI Resolved
                      </div>
                      <div className="sf-kpi-value">{aiResolvedCount}</div>
                      <div className="sf-kpi-sub">Handled by specialist agents</div>
                    </div>
                    <div className="sf-kpi-card">
                      <div className="sf-kpi-top">
                        <span className="sf-kpi-icon"><Users size={15} /></span>
                        Human Escalations
                      </div>
                      <div className="sf-kpi-value">{escalatedCount}</div>
                      <div className="sf-kpi-sub">Transferred to human support</div>
                    </div>
                  </section>

                  <section className="sf-dash-grid">
                    <div className="sf-card">
                      <div className="sf-card-header">
                        <div>
                          <h3>Conversation activity</h3>
                          <p>Conversation volume and AI resolutions</p>
                        </div>
                        <span className="sf-select">Last 7 days</span>
                      </div>
                      <div style={{ display: "flex", gap: 16, fontSize: 12, color: "var(--text-secondary)", marginBottom: 8 }}>
                        <span><span style={{ color: "#7c5cff" }}>●</span> Conversations</span>
                        <span><span style={{ color: "#10b981" }}>●</span> AI resolved</span>
                      </div>
                      <svg viewBox="0 0 600 165" width="100%" height="165">
                        {[0, 0.5, 1].map((ratio) => {
                          const y = 138 - ratio * 122;
                          const val = Math.round(ratio * activityChart.maxVal);
                          return (
                            <g key={ratio}>
                              <line x1="36" y1={y} x2="580" y2={y} stroke="#1e2235" strokeDasharray="3 3" />
                              <text x="6" y={y + 4} fill="#64748b" fontSize="11">{val}</text>
                            </g>
                          );
                        })}
                        <polyline
                          fill="none"
                          stroke="#7c5cff"
                          strokeWidth="2.5"
                          points={activityChart.totalLine}
                        />
                        <polyline
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="2.5"
                          points={activityChart.resolvedLine}
                        />
                        {activityChart.points.map((p) => (
                          <g key={p.key}>
                            <circle cx={p.x} cy={p.yTotal} r="4" fill="#7c5cff">
                              <title>{`${p.label}: ${p.total} conversations, ${p.resolved} AI resolved`}</title>
                            </circle>
                            <circle cx={p.x} cy={p.yResolved} r="3.5" fill="#10b981">
                              <title>{`${p.label}: ${p.resolved} AI resolved`}</title>
                            </circle>
                            <text x={p.x} y="158" textAnchor="middle" fill="#64748b" fontSize="11">
                              {p.label}
                            </text>
                          </g>
                        ))}
                      </svg>
                    </div>

                    <div className="sf-card">
                      <div className="sf-card-header">
                        <div>
                          <h3>Agent status</h3>
                          <p>Specialist agents in this workspace</p>
                        </div>
                      </div>
                      <div className="sf-agent-list">
                        <div className="sf-agent-row">
                          <div className="sf-agent-info">
                            <span className="sf-kpi-icon"><Ticket size={14} /></span>
                            <div>
                              <div className="sf-agent-name">Billing Agent</div>
                              <div className="sf-agent-desc">Invoices & payments</div>
                            </div>
                          </div>
                          <span className="sf-pill resolved"><span className="sf-dot" /> Online</span>
                        </div>
                        <div className="sf-agent-row">
                          <div className="sf-agent-info">
                            <span className="sf-kpi-icon"><Activity size={14} /></span>
                            <div>
                              <div className="sf-agent-name">Technical Agent</div>
                              <div className="sf-agent-desc">Hosting & diagnostics</div>
                            </div>
                          </div>
                          <span className="sf-pill resolved"><span className="sf-dot" /> Online</span>
                        </div>
                        <div className="sf-agent-row">
                          <div className="sf-agent-info">
                            <span className="sf-kpi-icon"><Sparkles size={14} /></span>
                            <div>
                              <div className="sf-agent-name">Sales Agent</div>
                              <div className="sf-agent-desc">Plans & upgrades</div>
                            </div>
                          </div>
                          <span className="sf-pill resolved"><span className="sf-dot" /> Online</span>
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="sf-card" style={{ marginBottom: 20 }}>
                    <div className="sf-card-header">
                      <div>
                        <h3>LLM provider traffic</h3>
                        <p>Recent API calls to Groq (primary) and NVIDIA NIM (failover)</p>
                      </div>
                      <span className="sf-pill active">
                        Failovers: {llmMetrics?.failovers ?? 0}
                      </span>
                    </div>

                    {(() => {
                      const groqCalls = llmMetrics?.groq?.calls ?? 0;
                      const nvidiaCalls = llmMetrics?.nvidia?.calls ?? 0;
                      const totalCalls = groqCalls + nvidiaCalls;
                      const groqPct = totalCalls > 0 ? Math.round((groqCalls / totalCalls) * 100) : 50;
                      const nvidiaPct = totalCalls > 0 ? 100 - groqPct : 50;
                      return (
                        <>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 14, marginBottom: 14 }}>
                            <div className="sf-agent-row">
                              <div>
                                <div className="sf-agent-name">Groq (Primary)</div>
                                <div className="sf-agent-desc">
                                  {llmMetrics?.groq?.model || "openai/gpt-oss-20b"} · {llmMetrics?.groq?.success ?? 0} ok / {llmMetrics?.groq?.rate_limited ?? 0} rate-limited
                                </div>
                              </div>
                              <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: 22, fontWeight: 700, color: "#a78bfa" }}>{groqCalls}</div>
                                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>calls</div>
                              </div>
                            </div>

                            <div className="sf-agent-row">
                              <div>
                                <div className="sf-agent-name">NVIDIA NIM (Fallback)</div>
                                <div className="sf-agent-desc">
                                  {llmMetrics?.nvidia?.model || "meta/llama-3.1-70b-instruct"} · {llmMetrics?.nvidia?.success ?? 0} ok / {llmMetrics?.nvidia?.rate_limited ?? 0} rate-limited
                                </div>
                              </div>
                              <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: 22, fontWeight: 700, color: "#34d399" }}>{nvidiaCalls}</div>
                                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>calls</div>
                              </div>
                            </div>
                          </div>

                          <div style={{ height: 8, borderRadius: 999, overflow: "hidden", background: "var(--bg-canvas)", display: "flex", marginBottom: 12 }}>
                            <div style={{ width: `${groqPct}%`, background: "#7c5cff", transition: "width 0.3s ease" }} />
                            <div style={{ width: `${nvidiaPct}%`, background: "#10b981", transition: "width 0.3s ease" }} />
                          </div>

                          {llmMetrics?.recent?.length > 0 && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                              {llmMetrics.recent.slice(0, 8).map((ev, i) => (
                                <span
                                  key={i}
                                  className={`sf-pill ${ev.outcome === "success" ? (ev.provider === "nvidia" ? "resolved" : "active") : "escalated"}`}
                                  style={{ fontSize: 11 }}
                                >
                                  {ev.provider.toUpperCase()} · {ev.outcome === "success" ? "OK" : ev.outcome === "rate_limited" ? "429" : "ERR"}
                                </span>
                              ))}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </section>

                  <section className="sf-card">
                    <div className="sf-card-header">
                      <div>
                        <h3>Recent conversations</h3>
                        <p>The latest activity across your support agents</p>
                      </div>
                      <button
                        className="sf-btn-ghost"
                        onClick={() => setActiveTab("conversations")}
                      >
                        View all →
                      </button>
                    </div>
                    <div className="sf-table-wrap">
                      <table className="sf-table">
                        <thead>
                          <tr>
                            <th>Customer</th>
                            <th>Current agent</th>
                            <th>Status</th>
                            <th>Updated</th>
                          </tr>
                        </thead>
                        <tbody>
                          {conversations.slice(0, 5).map((conv) => {
                            const badge = getConversationStatusBadge(conv);
                            return (
                              <tr
                                key={conv.conversation_id}
                                className="clickable"
                                onClick={() => openConversation(conv.conversation_id)}
                              >
                                <td>
                                  <div className="sf-customer-cell">
                                    <span className="sf-initials">{getInitials(conv.customer_name)}</span>
                                    <span>{conv.customer_name}</span>
                                  </div>
                                </td>
                                <td>{AGENT_LABELS[conv.current_agent] || conv.current_agent}</td>
                                <td>
                                  <span className={`sf-pill ${badge.cls}`}>
                                    ● {badge.label}
                                  </span>
                                </td>
                                <td>{formatRelativeTime(conv.created_at)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}

              {/* CONVERSATIONS VIEW */}
              {activeTab === "conversations" && (
                <>
                  <div className="sf-page-header">
                    <h1>Conversations</h1>
                    <p>Review customer chats, specialist assignments, and routing history.</p>
                  </div>

                  <div className="sf-toolbar">
                    <div className="sf-search">
                      <Search size={15} color="#64748b" />
                      <input
                        type="text"
                        placeholder="Search conversations..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                    <select
                      className="sf-select"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="all">All statuses</option>
                      <option value="active">Active</option>
                      <option value="escalated">Escalated</option>
                      <option value="resolved">AI Resolved</option>
                    </select>
                  </div>

                  <div className="sf-table-wrap">
                    <table className="sf-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Current agent</th>
                          <th>Category</th>
                          <th>Status</th>
                          <th>CSAT</th>
                          <th>Updated</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredConversations.map((conv) => {
                          const badge = getConversationStatusBadge(conv);
                          return (
                            <tr
                              key={conv.conversation_id}
                              className="clickable"
                              onClick={() => openConversation(conv.conversation_id)}
                            >
                              <td>
                                <div className="sf-customer-cell">
                                  <span className="sf-initials">{getInitials(conv.customer_name)}</span>
                                  <span>{conv.customer_name}</span>
                                </div>
                              </td>
                              <td>{AGENT_LABELS[conv.current_agent] || conv.current_agent}</td>
                              <td>{CATEGORY_LABELS[conv.current_agent] || "General"}</td>
                              <td>
                                <span className={`sf-pill ${badge.cls}`}>● {badge.label}</span>
                              </td>
                              <td>
                                {conv.rating ? (
                                  <span style={{ color: "#fbbf24", fontWeight: 600 }}>
                                    ★ {conv.rating}/5
                                  </span>
                                ) : (
                                  <span style={{ color: "#64748b" }}>—</span>
                                )}
                              </td>
                              <td>{formatRelativeTime(conv.created_at)}</td>
                              <td><ChevronRight size={15} color="#64748b" /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* HANDOFFS VIEW */}
              {activeTab === "handoffs" && (
                <>
                  <div className="sf-page-header">
                    <h1>Handoffs</h1>
                    <p>See why conversations moved between specialists or to human support.</p>
                  </div>

                  <div className="sf-handoff-grid">
                    {handoffs.map((h) => (
                      <div key={h.id} className="sf-handoff-card">
                        <div className="sf-handoff-meta">
                          <span>#SF-{h.conversation_id} · {h.customer_name}</span>
                          <span>{formatShortDate(h.created_at)}</span>
                        </div>
                        <div className="sf-handoff-route">
                          <span>{AGENT_LABELS[h.from_agent] || h.from_agent}</span>
                          <span>→</span>
                          <span>{AGENT_LABELS[h.to_agent] || h.to_agent}</span>
                        </div>
                        <div className="sf-handoff-box">
                          <strong>Reason</strong>
                          {h.reason}
                        </div>
                        <div className="sf-handoff-box">
                          <strong>Context summary</strong>
                          {h.summary}
                        </div>
                        <button
                          className="sf-btn-ghost"
                          onClick={() => openConversation(h.conversation_id)}
                        >
                          View conversation →
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* TICKETS VIEW */}
              {activeTab === "tickets" && (
                <>
                  <div className="sf-page-header">
                    <h1>Tickets</h1>
                    <p>Track escalated issues and update their status in the support queue.</p>
                  </div>

                  <div className="sf-table-wrap">
                    <table className="sf-table">
                      <thead>
                        <tr>
                          <th>Ticket / Customer</th>
                          <th>Issue summary</th>
                          <th>Priority</th>
                          <th>Assigned team</th>
                          <th>Ticket status</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {openTickets.length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ textAlign: "center", color: "var(--text-muted)", padding: 28 }}>
                              All tickets are resolved.
                            </td>
                          </tr>
                        ) : (
                          openTickets.map((t) => (
                          <tr key={t.id}>
                            <td>
                              <div style={{ fontWeight: 600, color: "#a78bfa" }}>
                                {t.ticket_number} · {t.customer_name || `Conv #${t.conversation_id}`}
                              </div>
                              <div style={{ fontSize: 12, color: "#64748b" }}>
                                {t.customer_email || ""}
                              </div>
                            </td>
                            <td style={{ maxWidth: 340, color: "var(--text-secondary)" }}>
                              {getTicketPreview(t.summary)}
                            </td>
                            <td>
                              <select
                                className={`sf-select sf-priority-${t.priority}`}
                                value={t.priority}
                                disabled={updatingTicketId === t.id}
                                onChange={(e) => handleTicketPriorityChange(t.id, e.target.value)}
                              >
                                <option value="low">Low</option>
                                <option value="normal">Normal</option>
                                <option value="high">High</option>
                                <option value="urgent">Urgent</option>
                              </select>
                            </td>
                            <td>
                              <select
                                className="sf-select"
                                value={t.assigned_team}
                                disabled={updatingTicketId === t.id}
                                onChange={(e) => handleTicketAssign(t.id, e.target.value)}
                              >
                                <option value="human_support">human_support</option>
                                <option value="billing_team">billing_team</option>
                                <option value="tech_ops">tech_ops</option>
                                <option value="sales_team">sales_team</option>
                              </select>
                            </td>
                            <td>
                              <select
                                className="sf-select"
                                value={t.status}
                                disabled={updatingTicketId === t.id}
                                onChange={(e) => handleTicketStatusChange(t.id, e.target.value)}
                              >
                                <option value="open">Open</option>
                                <option value="resolved">Resolved</option>
                              </select>
                            </td>
                            <td>
                              <button
                                className="sf-btn-ghost"
                                style={{ padding: "6px 10px", fontSize: 12 }}
                                onClick={() => setSelectedTicket(t)}
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              {/* CHATBOT VIEW */}
              {activeTab === "chatbot" && (
                <CustomerChat
                  embedded
                  selectedChatId={activeChatId}
                  onConversationCreated={refreshWorkspaceData}
                  onNewChat={() => setActiveChatId(null)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Auth Modal (Login / Sign Up) */}
      {authModalOpen && (
        <div
          className="sf-drawer-backdrop"
          style={{ justifyContent: "center", alignItems: "center" }}
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="sf-card"
            style={{ width: 420, maxWidth: "92vw" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className={authMode === "login" ? "sf-btn-primary" : "sf-btn-ghost"}
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError("");
                  }}
                >
                  Log In
                </button>
                <button
                  className={authMode === "signup" ? "sf-btn-primary" : "sf-btn-ghost"}
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthError("");
                  }}
                >
                  Sign Up
                </button>
              </div>
              <button className="sf-btn-ghost" onClick={() => setAuthModalOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {authMode === "signup" && (
                <>
                  <input
                    className="sf-select"
                    placeholder="Full name"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    required
                  />
                  <input
                    className="sf-select"
                    placeholder="Company (optional)"
                    value={authCompany}
                    onChange={(e) => setAuthCompany(e.target.value)}
                  />
                </>
              )}
              <input
                className="sf-select"
                type="email"
                placeholder="Email address"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                required
              />
              <input
                className="sf-select"
                type="password"
                placeholder="Password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                required
              />
              {authMode === "login" && (
                <select
                  className="sf-select"
                  value={authRole}
                  onChange={(e) => setAuthRole(e.target.value)}
                >
                  <option value="customer">Customer</option>
                  <option value="admin">Admin</option>
                </select>
              )}
              {authError && (
                <div style={{ color: "#ef4444", fontSize: 13 }}>{authError}</div>
              )}
              <button
                type="submit"
                className="sf-btn-primary"
                style={{ justifyContent: "center" }}
                disabled={authLoading}
              >
                {authLoading
                  ? "Please wait..."
                  : authMode === "login"
                  ? "Log In"
                  : "Create Account"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Detail Drawer */}
      {selectedTicket && (
        <div
          className="sf-drawer-backdrop"
          onClick={() => setSelectedTicket(null)}
        >
          <div className="sf-drawer" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3>{selectedTicket.ticket_number}</h3>
              <button
                className="sf-btn-ghost"
                onClick={() => setSelectedTicket(null)}
              >
                <X size={15} /> Close
              </button>
            </div>
            <div className="sf-timeline-item">
              <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 8 }}>
                <strong>{selectedTicket.customer_name}</strong> · {selectedTicket.customer_email}
              </div>
              <FormattedText text={selectedTicket.summary} />
            </div>
            <button
              className="sf-btn-primary"
              onClick={() => {
                openConversation(selectedTicket.conversation_id);
                setSelectedTicket(null);
              }}
            >
              View Conversation Timeline →
            </button>
          </div>
        </div>
      )}

      {/* Conversation Timeline Drawer */}
      {selectedConversation && (
        <div
          className="sf-drawer-backdrop"
          onClick={() => setSelectedConversation(null)}
        >
          <div className="sf-drawer" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3>Conversation #{selectedConversation}</h3>
              <button
                className="sf-btn-ghost"
                onClick={() => setSelectedConversation(null)}
              >
                <X size={15} /> Close
              </button>
            </div>
            {timelineLoading ? (
              <p>Loading timeline...</p>
            ) : timeline.length === 0 ? (
              <p>No timeline events yet.</p>
            ) : (
              timeline.map((ev) => (
                <div
                  key={`${ev.event_type}-${ev.id}`}
                  className={
                    ev.event_type === "handoff"
                      ? `sf-timeline-handoff ${ev.data.to_agent === "human" ? "human" : ""}`
                      : "sf-timeline-item"
                  }
                >
                  {ev.event_type === "message" ? (
                    <>
                      <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 6 }}>
                        <strong>{ev.data.sender_name || ev.data.sender_type}</strong> · {formatShortDate(ev.created_at)}
                      </div>
                      <FormattedText text={ev.data.content} />
                    </>
                  ) : (
                    <>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                        <span
                          className={`sf-pill ${ev.data.to_agent === "human" ? "escalated" : "active"}`}
                          style={{ fontSize: 11, padding: "2px 8px" }}
                        >
                          <ArrowLeftRight size={11} /> HANDOFF
                        </span>
                        <strong style={{ fontSize: 13, color: "#f8fafc" }}>
                          {ev.data.from_agent} → {ev.data.to_agent}
                        </strong>
                      </div>
                      <div style={{ fontSize: 12.5, color: "#cbd5e1" }}>{ev.data.reason}</div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
