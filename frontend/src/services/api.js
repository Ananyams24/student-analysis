import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
  timeout: 15000,
});

export const getStudents = async () => {
  const response = await api.get("/api/students/");
  return response.data;
};

export const getDashboard = async () => {
  const response = await api.get("/api/dashboard");
  return response.data;
};

export const getBranchAnalytics = async () => {
  const response = await api.get("/api/analytics/branches");
  return response.data;
};

export const uploadStudentFile = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  const endpoint = file.name.toLowerCase().endsWith(".xlsx") ||
    file.name.toLowerCase().endsWith(".xls")
      ? "/api/uploads/excel"
      : "/api/uploads/csv";

  const response = await api.post(endpoint, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return response.data;
};

export default api;