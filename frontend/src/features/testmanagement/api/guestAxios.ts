import axios from "axios";
import { readGuestSession } from "@/features/testmanagement/utils/guestSession";

const PUBLIC_PATHS = [
  "/v1/guest/enter",
  "/v1/guest/links/preview",
  "/v1/guest/links/join",
];

export const guestAxios = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: { "Content-Type": "application/json" },
});

guestAxios.interceptors.request.use((config) => {
  const token = readGuestSession()?.accessToken;
  if (token && !PUBLIC_PATHS.includes(config.url ?? "")) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
