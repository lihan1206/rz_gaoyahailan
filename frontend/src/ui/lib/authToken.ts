const KEY = "gaoyahailan3d_token";

export function getToken() {
  return localStorage.getItem(KEY);
}

