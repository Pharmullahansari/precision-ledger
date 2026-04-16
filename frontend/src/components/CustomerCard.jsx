import React from "react";
import { MdEmail, MdPhone, MdPerson } from "react-icons/md";

export default function CustomerCard({ customer }) {
  const name = customer?.full_name || customer?.customerName || "—";
  const phone = customer?.phone || customer?.customerPhone || null;
  const email = customer?.email || customer?.customerEmail || null;

  return (
    <div className="bg-white rounded-lg p-4 border border-gray-200">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center">
          <MdPerson className="text-blue-600" size={20} />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-900">{name}</p>
          <div className="text-xs text-gray-600 mt-1 space-y-1">
            {email && (
              <div className="flex items-center gap-1">
                <MdEmail size={14} />
                <span>{email}</span>
              </div>
            )}
            {phone && (
              <div className="flex items-center gap-1">
                <MdPhone size={14} />
                <span>{phone}</span>
              </div>
            )}
            {!email && !phone && <span className="text-gray-400">—</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
