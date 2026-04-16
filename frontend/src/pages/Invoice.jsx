import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useCurrency } from "../context/CurrencyContext";
import CustomerCard from "../components/CustomerCard";

export default function InvoicePage() {
  const { formatCurrency } = useCurrency();
  const loc = useLocation();
  const navigate = useNavigate();
  const invoice = loc.state?.invoice;

  useEffect(() => {
    if (!invoice) {
      // If no invoice in state, redirect back to customers
      navigate('/customers');
    } else if (loc.state?.autoPrint) {
      setTimeout(() => window.print(), 300);
    }
  }, [invoice, navigate, loc.state]);

  if (!invoice) return null;

  const toNumber = (v, f = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : f;
  };

  return (
    <div className="p-6">
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 max-w-4xl mx-auto printable-content">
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
            <CustomerCard customer={invoice} />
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

        <div className="hidden print:block mt-16 text-center text-gray-500 text-xs">
          <p>Thank you for your business!</p>
          <p className="mt-1">Generated on {new Date().toLocaleDateString()} at {new Date().toLocaleTimeString()}</p>
        </div>

      </div>
    </div>
  );
}
