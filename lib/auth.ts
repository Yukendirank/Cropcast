// The auth backend is a separate .NET API. In production set
// NEXT_PUBLIC_AUTH_API_URL to its deployed URL, e.g.
// https://your-auth-api.example.com/api/Auth
// (localhost only works while running the backend on your own machine).
const BASE_URL = (
  process.env.NEXT_PUBLIC_AUTH_API_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:5000/api/Auth" : "")
).replace(/\/$/, "");

async function authFetch(path: string, init?: RequestInit) {
  if (!BASE_URL) {
    throw new Error(
      "Authentication is not configured on this deployment. Please contact the site owner."
    );
  }
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, init);
  } catch {
    throw new Error("Could not reach the authentication server. Please try again later.");
  }
  return res.json().catch(() => ({}));
}

// Storage utilities
export const auth = {
  /**
   * Check if user is authenticated by verifying token exists
   */
  isAuthenticated: (): boolean => {
    if (typeof window === 'undefined') return false;
    return !!localStorage.getItem('token');
  },

  /**
   * Get the stored JWT token
   */
  getToken: (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('token');
  },

  /**
   * Store JWT token in localStorage
   */
  setToken: (token: string): void => {
    if (typeof window === 'undefined') return;
    localStorage.setItem('token', token);
  },

  /**
   * Remove token from localStorage (logout)
   */
  logout: (): void => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('token');
  },

  /**
   * Get authorization header for API requests
   */
  getAuthHeader: (): Record<string, string> => {
    const token = auth.getToken();
    if (!token) return {};
    return {
      'Authorization': `Bearer ${token}`,
    };
  },
};

// API calls
export async function register(data: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  location: string;
}) {
  const res = await authFetch("/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  return res;
}

export async function login(data: {
  email: string;
  password: string;
}) {
  const res = await authFetch("/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  return res;
}

export async function getProfile() {
  const token = localStorage.getItem("token");

  const res = await authFetch("/profile", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return res;
}

export async function updateProfile(data: {
  firstName: string;
  lastName: string;
  location: string;
}) {
  const token = localStorage.getItem("token");

  const res = await authFetch("/profile", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  return res;
}

// Password reset flow
export async function forgotPassword(email: string) {
  const res = await authFetch("/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });

  return res;
}

export async function verifyOtp(email: string, otp: string) {
  const res = await authFetch("/verify-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp }),
  });

  return res;
}

export async function resetPassword(email: string, otp: string, newPassword: string) {
  const res = await authFetch("/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp, newPassword }),
  });

  return res;
}
