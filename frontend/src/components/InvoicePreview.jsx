import React from "react";
import { MdReceiptLong, MdClose } from "react-icons/md";
import { useCurrency } from "../context/CurrencyContext";

export default function InvoicePreview({ invoice, onClose }) {
  const { formatCurrency } = useCurrency();

  if (!invoice) return null;

  const toNumber = (v, f = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : f;
  };

  const downloadInvoice = () => {
    const generatedInvoice = invoice;
    const printWindow = window.open("", "_blank");
    const invoiceHTML = `<!DOCTYPE html>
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
</style>
</head>
<body>
<div class="invoice-container">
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-800">Invoice Generated Successfully! 🎉</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 transition"><MdClose size={24} /></button>
        </div>
        <div className="p-6">
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-8">
            <div className="border-b-4 border-blue-600 pb-6 mb-6">
              <h1 className="text-3xl font-bold text-blue-600">Precision Ledger</h1>
              <p className="text-2xl font-bold text-gray-800 mt-2">INVOICE</p>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase">Invoice Number</p>
                <p className="text-sm font-medium text-gray-800 mt-1">{invoice.invoiceNo}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase">Invoice Date</p>
                <p className="text-sm font-medium text-gray-800 mt-1">{new Date(invoice.billDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase">Status</p>
                <p className="text-sm font-bold text-green-600 mt-1">PAID</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 mb-6">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Bill To</p>
                <p className="text-base font-semibold text-gray-800">{invoice.customerName}</p>
                {invoice.customerPhone && <p className="text-sm text-gray-700">Phone: {invoice.customerPhone}</p>}
                {invoice.customerEmail && <p className="text-sm text-gray-700">Email: {invoice.customerEmail}</p>}
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Supplier</p>
                <p className="text-sm text-gray-700">{invoice.supplierName}</p>
              </div>
            </div>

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
                {invoice.items.map((item, index) => (
                  <tr key={index}>
                    <td className="px-4 py-3 text-sm text-gray-800">{item.description}</td>
                    <td className="px-4 py-3 text-sm text-right text-gray-700">{item.quantity}</td>
                    <td className="px-4 py-3 text-sm text-right text-gray-700">{formatCurrency(toNumber(item.unitPrice))}</td>
                    <td className="px-4 py-3 text-sm text-right font-medium text-gray-800">{formatCurrency(toNumber(item.quantity) * toNumber(item.unitPrice))}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end">
              <div className="w-80">
                <div className="flex justify-between py-2 text-sm">
                  <span className="text-gray-600">Subtotal:</span>
                  <span className="font-medium text-gray-800">{formatCurrency(invoice.subtotal)}</span>
                </div>
                <div className="flex justify-between py-2 text-sm">
                  <span className="text-gray-600">Tax ({invoice.taxPercent}%):</span>
                  <span className="font-medium text-gray-800">{formatCurrency(invoice.taxAmount)}</span>
                </div>
                <div className="flex justify-between py-2 text-sm">
                  <span className="text-gray-600">Discount ({invoice.discountPercent}%):</span>
                  <span className="font-medium text-gray-800">-{formatCurrency(invoice.discountAmount)}</span>
                </div>
                <div className="border-t-2 border-blue-600 mt-2 pt-2 flex justify-between">
                  <span className="text-lg font-bold text-gray-900">Grand Total:</span>
                  <span className="text-lg font-bold text-blue-600">{formatCurrency(invoice.grandTotal)}</span>
                </div>
              </div>
            </div>

            {invoice.notes && (
              <div className="mt-6 pt-6 border-t border-gray-300">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Notes:</p>
                <p className="text-sm text-gray-700">{invoice.notes}</p>
              </div>
            )}

            <div className="mt-8 pt-6 border-t border-gray-300 text-center text-xs text-gray-500">
              <p>Thank you for your business!</p>
              <p className="mt-1">Generated on {new Date().toLocaleDateString()} at {new Date().toLocaleTimeString()}</p>
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4 flex items-center justify-between">
          <button onClick={onClose} className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition">Close</button>
          <div className="flex gap-2">
            <button onClick={downloadInvoice} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition"><MdReceiptLong size={18} /> Download / Print Invoice</button>
          </div>
        </div>

      </div>
    </div>
  );
}
