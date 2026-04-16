import { useState, useEffect } from "react";
import {
  MdEdit, MdDelete, MdAddCircle, MdRefresh, MdRemoveCircle,
  MdBusiness, MdPhone, MdEmail, MdLanguage, MdLocationOn,
  MdPerson, MdAttachMoney, MdInventory, MdVisibility,
  MdFileDownload, MdSearch, MdFilterList
} from "react-icons/md";
import { suppliersAPI, analyticsAPI, categoriesAPI } from "../api";
import { useCurrency } from "../context/CurrencyContext";

export default function SuppliersEnhanced() {
  const { formatCurrency } = useCurrency();
  const [suppliers, setSuppliers] = useState([]);
  const [topSuppliers, setTopSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const [categories, setCategories] = useState([]);

  const [formData, setFormData] = useState({
    name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
    category: "",
  });

  const [items, setItems] = useState([
    { item_name: "", quantity: "", amount: "" }
  ]);

  const [stats, setStats] = useState({
    totalSuppliers: 0,
    totalValue: 0,
    totalItems: 0,
    averageValue: 0,
  });

  const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    calculateStats();
  }, [suppliers]);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [suppliersRes, topRes, categoriesRes] = await Promise.all([
        suppliersAPI.getAll(),
        analyticsAPI.getTopSuppliers().catch(() => ({ data: [] })),
        categoriesAPI.getAll().catch(() => ({ data: [] })),
      ]);
      setSuppliers(suppliersRes.data || []);
      setTopSuppliers(topRes.data || []);
      setCategories(categoriesRes.data || []);
    } catch (err) {
      console.error("Error fetching suppliers:", err);
      setError("Failed to load suppliers");
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = () => {
    const totalSuppliers = suppliers.length;
    let totalValue = 0;
    let totalItems = 0;

    suppliers.forEach((supplier) => {
      const itemsArray = supplier.items || [];
      totalItems += itemsArray.length;
      const supplierValue = itemsArray.reduce((sum, item) => {
        const qty = parseFloat(item.quantity) || 0;
        const amt = parseFloat(item.amount) || 0;
        return sum + (qty * amt);
      }, 0);
      totalValue += supplierValue;
    });

    const averageValue = totalSuppliers > 0 ? totalValue / totalSuppliers : 0;

    setStats({
      totalSuppliers,
      totalValue,
      totalItems,
      averageValue,
    });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!formData.name.trim()) {
      setError("Supplier name is required");
      return;
    }

    if (!formData.phone.trim()) {
      setError("Phone number is required");
      return;
    }

    const supplierData = {
      ...formData,
      items: items.filter(item => item.item_name.trim() !== "")
    };

    try {
      if (editingId) {
        const response = await suppliersAPI.update(editingId, supplierData);
        setSuppliers(suppliers.map((s) => (s.id === editingId ? response.data : s)));
        setSuccess("Supplier updated successfully ✅");
      } else {
        const response = await suppliersAPI.create(supplierData);
        setSuppliers([response.data, ...suppliers]);
        setSuccess("Supplier added successfully ✅");
      }
      resetForm();
      setShowForm(false);
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save supplier");
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      contact_person: "",
      email: "",
      phone: "",
      address: "",
      category: "",
    });
    setItems([{ item_name: "", quantity: "", amount: "" }]);
    setEditingId(null);
  };

  const handleEdit = (supplier) => {
    setFormData({
      name: supplier.name || "",
      contact_person: supplier.contact_person || "",
      email: supplier.email || "",
      phone: supplier.phone || "",
      address: supplier.address || "",
      category: supplier.category || "",
    });

    if (supplier.items && Array.isArray(supplier.items) && supplier.items.length > 0) {
      setItems(supplier.items);
    } else {
      setItems([{ item_name: "", quantity: "", amount: "" }]);
    }

    setEditingId(supplier.id);
    setShowForm(true);
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const addItemLine = () => {
    setItems([...items, { item_name: "", quantity: "", amount: "" }]);
  };

  const removeItemLine = (index) => {
    if (items.length > 1) {
      const newItems = items.filter((_, i) => i !== index);
      setItems(newItems);
    }
  };

  const handleDeleteSupplier = async (id) => {
    try {
      await suppliersAPI.delete(id);
      setSuppliers(suppliers.filter((s) => s.id !== id));
      setDeleteConfirm(null);
      setSuccess("Supplier deleted successfully ✅");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError("Failed to delete supplier");
    }
  };

  const handleViewDetails = (supplier) => {
    const resolveCategoryName = (cat, items) => {
      if (cat) {
        const byId = categories.find((c) => String(c.id) === String(cat));
        if (byId) return byId.name;
        const byName = categories.find((c) => (c.name || "").toLowerCase() === String(cat).toLowerCase());
        if (byName) return byName.name;
        return String(cat);
      }

      if (Array.isArray(items) && items.length > 0) {
        const it = items.find(i => i.category_name || i.category || i.category_id);
        if (it) {
          const val = it.category_name || it.category || it.category_id;
          const byId2 = categories.find((c) => String(c.id) === String(val));
          if (byId2) return byId2.name;
          if (typeof val === 'string' && val.trim()) return val;
          return String(val);
        }
      }

      return "";
    };
    setSelectedSupplier({ ...supplier, _categoryName: resolveCategoryName(supplier.category, supplier.items) });
    setShowDetailModal(true);
  };

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  const exportToCSV = () => {
    const headers = ["Supplier Name", "Contact Person", "Phone", "Email", "Items Count", "Total Amount"];
    const csvData = filteredAndSortedSuppliers.map(supplier => {
      const itemsArray = supplier.items || [];
      const itemsCount = itemsArray.length;
      const totalAmount = itemsArray.reduce((sum, item) => {
        const qty = parseFloat(item.quantity) || 0;
        const amt = parseFloat(item.amount) || 0;
        return sum + (qty * amt);
      }, 0);

      return [
        supplier.name,
        supplier.contact_person || "-",
        supplier.phone || "-",
        supplier.email || "-",
        itemsCount,
        totalAmount.toFixed(2)
      ];
    });

    const csv = [headers, ...csvData].map(row => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `suppliers_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const filteredAndSortedSuppliers = suppliers
    .filter((s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.contact_person?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.phone?.includes(searchQuery)
    )
    .sort((a, b) => {
      let aValue, bValue;

      if (sortBy === "name") {
        aValue = a.name.toLowerCase();
        bValue = b.name.toLowerCase();
      } else if (sortBy === "amount") {
        aValue = (a.items || []).reduce((sum, item) => {
          const qty = parseFloat(item.quantity) || 0;
          const amt = parseFloat(item.amount) || 0;
          return sum + (qty * amt);
        }, 0);
        bValue = (b.items || []).reduce((sum, item) => {
          const qty = parseFloat(item.quantity) || 0;
          const amt = parseFloat(item.amount) || 0;
          return sum + (qty * amt);
        }, 0);
      } else if (sortBy === "items") {
        aValue = (a.items || []).length;
        bValue = (b.items || []).length;
      }

      if (sortOrder === "asc") {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading suppliers...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <h1 className="text-gray-800 text-3xl font-bold">Suppliers Management</h1>
        <p className="text-gray-600 text-sm">
          Manage vendor relationships, track purchases, and monitor supplier performance.
        </p>
      </div>

      {/* Notifications */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 flex items-start gap-2">
          <span>⚠️</span>
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-green-700 flex items-start gap-2">
          <span>✅</span>
          <span>{success}</span>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg p-5 text-white shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <MdBusiness size={28} className="opacity-80" />
            <span className="text-2xl font-bold">{stats.totalSuppliers}</span>
          </div>
          <p className="text-sm font-medium opacity-90">Total Suppliers</p>
        </div>

        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-lg p-5 text-white shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <MdAttachMoney size={28} className="opacity-80" />
            <span className="text-2xl font-bold">{formatCurrency(stats.totalValue)}</span>
          </div>
          <p className="text-sm font-medium opacity-90">Total Value</p>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg p-5 text-white shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <MdInventory size={28} className="opacity-80" />
            <span className="text-2xl font-bold">{stats.totalItems}</span>
          </div>
          <p className="text-sm font-medium opacity-90">Total Items</p>
        </div>

        <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg p-5 text-white shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <MdAttachMoney size={28} className="opacity-80" />
            <span className="text-2xl font-bold">{formatCurrency(stats.averageValue)}</span>
          </div>
          <p className="text-sm font-medium opacity-90">Average Value</p>
        </div>
      </div>

      {/* Top Suppliers */}
      {topSuppliers.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h3 className="text-md font-bold text-gray-800 mb-3 flex items-center gap-2">
            <span>🏆</span> Top Performing Suppliers
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {topSuppliers.slice(0, 3).map((supplier, index) => (
              <div key={supplier.id} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{supplier.name}</p>
                    <p className="text-xs text-gray-500">{supplier.product_count} products</p>
                  </div>
                  <span className={`text-xs font-bold px-2 py-1 rounded ${index === 0 ? 'bg-yellow-100 text-yellow-800' :
                    index === 1 ? 'bg-gray-200 text-gray-700' :
                      'bg-orange-100 text-orange-700'
                    }`}>
                    #{index + 1}
                  </span>
                </div>
                <p className="text-sm text-gray-600">
                  Value: {formatCurrency(toNumber(supplier.inventory_value))}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-3 flex-1 w-full lg:w-auto">
            <div className="relative flex-1">
              <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search suppliers by name, email, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="name">Sort by Name</option>
                <option value="amount">Sort by Amount</option>
                <option value="items">Sort by Items</option>
              </select>

              <button
                onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 transition"
                title={sortOrder === "asc" ? "Ascending" : "Descending"}
              >
                {sortOrder === "asc" ? "↑" : "↓"}
              </button>
            </div>
          </div>

          <div className="flex gap-2 w-full sm:w-auto">
            <button
              onClick={exportToCSV}
              disabled={suppliers.length === 0}
              className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 rounded-lg text-sm font-medium text-white transition"
            >
              <MdFileDownload /> Export CSV
            </button>
            <button
              onClick={fetchData}
              className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition"
            >
              <MdRefresh /> Refresh
            </button>
            <button
              onClick={() => {
                setShowForm(true);
                setEditingId(null);
                resetForm();
              }}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium text-white transition"
            >
              <MdAddCircle /> Add Supplier
            </button>
          </div>
        </div>
      </div>

      {/* Suppliers Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase cursor-pointer hover:bg-gray-200 transition" onClick={() => handleSort("name")}>
                  Supplier {sortBy === "name" && (sortOrder === "asc" ? "↑" : "↓")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Contact Info
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase cursor-pointer hover:bg-gray-200 transition" onClick={() => handleSort("items")}>
                  Items {sortBy === "items" && (sortOrder === "asc" ? "↑" : "↓")}
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase cursor-pointer hover:bg-gray-200 transition" onClick={() => handleSort("amount")}>
                  Amount {sortBy === "amount" && (sortOrder === "asc" ? "↑" : "↓")}
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredAndSortedSuppliers.length > 0 ? (
                filteredAndSortedSuppliers.map((supplier) => {
                  const itemsArray = supplier.items || [];
                  const numberOfItems = itemsArray.length;
                  const totalAmount = itemsArray.reduce((sum, item) => {
                    const qty = parseFloat(item.quantity) || 0;
                    const amt = parseFloat(item.amount) || 0;
                    return sum + (qty * amt);
                  }, 0);

                  return (
                    <tr key={supplier.id} className="hover:bg-blue-50 transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                            {supplier.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-900">{supplier.name}</p>
                            {supplier.contact_person && (
                              <p className="text-xs text-gray-500 flex items-center gap-1">
                                <MdPerson size={12} /> {supplier.contact_person}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          {supplier.phone && (
                            <a
                              href={`tel:${supplier.phone}`}
                              className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                            >
                              <MdPhone size={14} /> {supplier.phone}
                            </a>
                          )}
                          {supplier.email && (
                            <a
                              href={`mailto:${supplier.email}`}
                              className="text-xs text-gray-600 hover:underline flex items-center gap-1"
                            >
                              <MdEmail size={14} /> {supplier.email}
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-bold ${numberOfItems === 0 ? 'bg-gray-100 text-gray-600' :
                          numberOfItems < 5 ? 'bg-blue-100 text-blue-700' :
                            numberOfItems < 10 ? 'bg-green-100 text-green-700' :
                              'bg-purple-100 text-purple-700'
                          }`}>
                          {numberOfItems}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-bold text-gray-900">
                          {formatCurrency(totalAmount)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 justify-center">
                          <button
                            onClick={() => handleViewDetails(supplier)}
                            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
                            title="View Details"
                          >
                            <MdVisibility size={18} />
                          </button>
                          <button
                            onClick={() => handleEdit(supplier)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Edit Supplier"
                          >
                            <MdEdit size={18} />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(supplier.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Delete Supplier"
                          >
                            <MdDelete size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="5" className="px-4 py-12 text-center">
                    <div className="text-gray-400 space-y-2">
                      <MdBusiness size={48} className="mx-auto opacity-50" />
                      <p className="text-gray-500 font-medium">
                        {suppliers.length === 0
                          ? "No suppliers yet"
                          : "No suppliers found"}
                      </p>
                      <p className="text-sm text-gray-400">
                        {suppliers.length === 0
                          ? "Click 'Add Supplier' to create your first supplier."
                          : "Try adjusting your search query."}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Supplier Details Modal */}
      {showDetailModal && selectedSupplier && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 rounded-t-lg">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-2xl font-bold">{selectedSupplier.name}</h2>
                  {selectedSupplier.contact_person && (
                    <p className="text-blue-100 text-sm mt-1">Contact: {selectedSupplier.contact_person}</p>
                  )}
                </div>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="text-white hover:bg-white/20 rounded-lg p-2 transition"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Contact Information */}
              <div>
                <h3 className="text-lg font-bold text-gray-800 mb-3 flex items-center gap-2">
                  <MdPhone /> Contact Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">Phone</p>
                    <p className="text-sm font-medium text-gray-900">
                      {selectedSupplier.phone ? (
                        <a href={`tel:${selectedSupplier.phone}`} className="text-blue-600 hover:underline">
                          {selectedSupplier.phone}
                        </a>
                      ) : (
                        <span className="text-gray-400">Not provided</span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">Email</p>
                    <p className="text-sm font-medium text-gray-900">
                      {selectedSupplier.email ? (
                        <a href={`mailto:${selectedSupplier.email}`} className="text-blue-600 hover:underline">
                          {selectedSupplier.email}
                        </a>
                      ) : (
                        <span className="text-gray-400">Not provided</span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">Category</p>
                    <p className="text-sm font-medium text-gray-900">
                      {selectedSupplier._categoryName || selectedSupplier.category ? (
                        <span>{selectedSupplier._categoryName || selectedSupplier.category}</span>
                      ) : (
                        <span className="text-gray-400">Not provided</span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">Address</p>
                    <p className="text-sm font-medium text-gray-900">
                      {selectedSupplier.address || <span className="text-gray-400">Not provided</span>}
                    </p>
                  </div>
                </div>
              </div>

              {/* Items/Products */}
              <div>
                <h3 className="text-lg font-bold text-gray-800 mb-3 flex items-center gap-2">
                  <MdInventory /> Items & Products
                </h3>
                {selectedSupplier.items && selectedSupplier.items.length > 0 ? (
                  <div className="overflow-x-auto border border-gray-200 rounded-lg">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 uppercase">#</th>
                          <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 uppercase">Item Name</th>
                          <th className="px-4 py-2 text-center text-xs font-semibold text-gray-700 uppercase">Quantity</th>
                          <th className="px-4 py-2 text-right text-xs font-semibold text-gray-700 uppercase">Unit Price</th>
                          <th className="px-4 py-2 text-right text-xs font-semibold text-gray-700 uppercase">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {selectedSupplier.items.map((item, index) => {
                          const qty = parseFloat(item.quantity) || 0;
                          const amt = parseFloat(item.amount) || 0;
                          const total = qty * amt;

                          return (
                            <tr key={index} className="hover:bg-gray-50">
                              <td className="px-4 py-2 text-sm text-gray-600">{index + 1}</td>
                              <td className="px-4 py-2 text-sm font-medium text-gray-900">{item.item_name}</td>
                              <td className="px-4 py-2 text-sm text-center text-gray-700">{qty}</td>
                              <td className="px-4 py-2 text-sm text-right text-gray-700">{formatCurrency(amt)}</td>
                              <td className="px-4 py-2 text-sm text-right font-semibold text-gray-900">{formatCurrency(total)}</td>
                            </tr>
                          );
                        })}
                        <tr className="bg-gray-50 font-bold">
                          <td colSpan="4" className="px-4 py-3 text-right text-sm text-gray-700">Grand Total:</td>
                          <td className="px-4 py-3 text-right text-lg text-blue-600">
                            {formatCurrency(
                              selectedSupplier.items.reduce((sum, item) => {
                                const qty = parseFloat(item.quantity) || 0;
                                const amt = parseFloat(item.amount) || 0;
                                return sum + (qty * amt);
                              }, 0)
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-8 bg-gray-50 rounded-lg">
                    <MdInventory size={48} className="mx-auto text-gray-300 mb-2" />
                    <p className="text-gray-500 text-sm">No items added yet</p>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    setShowDetailModal(false);
                    handleEdit(selectedSupplier);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium text-white transition"
                >
                  <MdEdit /> Edit Supplier
                </button>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white p-6 border-b border-gray-200 rounded-t-lg flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">
                {editingId ? "✏️ Edit Supplier" : "➕ Add New Supplier"}
              </h2>
              <button
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  resetForm();
                }}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg p-2 transition"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Basic Information */}
              <div>
                <h3 className="text-md font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <MdBusiness /> Basic Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Supplier Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter supplier name"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Phone <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="+1 (555) 123-4567"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Contact Person
                    </label>
                    <input
                      type="text"
                      name="contact_person"
                      value={formData.contact_person}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Contact person name"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="supplier@example.com"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Address
                    </label>
                    <input
                      type="text"
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Full address"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Category
                    </label>
                    <input
                      type="text"
                      name="category"
                      value={formData.category}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="e.g. Electronics"
                    />
                  </div>
                </div>
              </div>

              {/* Items Section */}
              <div className="border-t border-gray-200 pt-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-md font-semibold text-gray-800 flex items-center gap-2">
                    <MdInventory /> Items/Products
                  </h3>
                  <button
                    type="button"
                    onClick={addItemLine}
                    className="flex items-center gap-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 rounded-lg text-xs font-medium text-white transition"
                  >
                    <MdAddCircle size={16} /> Add Item
                  </button>
                </div>

                <div className="space-y-3 max-h-80 overflow-y-auto pr-2">
                  {items.map((item, index) => (
                    <div key={index} className="grid grid-cols-12 gap-2 items-end bg-gray-50 p-3 rounded-lg">
                      <div className="col-span-12 sm:col-span-5">
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Item Name
                        </label>
                        <input
                          type="text"
                          value={item.item_name}
                          onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Product/item name"
                        />
                      </div>

                      <div className="col-span-5 sm:col-span-3">
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Quantity
                        </label>
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Qty"
                          min="0"
                          step="1"
                        />
                      </div>

                      <div className="col-span-5 sm:col-span-3">
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Unit Price
                        </label>
                        <input
                          type="number"
                          value={item.amount}
                          onChange={(e) => handleItemChange(index, 'amount', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Price"
                          min="0"
                          step="0.01"
                        />
                      </div>

                      <div className="col-span-2 sm:col-span-1">
                        <button
                          type="button"
                          onClick={() => removeItemLine(index)}
                          disabled={items.length === 1}
                          className={`w-full p-2 rounded-lg transition ${items.length === 1
                            ? 'text-gray-300 cursor-not-allowed'
                            : 'text-red-600 hover:bg-red-50'
                            }`}
                          title="Remove item"
                        >
                          <MdRemoveCircle size={20} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {items.length > 0 && items.some(item => item.amount && item.quantity) && (
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <div className="flex justify-end">
                      <div className="bg-blue-50 px-6 py-3 rounded-lg text-right">
                        <p className="text-xs text-gray-600 uppercase mb-1">Estimated Total</p>
                        <p className="text-2xl font-bold text-blue-600">
                          {formatCurrency(
                            items.reduce((sum, item) => {
                              const qty = parseFloat(item.quantity) || 0;
                              const amt = parseFloat(item.amount) || 0;
                              return sum + (qty * amt);
                            }, 0)
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                    resetForm();
                  }}
                  className="px-5 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium text-white transition shadow-md"
                >
                  {editingId ? "💾 Update Supplier" : "➕ Add Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-md w-full shadow-xl">
            <div className="text-center mb-4">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-3">
                <MdDelete size={24} className="text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Supplier?</h3>
              <p className="text-gray-600 text-sm">
                Are you sure you want to delete this supplier? This action cannot be undone and will remove all associated data.
              </p>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteSupplier(deleteConfirm)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-medium text-white transition shadow-md"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
