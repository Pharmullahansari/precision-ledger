import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { invoicesAPI } from "../api";
import { useCurrency } from "../context/CurrencyContext";
import { MdPerson, MdReceiptLong, MdBusiness, MdOpenInNew, MdPrint, MdDelete } from "react-icons/md";
import { useAuth } from "../context/useAuth";

export default function Invoices() {
  const { formatCurrency } = useCurrency();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    fetchInvoices();
  }, []);

  const fetchInvoices = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await invoicesAPI.getAll();
      setInvoices(res.data || []);
    } catch (err) {
      console.error("Error fetching invoices:", err);
      setError("Failed to load invoices");
    } finally {
      setLoading(false);
    }
  };

  const { user } = useAuth();
  const [deletingId, setDeletingId] = useState(null);

  // Normalize invoice object shape for invoice view page
  const normalizeInvoice = (inv) => {
    if (!inv) return null;
    const invoice = {};
    invoice.invoiceNo = inv.invoiceNo || inv.invoice_no || inv.invoiceNo || inv.invoice_no || inv.invoice_no;
    invoice.billDate = inv.billDate || inv.bill_date || inv.billDate || inv.bill_date || inv.created_at || inv.createdAt || null;
    invoice.supplierName = inv.supplierName || inv.supplier_name || inv.supplier || inv.supplierName || '';
    invoice.customerName = inv.customerName || inv.customer_name || inv.customerName || inv.customer_name || '';
    invoice.customerPhone = inv.customerPhone || inv.customer_phone || inv.customerPhone || inv.customer_phone || '';
    invoice.customerEmail = inv.customerEmail || inv.customer_email || '';

    let rawItems = [];
    if (Array.isArray(inv.items)) rawItems = inv.items;
    else if (typeof inv.items === 'string') {
      try { rawItems = JSON.parse(inv.items); } catch { rawItems = []; }
    } else if (inv.items && typeof inv.items === 'object') {
      // sometimes DB client returns nested objects
      rawItems = inv.items;
    } else rawItems = [];
    invoice.items = rawItems.map(item => ({
      description: item.description || item.item_name || item.name || item.itemName || '',
      quantity: item.quantity || item.qty || item.Qty || 0,
      unitPrice: item.unitPrice || item.unit_price || item.amount || item.unit_price || 0,
      gst: item.gst || item.GST || 0,
      discount: item.discount || item.discountPercent || 0,
    }));

    invoice.subtotal = Number(inv.subtotal || inv.sub_total || inv.subtotal || 0);
    invoice.taxPercent = Number(inv.taxPercent || inv.tax_percent || 0);
    invoice.taxAmount = Number(inv.taxAmount || inv.tax_amount || 0);
    invoice.discountPercent = Number(inv.discountPercent || inv.discount_percent || 0);
    invoice.discountAmount = Number(inv.discountAmount || inv.discount_amount || 0);
    invoice.grandTotal = Number(inv.grandTotal || inv.grand_total || inv.grand_total || inv.grandTotal || 0);

    invoice.notes = inv.notes || inv.note || '';
    invoice.status = inv.status || 'final';

    return invoice;
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this invoice? This cannot be undone.")) return;
    setDeletingId(id);
    setError("");
    try {
      await invoicesAPI.delete(id);
      setInvoices(prev => prev.filter(inv => String(inv.id) !== String(id)));
    } catch (err) {
      console.error("Failed to delete invoice:", err);
      setError(err.response?.data?.message || "Failed to delete invoice");
    } finally {
      setDeletingId(null);
    }
  };

  // Derived stats
  const totalCustomers = Array.from(new Set((invoices || []).map(inv => (inv.customer_name || inv.customerName || '').toString().trim()).filter(Boolean))).length;
  const totalSoldItems = (invoices || []).reduce((sum, inv) => {
    const items = inv.items || inv.items || [];
    if (!Array.isArray(items)) return sum;
    return sum + items.reduce((s, it) => s + (parseFloat(it.quantity) || 0), 0);
  }, 0);
  const totalSoldAmount = (invoices || []).reduce((sum, inv) => sum + (parseFloat(inv.grand_total || inv.grandTotal || inv.grandTotal || 0) || 0), 0);

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <MdPerson className="text-blue-600" size={20} />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Total Customers</p>
              <p className="text-2xl font-bold text-gray-900">{totalCustomers}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <MdReceiptLong className="text-green-600" size={20} />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Total Sold Items</p>
              <p className="text-2xl font-bold text-gray-900">{totalSoldItems}</p>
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
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalSoldAmount)}</p>
            </div>
          </div>
        </div>
      </div>


      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Invoices</h1>
          <p className="text-sm text-gray-600">Server-side invoices stored in the database.</p>
        </div>
      </div>

      {error && <div className="bg-red-50 border border-red-200 p-3 text-red-700">{error}</div>}

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Invoice No</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Date</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Customer</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Supplier</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Items</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase">Quantity</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase">Amount</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-4 py-8 text-center text-gray-500">Loading...</td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-4 py-8 text-center text-gray-500">No invoices yet.</td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const itemsArr = Array.isArray(inv.items) ? inv.items : (inv.items || []);
                  const itemNames = itemsArr.map(it => (it.description || it.item_name || it.name || it.description || '').toString()).filter(Boolean).slice(0, 3).join(', ');
                  const totalQty = itemsArr.reduce((s, it) => s + (parseFloat(it.quantity) || 0), 0);
                  return (
                    <tr key={inv.id || inv.invoice_no} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3">
                        <div className="text-sm font-medium text-gray-900">{inv.invoice_no || inv.invoiceNo}</div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">{inv.bill_date ? new Date(inv.bill_date).toLocaleDateString() : inv.created_at ? new Date(inv.created_at).toLocaleDateString() : '—'}</td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-medium text-gray-900">{inv.customer_name || inv.customerName || '—'}</div>
                        {(inv.customer_phone || inv.customerPhone) && (
                          <div className="text-xs text-gray-500 mt-0.5">{inv.customer_phone || inv.customerPhone}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">{inv.supplier_name || inv.supplierName || '—'}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{itemNames || '—'}</td>
                      <td className="px-4 py-3 text-right text-sm text-gray-700">{totalQty > 0 ? totalQty : '—'}</td>
                      <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">{formatCurrency(inv.grand_total || inv.grandTotal || 0)}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex gap-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); navigate('/invoice', { state: { invoice: normalizeInvoice(inv) } }) }}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded transition"
                            title="View"
                          >
                            <MdOpenInNew />
                          </button>

                          <button
                            onClick={(e) => { e.stopPropagation(); handleDelete(inv.id); }}
                            disabled={deletingId === inv.id}
                            className={`p-2 ${deletingId === inv.id ? 'text-gray-400' : 'text-red-600'} hover:bg-red-50 rounded transition`}
                            title="Delete"
                          >
                            <MdDelete />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
