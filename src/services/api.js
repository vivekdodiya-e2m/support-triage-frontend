
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("supportflow_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const login = async (email, password, role = "customer") => {
  const response = await api.post("/api/auth/login", {
    email,
    password,
    role,
  });
  if (response.data?.access_token) {
    localStorage.setItem("supportflow_token", response.data.access_token);
    localStorage.setItem("supportflow_user", JSON.stringify(response.data));
  }
  return response.data;
};

export const signup = async ({ name, email, company, phone, password }) => {
  const response = await api.post("/api/auth/signup", {
    name,
    email,
    company: company || "Individual",
    phone: phone || null,
    password,
  });
  if (response.data?.access_token) {
    localStorage.setItem("supportflow_token", response.data.access_token);
    localStorage.setItem("supportflow_user", JSON.stringify(response.data));
  }
  return response.data;
};

export const logout = () => {
  localStorage.removeItem("supportflow_token");
  localStorage.removeItem("supportflow_user");
};

export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem("supportflow_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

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

export const updateTicketPriority = async (ticketId, priority) => {
  const response = await api.patch(`/api/tickets/${ticketId}/priority`, {
    priority,
  });
  return response.data;
};


export const getConversationTimeline = async (conversationId) => {
  const response = await api.get(
    `/api/conversations/${conversationId}/timeline`
  );
  return response.data;
};

export const getHandoffs = async () => {
  const response = await api.get("/api/handoffs");
  return response.data;
};

export const rateConversation = async (conversationId, rating, feedback = "") => {
  const response = await api.post(`/api/conversations/${conversationId}/rating`, {
    rating,
    feedback: feedback || null,
  });
  return response.data;
};

export const closeConversation = async (conversationId) => {
  const response = await api.post(`/api/conversations/${conversationId}/close`);
  return response.data;
};

export const getLlmMetrics = async () => {
  const response = await api.get("/api/metrics/llm");
  return response.data;
};

export default api;
