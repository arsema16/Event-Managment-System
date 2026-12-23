import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api",
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default API;
/** Message sent by the server, or the fallback when there is none. */
export const apiError = (e: unknown, fallback = "Something went wrong. Please try again.") =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error || fallback;

/** Like apiError, but explains a network failure instead of showing the fallback. */
export const errMsg = (e: unknown, fallback = "Something went wrong. Please try again.") =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error
  || ((e as { message?: string })?.message === "Network Error" ? "Can't reach the server. Check your connection." : fallback);
