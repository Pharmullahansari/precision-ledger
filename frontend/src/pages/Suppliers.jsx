import { useState, useEffect } from "react";
import { MdEdit, MdDelete, MdAddCircle, MdRefresh, MdRemoveCircle } from "react-icons/md";
import { suppliersAPI, categoriesAPI } from "../api";
import { useCurrency } from "../context/CurrencyContext";
import { useAuth } from "../context/useAuth";

export default function Suppliers() {
  const { formatCurrency } = useCurrency();
  const { user } = useAuth();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [categories, setCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
    category: "",
    date: "",
  });

  const [items, setItems] = useState([
    { item_name: "", quantity: "", amount: "", discount: "", gst: "", category: "" }
  ]);

  // UI helper: show supplier name dropdown for combobox behavior
  const [showNameDropdown, setShowNameDropdown] = useState(false);

  const dedupeItems = (arr) => {
    if (!Array.isArray(arr)) return [];
    const map = {};
    arr.forEach(it => {
      const nameKey = (it?.item_name || '').toLowerCase();
      const key = `${nameKey}`;
      if (!nameKey) return;
      if (!map[key]) map[key] = { ...it };
      else {
        // merge quantities if duplicate (same name)
        map[key].quantity = String((parseFloat(map[key].quantity) || 0) + (parseFloat(it.quantity) || 0));
      }
    });
    return Object.values(map);
  };

  const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const suppliersRes = await suppliersAPI.getAll();
      const rawSuppliers = suppliersRes.data || [];
      // normalize and dedupe items per supplier, and dedupe suppliers by id
      const byId = {};
      rawSuppliers.forEach(s => {
        if (!s) return;
        const copy = { ...s };
        copy.items = Array.isArray(s.items) ? s.items : [];
        if (copy.id) byId[copy.id] = copy;
      });
      setSuppliers(Object.values(byId));
      const categoriesRes = await categoriesAPI.getAll();
      setCategories(categoriesRes.data || []);
    } catch (err) {
      console.error("Error fetching suppliers:", err);
      setError("Failed to load suppliers");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    // When supplier name is changed/selected, attempt to auto-fill rest of form
    if (name === "name") {
      const val = (value || "").trim();
      const matched = suppliers.find(
        (s) => (s.name || "").toLowerCase() === val.toLowerCase()
      );

      if (matched) {
        // Prefill only the requested fields (phone, contact person, email, address) and name
        setFormData((prev) => ({
          ...prev,
          name: matched.name || prev.name || "",
          contact_person: matched.contact_person || prev.contact_person || "",
          email: matched.email || prev.email || "",
          phone: matched.phone || prev.phone || "",
          address: matched.address || prev.address || "",
        }));

        // Do not auto-fill items when selecting a supplier from the dropdown — keep the items/product fields unchanged.
        // Still record editingId so further saves update the existing supplier.
        setEditingId(matched.id);
        return;
      }

      // No exact match — treat as free text name input (clear editingId)
      if (editingId !== null) {
        setEditingId(null);
      }
      setFormData((prev) => ({ ...prev, name: value }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      setError("Category name is required");
      return;
    }

    setCreatingCategory(true);
    setError("");
    try {
      const response = await categoriesAPI.create({
        name: newCategoryName.trim(),
      });
      const createdCategory = response.data;
      setCategories((prev) => [createdCategory, ...prev]);
      setFormData((prev) => ({ ...prev, category: String(createdCategory.id) || "" }));
      setNewCategoryName("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create category");
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    // Validate mandatory fields
    if (!formData.name.trim()) {
      setError("Supplier name is required");
      return;
    }

    if (!formData.phone.trim()) {
      setError("Phone number is required");
      return;
    }

    // If items are present, set a flag (no category required in popup)
    const hasItems = items.some(item => item.item_name && item.item_name.trim() !== "");

    // Prepare data with items (filter empty and dedupe by item_name)
    const cleanedItems = items
      .filter((item) => item.item_name && item.item_name.trim() !== "")
      .map(item => ({
        ...item,
        item_name: item.item_name.trim()
      }));



    const supplierData = {
      ...formData,
      items: dedupeItems(cleanedItems),
    };

    try {
      if (editingId) {
        const response = await suppliersAPI.update(editingId, supplierData);
        const updated = response.data || {};
        updated.items = dedupeItems(Array.isArray(updated.items) ? updated.items : []);
        setSuppliers(prev => prev.map((s) => (s.id === editingId ? updated : s)));
        setEditingId(null);
      } else {
        const response = await suppliersAPI.create(supplierData);
        const created = response.data || {};
        created.items = dedupeItems(Array.isArray(created.items) ? created.items : []);
        setSuppliers(prev => {
          const merged = [...prev, created];
          // ensure no duplicate suppliers by id
          const byId = {};
          merged.forEach(s => { if (s && s.id) byId[s.id] = s; });
          return Object.values(byId);
        });
      }
      resetForm();
      setShowForm(false);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save supplier");
    }
  };

  const resetForm = () => {
    // Get today's date in YYYY-MM-DD format
    const today = new Date().toISOString().split('T')[0];

    setFormData({
      name: "",
      contact_person: "",
      email: "",
      phone: "",
      address: "",
      category: "",
      date: today,
    });
    setItems([{ item_name: "", quantity: "", amount: "", discount: "", gst: "", category: "" }]);
  };

  const handleEdit = (supplier) => {
    // Map stored supplier.category (may be name or id) to local category id
    const mappedCat = (() => {
      if (!supplier.category) return "";
      const byId = categories.find((c) => String(c.id) === String(supplier.category));
      if (byId) return String(byId.id);
      const byName = categories.find((c) => (c.name || "").toLowerCase() === String(supplier.category).toLowerCase());
      if (byName) return String(byName.id);
      return supplier.category;
    })();

    setFormData({
      name: supplier.name || "",
      contact_person: supplier.contact_person || "",
      email: supplier.email || "",
      phone: supplier.phone || "",
      address: supplier.address || "",
      category: mappedCat || "",
      date: supplier.date || "",
    });

    // Do NOT auto-fill items when opening the edit modal. Keep items blank until the user explicitly adds them.
    setItems([{ item_name: "", quantity: "", amount: "", discount: "", gst: "", category: "" }]);

    setEditingId(supplier.id);
    setShowForm(true);
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const addItemLine = () => {
    setItems([...items, { item_name: "", quantity: "", amount: "", discount: "", gst: "", category: "" }]);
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
    } catch (err) {
      setError("Failed to delete supplier");
    }
  };

  const handleRowClick = (supplier) => {
    const resolveCategoryName = (cat) => {
      if (!cat) return "";
      const byId = categories.find((c) => String(c.id) === String(cat));
      if (byId) return byId.name;
      const byName = categories.find((c) => (c.name || "").toLowerCase() === String(cat).toLowerCase());
      if (byName) return byName.name;
      return String(cat);
    };
    setSelectedSupplier({ ...supplier, _categoryName: resolveCategoryName(supplier.category) });
    setShowDetailModal(true);
  };

  const filteredSuppliers = suppliers.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const supplierCards = Object.values(
    suppliers.reduce((acc, supplier) => {
      const name = (supplier.name || "").trim();
      if (!name) {
        return acc;
      }

      const key = name.toLowerCase();
      if (!acc[key]) {
        acc[key] = {
          name,
          items: [],
          sourceCount: 0,
        };
      }

      // Accumulate all items from suppliers with same name (keep all categories)
      const supplierItems = Array.isArray(supplier.items) ? supplier.items : [];
      acc[key].items.push(...supplierItems);
      acc[key].sourceCount += 1;

      return acc;
    }, {}),
  )
    .map((entry) => {
      // Dedupe item names but keep items from all categories (so card shows all items for supplier)
      const dedupedItems = dedupeItems(entry.items);

      const totalAmount = dedupedItems.reduce((sum, item) => {
        const qty = parseFloat(item.quantity) || 0;
        const amt = parseFloat(item.amount) || 0;
        const discount = parseFloat(item.discount) || 0;
        const gst = parseFloat(item.gst) || 0;
        const subtotal = qty * amt;
        const afterDiscount = subtotal - (subtotal * discount / 100);
        const withGst = afterDiscount + (afterDiscount * gst / 100);
        return sum + withGst;
      }, 0);

      return {
        ...entry,
        items: dedupedItems,
        totalAmount,
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 3);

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
        <p className="text-gray-600 text-sm">Manage vendor relationships and supplier information.</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Top Suppliers Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {supplierCards.map((supplier, index) => {
          const itemsArray = supplier.items || [];
          return (
            <div key={supplier.name} className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{supplier.name}</p>
                  <p className="text-xs text-gray-500">{itemsArray.length} items</p>
                </div>
                <span className="text-xs font-semibold bg-blue-100 text-blue-700 px-2 py-1 rounded">
                  #{index + 1}
                </span>
              </div>
              <p className="text-sm text-gray-600">
                Total value: {formatCurrency(supplier.totalAmount)}
              </p>
              {supplier.sourceCount > 1 && (
                <p className="text-xs text-gray-500 mt-1">
                  Merged {supplier.sourceCount} supplier entries
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-lg p-4 border border-gray-200 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <input
          type="text"
          placeholder="Search suppliers..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full sm:flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex gap-2">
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

      {/* Suppliers Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Supplier
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Mobile Number
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">
                  Items
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">
                  Disc %
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">
                  GST %
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase">
                  Amount
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredSuppliers.length > 0 ? (
                filteredSuppliers.map((supplier) => {
                  const itemsArray = supplier.items || [];
                  const numberOfItems = itemsArray.length;

                  // Calculate totals
                  const totalDiscount = itemsArray.reduce((sum, item) => sum + (parseFloat(item.discount) || 0), 0) / (itemsArray.length || 1);
                  const totalGst = itemsArray.reduce((sum, item) => sum + (parseFloat(item.gst) || 0), 0) / (itemsArray.length || 1);

                  const totalAmount = itemsArray.reduce((sum, item) => {
                    const qty = parseFloat(item.quantity) || 0;
                    const amt = parseFloat(item.amount) || 0;
                    const discount = parseFloat(item.discount) || 0;
                    const gst = parseFloat(item.gst) || 0;

                    const subtotal = qty * amt;
                    const afterDiscount = subtotal - (subtotal * discount / 100);
                    const withGst = afterDiscount + (afterDiscount * gst / 100);

                    return sum + withGst;
                  }, 0);

                  return (
                    <tr
                      key={supplier.id}
                      className="hover:bg-gray-50 transition cursor-pointer"
                      onClick={() => handleRowClick(supplier)}
                    >
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-gray-900">{supplier.name}</p>
                        {supplier.contact_person && (
                          <p className="text-xs text-gray-500">{supplier.contact_person}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-700">
                          {supplier.date ? new Date(supplier.date).toLocaleDateString() : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {supplier.phone ? (
                          <a
                            href={`tel:${supplier.phone}`}
                            className="text-sm text-blue-600 hover:underline"
                          >
                            {supplier.phone}
                          </a>
                        ) : (
                          <span className="text-sm text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                          {numberOfItems}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-sm font-medium text-orange-600">
                          {totalDiscount > 0 ? `${totalDiscount.toFixed(1)}%` : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-sm font-medium text-green-600">
                          {totalGst > 0 ? `${totalGst.toFixed(1)}%` : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-semibold text-gray-900">
                          {formatCurrency(totalAmount)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2 justify-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEdit(supplier);
                            }}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Edit Supplier"
                          >
                            <MdEdit size={18} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirm(supplier.id);
                            }}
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
                  <td colSpan="8" className="px-4 py-8 text-center text-gray-500 text-sm">
                    {suppliers.length === 0
                      ? "No suppliers yet. Add your first supplier to get started."
                      : "No suppliers found matching your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 sticky top-0 bg-white flex items-center justify-between z-60">
              <h2 className="text-lg font-bold text-gray-900">
                {editingId ? "Edit Supplier" : "Add New Supplier"}
              </h2>
              <button
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  resetForm();
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Basic Information */}
              <div>
                <h3 className="text-md font-semibold text-gray-800 mb-3">Basic Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Supplier Name <span className="text-red-500">*</span>
                    </label>

                    <div className="relative">
                      <input
                        type="text"
                        name="name"
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                        value={formData.name}
                        onChange={(e) => { handleInputChange(e); setShowNameDropdown(true); }}
                        onFocus={() => setShowNameDropdown(true)}
                        onBlur={() => setTimeout(() => setShowNameDropdown(false), 150)}
                        required
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        placeholder="Select or enter supplier name"
                      />

                      {showNameDropdown && (
                        <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-48 overflow-auto z-40">
                          {suppliers.filter(s => s && s.name && s.name.toLowerCase().includes((formData.name || '').toLowerCase())).slice(0, 50).map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                const matched = s;
                                if (matched) {
                                  const mappedCategory = (() => {
                                    if (!matched.category) return "";
                                    const byId = categories.find((c) => String(c.id) === String(matched.category));
                                    if (byId) return String(byId.id);
                                    const byName = categories.find((c) => (c.name || "").toLowerCase() === String(matched.category).toLowerCase());
                                    if (byName) return String(byName.id);
                                    return matched.category;
                                  })();

                                  // Fill only phone, contact_person, email, address and name
                                  setFormData((prev) => ({
                                    ...prev,
                                    name: matched.name || prev.name || "",
                                    contact_person: matched.contact_person || prev.contact_person || "",
                                    email: matched.email || prev.email || "",
                                    phone: matched.phone || prev.phone || "",
                                    address: matched.address || prev.address || "",
                                  }));

                                  if (editingId !== matched.id) {
                                    setEditingId(matched.id);
                                    setItems(prevItems => {
                                      const filtered = prevItems.filter(it => (it.item_name && it.item_name.trim() !== "") || Number(it.quantity) > 0 || Number(it.amount) > 0);
                                      const existingItems = Array.isArray(matched.items) ? matched.items : [];
                                      const combined = [...existingItems, ...filtered];
                                      return combined.length > 0 ? combined : [{ item_name: "", quantity: "", amount: "", discount: "", gst: "", category: "" }];
                                    });
                                  }
                                }

                                setShowNameDropdown(false);
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-gray-100 text-sm"
                            >
                              {s.name}
                            </button>
                          ))}

                          {suppliers.filter(s => s && s.name && s.name.toLowerCase().includes((formData.name || '').toLowerCase())).length === 0 && (
                            <div className="px-3 py-2 text-sm text-gray-500">No matching suppliers</div>
                          )}
                        </div>
                      )}
                    </div>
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
                      placeholder="Phone number"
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
                      Date
                    </label>
                    <input
                      type="date"
                      name="date"
                      value={formData.date}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Items Section */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-md font-semibold text-gray-800">Items/Products</h3>
                  <button
                    type="button"
                    onClick={addItemLine}
                    className="flex items-center gap-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 rounded-lg text-xs font-medium text-white transition"
                  >
                    <MdAddCircle size={16} /> Add Item
                  </button>
                </div>

                <div className="space-y-3">
                  {items.map((item, index) => (
                    <div key={index} className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                      <div className="grid grid-cols-12 gap-3">
                        <div className="col-span-12 md:col-span-6">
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

                        <div className="col-span-12 md:col-span-6">
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Category
                          </label>
                          <select
                            value={item.category || ""}
                            onChange={(e) => handleItemChange(index, 'category', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                          >
                            <option value="">Select Category...</option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="col-span-6 md:col-span-2">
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

                        <div className="col-span-6 md:col-span-3">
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

                        <div className="col-span-4 md:col-span-3">
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Discount %
                          </label>
                          <input
                            type="number"
                            value={item.discount}
                            onChange={(e) => handleItemChange(index, 'discount', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="0"
                            min="0"
                            max="100"
                            step="0.01"
                          />
                        </div>

                        <div className="col-span-4 md:col-span-3">
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            GST %
                          </label>
                          <input
                            type="number"
                            value={item.gst}
                            onChange={(e) => handleItemChange(index, 'gst', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="0"
                            min="0"
                            max="100"
                            step="0.01"
                          />
                        </div>

                        <div className="col-span-4 md:col-span-1 flex items-end">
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
                    </div>
                  ))}
                </div>

                {items.length > 0 && items.some(item => item.amount && item.quantity) && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <div className="flex justify-end">
                      <div className="text-right">
                        <p className="text-xs text-gray-600">Total Amount</p>
                        <p className="text-lg font-bold text-gray-900">
                          {formatCurrency(
                            items.reduce((sum, item) => {
                              const qty = parseFloat(item.quantity) || 0;
                              const amt = parseFloat(item.amount) || 0;
                              const discount = parseFloat(item.discount) || 0;
                              const gst = parseFloat(item.gst) || 0;

                              const subtotal = qty * amt;
                              const afterDiscount = subtotal - (subtotal * discount / 100);
                              const withGst = afterDiscount + (afterDiscount * gst / 100);

                              return sum + withGst;
                            }, 0)
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                    resetForm();
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium text-white"
                >
                  {editingId ? "Update Supplier" : "Add Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Details Modal */}
      {showDetailModal && selectedSupplier && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 sticky top-0 bg-white flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Supplier Details</h2>
              <button
                onClick={() => {
                  setShowDetailModal(false);
                  setSelectedSupplier(null);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase mb-1">Supplier Name</p>
                  <p className="text-sm font-medium text-gray-900">{selectedSupplier.name || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase mb-1">Contact Person</p>
                  <p className="text-sm font-medium text-gray-900">{selectedSupplier.contact_person || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase mb-1">Phone</p>
                  <p className="text-sm font-medium text-gray-900">{selectedSupplier.phone || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase mb-1">Email</p>
                  <p className="text-sm font-medium text-gray-900">{selectedSupplier.email || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase mb-1">Date</p>
                  <p className="text-sm font-medium text-gray-900">
                    {selectedSupplier.date
                      ? new Date(selectedSupplier.date).toLocaleDateString()
                      : "—"}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-xs text-gray-500 uppercase mb-1">Address</p>
                  <p className="text-sm font-medium text-gray-900">{selectedSupplier.address || "—"}</p>
                </div>

              </div>

              <div className="border-t border-gray-200 pt-4">
                <h3 className="text-sm font-semibold text-gray-800 mb-3">Items</h3>
                {Array.isArray(selectedSupplier.items) && selectedSupplier.items.length > 0 ? (
                  <div className="space-y-2">
                    {dedupeItems(selectedSupplier.items).map((item, index) => (
                      <div key={index} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-gray-900">{item.item_name || `Item ${index + 1}`}</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {item.category ? (() => {
                                const cat = item.category;
                                const byId = categories.find((c) => String(c.id) === String(cat));
                                if (byId) return byId.name;
                                const byName = categories.find((c) => (c.name || "").toLowerCase() === String(cat).toLowerCase());
                                if (byName) return byName.name;
                                return String(cat);
                              })() : "—"}
                            </p>
                          </div>
                          <p className="text-sm text-gray-700">
                            Qty: {item.quantity || 0} | Price: {formatCurrency(item.amount || 0)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No items for this supplier.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Supplier?</h3>
            <p className="text-gray-600 text-sm mb-4">
              Are you sure you want to delete this supplier? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteSupplier(deleteConfirm)}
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
