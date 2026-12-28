
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const createConversation = async (customerId) => {
  const response = await api.post("/api/conversations", {
    customer_id: customerId,
  });

  return response.data;
};

export const sendMessage = async (conversationId, content) => {
  const response = await api.post(
    `/api/conversations/${conversationId}/messages`,
    { content }
  );

  return response.data;
};


export const getConversations = async () => {
  const response = await api.get("/api/conversations");
  return response.data;
};

export const getTickets = async (status = null) => {
  const response = await api.get("/api/tickets", {
    params: status ? { status } : {}
  });
  return response.data;
};

export const updateTicketStatus = async (ticketId, status) => {
  const response = await api.patch(`/api/tickets/${ticketId}/status`, {
    status,
  });
  return response.data;
};

export const assignTicket = async (ticketId, assignedTeam) => {
  const response = await api.patch(`/api/tickets/${ticketId}/assign`, {
    assigned_team: assignedTeam,
  });
  return response.data;
};


export const getConversationTimeline = async (conversationId) => {
  const response = await api.get(
    `/api/conversations/${conversationId}/timeline`
  );
  return response.data;
};

export default api;
