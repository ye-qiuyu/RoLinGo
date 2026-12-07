/** Backend origin; configure per environment without changing request code. */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:3000'
).replace(/\/+$/, '');
