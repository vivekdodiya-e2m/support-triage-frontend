
import { useState } from "react";
import { Send, Bot, User, LoaderCircle } from "lucide-react";

import {
  createConversation,
  sendMessage,
  login,
} from "../services/api";

export default function CustomerChat() {
  const [conversationId, setConversationId] = useState(null);
  const [customerId] = useState(1);

  const [messages, setMessages] = useState([
    {
      sender: "agent",
      content:
        "Hello! Welcome to SupportFlow. How can we help you today?",
      agent: "assistant",
    },
  ]);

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
        await login("admin@supportflow.test", "demo-admin", "admin");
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
    <div className="chat-page">
      <header className="chat-header">
        <div>
          <h1>Customer Support</h1>
          <p>Our AI support team is ready to help.</p>
        </div>

        <span className="online-status">
          <span className="status-dot" />
          Support available
        </span>
      </header>

      <section className="chat-window">
        <div className="chat-messages">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`message-row ${message.sender}`}
            >
              <div className="message-avatar">
                {message.sender === "customer" ? (
                  <User size={18} />
                ) : (
                  <Bot size={18} />
                )}
              </div>

              <div className="message-content">
                {message.sender === "agent" && (
                  <div className="agent-label">
                    {message.agent || "Support Assistant"}
                  </div>
                )}

                <div className="message-bubble">
                  {message.content}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="typing-indicator">
              <LoaderCircle size={17} className="spin" />
              Support agent is thinking...
            </div>
          )}

          {error && (
            <div className="error-message">{error}</div>
          )}
        </div>

        <form
          className="chat-input-area"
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
            disabled={loading || !input.trim()}
          >
            <Send size={18} />
            Send
          </button>
        </form>

        {conversationId && (
          <p className="conversation-reference">
            Conversation #{conversationId}
          </p>
        )}
      </section>
    </div>
  );
}
