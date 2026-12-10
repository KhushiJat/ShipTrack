// All calls go through the API gateway using the HttpOnly "jwt" cookie.
// Gateway routes (the gateway removes the first path segment before forwarding):
//   /auth/*                -> served by the gateway itself (login, register, me, logout)
//   /shipment-service/**   -> shipment-service  (/api/v1/shipments, /api/v1/public/track)
//   /warehouse-service/**  -> warehouse-service (/warehouse)
//   /tracking-service/**   -> tracking-service  (/tracking)
// The gateway also enforces who may do what (customer / warehouse / courier / admin).
const BASE = import.meta.env.VITE_API_BASE ?? '/api';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

async function request(path, { method = 'GET', body, handle401 = true } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that the backend is running on port 8080.');
  }

  if (res.status === 401 && handle401) {
    onUnauthorized();
    throw new ApiError(401, 'Your session has expired. Sign in again.');
  }
  if (res.status === 403) {
    throw new ApiError(403, 'Your role does not have permission to do that.');
  }

  const text = await res.text();
  let data = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* plain-text body */
  }

  if (!res.ok) {
    const msg =
      (data && typeof data === 'object' && (data.message || data.error)) ||
      (typeof data === 'string' && data) ||
      `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return data;
}

const enc = encodeURIComponent;

export const api = {
  /* ----- session ----- */
  async login(username, password) {
    try {
      await request('/auth/login', { method: 'POST', body: { username, password }, handle401: false });
    } catch (e) {
      if (e.status === 401) throw new ApiError(401, 'Wrong username or password.');
      throw e;
    }
  },

  // Customers sign themselves up. The server always makes them CUSTOMER.
  register: ({ username, password, fullName }) =>
    request('/auth/register', { method: 'POST', body: { username, password, fullName }, handle401: false }),

  // Who is signed in and with which role (the cookie itself is HttpOnly). null when signed out.
  async me() {
    try {
      return await request('/auth/me', { handle401: false });
    } catch (e) {
      if (e.status === 401) return null;
      throw e;
    }
  },

  // The cookie is HttpOnly, so only the gateway can clear it. A failure is ignored.
  async logout() {
    try {
      await request('/auth/logout', { method: 'POST', handle401: false });
    } catch {
      /* ignore */
    }
  },

  /* ----- shipments ----- */
  createShipment: (shipment) => request('/shipment-service/api/v1/shipments', { method: 'POST', body: shipment }),
  getShipment: (trackingNumber) => request(`/shipment-service/api/v1/shipments/${enc(trackingNumber)}`),
  listShipments: (page = 0, size = 10) => request(`/shipment-service/api/v1/shipments?page=${page}&size=${size}`), // staff
  myShipments: (page = 0, size = 10) => request(`/shipment-service/api/v1/shipments/mine?page=${page}&size=${size}`),
  updateStatus: (trackingNumber, status) =>
    request(`/shipment-service/api/v1/shipments/${enc(trackingNumber)}/status?status=${enc(status)}`, { method: 'PUT' }),

  // Public view: status and times only, no personal data. Works without signing in.
  async publicTrack(trackingNumber) {
    try {
      return await request(`/shipment-service/api/v1/public/track/${enc(trackingNumber)}`, { handle401: false });
    } catch (e) {
      if (e.status === 404) throw new ApiError(404, `No shipment found with tracking number ${trackingNumber}.`);
      throw e;
    }
  },

  /* ----- warehouse and tracking (staff) ----- */
  getInventory: () => request('/warehouse-service/warehouse/inventory'),
  dispatch: (trackingNumber) => request(`/warehouse-service/warehouse/dispatch/${enc(trackingNumber)}`, { method: 'POST' }),
  getTrackings: () => request('/tracking-service/tracking/all'),

  // Warehouse and tracking are separate services: show whatever answers.
  async loadOps() {
    const [w, t] = await Promise.allSettled([this.getInventory(), this.getTrackings()]);
    const unauth = [w, t].find((r) => r.status === 'rejected' && r.reason?.status === 401);
    if (unauth) throw unauth.reason;
    return {
      warehouse: w.status === 'fulfilled' ? w.value || [] : [],
      tracking: t.status === 'fulfilled' ? t.value || [] : [],
      warehouseError: w.status === 'rejected' ? w.reason.message : null,
      trackingError: t.status === 'rejected' ? t.reason.message : null,
    };
  },
};
