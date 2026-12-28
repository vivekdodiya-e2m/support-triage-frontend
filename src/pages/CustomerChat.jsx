
import { useState } from "react";
import { Link } from "react-router-dom";
import { Send, Bot, User, LoaderCircle, ArrowLeft } from "lucide-react";
import FormattedText from "../components/FormattedText";

import {
  createConversation,
  sendMessage,
  login,
} from "../services/api";

export default function CustomerChat({ embedded = false }) {
  const [conversationId, setConversationId] = useState(() => {
    const saved = localStorage.getItem("supportflow_chat_id");
    return saved ? Number(saved) : null;
  });
  const [customerId] = useState(1);

  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem("supportflow_chat_messages");
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [
      {
        sender: "agent",
        content: "Hello! Welcome to SupportFlow. How can we help you today?",
        agent: "assistant",
      },
    ];
  });

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSend = async () => {
    const content = input.trim();

    if (!content || loading) return;

    setInput("");
    setError("");

    setMessages((prev) => [
      ...prev,
      { sender: "customer", content },
    ]);

    setLoading(true);

    try {
      let activeConversationId = conversationId;

      if (!localStorage.getItem("supportflow_token")) {
        setError("Please sign in first to start a conversation.");
        setLoading(false);
        return;
      }

      if (!activeConversationId) {
        const conversation = await createConversation(customerId);

        activeConversationId = conversation.conversation_id;
        setConversationId(activeConversationId);
      }

      const result = await sendMessage(
        activeConversationId,
        content
      );

      setMessages((prev) => [
        ...prev,
        {
          sender: "agent",
          content: result.response,
          agent: result.agent,
          intent: result.intent,
        },
      ]);
    } catch (err) {
      console.error(err);

      setError(
        err.response?.data?.detail ||
        "Unable to connect to support. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={embedded ? "" : "sf-chat-page"}>
      <div
        className="sf-chat-container"
        style={embedded ? { height: "calc(100vh - 130px)", maxWidth: "100%" } : undefined}
      >
        <header className="sf-chat-header">
          <div>
            <h1>Customer Support</h1>
            <p>Our AI support team is ready to help.</p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="sf-mode-badge">
              <span className="sf-dot" /> Support available
            </span>
            <Link to="/console" className="sf-chat-link">
              <ArrowLeft size={14} /> Console
            </Link>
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
                <LoaderCircle size={16} />
              </div>
              <div className="sf-msg-bubble" style={{ color: "#94a3b8" }}>
                Server is busy, processing your request...
              </div>
            </div>
          )}

          {error && (
            <div style={{ color: "#ef4444", fontSize: 13 }}>{error}</div>
          )}
        </div>

        <form
          className="sf-chat-input-bar"
          onSubmit={(event) => {
            event.preventDefault();
            handleSend();
          }}
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Type your message..."
            disabled={loading}
          />

          <button
            type="submit"
            className="sf-btn-primary"
            disabled={loading || !input.trim()}
          >
            <Send size={15} />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
