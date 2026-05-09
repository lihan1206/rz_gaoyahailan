import axios from "axios";
import { notification } from "antd";

import { getToken } from "./authToken";

export const api = axios.create({
  baseURL: "/api",
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const msg = err?.response?.data?.message || err?.message || "请求失败，请稍后再试";
    notification.error({ message: "操作失败", description: msg });
    return Promise.reject(err);
  }
);

