import { useCallback, useEffect, useState } from "react";

const KEY = "gaoyahailan3d_token";

export function useAuthToken() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(KEY));

  useEffect(() => {
    const onStorage = () => setToken(localStorage.getItem(KEY));
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const save = useCallback((value: string) => {
    localStorage.setItem(KEY, value);
    setToken(value);
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(KEY);
    setToken(null);
  }, []);

  return { token, save, clear };
}

