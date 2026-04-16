import { useEffect, useMemo, useState } from "react";
import { MdAddCircle, MdDelete, MdReceiptLong, MdSave, MdEdit, MdCheck, MdClose } from "react-icons/md";
import { productsAPI, suppliersAPI, customersAPI, invoicesAPI } from "../api";
import { useLocation } from 'react-router-dom';
import { useCurrency } from "../context/CurrencyContext";
import { useAuth } from "../context/useAuth";


const emptyLine = {
    id: crypto.randomUUID(),
    productId: "",
    description: "",
    quantity: 1,
    unitPrice: 0,
};

const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

export default function Billing() {
    const { formatCurrency } = useCurrency();
    const { user } = useAuth();

    const [invoiceNo, setInvoiceNo] = useState(`INV-${Date.now().toString().slice(-6)}`);
    const [billDate, setBillDate] = useState(new Date().toISOString().split("T")[0]);
    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [customerEmail, setCustomerEmail] = useState("");
    const [supplierId, setSupplierId] = useState("");
    const [notes, setNotes] = useState("");

    const [products, setProducts] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [items, setItems] = useState([emptyLine]);
    const [taxPercent, setTaxPercent] = useState(18);
    const [discountPercent, setDiscountPercent] = useState(0);

    const [savedInvoices, setSavedInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [editingDraftId, setEditingDraftId] = useState(null);
    const [showInvoiceModal, setShowInvoiceModal] = useState(false);
    const [generatedInvoice, setGeneratedInvoice] = useState(null);

    useEffect(() => {
        fetchMasterData();
        const cached = localStorage.getItem("pl_billing_drafts");
        if (cached) {
            try {
                setSavedInvoices(JSON.parse(cached));
            } catch {
                setSavedInvoices([]);
            }
        }
    }, []);

    const location = useLocation();
    const [autoGeneratePending, setAutoGeneratePending] = useState(false);
    useEffect(() => {
        const state = location?.state;
        if (state?.customer) {
            const c = state.customer;
            setCustomerName(c.full_name || '');
            setCustomerPhone(c.phone || '');
            setCustomerEmail(c.email || '');
            setNotes(c.notes || '');
            const mappedItems = (c.items || []).length > 0 ? (c.items || []).map(it => ({
                id: crypto.randomUUID(),
                productId: it.product_id || '',
                description: it.item_name || it.item_name || '',
                quantity: Math.max(1, parseFloat(it.quantity) || 1),
                unitPrice: parseFloat(it.amount) || 0,
                discount: parseFloat(it.discount) || 0,
                gst: parseFloat(it.gst) || 0,
            })) : [emptyLine];
            setItems(mappedItems);
            // scroll to top so user sees populated draft
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (state.autoGenerate) {
                setAutoGeneratePending(true);
            }

            // If supplierName passed in navigation state, try to select matching supplier once suppliers are loaded
            if (state.supplierName) {
                // If suppliers already loaded, set immediately; otherwise another effect will handle it after fetch
                const found = suppliers.find(s => s.name && s.name.toLowerCase().trim() === state.supplierName.toLowerCase().trim());
                if (found) setSupplierId(found.id);
            }
        }
    }, [location, suppliers]);

    useEffect(() => {
        if (!autoGeneratePending) return;
        // give React a tick to update items/customerName before generating
        const t = setTimeout(() => {
            try {
                generateInvoice();
            } catch (e) {
                console.error('Auto-generate invoice failed', e);
            } finally {
                setAutoGeneratePending(false);
            }
        }, 100);
        return () => clearTimeout(t);
    }, [autoGeneratePending]);

    const fetchMasterData = async () => {
        setLoading(true);
        setError("");
        try {
            const [productRes, supplierRes] = await Promise.all([
                productsAPI.getAll(),
                suppliersAPI.getAll(),
            ]);
            setProducts(productRes.data || []);
            const rawSup = supplierRes.data || [];
            // Exclude entries that belong to current user (shop) or have no name
            const filtered = rawSup.filter(
                (s) => s && s.name && String(s.name).trim() !== "" && s.user_id !== user?.id && s.name !== (user?.shopname || "")
            );
            setSuppliers(filtered);
        } catch (err) {
            console.error("Error loading billing data:", err);
            setError("Failed to load products or suppliers");
        } finally {
            setLoading(false);
        }
    };

    const subtotal = useMemo(() => {
        return items.reduce((sum, row) => {
            const qty = Math.max(1, toNumber(row.quantity, 1));
            const price = Math.max(0, toNumber(row.unitPrice));
            const discount = Math.max(0, toNumber(row.discount, 0));
            const gst = Math.max(0, toNumber(row.gst, 0));

            const lineSubtotal = qty * price;
            const afterDiscount = lineSubtotal - (lineSubtotal * (discount / 100));
            const withGst = afterDiscount + (afterDiscount * (gst / 100));

            return sum + withGst;
        }, 0);
    }, [items]);

    const taxAmount = useMemo(() => subtotal * (Math.max(0, toNumber(taxPercent)) / 100), [subtotal, taxPercent]);
    const discountAmount = useMemo(() => subtotal * (Math.max(0, toNumber(discountPercent)) / 100), [subtotal, discountPercent]);
    const grandTotal = Math.max(0, subtotal + taxAmount - discountAmount);

    const updateLine = (lineId, key, value) => {
        setItems((prev) =>
            prev.map((row) => {
                if (row.id !== lineId) return row;

                if (key === "productId") {
                    const selected = products.find((p) => p.id === value);
                    return {
                        ...row,
                        productId: value,
                        description: selected?.product_name || row.description,
                        unitPrice: toNumber(selected?.unit_price, row.unitPrice),
                    };
                }

                return {
                    ...row,
                    [key]: key === "quantity" || key === "unitPrice" ? toNumber(value) : value,
                };
            }),
        );
    };

    const addLine = () => {
        setItems((prev) => [
            ...prev,
            {
                id: crypto.randomUUID(),
                productId: "",
                description: "",
                quantity: 1,
                unitPrice: 0,
            },
        ]);
    };

    const removeLine = (lineId) => {
        setItems((prev) => {
            if (prev.length === 1) return prev;
            return prev.filter((row) => row.id !== lineId);
        });
    };

    const parseNameAndPhone = (input) => {
        if (!input) return { name: '', phone: '' };
        const m = String(input).trim().match(/^(.*)\s*\((\+?[0-9\-\s]+)\)\s*$/);
        if (m) return { name: m[1].trim(), phone: m[2].trim() };
        return { name: input.trim(), phone: '' };
    };

    const clearForm = () => {
        setInvoiceNo(`INV-${Date.now().toString().slice(-6)}`);
        setBillDate(new Date().toISOString().split("T")[0]);
        setCustomerName("");
        setCustomerPhone("");
        setCustomerEmail("");
        setSupplierId("");
        setNotes("");
        setItems([
            {
                id: crypto.randomUUID(),
                productId: "",
                description: "",
                quantity: 1,
                unitPrice: 0,
            },
        ]);
        setTaxPercent(18);
        setDiscountPercent(0);
        setEditingDraftId(null);
    };

    const loadDraft = (draft) => {
        setInvoiceNo(draft.invoiceNo);
        setBillDate(draft.billDate);
        // parse customer name which may include phone
        const parsed = parseNameAndPhone(draft.customerName || '');
        setCustomerName(parsed.name || '');
        setCustomerPhone(draft.customerPhone || parsed.phone || '');
        setSupplierId(draft.supplierId || "");
        setNotes(draft.notes || "");
        setItems(draft.items.map(item => ({
            ...item,
            id: item.id || crypto.randomUUID()
        })));
        setTaxPercent(toNumber(draft.taxPercent, 18));
        setDiscountPercent(toNumber(draft.discountPercent, 0));
        setEditingDraftId(draft.id);
        setError("");
        setSuccess("Draft loaded. Edit and save or generate invoice.");

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const deleteDraft = (draftId) => {
        const updated = savedInvoices.filter(d => d.id !== draftId);
        setSavedInvoices(updated);
        localStorage.setItem("pl_billing_drafts", JSON.stringify(updated));
        setSuccess("Draft deleted successfully");
        setError("");
    };

    const generateInvoice = async () => {
        if (!customerName.trim()) {
            setError("Customer name is required to generate invoice");
            setSuccess("");
            return;
        }

        if (!items.some((row) => row.description.trim() && toNumber(row.quantity) > 0)) {
            setError("Add at least one item with quantity");
            setSuccess("");
            return;
        }

        // Use admin/shop name as supplier for invoices
        const invoice = {
            id: crypto.randomUUID(),
            invoiceNo,
            billDate,
            // include mobile inside customerName for display
            customerName: `${customerName}${customerPhone ? ' (' + customerPhone + ')' : ''}`,
            customerPhone,
            customerEmail,
            supplierId: "",
            supplierName: user?.shopname || "Admin",
            notes,
            items,
            taxPercent: toNumber(taxPercent),
            discountPercent: toNumber(discountPercent),
            subtotal,
            taxAmount,
            discountAmount,
            grandTotal,
            status: "final",
            createdAt: new Date().toISOString(),
        };

        // Attempt to decrement stock for each item (sequentially so we can rollback on failure)
        const updatedStocks = [];
        try {
            for (const it of items) {
                const qty = Math.round(Number(it.quantity) || 0);
                if (qty <= 0) continue;

                // Determine productId
                let pid = it.productId || it.product_id || '';
                if (!pid) {
                    // Try match by product name/description
                    const found = products.find(p => p.product_name && p.product_name.toLowerCase().trim() === String(it.description || '').toLowerCase().trim());
                    pid = found?.id || '';
                }

                if (!pid) {
                    throw new Error(`Cannot determine product id for item "${it.description}". Aborting invoice.`);
                }

                // Call backend to reduce stock
                await productsAPI.updateStock(pid, {
                    quantity: qty,
                    movement_type: 'out',
                    reason: 'Sale',
                    reference_number: invoice.invoiceNo,
                });

                // Notify other UI parts that stock changed so dashboard can refresh
                try { window.dispatchEvent(new Event('stockChanged')); } catch (e) { console.warn('stockChanged dispatch failed', e); }

                updatedStocks.push({ pid, qty });
            }
        } catch (err) {
            // Rollback any successful updates
            for (const done of updatedStocks) {
                try {
                    await productsAPI.updateStock(done.pid, {
                        quantity: done.qty,
                        movement_type: 'in',
                        reason: 'Rollback - failed invoice generation',
                        reference_number: invoice.invoiceNo,
                    });
                } catch (rollbackErr) {
                    console.error('Rollback failed for', done.pid, rollbackErr);
                }
            }

            console.error('Stock update failed:', err);
            setError(err.response?.data?.message || err.message || 'Failed to update stock. Invoice not generated.');
            setSuccess("");
            return;
        }

        // Persist invoice to backend (best-effort). Also keep a local copy as fallback.
        try {
            await invoicesAPI.create(invoice);
        } catch (err) {
            console.error('Failed to save invoice to backend:', err);
        }

        const existingInvoices = JSON.parse(localStorage.getItem("pl_invoices") || "[]");
        const updatedInvoices = [invoice, ...existingInvoices].slice(0, 50);
        localStorage.setItem("pl_invoices", JSON.stringify(updatedInvoices));

        // If editing a draft, remove it from drafts
        if (editingDraftId) {
            const updatedDrafts = savedInvoices.filter(d => d.id !== editingDraftId);
            setSavedInvoices(updatedDrafts);
            localStorage.setItem("pl_billing_drafts", JSON.stringify(updatedDrafts));
        }

        setError("");
        setSuccess(`Invoice ${invoiceNo} generated successfully! ✅`);

        // Attempt to sync customer record with backend so customers list reflects invoice data
        (async () => {
            try {
                const customerData = {
                    full_name: customerName || (invoice.customerName || '').split('(')[0].trim(),
                    email: customerEmail || invoice.customerEmail || '',
                    phone: customerPhone || invoice.customerPhone || '',
                    items: items.map(it => ({
                        product_id: it.productId || it.product_id || '',
                        item_name: it.description || it.item_name || '',
                        quantity: it.quantity,
                        amount: it.unitPrice || it.unit_price || 0,
                        gst: it.gst || 0,
                        discount: it.discount || 0,
                    })),
                    gst: toNumber(taxPercent),
                    discount: toNumber(discountPercent),
                };

                // Fetch all customers and try to find existing by phone or exact name
                const allRes = await customersAPI.getAll();
                const allCustomers = allRes.data || [];
                const match = allCustomers.find(c => (c.phone && String(c.phone).trim() !== '' && String(c.phone).trim() === String(customerData.phone).trim()) || (c.full_name && c.full_name.toLowerCase().trim() === (customerData.full_name || '').toLowerCase().trim()));

                if (match) {
                    // merge items: prepend latest invoice items
                    const merged = {
                        ...match,
                        ...customerData,
                        items: [...(customerData.items || []), ...(match.items || [])].slice(0, 20),
                    };
                    await customersAPI.update(match.id, merged);
                } else {
                    await customersAPI.create(customerData);
                }

                // Notify app that customers changed so other pages can refresh
                try { window.dispatchEvent(new Event('customersChanged')); } catch (e) { console.warn('Event dispatch failed', e); }
            } catch (syncErr) {
                console.error('Failed to sync customer record:', syncErr);
            }
        })();

        // Show invoice preview modal
        setGeneratedInvoice(invoice);
        setShowInvoiceModal(true);

        clearForm();
    };

    const downloadInvoice = () => {
        if (!generatedInvoice) return;

        const printWindow = window.open('', '_blank');
        const invoiceHTML = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Invoice ${generatedInvoice.invoiceNo}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; padding: 40px; color: #333; }
        .invoice-container { max-width: 800px; margin: 0 auto; }
        .header { border-bottom: 3px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; }
        .company-name { font-size: 28px; font-weight: bold; color: #2563eb; }
        .invoice-title { font-size: 24px; font-weight: bold; margin-top: 10px; }
        .info-section { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .info-block { flex: 1; }
        .info-label { font-weight: bold; color: #666; font-size: 12px; text-transform: uppercase; }
        .info-value { font-size: 14px; margin-top: 5px; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th { background-color: #f3f4f6; padding: 12px; text-align: left; font-size: 12px; text-transform: uppercase; border-bottom: 2px solid #e5e7eb; }
        td { padding: 12px; border-bottom: 1px solid #e5e7eb; font-size: 14px; }
        .text-right { text-align: right; }
        .totals { margin-top: 30px; float: right; width: 300px; }
        .totals-row { display: flex; justify-content: space-between; padding: 8px 0; }
        .totals-label { color: #666; }
        .totals-value { font-weight: 600; }
        .grand-total { border-top: 2px solid #2563eb; margin-top: 10px; padding-top: 10px; font-size: 18px; font-weight: bold; color: #2563eb; }
        .notes { margin-top: 40px; clear: both; padding-top: 20px; border-top: 1px solid #e5e7eb; }
        .notes-title { font-weight: bold; margin-bottom: 10px; color: #666; }
        .notes-content { color: #666; font-size: 14px; }
        .footer { margin-top: 50px; text-align: center; color: #999; font-size: 12px; }
        @media print { 
            body { padding: 0; } 
            .no-print { display: none; }
        }
        .print-button { background: #2563eb; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer; margin-bottom: 20px; }
        .print-button:hover { background: #1d4ed8; }
    </style>
</head>
<body>
    <div class="invoice-container">
        <button class="print-button no-print" onclick="window.print()">🖨️ Print / Save as PDF</button>
        
        <div class="header">
            <div class="company-name">Precision Ledger</div>
            <div class="invoice-title">INVOICE</div>
        </div>

        <div class="info-section">
            <div class="info-block">
                <div class="info-label">Invoice Number</div>
                <div class="info-value">${generatedInvoice.invoiceNo}</div>
            </div>
            <div class="info-block">
                <div class="info-label">Invoice Date</div>
                <div class="info-value">${new Date(generatedInvoice.billDate).toLocaleDateString()}</div>
            </div>
            <div class="info-block">
                <div class="info-label">Status</div>
                <div class="info-value" style="color: #10b981; font-weight: bold;">PAID</div>
            </div>
        </div>

        <div class="info-section">
            <div class="info-block">
                <div class="info-label">Bill To</div>
                <div class="info-value" style="font-size: 16px; font-weight: 600;">${generatedInvoice.customerName}</div>
                ${generatedInvoice.customerPhone ? `<div class="info-value">Phone: ${generatedInvoice.customerPhone}</div>` : ''}
                ${generatedInvoice.customerEmail ? `<div class="info-value">Email: ${generatedInvoice.customerEmail}</div>` : ''}
            </div>
            <div class="info-block">
                <div class="info-label">Supplier</div>
                <div class="info-value">${generatedInvoice.supplierName}</div>
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th>Description</th>
                    <th class="text-right">Quantity</th>
                    <th class="text-right">Unit Price</th>
                    <th class="text-right">Total</th>
                </tr>
            </thead>
            <tbody>
                ${generatedInvoice.items.map(item => `
                    <tr>
                        <td>${item.description}</td>
                        <td class="text-right">${item.quantity}</td>
                        <td class="text-right">${formatCurrency(toNumber(item.unitPrice))}</td>
                        <td class="text-right">${formatCurrency(toNumber(item.quantity) * toNumber(item.unitPrice))}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>

        <div class="totals">
            <div class="totals-row">
                <span class="totals-label">Subtotal:</span>
                <span class="totals-value">${formatCurrency(generatedInvoice.subtotal)}</span>
            </div>
            <div class="totals-row">
                <span class="totals-label">Tax (${generatedInvoice.taxPercent}%):</span>
                <span class="totals-value">${formatCurrency(generatedInvoice.taxAmount)}</span>
            </div>
            <div class="totals-row">
                <span class="totals-label">Discount (${generatedInvoice.discountPercent}%):</span>
                <span class="totals-value">-${formatCurrency(generatedInvoice.discountAmount)}</span>
            </div>
            <div class="totals-row grand-total">
                <span>Grand Total:</span>
                <span>${formatCurrency(generatedInvoice.grandTotal)}</span>
            </div>
        </div>

        ${generatedInvoice.notes ? `
        <div class="notes">
            <div class="notes-title">Notes:</div>
            <div class="notes-content">${generatedInvoice.notes}</div>
        </div>
        ` : ''}

        <div class="footer">
            <p>Thank you for your business!</p>
            <p>Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</p>
        </div>
    </div>
</body>
</html>`;

        printWindow.document.write(invoiceHTML);
        printWindow.document.close();
    };

    const closeInvoiceModal = () => {
        setShowInvoiceModal(false);
        setGeneratedInvoice(null);
    };

    const saveDraft = () => {
        if (!customerName.trim()) {
            setError("Customer name is required before saving a bill");
            setSuccess("");
            return;
        }

        if (!items.some((row) => row.description.trim() && toNumber(row.quantity) > 0)) {
            setError("Add at least one bill item with quantity");
            setSuccess("");
            return;
        }

        const draft = {
            id: crypto.randomUUID(),
            invoiceNo,
            billDate,
            // store customerName with phone for convenience, but keep phone separately
            customerName: `${customerName}${customerPhone ? ' (' + customerPhone + ')' : ''}`,
            customerPhone,
            customerEmail,
            supplierId: "",
            supplierName: user?.shopname || "Admin",
            notes,
            items,
            taxPercent: toNumber(taxPercent),
            discountPercent: toNumber(discountPercent),
            subtotal,
            taxAmount,
            discountAmount,
            grandTotal,
            createdAt: new Date().toISOString(),
        };

        const updated = [draft, ...savedInvoices].slice(0, 20);
        setSavedInvoices(updated);
        localStorage.setItem("pl_billing_drafts", JSON.stringify(updated));
        setError("");
        setSuccess("Bill draft saved successfully");
        clearForm();
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading billing workspace...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800">Billing</h1>
                    <p className="text-sm text-gray-600 mt-1">
                        {editingDraftId ? "Editing Draft - Save changes or generate final invoice" : "Create invoice drafts from inventory items and supplier records."}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={saveDraft}
                        className="inline-flex items-center gap-2 bg-gray-700 text-white px-4 py-2 rounded-lg font-medium hover:bg-gray-800 transition"
                    >
                        <MdSave size={18} /> Save Draft
                    </button>
                    <button
                        onClick={generateInvoice}
                        className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 transition"
                    >
                        <MdCheck size={18} /> Generate Invoice
                    </button>
                </div>
            </div>

            {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3">{error}</div>}
            {success && <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-3">{success}</div>}

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2 bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Invoice No</label>
                            <input
                                value={invoiceNo}
                                onChange={(e) => setInvoiceNo(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Date</label>
                            <input
                                type="date"
                                value={billDate}
                                onChange={(e) => setBillDate(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Supplier</label>
                            <input
                                readOnly
                                value={user?.shopname || 'Admin'}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-gray-100"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Customer Name</label>
                            <input
                                value={customerName}
                                onChange={(e) => setCustomerName(e.target.value)}
                                placeholder="e.g. Acme Corp"
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Customer Mobile</label>
                            <input
                                value={customerPhone}
                                onChange={(e) => setCustomerPhone(e.target.value)}
                                placeholder="e.g. 9123456789"
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h2 className="font-semibold text-gray-800">Invoice Items</h2>
                            <button
                                onClick={addLine}
                                className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-800"
                            >
                                <MdAddCircle size={18} /> Add Line
                            </button>
                        </div>

                        <div className="space-y-2">
                            {items.map((row) => (
                                <div key={row.id} className="grid grid-cols-12 gap-2 items-center">
                                    <select
                                        value={row.productId}
                                        onChange={(e) => updateLine(row.id, "productId", e.target.value)}
                                        className="col-span-12 md:col-span-4 px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                                    >
                                        <option value="">Select product</option>
                                        {products.map((product) => (
                                            <option key={product.id} value={product.id}>
                                                {product.product_name}{product.current_stock_level !== undefined ? ` (Stock: ${product.current_stock_level})` : ''}
                                            </option>
                                        ))}
                                    </select>

                                    <input
                                        value={row.description}
                                        onChange={(e) => updateLine(row.id, "description", e.target.value)}
                                        placeholder="Description"
                                        className="col-span-12 md:col-span-3 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                                    />

                                    <input
                                        type="number"
                                        min="1"
                                        value={row.quantity}
                                        onChange={(e) => updateLine(row.id, "quantity", e.target.value)}
                                        className="col-span-4 md:col-span-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                                    />

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={row.unitPrice}
                                        onChange={(e) => updateLine(row.id, "unitPrice", e.target.value)}
                                        className="col-span-4 md:col-span-2 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                                    />

                                    <p className="col-span-3 md:col-span-1 text-sm font-semibold text-gray-700 text-right">
                                        {formatCurrency(toNumber(row.quantity) * toNumber(row.unitPrice))}
                                    </p>

                                    <button
                                        onClick={() => removeLine(row.id)}
                                        className="col-span-1 text-red-600 hover:text-red-700 justify-self-end"
                                        title="Remove line"
                                    >
                                        <MdDelete size={18} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Notes</label>
                        <textarea
                            rows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Optional payment or delivery notes"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                        />
                    </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm h-fit space-y-4">
                    <div className="flex items-center gap-2 text-gray-800">
                        <MdReceiptLong size={20} />
                        <h2 className="font-semibold">Bill Summary</h2>
                    </div>

                    <div className="space-y-3 text-sm">
                        <div className="flex items-center justify-between text-gray-600">
                            <span>Subtotal</span>
                            <span className="font-medium text-gray-800">{formatCurrency(subtotal)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <label className="text-gray-600">GST %</label>
                            <input
                                type="number"
                                min="0"
                                value={taxPercent}
                                onChange={(e) => setTaxPercent(toNumber(e.target.value))}
                                className="w-20 px-2 py-1 border border-gray-300 rounded text-sm text-right"
                            />
                        </div>
                        <div className="flex items-center justify-between text-gray-600">
                            <span>GST Amount</span>
                            <span className="font-medium text-gray-800">{formatCurrency(taxAmount)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <label className="text-gray-600">Discount %</label>
                            <input
                                type="number"
                                min="0"
                                value={discountPercent}
                                onChange={(e) => setDiscountPercent(toNumber(e.target.value))}
                                className="w-20 px-2 py-1 border border-gray-300 rounded text-sm text-right"
                            />
                        </div>
                        <div className="flex items-center justify-between text-gray-600">
                            <span>Discount</span>
                            <span className="font-medium text-gray-800">-{formatCurrency(discountAmount)}</span>
                        </div>
                        <div className="border-t border-gray-200 pt-3 flex items-center justify-between">
                            <span className="font-semibold text-gray-900">Grand Total</span>
                            <span className="text-xl font-bold text-blue-700">{formatCurrency(grandTotal)}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <h2 className="font-semibold text-gray-800 mb-3">Recent Bill Drafts</h2>
                {savedInvoices.length === 0 ? (
                    <p className="text-sm text-gray-500">No saved drafts yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="text-left px-3 py-2 text-gray-600 font-semibold">Invoice</th>
                                    <th className="text-left px-3 py-2 text-gray-600 font-semibold">Customer</th>
                                    <th className="text-left px-3 py-2 text-gray-600 font-semibold">Supplier</th>
                                    <th className="text-left px-3 py-2 text-gray-600 font-semibold">Date</th>
                                    <th className="text-right px-3 py-2 text-gray-600 font-semibold">Total</th>
                                    <th className="text-right px-3 py-2 text-gray-600 font-semibold">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {savedInvoices.map((draft) => (
                                    <tr key={draft.id} className={editingDraftId === draft.id ? "bg-blue-50" : ""}>
                                        <td className="px-3 py-2 font-medium text-gray-800">{draft.invoiceNo}</td>
                                        <td className="px-3 py-2 text-gray-600">{draft.customerName}</td>
                                        <td className="px-3 py-2 text-gray-600">{draft.supplierName}</td>
                                        <td className="px-3 py-2 text-gray-600">
                                            {new Date(draft.createdAt).toLocaleDateString()}
                                        </td>
                                        <td className="px-3 py-2 text-right font-semibold text-gray-900">
                                            {formatCurrency(toNumber(draft.grandTotal))}
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => loadDraft(draft)}
                                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition"
                                                    title="Edit Draft"
                                                >
                                                    <MdEdit size={14} /> Edit
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        loadDraft(draft);
                                                        setTimeout(() => generateInvoice(), 100);
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200 transition"
                                                    title="Generate Final Invoice"
                                                >
                                                    <MdCheck size={14} /> Generate
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (window.confirm(`Delete draft ${draft.invoiceNo}?`)) {
                                                            deleteDraft(draft.id);
                                                        }
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-red-100 text-red-700 rounded hover:bg-red-200 transition"
                                                    title="Delete Draft"
                                                >
                                                    <MdDelete size={14} /> Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Invoice Preview Modal */}
            {showInvoiceModal && generatedInvoice && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                            <h2 className="text-xl font-bold text-gray-800">Invoice Generated Successfully! 🎉</h2>
                            <button
                                onClick={closeInvoiceModal}
                                className="text-gray-500 hover:text-gray-700 transition"
                            >
                                <MdClose size={24} />
                            </button>
                        </div>

                        <div className="p-6">
                            {/* Invoice Preview */}
                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-8">
                                {/* Header */}
                                <div className="border-b-4 border-blue-600 pb-6 mb-6">
                                    <h1 className="text-3xl font-bold text-blue-600">Precision Ledger</h1>
                                    <p className="text-2xl font-bold text-gray-800 mt-2">INVOICE</p>
                                </div>

                                {/* Invoice Info */}
                                <div className="grid grid-cols-3 gap-4 mb-6">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">Invoice Number</p>
                                        <p className="text-sm font-medium text-gray-800 mt-1">{generatedInvoice.invoiceNo}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">Invoice Date</p>
                                        <p className="text-sm font-medium text-gray-800 mt-1">
                                            {new Date(generatedInvoice.billDate).toLocaleDateString()}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">Status</p>
                                        <p className="text-sm font-bold text-green-600 mt-1">PAID</p>
                                    </div>
                                </div>

                                {/* Customer & Supplier Info */}
                                <div className="grid grid-cols-2 gap-6 mb-6">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Bill To</p>
                                        <p className="text-base font-semibold text-gray-800">{generatedInvoice.customerName}</p>
                                        {generatedInvoice.customerPhone && <p className="text-sm text-gray-700">Phone: {generatedInvoice.customerPhone}</p>}
                                        {generatedInvoice.customerEmail && <p className="text-sm text-gray-700">Email: {generatedInvoice.customerEmail}</p>}
                                    </div>
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Supplier</p>
                                        <p className="text-sm text-gray-700">{generatedInvoice.supplierName}</p>
                                    </div>
                                </div>

                                {/* Items Table */}
                                <table className="w-full mb-6">
                                    <thead className="bg-gray-200">
                                        <tr>
                                            <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Description</th>
                                            <th className="text-right px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Qty</th>
                                            <th className="text-right px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Unit Price</th>
                                            <th className="text-right px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {generatedInvoice.items.map((item, index) => (
                                            <tr key={index}>
                                                <td className="px-4 py-3 text-sm text-gray-800">{item.description}</td>
                                                <td className="px-4 py-3 text-sm text-right text-gray-700">{item.quantity}</td>
                                                <td className="px-4 py-3 text-sm text-right text-gray-700">
                                                    {formatCurrency(toNumber(item.unitPrice))}
                                                </td>
                                                <td className="px-4 py-3 text-sm text-right font-medium text-gray-800">
                                                    {formatCurrency(toNumber(item.quantity) * toNumber(item.unitPrice))}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {/* Totals */}
                                <div className="flex justify-end">
                                    <div className="w-80">
                                        <div className="flex justify-between py-2 text-sm">
                                            <span className="text-gray-600">Subtotal:</span>
                                            <span className="font-medium text-gray-800">{formatCurrency(generatedInvoice.subtotal)}</span>
                                        </div>
                                        <div className="flex justify-between py-2 text-sm">
                                            <span className="text-gray-600">GST ({generatedInvoice.taxPercent}%):</span>
                                            <span className="font-medium text-gray-800">{formatCurrency(generatedInvoice.taxAmount)}</span>
                                        </div>
                                        <div className="flex justify-between py-2 text-sm">
                                            <span className="text-gray-600">Discount ({generatedInvoice.discountPercent}%):</span>
                                            <span className="font-medium text-gray-800">-{formatCurrency(generatedInvoice.discountAmount)}</span>
                                        </div>
                                        <div className="border-t-2 border-blue-600 mt-2 pt-2 flex justify-between">
                                            <span className="text-lg font-bold text-gray-900">Grand Total:</span>
                                            <span className="text-lg font-bold text-blue-600">{formatCurrency(generatedInvoice.grandTotal)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Notes */}
                                {generatedInvoice.notes && (
                                    <div className="mt-6 pt-6 border-t border-gray-300">
                                        <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Notes:</p>
                                        <p className="text-sm text-gray-700">{generatedInvoice.notes}</p>
                                    </div>
                                )}

                                {/* Footer */}
                                <div className="mt-8 pt-6 border-t border-gray-300 text-center text-xs text-gray-500">
                                    <p>Thank you for your business!</p>
                                    <p className="mt-1">
                                        Generated on {new Date().toLocaleDateString()} at {new Date().toLocaleTimeString()}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Modal Actions */}
                        <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4 flex items-center justify-between">
                            <button
                                onClick={closeInvoiceModal}
                                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                            >
                                Close
                            </button>
                            <div className="flex gap-2">
                                <button
                                    onClick={downloadInvoice}
                                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition"
                                >
                                    <MdReceiptLong size={18} /> Download / Print Invoice
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
