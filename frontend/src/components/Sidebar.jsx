import { useNavigate, useLocation } from "react-router-dom";
import { RxDashboard } from "react-icons/rx";
import { MdOutlineInventory, MdPeople, MdReceipt, MdSettings, MdSupportAgent, MdGroups, MdManageAccounts } from "react-icons/md";
import { CiLogout } from "react-icons/ci";
import { useAuth } from "../context/useAuth";

const navItems = [
  { label: "Dashboard", icon: RxDashboard, route: "/dashboard" },
  { label: "Inventory", icon: MdOutlineInventory, route: "/inventory" },
  { label: "Suppliers", icon: MdPeople, route: "/suppliers" },
  { label: "Billing", icon: MdReceipt, route: "/billing" },
  { label: "Invoices", icon: MdReceipt, route: "/invoices" },

  { label: "Users", icon: MdManageAccounts, route: "/users", adminOnly: true },
];

const bottomItems = [
  { label: "Settings", icon: MdSettings, route: "/settings" },
  { label: "Support", icon: MdSupportAgent, route: "/support" },
];

export default function Sidebar({ isOpen, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, user } = useAuth();
  const userRole = user?.role === "user" ? "user" : "admin";

  const visibleNavItems =
    userRole === "user"
      ? navItems.filter(({ route }) =>
        ["/inventory", "/billing", "/suppliers", "/invoices"].includes(route),
      )
      : navItems.filter(({ adminOnly, route }) =>
        !adminOnly || userRole === "admin" || ["/inventory", "/billing"].includes(route)
      );

  const handleNavigate = (route) => {
    navigate(route);
    if (isOpen) onClose();
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static top-0 left-0 h-screen w-64 bg-white border-r border-gray-200 shadow-lg lg:shadow-none z-50 lg:z-auto transition-transform ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
      >
        {/* Logo */}
        <div className="px-6 py-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white font-bold text-lg">
              PL
            </div>
            <div>
              <p className="text-gray-800 font-bold text-sm">Precision</p>
              <p className="text-gray-500 text-xs">Ledger</p>
            </div>
          </div>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          {visibleNavItems.map(({ label, icon, route }) => {
            const isActive = location.pathname === route;
            const Icon = icon;
            return (
              <button
                key={route}
                onClick={() => handleNavigate(route)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all ${isActive
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-gray-600 hover:bg-gray-100"
                  }`}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Section */}
        <div className="border-t border-gray-200 px-4 py-4 space-y-2">
          {bottomItems.map(({ label, icon, route }) => {
            const isActive = location.pathname === route;
            const Icon = icon;
            return (
              <button
                key={route}
                onClick={() => handleNavigate(route)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all ${isActive
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-gray-600 hover:bg-gray-100"
                  }`}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            );
          })}

          {/* Logout Button */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium text-red-600 hover:bg-red-50 transition-all"
          >
            <CiLogout size={20} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
