import axios from "axios";

const API_BASE_URL = "http://localhost:3000";

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add token to requests if available
api.interceptors.request.use(
  (config) => {
    const token =
      localStorage.getItem("pl_token") || localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// ═══════════════════════════════════════════════════════════════
// AUTH API
// ═══════════════════════════════════════════════════════════════
export const authAPI = {
  register: (userData) => api.post("/Register", userData),
  login: (credentials) => api.post("/Login", credentials),
};

// ═══════════════════════════════════════════════════════════════
// CATEGORIES API
// ═══════════════════════════════════════════════════════════════
export const categoriesAPI = {
  getAll: () => api.get("/api/categories"),
  create: (categoryData) => api.post("/api/categories", categoryData),
  update: (id, categoryData) => api.put(`/api/categories/${id}`, categoryData),
  delete: (id) => api.delete(`/api/categories/${id}`),
};

// ═══════════════════════════════════════════════════════════════
// SUPPLIERS API
// ═══════════════════════════════════════════════════════════════
export const suppliersAPI = {
  getAll: () => api.get("/api/suppliers"),
  create: (supplierData) => api.post("/api/suppliers", supplierData),
  update: (id, supplierData) => api.put(`/api/suppliers/${id}`, supplierData),
  delete: (id) => api.delete(`/api/suppliers/${id}`),
};

// ═══════════════════════════════════════════════════════════════
// CUSTOMERS API
// ═══════════════════════════════════════════════════════════════
export const customersAPI = {
  getAll: () => api.get("/api/customers"),
  getById: (id) => api.get(`/api/customers/${id}`),
  create: (customerData) => api.post("/api/customers", customerData),
  update: (id, customerData) => api.put(`/api/customers/${id}`, customerData),
  delete: (id) => api.delete(`/api/customers/${id}`),
};

// ═══════════════════════════════════════════════════════════════
// PRODUCTS API
// ═══════════════════════════════════════════════════════════════
export const productsAPI = {
  // Get all products
  getAll: () => api.get("/api/products"),

  // Get single product
  getById: (id) => api.get(`/api/products/${id}`),

  // Create product with image
  create: (formData) => {
    return api.post("/api/products", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  // Update product
  update: (id, formData) => {
    return api.put(`/api/products/${id}`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  // Delete product (soft delete)
  delete: (id) => api.delete(`/api/products/${id}`),

  // Update stock level
  updateStock: (id, stockData) =>
    api.patch(`/api/products/${id}/stock`, stockData),

  // Get low stock alerts
  getLowStock: () => api.get("/api/products/alerts/low-stock"),

  // Search products
  search: (query, category, minPrice, maxPrice) =>
    api.get("/api/products/search", {
      params: { q: query, category, minPrice, maxPrice },
    }),
};

// Invoices API
export const invoicesAPI = {
  create: (invoiceData) => api.post("/api/invoices", invoiceData),
  getAll: (params) => api.get("/api/invoices", { params }),
  getById: (id) => api.get(`/api/invoices/${id}`),
  delete: (id) => api.delete(`/api/invoices/${id}`),
};

// ═══════════════════════════════════════════════════════════════
// STOCK MOVEMENTS API
// ═══════════════════════════════════════════════════════════════
export const stockMovementsAPI = {
  getByProduct: (productId) => api.get(`/api/stock-movements/${productId}`),
  getAll: () => api.get("/api/stock-movements"),
};

// ═══════════════════════════════════════════════════════════════
// ANALYTICS API
// ═══════════════════════════════════════════════════════════════
export const analyticsAPI = {
  getInventorySummary: () => api.get("/api/analytics/inventory-summary"),
  getTopSuppliers: () => api.get("/api/analytics/top-suppliers"),
  getCategorySummary: () => api.get("/api/analytics/category-summary"),
  getRecentMovements: () => api.get("/api/analytics/recent-movements"),
};

// ═══════════════════════════════════════════════════════════════
// USERS API (Admin Only)
// ═══════════════════════════════════════════════════════════════
export const usersAPI = {
  getAll: () => api.get("/api/admin/users"),
  create: (userData) => api.post("/api/admin/users", userData),
  update: (id, userData) => api.put(`/api/admin/users/${id}`, userData),
  updateStatus: (id, status) => api.put(`/api/admin/users/${id}/status`, { status }),
  updatePassword: (id, password) =>
    api.put(`/api/admin/users/${id}/password`, { password }),
  delete: (id) => api.delete(`/api/admin/users/${id}`),
};
