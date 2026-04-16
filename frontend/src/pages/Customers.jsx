import { useState, useEffect } from "react";
import { MdEdit, MdDelete, MdAddCircle, MdRefresh, MdPerson, MdBusiness, MdEmail, MdPhone, MdReceiptLong, MdRemoveCircle } from "react-icons/md";
import { customersAPI, productsAPI } from "../api";
import InvoicePreview from "../components/InvoicePreview";
import { useNavigate } from 'react-router-dom';
import { useAuth } from "../context/useAuth";

export default function Customers() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
  });

  const [items, setItems] = useState([
    { product_id: "", item_name: "", quantity: "", amount: "", stock: 0 }
  ]);

  const [products, setProducts] = useState([]);
  const [overallDiscount, setOverallDiscount] = useState(0);
  const [overallGst, setOverallGst] = useState(0);

  useEffect(() => {
    fetchCustomers();
    fetchProducts();

    const onCustomersChanged = () => {
      fetchCustomers();
    };
    window.addEventListener('customersChanged', onCustomersChanged);
    return () => window.removeEventListener('customersChanged', onCustomersChanged);
  }, []);

  const fetchCustomers = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await customersAPI.getAll();
      setCustomers(response.data || []);
    } catch (err) {
      console.error("Error fetching customers:", err);
      setError("Failed to load customers");
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await productsAPI.getAll();
      setProducts(res.data || []);
    } catch (err) {
      console.error('Error fetching products:', err);
      // tolerate failure
      setProducts([]);
    }
  };

  const handleInputChange = (e) => {
    const { name, type, value, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.full_name.trim()) {
      setError("Customer name is required");
      return;
    }

    if (!formData.phone.trim()) {
      setError("Phone number is required");
      return;
    }

    try {
      const customerData = {
        ...formData,
        items: items.filter(item => item.item_name && item.item_name.trim() !== ""),
        discount: overallDiscount,
        gst: overallGst,
      };

      if (editingId) {
        const response = await customersAPI.update(editingId, customerData);
        setCustomers(customers.map((c) => (c.id === editingId ? response.data : c)));
        setEditingId(null);
        // close modal after update
        resetForm();
        setShowForm(false);
      } else {
        const response = await customersAPI.create(customerData);
        // add to list and navigate to billing with saved customer and supplier preselected
        setCustomers([response.data, ...customers]);
        resetForm();
        setShowForm(false);

        // Determine supplierName from current user's shopname (if available)
        const shopName = (user && user.shopname) ? user.shopname : null;
        navigate('/billing', { state: { customer: response.data, supplierName: shopName } });
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save customer");
    }
  };

  const resetForm = () => {
    setFormData({
      full_name: "",
      email: "",
      phone: "",
    });
    setItems([{ product_id: "", item_name: "", quantity: "", amount: "", stock: 0 }]);
    setOverallDiscount(0);
    setOverallGst(0);
    setEditingId(null);
  };

  const handleEdit = (customer) => {
    setFormData({
      full_name: customer.full_name || "",
      email: customer.email || "",
      phone: customer.phone || "",
    });
    if (customer.items && Array.isArray(customer.items) && customer.items.length > 0) {
      // Normalize existing items to include product_id and stock
      setItems(customer.items.map(it => ({
        product_id: it.product_id || "",
        item_name: it.item_name || it.item_name || "",
        quantity: it.quantity || "",
        amount: it.amount || "",
        stock: it.stock || 0
      })));
    } else {
      setItems([{ product_id: "", item_name: "", quantity: "", amount: "", stock: 0 }]);
    }
    // set overall discount/gst from customer record if present
    setOverallDiscount(Number(customer.discount || 0));
    setOverallGst(Number(customer.gst || 0));
    setEditingId(customer.id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    setError("");
    setDeletingId(id);
    // Close any open modals immediately to avoid stale UI
    setDeleteConfirm(null);
    setShowDetailModal(false);
    setSelectedCustomer(null);

    try {
      const response = await customersAPI.delete(id);
      if (response && response.status === 200) {
        // Refresh list from server to ensure canonical state
        await fetchCustomers();
      } else {
        console.error('Failed to delete customer', response);
        // Fallback to remove locally if server didn't return expected response
        setCustomers((prev) => prev.filter((c) => String(c.id) !== String(id)));
      }
    } catch (err) {
      console.error("Delete customer error:", err);
      setError(err.response?.data?.message || "Failed to delete customer");
      alert('Failed to delete customer');
    } finally {
      setDeletingId(null);
    }
  };

  const handleRowClick = (customer) => {
    setSelectedCustomer(customer);
    setShowDetailModal(true);
  };

  // Invoice preview modal state (show preview without navigating away)
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [generatedInvoice, setGeneratedInvoice] = useState(null);

  const generateAndShowInvoice = (customer) => {
    if (!customer) return;

    const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;
    const billDate = new Date().toISOString().split("T")[0];

    const items = (customer.items || []).map(it => ({
      id: (crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      description: it.item_name || '',
      quantity: Number(it.quantity) || 0,
      unitPrice: Number(it.amount) || 0,
      discount: Number(it.discount) || 0,
      gst: Number(it.gst) || 0,
    }));

    const subtotal = items.reduce((sum, row) => {
      const qty = Math.max(1, Number(row.quantity) || 0);
      const price = Math.max(0, Number(row.unitPrice) || 0);
      const discount = Math.max(0, Number(row.discount) || 0);
      const gst = Math.max(0, Number(row.gst) || 0);

      const lineSubtotal = qty * price;
      const afterDiscount = lineSubtotal - (lineSubtotal * (discount / 100));
      const withGst = afterDiscount + (afterDiscount * (gst / 100));

      return sum + withGst;
    }, 0);

    const taxPercent = Number(customer.gst || overallGst || 0);
    const discountPercent = Number(customer.discount || overallDiscount || 0);
    const taxAmount = subtotal * (Math.max(0, Number(taxPercent)) / 100);
    const discountAmount = subtotal * (Math.max(0, Number(discountPercent)) / 100);
    const grandTotal = Math.max(0, subtotal + taxAmount - discountAmount);

    const invoice = {
      id: (crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      invoiceNo,
      billDate,
      customerName: customer.full_name || '',
      customerPhone: customer.phone || '',
      customerEmail: customer.email || '',
      supplierId: null,
      supplierName: (user && user.shopname) ? user.shopname : 'N/A',
      notes: customer.notes || '',
      items,
      taxPercent,
      discountPercent,
      subtotal,
      taxAmount,
      discountAmount,
      grandTotal,
      status: "final",
      createdAt: new Date().toISOString(),
    };

    // Navigate to invoice page (pass invoice in state)
    navigate('/invoice', { state: { invoice } });
  };

  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      c.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone?.includes(searchQuery);

    return matchesSearch && c.status === "active";
  });

  // Calculate summary stats
  const totalCustomers = customers.filter(c => c.status === 'active').length;
  const totalSoldItems = customers.reduce((sum, c) => {
    if (c.status !== 'active') return sum;
    const itemsArray = c.items || [];
    return sum + itemsArray.reduce((s, it) => s + (parseFloat(it.quantity) || 0), 0);
  }, 0);
  const totalSoldAmount = customers.reduce((sum, c) => {
    if (c.status !== 'active') return sum;
    const itemsArray = c.items || [];
    return (
      sum +
      itemsArray.reduce((s, it) => {
        const qty = parseFloat(it.quantity) || 0;
        const amt = parseFloat(it.amount) || 0;
        const discount = parseFloat(it.discount) || 0;
        const gst = parseFloat(it.gst) || 0;
        const subtotal = qty * amt;
        const afterDiscount = subtotal - (subtotal * discount / 100);
        const withGst = afterDiscount + (afterDiscount * gst / 100);
        return s + withGst;
      }, 0)
    );
  }, 0);

  const stats = {
    total: totalCustomers,
    soldItems: totalSoldItems,
    soldAmount: totalSoldAmount,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading customers...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}

      <div className="flex flex-col gap-3">
        <h1 className="text-gray-800 text-3xl font-bold">Customer Management</h1>
        <p className="text-gray-600 text-sm">Manage your customer relationships and information.</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <MdPerson className="text-blue-600" size={20} />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Total Customers</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <MdPerson className="text-green-600" size={20} />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Total Sold Items</p>
              <p className="text-2xl font-bold text-gray-900">{stats.soldItems}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
              <MdBusiness className="text-purple-600" size={20} />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Total Sold Amount</p>
              <p className="text-2xl font-bold text-gray-900">₹{Number(stats.soldAmount || 0).toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-lg p-4 border border-gray-200 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:flex-1">
          <input
            type="text"
            placeholder="Search customers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchCustomers}
            className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition"
          >
            <MdRefresh /> Refresh
          </button>
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium text-white transition"
          >
            <MdAddCircle /> Add Customer
          </button>
        </div>
      </div>

      {/* Customer Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">
                {editingId ? "Edit Customer" : "Generate Bill"}
              </h2>
              <button
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="full_name"
                    value={formData.full_name}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Phone <span className="text-red-500">*</span></label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>




              </div>

              {/* Items/Products Section */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-md font-semibold text-gray-800">Items/Products</h3>
                  <button
                    type="button"
                    onClick={() => setItems([...items, { product_id: "", item_name: "", quantity: "", amount: "", stock: 0 }])}
                    className="flex items-center gap-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 rounded-lg text-xs font-medium text-white transition"
                  >
                    <MdAddCircle size={16} /> Add Item
                  </button>
                </div>

                <div className="space-y-3">
                  {items.map((item, index) => (
                    <div key={index} className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                      <div className="grid grid-cols-12 gap-3">
                        <div className="col-span-12 md:col-span-3">
                          <label className="block text-xs font-medium text-gray-700 mb-1">Item Name</label>
                          <select
                            value={item.product_id || ""}
                            onChange={(e) => {
                              const pid = e.target.value;
                              const prod = products.find(p => String(p.id) === String(pid));
                              const newItems = [...items];
                              newItems[index].product_id = pid;
                              newItems[index].item_name = prod?.product_name || "";
                              newItems[index].amount = prod?.unit_price || "";
                              newItems[index].stock = prod?.current_stock_level || 0;
                              newItems[index].quantity = Math.min(parseFloat(newItems[index].quantity || 0), newItems[index].stock) || "";
                              setItems(newItems);
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="">Select product</option>
                            {products.filter(p => (p.current_stock_level || 0) > 0).map((p) => (
                              <option key={p.id} value={p.id}>{p.product_name} (Stock: {p.current_stock_level})</option>
                            ))}
                          </select>
                        </div>

                        <div className="col-span-6 md:col-span-2">
                          <label className="block text-xs font-medium text-gray-700 mb-1">Quantity</label>
                          <input
                            type="number"
                            value={item.quantity}
                            onChange={(e) => {
                              const newItems = [...items];
                              const val = e.target.value === '' ? '' : Number(e.target.value);
                              const stock = Number(newItems[index].stock || 0);
                              if (val === '') {
                                newItems[index].quantity = '';
                              } else if (val > stock) {
                                // clamp to stock
                                newItems[index].quantity = stock;
                              } else if (val < 0) {
                                newItems[index].quantity = 0;
                              } else {
                                newItems[index].quantity = val;
                              }
                              setItems(newItems);
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Qty"
                            min="0"
                            step="1"
                            max={item.stock || undefined}
                            disabled={(item.stock || 0) === 0}
                          />
                          {(item.stock || 0) === 0 && (
                            <p className="text-xs text-red-600">Selected product out of stock</p>
                          )}
                        </div>

                        <div className="col-span-6 md:col-span-3">
                          <label className="block text-xs font-medium text-gray-700 mb-1">Unit Price</label>
                          <input
                            type="number"
                            value={item.amount}
                            onChange={(e) => {
                              const newItems = [...items];
                              newItems[index].amount = e.target.value;
                              setItems(newItems);
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Price"
                            min="0"
                            step="0.01"
                          />
                          <p className="text-xs text-gray-600 mt-1">Total: ₹{(() => {
                            const q = parseFloat(item.quantity) || 0;
                            const a = parseFloat(item.amount) || 0;
                            const subtotal = q * a;
                            return Number(subtotal || 0).toLocaleString();
                          })()}</p>
                        </div>

                        <div className="col-span-12 md:col-span-1 flex items-end">
                          <button
                            type="button"
                            onClick={() => {
                              if (items.length > 1) {
                                setItems(items.filter((_, i) => i !== index));
                              }
                            }}
                            disabled={items.length === 1}
                            className={`w-full p-2 rounded-lg transition ${items.length === 1 ? 'text-gray-300 cursor-not-allowed' : 'text-red-600 hover:bg-red-50'}`}
                            title="Remove item"
                          >
                            <MdRemoveCircle size={20} />
                          </button>
                        </div>

                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {items.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <div className="grid grid-cols-2 gap-4 items-end">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <label className="text-sm text-gray-600">Discount %</label>
                        <input
                          type="number"
                          value={overallDiscount}
                          onChange={(e) => setOverallDiscount(e.target.value === '' ? '' : Number(e.target.value))}
                          className="w-24 px-2 py-1 border border-gray-300 rounded text-sm text-right"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-sm text-gray-600">GST %</label>
                        <input
                          type="number"
                          value={overallGst}
                          onChange={(e) => setOverallGst(e.target.value === '' ? '' : Number(e.target.value))}
                          className="w-24 px-2 py-1 border border-gray-300 rounded text-sm text-right"
                        />
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-gray-600">Total</p>
                      <p className="text-lg font-bold text-gray-900">₹{(() => {
                        const subtotal = items.reduce((sum, item) => {
                          const qty = parseFloat(item.quantity) || 0;
                          const amt = parseFloat(item.amount) || 0;
                          return sum + qty * amt;
                        }, 0);
                        const afterDiscount = subtotal - (subtotal * (parseFloat(overallDiscount) || 0) / 100);
                        const withGst = afterDiscount + (afterDiscount * (parseFloat(overallGst) || 0) / 100);
                        return Number(withGst || 0).toLocaleString();
                      })()}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={items.some(it => {
                    const q = parseFloat(it.quantity || 0) || 0;
                    const stock = parseFloat(it.stock || 0) || 0;
                    return (it.product_id === "" && q > 0) || q > stock;
                  })}
                  className={`px-4 py-2 rounded-lg text-sm font-medium text-white transition ${items.some(it => {
                    const q = parseFloat(it.quantity || 0) || 0;
                    const stock = parseFloat(it.stock || 0) || 0;
                    return (it.product_id === "" && q > 0) || q > stock;
                  }) ? 'bg-blue-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
                >
                  {editingId ? "Update Customer" : "Generate Bill"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Detail Modal */}
      {showDetailModal && selectedCustomer && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-lg font-bold text-gray-900">{selectedCustomer.full_name || 'Customer Detail'}</h3>
              <button
                onClick={() => { setShowDetailModal(false); setSelectedCustomer(null); }}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Phone</p>
                  <p className="text-sm font-medium text-gray-900">{selectedCustomer.phone || '—'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <p className="text-sm font-medium text-gray-900">{selectedCustomer.email || '—'}</p>
                </div>

              </div>

              <div>
                <h4 className="text-md font-semibold text-gray-800 mb-2">Items/Products</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left">Item</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Unit</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedCustomer.items || []).map((it, idx) => {
                        const qty = parseFloat(it.quantity) || 0;
                        const amt = parseFloat(it.amount) || 0;
                        const subtotal = qty * amt;
                        return (
                          <tr key={idx} className="border-b">
                            <td className="px-3 py-2">{it.item_name || '—'}</td>
                            <td className="px-3 py-2 text-right">{qty}</td>
                            <td className="px-3 py-2 text-right">₹{Number(amt).toLocaleString()}</td>
                            <td className="px-3 py-2 text-right">₹{Number(subtotal || 0).toLocaleString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end mt-3">
                  <div className="text-right">
                    <p className="text-xs text-gray-600">Total</p>
                    <p className="text-lg font-bold text-gray-900">₹{(() => {
                      return Number((selectedCustomer.items || []).reduce((sum, item) => {
                        const qty = parseFloat(item.quantity) || 0;
                        const amt = parseFloat(item.amount) || 0;
                        const discount = parseFloat(item.discount) || 0;
                        const gst = parseFloat(item.gst) || 0;
                        const subtotal = qty * amt;
                        const afterDiscount = subtotal - (subtotal * discount / 100);
                        const withGst = afterDiscount + (afterDiscount * gst / 100);
                        return sum + withGst;
                      }, 0)).toLocaleString();
                    })()}</p>
                  </div>
                </div>

                {selectedCustomer.notes && (
                  <div className="mt-4">
                    <p className="text-sm text-gray-600">Notes</p>
                    <p className="text-sm text-gray-900">{selectedCustomer.notes}</p>
                  </div>
                )}

              </div>

              <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
                <button
                  onClick={() => { setShowDetailModal(false); setSelectedCustomer(null); }}
                  className="px-4 py-2 bg-gray-100 rounded"
                >
                  Close
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); const shopName = (user && user.shopname) ? user.shopname : null; setShowDetailModal(false); generateAndShowInvoice(selectedCustomer); }}
                  className="px-4 py-2 bg-green-600 text-white rounded"
                >
                  Generate Bill
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Confirm Delete</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this customer? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                disabled={deletingId === deleteConfirm}
                className={`px-4 py-2 rounded-lg text-sm font-medium text-white transition ${deletingId === deleteConfirm ? 'bg-red-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-700'}`}
              >
                {deletingId === deleteConfirm ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showInvoiceModal && generatedInvoice && (
        <InvoicePreview
          invoice={generatedInvoice}
          onClose={() => { setShowInvoiceModal(false); setGeneratedInvoice(null); }}
        />
      )}
      {/* Customers Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Customer
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Contact
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Items
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Quantity
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Amount
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((customer) => (
                  <tr key={customer.id} onClick={() => handleRowClick(customer)} className="hover:bg-gray-50 transition cursor-pointer">
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{customer.full_name}</p>

                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm space-y-1">
                        {customer.email && (
                          <a
                            href={`mailto:${customer.email}`}
                            className="text-blue-600 hover:underline flex items-center gap-1 text-xs"
                          >
                            <MdEmail size={12} /> {customer.email}
                          </a>
                        )}
                        {customer.phone && (
                          <a
                            href={`tel:${customer.phone}`}
                            className="text-gray-600 hover:underline flex items-center gap-1 text-xs"
                          >
                            <MdPhone size={12} /> {customer.phone}
                          </a>
                        )}
                        {!customer.email && !customer.phone && <span className="text-gray-400">—</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-700">
                        {(() => {
                          const itemsArray = customer.items || [];
                          if (itemsArray.length === 0) return <span className="text-gray-400">—</span>;
                          return <p>{itemsArray.map(it => it.item_name).filter(Boolean).slice(0, 3).join(', ')}</p>;
                        })()}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-700">
                        {(() => {
                          const itemsArray = customer.items || [];
                          const totalQty = itemsArray.reduce((s, it) => s + (parseFloat(it.quantity) || 0), 0);
                          return totalQty > 0 ? totalQty : '—';
                        })()}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {(() => {
                        const itemsArray = customer.items || [];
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
                        return `₹${Number(totalAmount || 0).toLocaleString()}`;
                      })()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); generateAndShowInvoice(customer); }}
                          className="p-1.5 text-green-600 hover:bg-green-50 rounded transition"
                          title="Generate Bill"
                        >
                          <MdReceiptLong size={18} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleEdit(customer); }}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition"
                          title="Edit"
                        >
                          <MdEdit size={18} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setDeleteConfirm(customer.id); }}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded transition"
                          title="Delete"
                        >
                          <MdDelete size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-4 py-8 text-center text-gray-500">
                    {searchQuery
                      ? "No customers found matching your criteria"
                      : "No customers yet. Add your first customer!"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
