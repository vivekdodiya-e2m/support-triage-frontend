import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Send,
  Bot,
  User,
  LoaderCircle,
  ArrowLeft,
  Plus,
  RotateCcw,
  Star,
  LogOut,
  CheckCircle2,
} from "lucide-react";
import FormattedText from "../components/FormattedText";

import {
  closeConversation,
  createConversation,
  getConversationTimeline,
  getStoredUser,
  rateConversation,
  sendMessage,
} from "../services/api";

const WELCOME_MESSAGE = {
  sender: "agent",
  content: "Hello! Welcome to SupportFlow. How can we help you today?",
  agent: "assistant",
};

const MAX_CLIENT_RETRIES = 2;

function getStorageKeys(user) {
  const scope = user?.customer_id ?? user?.sub ?? "anon";
  return {
    idKey: `supportflow_chat_id_${scope}`,
    msgKey: `supportflow_chat_messages_${scope}`,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function CustomerChat({
  embedded = false,
  selectedChatId = null,
  onConversationCreated = null,
  onNewChat = null,
  onLogout = null,
}) {
  const currentUser = getStoredUser();
  const { idKey, msgKey } = getStorageKeys(currentUser);
  const customerId = currentUser?.customer_id ?? 1;

  const [conversationId, setConversationId] = useState(() => {
    const saved = localStorage.getItem(idKey);
    return saved ? Number(saved) : null;
  });

  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(msgKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore corrupted storage
    }
    return [WELCOME_MESSAGE];
  });

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("Processing your request...");
  const [isBusyWarning, setIsBusyWarning] = useState(false);
  const [error, setError] = useState("");
  const [failedMessage, setFailedMessage] = useState(null);
  const [rating, setRating] = useState(0);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [ratingSaving, setRatingSaving] = useState(false);
  const [isClosed, setIsClosed] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [closingChat, setClosingChat] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const lastLoadedChatRef = useRef(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  // Persist conversationId & messages whenever they change.
  useEffect(() => {
    if (conversationId) {
      localStorage.setItem(idKey, String(conversationId));
    } else {
      localStorage.removeItem(idKey);
    }
  }, [conversationId, idKey]);

  useEffect(() => {
    try {
      localStorage.setItem(msgKey, JSON.stringify(messages));
    } catch {
      // ignore quota errors
    }
  }, [messages, msgKey]);

  // Auto-scroll to latest message.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, error]);

  // Keep chat input focused whenever ready for typing.
  useEffect(() => {
    if (!loading && !isClosed) {
      inputRef.current?.focus();
    }
  }, [loading, isClosed]);

  // Load a specific conversation when selected from the sidebar.
  useEffect(() => {
    if (!selectedChatId || selectedChatId === lastLoadedChatRef.current) return;
    lastLoadedChatRef.current = selectedChatId;

    let active = true;
    (async () => {
      setLoading(true);
      setError("");
      setFailedMessage(null);
      setStatusText("Loading conversation...");
      try {
        const data = await getConversationTimeline(selectedChatId);
        if (!active) return;
        const timelineMsgs = (data.timeline || [])
          .filter((ev) => ev.event_type === "message")
          .map((ev) => ({
            sender: ev.data.sender_type === "customer" ? "customer" : "agent",
            content: ev.data.content,
            agent: ev.data.sender_name || ev.data.sender_type,
          }));
        setConversationId(selectedChatId);
        setIsClosed(data.status === "resolved");
        setConfirmCloseOpen(false);
        setMessages(timelineMsgs.length > 0 ? timelineMsgs : [WELCOME_MESSAGE]);
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.detail || "Could not load the selected conversation."
        );
      } finally {
        if (active) {
          setLoading(false);
          setIsBusyWarning(false);
          setStatusText("Processing your request...");
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [selectedChatId]);

  const handleNewChat = () => {
    if (loading) return;
    lastLoadedChatRef.current = null;
    setConversationId(null);
    setMessages([WELCOME_MESSAGE]);
    setError("");
    setFailedMessage(null);
    setRating(0);
    setRatingSubmitted(false);
    setIsClosed(false);
    setConfirmCloseOpen(false);
    localStorage.removeItem(idKey);
    localStorage.removeItem(msgKey);
    onNewChat?.();
  };

  const handleRate = async (stars) => {
    if (!conversationId || ratingSaving) return;
    setRating(stars);
    setRatingSaving(true);
    try {
      await rateConversation(conversationId, stars);
      setRatingSubmitted(true);
      onConversationCreated?.(conversationId);
    } catch {
      setError("Could not save your rating. Please try again.");
    } finally {
      setRatingSaving(false);
    }
  };

  const handleConfirmClose = async () => {
    if (!conversationId || closingChat) return;
    setClosingChat(true);
    setError("");
    try {
      await closeConversation(conversationId);
      setIsClosed(true);
      setConfirmCloseOpen(false);
      setMessages((prev) => [
        ...prev,
        {
          sender: "agent",
          content:
            "This conversation has been marked as resolved and closed. Please rate your experience below!",
          agent: "assistant",
        },
      ]);
      onConversationCreated?.(conversationId);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Could not close the chat. Please try again."
      );
    } finally {
      setClosingChat(false);
    }
  };

  const sendWithRetry = async (activeConversationId, content) => {
    for (let attempt = 0; attempt <= MAX_CLIENT_RETRIES; attempt++) {
      try {
        if (attempt === 0) {
          setStatusText("Processing your request...");
        }
        return await sendMessage(activeConversationId, content);
      } catch (err) {
        const status = err.response?.status;
        const isTransient =
          status === 429 ||
          status === 503 ||
          status === 502 ||
          err.code === "ECONNABORTED" ||
          !err.response;

        if (!isTransient || attempt === MAX_CLIENT_RETRIES || cancelledRef.current) {
          throw err;
        }

        const headerRetry = Number(err.response?.headers?.["retry-after"]);
        const waitSeconds =
          Number.isFinite(headerRetry) && headerRetry > 0
            ? Math.min(Math.ceil(headerRetry), 15)
            : 2 * (attempt + 1);

        setIsBusyWarning(true);
        for (let remaining = waitSeconds; remaining > 0; remaining--) {
          if (cancelledRef.current) throw err;
          setStatusText(
            `Server is busy. Retrying automatically in ${remaining}s...`
          );
          await sleep(1000);
        }
        setStatusText("Retrying your message now...");
      }
    }
  };

  const dispatchMessage = async (content, { appendCustomer = true } = {}) => {
    if (!content || loading) return;

    if (!localStorage.getItem("supportflow_token")) {
      setError("Please sign in first to start a conversation.");
      return;
    }

    setError("");
    setFailedMessage(null);
    setIsBusyWarning(false);
    setStatusText("Processing your request...");

    if (appendCustomer) {
      setMessages((prev) => [...prev, { sender: "customer", content }]);
    }

    setLoading(true);
    const slowTimer = setTimeout(() => {
      setIsBusyWarning(true);
      setStatusText(
        "Server is busy right now — still processing your request..."
      );
    }, 3500);

    try {
      let activeConversationId = conversationId;

      if (!activeConversationId) {
        const conversation = await createConversation(customerId);
        activeConversationId = conversation.conversation_id;
        lastLoadedChatRef.current = activeConversationId;
        setConversationId(activeConversationId);
        onConversationCreated?.(activeConversationId);
      }

      const result = await sendWithRetry(activeConversationId, content);

      setMessages((prev) => [
        ...prev,
        {
          sender: "agent",
          content: result.response,
          agent: result.agent,
          intent: result.intent,
        },
      ]);
      onConversationCreated?.(activeConversationId);
    } catch (err) {
      console.error(err);
      const status = err.response?.status;
      const serverDetail = err.response?.data?.detail;
      const fallback =
        status === 429
          ? "Server is currently busy due to rate limits. Please wait a moment and click Retry."
          : status === 409
          ? "This conversation is closed. Start a new chat to continue."
          : status === 401
          ? "Your session has expired. Please log in again."
          : "Unable to connect to support. Please try again.";

      setError(serverDetail || fallback);
      setFailedMessage(content);
    } finally {
      clearTimeout(slowTimer);
      setLoading(false);
      setIsBusyWarning(false);
      setStatusText("Processing your request...");
    }
  };

  const handleSend = () => {
    const content = input.trim();
    if (!content || loading) return;
    setInput("");
    dispatchMessage(content, { appendCustomer: true });
  };

  const handleRetry = () => {
    if (!failedMessage || loading) return;
    dispatchMessage(failedMessage, { appendCustomer: false });
  };

  return (
    <div className={embedded ? "" : "sf-chat-page"}>
      <div
        className="sf-chat-container"
        style={
          embedded
            ? { height: "calc(100vh - 120px)", maxWidth: "100%" }
            : undefined
        }
      >
        <header className="sf-chat-header">
          <div>
            <h1>
              Customer Support{" "}
              {conversationId ? (
                <span style={{ color: "#64748b", fontWeight: 500, fontSize: 13 }}>
                  #{conversationId}
                </span>
              ) : null}
            </h1>
            <p>Our AI support team is ready to help.</p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="sf-mode-badge">
              <span className="sf-dot" /> {isClosed ? "Resolved" : "Support available"}
            </span>
            {conversationId && !isClosed && (
              <button
                type="button"
                className="sf-chat-link"
                style={{ cursor: "pointer", borderColor: "rgba(16, 185, 129, 0.4)", color: "#34d399" }}
                onClick={() => setConfirmCloseOpen(true)}
                disabled={loading || closingChat}
                title="Mark issue as resolved and close chat"
              >
                <CheckCircle2 size={14} /> Close Chat
              </button>
            )}
            <button
              type="button"
              className="sf-chat-link"
              style={{ cursor: "pointer" }}
              onClick={handleNewChat}
              disabled={loading}
              title="Start a new conversation"
            >
              <Plus size={14} /> New Chat
            </button>
            {!embedded && currentUser?.role !== "customer" && (
              <Link to="/console" className="sf-chat-link">
                <ArrowLeft size={14} /> Console
              </Link>
            )}
            {onLogout && (
              <button
                type="button"
                className="sf-chat-link"
                style={{ cursor: "pointer" }}
                onClick={onLogout}
                title="Log out"
              >
                <LogOut size={14} /> Log Out
              </button>
            )}
          </div>
        </header>

        <div className="sf-chat-messages">
          {messages.map((message, index) => (
            <div key={index} className={`sf-msg-row ${message.sender}`}>
              <div className="sf-msg-avatar">
                {message.sender === "customer" ? (
                  <User size={16} />
                ) : (
                  <Bot size={16} />
                )}
              </div>

              <div className="sf-msg-bubble">
                {message.sender === "agent" && (
                  <div className="sf-msg-agent-tag">
                    {message.agent || "Support Assistant"}
                  </div>
                )}
                <FormattedText text={message.content} />
              </div>
            </div>
          ))}

          {loading && (
            <div className="sf-msg-row agent">
              <div className="sf-msg-avatar">
                <LoaderCircle size={16} className="sf-spin" />
              </div>
              <div
                className={isBusyWarning ? "sf-busy-banner" : "sf-msg-bubble"}
                style={
                  isBusyWarning
                    ? undefined
                    : {
                        color: "#94a3b8",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                      }
                }
              >
                <span>{statusText}</span>
              </div>
            </div>
          )}

          {error && (
            <div className="sf-error-banner">
              <span>{error}</span>
              {failedMessage && (
                <button
                  type="button"
                  className="sf-btn-ghost"
                  style={{ padding: "5px 10px", fontSize: 12 }}
                  onClick={handleRetry}
                >
                  <RotateCcw size={13} /> Retry
                </button>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {confirmCloseOpen && (
          <div
            style={{
              padding: "12px 20px",
              borderTop: "1px solid var(--border-subtle)",
              background: "rgba(124, 92, 255, 0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              fontSize: 13,
            }}
          >
            <span>Has your issue been resolved? Close this chat and leave a rating.</span>
            <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
              <button
                type="button"
                className="sf-btn-ghost"
                style={{ padding: "6px 12px", fontSize: 12.5 }}
                onClick={() => setConfirmCloseOpen(false)}
                disabled={closingChat}
              >
                Cancel
              </button>
              <button
                type="button"
                className="sf-btn-primary"
                style={{ padding: "6px 12px", fontSize: 12.5 }}
                onClick={handleConfirmClose}
                disabled={closingChat}
              >
                {closingChat ? "Closing..." : "Yes, Close Chat"}
              </button>
            </div>
          </div>
        )}

        {conversationId && isClosed && (
          <div
            style={{
              padding: "10px 20px",
              borderTop: "1px solid var(--border-subtle)",
              background: "var(--bg-canvas)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 12.5,
              color: "#94a3b8",
            }}
          >
            <span>
              {ratingSubmitted
                ? `Thanks for rating this chat ${rating}/5!`
                : "How was your support experience?"}
            </span>
            <div style={{ display: "flex", gap: 4 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  disabled={ratingSaving}
                  onClick={() => handleRate(star)}
                  title={`Rate ${star} out of 5`}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: 2,
                    color: star <= rating ? "#fbbf24" : "#475569",
                  }}
                >
                  <Star
                    size={16}
                    fill={star <= rating ? "#fbbf24" : "none"}
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        <form
          className="sf-chat-input-bar"
          onSubmit={(event) => {
            event.preventDefault();
            handleSend();
          }}
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              isClosed
                ? "Chat closed. Click New Chat to start a new conversation."
                : "Type your message..."
            }
            disabled={loading || isClosed}
          />

          <button
            type="submit"
            className="sf-btn-primary"
            disabled={loading || isClosed || !input.trim()}
          >
            {loading ? (
              <LoaderCircle size={15} className="sf-spin" />
            ) : (
              <Send size={15} />
            )}
            {loading ? "Processing..." : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}
