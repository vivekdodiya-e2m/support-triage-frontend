
import { useEffect, useState } from "react";

import {
  getConversations,
  getTickets,
  getConversationTimeline,
  updateTicketStatus,
  assignTicket,
  login,
} from "../services/api";

function AgentConsole() {
  // ==========================================
  // DASHBOARD STATE
  // ==========================================

  const [conversations, setConversations] = useState([]);
  const [tickets, setTickets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ==========================================
  // CONVERSATION TIMELINE STATE
  // ==========================================

  const [selectedConversation, setSelectedConversation] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [timelineError, setTimelineError] = useState("");

  // ==========================================
  // TICKET MANAGEMENT STATE
  // ==========================================

  const [ticketFilter, setTicketFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [updatingTicketId, setUpdatingTicketId] = useState(null);
  const [ticketActionMessage, setTicketActionMessage] = useState("");
  const [ticketActionError, setTicketActionError] = useState("");

  const handleTicketStatusChange = async (ticketId, nextStatus) => {
    try {
      setUpdatingTicketId(ticketId);
      setTicketActionMessage("");
      setTicketActionError("");

      const updated = await updateTicketStatus(ticketId, nextStatus);

      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, ...updated } : t))
      );

      if (selectedTicket && selectedTicket.id === ticketId) {
        setSelectedTicket((prev) => ({ ...prev, ...updated }));
      }

      setTicketActionMessage(
        `Ticket ${updated.ticket_number} marked as ${updated.status}.`
      );
      await loadDashboard();
    } catch (err) {
      console.error(err);
      setTicketActionError("Failed to update ticket status.");
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const handleTicketAssign = async (ticketId, assignedTeam) => {
    try {
      setUpdatingTicketId(ticketId);
      setTicketActionMessage("");
      setTicketActionError("");

      const updated = await assignTicket(ticketId, assignedTeam);

      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, ...updated } : t))
      );

      if (selectedTicket && selectedTicket.id === ticketId) {
        setSelectedTicket((prev) => ({ ...prev, ...updated }));
      }

      setTicketActionMessage(
        `Ticket ${updated.ticket_number} assigned to ${updated.assigned_team}.`
      );
      await loadDashboard();
    } catch (err) {
      console.error(err);
      setTicketActionError("Failed to assign ticket.");
    } finally {
      setUpdatingTicketId(null);
    }
  };

  // ==========================================
  // LOAD DASHBOARD DATA
  // ==========================================

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      if (!localStorage.getItem("supportflow_token")) {
        await login("admin@supportflow.test", "demo-admin", "admin");
      }

      const [conversationData, ticketData] = await Promise.all([
        getConversations(),
        getTickets(),
      ]);

      setConversations(conversationData.conversations || []);
      setTickets(ticketData.tickets || []);
    } catch (err) {
      console.error("Dashboard loading error:", err);
      setError("Could not load dashboard data. Check backend connection.");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // LOAD CONVERSATION TIMELINE
  // ==========================================

  const openConversation = async (conversationId) => {
    setSelectedConversation(conversationId);
    setTimeline([]);
    setTimelineError("");
    setTimelineLoading(true);

    try {
      const data = await getConversationTimeline(conversationId);

      setTimeline(data.timeline || []);
    } catch (err) {
      console.error("Timeline loading error:", err);
      setTimelineError("Could not load conversation timeline.");
    } finally {
      setTimelineLoading(false);
    }
  };

  // ==========================================
  // INITIAL DASHBOARD LOAD
  // ==========================================

  useEffect(() => {
    loadDashboard();
  }, []);

  // ==========================================
  // DASHBOARD CALCULATIONS
  // ==========================================

  const openTickets = tickets.filter(
    (ticket) => ticket.status === "open"
  ).length;

  const resolvedTickets = tickets.filter(
    (ticket) => ticket.status === "resolved"
  ).length;

  const openConversations = conversations.filter(
    (conversation) => conversation.status === "open"
  ).length;

  const filteredTickets = tickets.filter((ticket) => {
    if (ticketFilter !== "all" && ticket.status !== ticketFilter) return false;
    if (priorityFilter !== "all" && ticket.priority !== priorityFilter)
      return false;
    if (teamFilter !== "all" && ticket.assigned_team !== teamFilter)
      return false;

    return true;
  });

  // ==========================================
  // LOADING AND ERROR STATES
  // ==========================================

  if (loading) {
    return (
      <div className="dashboard-message">
        Loading dashboard...
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-message">
        <p>{error}</p>
        <button onClick={loadDashboard}>Try Again</button>
      </div>
    );
  }

  // ==========================================
  // MAIN DASHBOARD
  // ==========================================

  return (
    <div className="agent-dashboard">

      {/* =====================================
          DASHBOARD HEADER
      ====================================== */}

      <header className="dashboard-header">
        <div>
          <h1>Agent Console</h1>
          <p>
            Monitor conversations, agent handoffs and support tickets.
          </p>
        </div>

        <button onClick={loadDashboard}>
          Refresh
        </button>
      </header>

      {/* =====================================
          DASHBOARD STATISTICS
      ====================================== */}

      <section className="dashboard-stats">

        <div className="stat-card">
          <span>Total Conversations</span>
          <h2>{conversations.length}</h2>
        </div>

        <div className="stat-card">
          <span>Open Conversations</span>
          <h2>{openConversations}</h2>
        </div>

        <div className="stat-card">
          <span>Total Tickets</span>
          <h2>{tickets.length}</h2>
        </div>

        <div className="stat-card">
          <span>Open Tickets</span>
          <h2>{openTickets}</h2>
        </div>

      </section>

      {/* =====================================
          CONVERSATION INBOX
      ====================================== */}

      <section className="dashboard-section">

        <h2>Conversation Inbox</h2>

        {conversations.length === 0 ? (
          <p>No conversations found.</p>
        ) : (

          <div className="table-container">

            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Customer</th>
                  <th>Assigned Agent</th>
                  <th>Priority</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>

                {conversations.map((conversation) => (

                  <tr
                    key={conversation.conversation_id}
                    onClick={() =>
                      openConversation(conversation.conversation_id)
                    }
                    className={`clickable-row ${
                      selectedConversation === conversation.conversation_id
                        ? "selected-row"
                        : ""
                    }`}
                  >

                    <td>
                      #{conversation.conversation_id}
                    </td>

                    <td>
                      {conversation.customer_name}
                    </td>

                    <td>
                      {conversation.current_agent}
                    </td>

                    <td>
                      <span className={`priority ${conversation.priority}`}>
                        {conversation.priority}
                      </span>
                    </td>

                    <td>
                      <span className={`status ${conversation.status}`}>
                        {conversation.status}
                      </span>
                    </td>

                  </tr>

                ))}

              </tbody>
            </table>

          </div>
        )}

        <p className="table-hint">
          Click any conversation to view its complete timeline.
        </p>

      </section>

      {/* =====================================
          CONVERSATION TIMELINE
      ====================================== */}

      {selectedConversation !== null && (

        <section className="dashboard-section">

          <div className="timeline-header">

            <div>
              <h2>
                Conversation #{selectedConversation}
              </h2>

              <p>
                Messages and agent handoffs
              </p>
            </div>

            <button
              onClick={() => {
                setSelectedConversation(null);
                setTimeline([]);
                setTimelineError("");
              }}
            >
              Close
            </button>

          </div>

          {timelineLoading && (
            <p className="dashboard-message">
              Loading conversation timeline...
            </p>
          )}

          {timelineError && (
            <p className="timeline-error">
              {timelineError}
            </p>
          )}

          {!timelineLoading &&
            !timelineError &&
            timeline.length === 0 && (
              <p>No timeline events found.</p>
            )}

          {!timelineLoading &&
            !timelineError &&
            timeline.length > 0 && (

              <div className="timeline">

                {timeline.map((event) => (

                  <div
                    key={`${event.event_type}-${event.id}`}
                    className="timeline-event"
                  >

                    <div
                      className={`timeline-dot ${
                        event.event_type === "handoff"
                          ? "handoff-dot"
                          : "message-dot"
                      }`}
                    />

                    <div className="timeline-content">

                      {event.event_type === "message" ? (

                        <>
                          <span className="timeline-type">
                            {event.data.sender_name ||
                              event.data.sender_type ||
                              "Message"}
                          </span>

                          <p>{event.data.content}</p>
                        </>

                      ) : (

                        <>
                          <span className="timeline-type handoff-label">
                            Agent Handoff
                          </span>

                          <h4>
                            {event.data.from_agent} → {event.data.to_agent}
                          </h4>

                          <p>{event.data.reason}</p>

                          {event.data.summary && (

                            <div className="handoff-summary">

                              <strong>
                                Handoff Summary
                              </strong>

                              <p>
                                {event.data.summary}
                              </p>

                            </div>

                          )}

                        </>

                      )}

                      <small>
                        {event.created_at
                          ? new Date(event.created_at).toLocaleString()
                          : "Time unavailable"}
                      </small>

                    </div>

                  </div>

                ))}

              </div>

            )}

        </section>

      )}

      {/* =====================================
          HUMAN SUPPORT TICKETS
      ====================================== */}

      <section className="dashboard-section">

        <div className="ticket-header">

          <div>
            <h2>Human Support Tickets</h2>

            <p>
              Manage and inspect customer escalations.
            </p>
          </div>

          <div className="ticket-filters">
            <select
              value={ticketFilter}
              onChange={(event) => setTicketFilter(event.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
            >
              <option value="all">All Priorities</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>

            <select
              value={teamFilter}
              onChange={(event) => setTeamFilter(event.target.value)}
            >
              <option value="all">All Teams</option>
              <option value="human_support">human_support</option>
              <option value="billing_team">billing_team</option>
              <option value="tech_ops">tech_ops</option>
              <option value="sales_team">sales_team</option>
            </select>
          </div>

        </div>

        {/* Ticket statistics */}

        <div className="ticket-summary">

          <span>
            All: {tickets.length}
          </span>

          <span>
            Open: {openTickets}
          </span>

          <span>
            Resolved: {resolvedTickets}
          </span>

        </div>

        {/* Ticket table */}

        {filteredTickets.length === 0 ? (

          <p>No tickets found for this filter.</p>

        ) : (

          <div className="table-container">

            <table>

              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Conversation</th>
                  <th>Assigned Team</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>

                {filteredTickets.map((ticket) => (

                  <tr key={ticket.id}>

                    <td>
                      {ticket.ticket_number}
                    </td>

                    <td>

                      <button
                        className="conversation-link"
                        onClick={() =>
                          openConversation(ticket.conversation_id)
                        }
                      >
                        #{ticket.conversation_id}
                      </button>

                    </td>

                    <td>
                      {ticket.assigned_team}
                    </td>

                    <td>
                      <span className={`priority ${ticket.priority}`}>
                        {ticket.priority}
                      </span>
                    </td>

                    <td>
                      <span className={`status ${ticket.status}`}>
                        {ticket.status}
                      </span>
                    </td>

                    <td>

                      <button
                        className="details-button"
                        onClick={() => setSelectedTicket(ticket)}
                      >
                        View
                      </button>{" "}
                      <button
                        className="details-button"
                        disabled={updatingTicketId === ticket.id}
                        onClick={() =>
                          handleTicketStatusChange(
                            ticket.id,
                            ticket.status === "open" ? "resolved" : "open"
                          )
                        }
                      >
                        {updatingTicketId === ticket.id
                          ? "Updating..."
                          : ticket.status === "open"
                          ? "Resolve"
                          : "Reopen"}
                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

        {/* Selected ticket details */}

        {selectedTicket && (

          <div className="ticket-detail">

            <div className="ticket-detail-header">

              <div>
                <h3>Ticket Details</h3>
                <p>{selectedTicket.ticket_number}</p>
              </div>

              <button
                onClick={() => setSelectedTicket(null)}
              >
                Close
              </button>

            </div>

            <div className="ticket-detail-info">

              <p>
                <strong>Ticket ID:</strong>{" "}
                {selectedTicket.ticket_number}
              </p>

              <p>
                <strong>Conversation:</strong>{" "}
                #{selectedTicket.conversation_id}
              </p>

              <p>
                <strong>Assigned Team:</strong>{" "}
                <select
                  value={selectedTicket.assigned_team}
                  disabled={updatingTicketId === selectedTicket.id}
                  onChange={(event) =>
                    handleTicketAssign(selectedTicket.id, event.target.value)
                  }
                >
                  <option value="human_support">human_support</option>
                  <option value="billing_team">billing_team</option>
                  <option value="tech_ops">tech_ops</option>
                  <option value="sales_team">sales_team</option>
                </select>
              </p>

              <p>
                <strong>Priority:</strong>{" "}
                {selectedTicket.priority}
              </p>

              <p>
                <strong>Status:</strong>{" "}
                {selectedTicket.status}
              </p>

            </div>

            <div className="ticket-summary-text">

              <strong>Escalation Summary</strong>

              <p>
                {selectedTicket.summary ||
                  "No escalation summary available."}
              </p>

            </div>

            {ticketActionMessage && (
              <p className="status-feedback">{ticketActionMessage}</p>
            )}
            {ticketActionError && (
              <p className="error-feedback">{ticketActionError}</p>
            )}

            <div className="ticket-detail-actions">
              <button
                className="details-button"
                disabled={updatingTicketId === selectedTicket.id}
                onClick={() =>
                  handleTicketStatusChange(
                    selectedTicket.id,
                    selectedTicket.status === "open" ? "resolved" : "open"
                  )
                }
              >
                {updatingTicketId === selectedTicket.id
                  ? "Updating..."
                  : selectedTicket.status === "open"
                  ? "Resolve Ticket"
                  : "Reopen Ticket"}
              </button>

              <button
                className="conversation-link"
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

      </section>

    </div>
  );
}

export default AgentConsole;
