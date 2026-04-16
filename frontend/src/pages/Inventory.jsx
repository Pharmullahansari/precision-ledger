import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { MdEdit, MdDelete, MdAddCircle, MdRefresh, MdSearch } from "react-icons/md";
import { productsAPI, analyticsAPI, categoriesAPI } from "../api";
import { useCurrency } from "../context/CurrencyContext";
import { useAuth } from "../context/useAuth";

export default function Inventory() {
  const { formatCurrency } = useCurrency();
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [sortBy, setSortBy] = useState("name");
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const itemsPerPage = 10;

  // Fetch products and summary
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [productsRes, summaryRes] = await Promise.all([
        productsAPI.getAll(),
        analyticsAPI.getInventorySummary(),
      ]);
      setProducts(productsRes.data || []);
      setSummary(summaryRes.data);
      const categoriesRes = await categoriesAPI.getAll();
      setCategories(categoriesRes.data || []);
    } catch (err) {
      console.error("Error fetching data:", err);
      setError("Failed to load inventory data");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    try {
      await productsAPI.delete(id);
      setProducts(products.filter((p) => p.id !== id));
      setDeleteConfirm(null);
    } catch (err) {
      setError("Failed to delete product");
    }
  };

  // Filter and sort products
  let filteredProducts = products;

  if (searchQuery) {
    filteredProducts = filteredProducts.filter(
      (p) =>
        p.product_name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }

  if (filterCategory !== "all") {
    filteredProducts = filteredProducts.filter(
      (p) => String(p.category_id) === filterCategory
    );
  }

  // Sort products
  if (sortBy === "name") {
    filteredProducts.sort((a, b) => a.product_name.localeCompare(b.product_name));
  } else if (sortBy === "stock") {
    filteredProducts.sort((a, b) => a.current_stock_level - b.current_stock_level);
  } else if (sortBy === "price") {
    filteredProducts.sort((a, b) => a.unit_price - b.unit_price);
  }

  // Pagination
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getStockStatusColor = (stock) => {
    if (stock === 0) return "bg-red-100 text-red-700";
    if (stock < 10) return "bg-orange-100 text-orange-700";
    if (stock < 20) return "bg-yellow-100 text-yellow-700";
    return "bg-green-100 text-green-700";
  };

  const getStockStatus = (stock) => {
    if (stock === 0) return "Out of Stock";
    if (stock < 10) return "Low";
    if (stock < 20) return "Medium";
    return "Sufficient";
  };

  const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const totalProducts = toNumber(summary?.total_products);
  const inventoryValue = toNumber(summary?.inventory_value);
  const lowStockCount = toNumber(summary?.low_stock);
  const outOfStockCount = toNumber(summary?.out_of_stock);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading inventory...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <h1 className="text-gray-800 text-3xl font-bold">Inventory Management</h1>
        <p className="text-gray-600 text-sm">
          Monitor architectural components, track stock levels, and manage product inventory.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
          <p className="text-gray-500 text-xs font-semibold uppercase mb-2">Total Products</p>
          <p className="text-gray-800 text-3xl font-bold">{totalProducts}</p>
        </div>

        {/* Only show Total Stock Value for Admin users */}
        {user?.role === 'admin' && (
          <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
            <p className="text-gray-500 text-xs font-semibold uppercase mb-2">Total Stock Value</p>
            <p className="text-gray-800 text-3xl font-bold">
              {formatCurrency(inventoryValue)}
            </p>
          </div>
        )}

        <div className="bg-orange-50 rounded-lg p-5 border border-orange-200">
          <p className="text-orange-700 text-xs font-semibold uppercase mb-2">Low Stock</p>
          <p className="text-orange-800 text-3xl font-bold">{lowStockCount}</p>
        </div>

        <div className="bg-red-50 rounded-lg p-5 border border-red-200">
          <p className="text-red-700 text-xs font-semibold uppercase mb-2">Out of Stock</p>
          <p className="text-red-800 text-3xl font-bold">{outOfStockCount}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-lg p-4 border border-gray-200 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="flex items-center gap-2 w-full sm:flex-1">
            <MdSearch className="text-gray-400" />
            <input
              type="text"
              placeholder="Search by product name..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition"
          >
            <MdRefresh /> Refresh
          </button>
          <Link
            to="/create-asset"
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium text-white transition"
          >
            <MdAddCircle /> Add Product
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="name">Sort: Name</option>
            <option value="stock">Sort: Stock Level</option>
            <option value="price">Sort: Unit Price</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => {
              setFilterCategory(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Categories</option>
            {categories.map((category) => (
              <option key={category.id} value={String(category.id)}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Product Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Category
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Unit Price
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Stock Level
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Total
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {paginatedProducts.length > 0 ? (
                paginatedProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {product.product_name}
                        </p>
                        <p className="text-xs text-gray-500">{product.supplier_name || "N/A"}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {product.category_name || "Uncategorized"}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                      {formatCurrency(toNumber(product.unit_price))}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                      {product.current_stock_level}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                      {formatCurrency(toNumber(product.total_value))}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${getStockStatusColor(
                          product.current_stock_level
                        )}`}
                      >
                        {getStockStatus(product.current_stock_level)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Link
                          to={`/edit-asset/${product.id}`}
                          className="text-blue-600 hover:text-blue-700"
                          title="Edit"
                        >
                          <MdEdit />
                        </Link>
                        <button
                          onClick={() => setDeleteConfirm(product.id)}
                          className="text-red-600 hover:text-red-700"
                          title="Delete"
                        >
                          <MdDelete />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="px-4 py-8 text-center text-gray-500 text-sm">
                    No products found. {products.length === 0 && "Create your first product to get started."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-gray-50 px-4 py-3 flex items-center justify-between border-t border-gray-200">
            <p className="text-sm text-gray-600">
              Showing {Math.min((currentPage - 1) * itemsPerPage + 1, filteredProducts.length)} to{" "}
              {Math.min(currentPage * itemsPerPage, filteredProducts.length)} of{" "}
              {filteredProducts.length} results
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50"
              >
                Previous
              </button>
              {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                const pageNum = i + 1;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`px-3 py-1 rounded-lg text-sm ${currentPage === pageNum
                      ? "bg-blue-600 text-white"
                      : "border border-gray-300 hover:bg-gray-100"
                      }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Product?</h3>
            <p className="text-gray-600 text-sm mb-4">
              Are you sure you want to delete this product? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteProduct(deleteConfirm)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-medium text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
