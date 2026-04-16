import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { MdMenu, MdNotifications, MdSearch, MdWarning, MdClose, MdPerson, MdSettings, MdLogout, MdStorefront } from "react-icons/md";
import { useState, useEffect } from "react";
import { productsAPI } from "../api";

export default function Header({ onMenuClick }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const userRoleLabel = user?.role === "user" ? "User" : "Administrator";
    const [showNotifications, setShowNotifications] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [lowStockProducts, setLowStockProducts] = useState([]);
    const [loading, setLoading] = useState(false);

    const LOW_STOCK_THRESHOLD = 5;

    // Debug: Log when user changes
    useEffect(() => {
        console.log("👤 Header user updated:", user);
    }, [user]);

    useEffect(() => {
        fetchLowStockProducts();

        // Refresh every 30 seconds
        const interval = setInterval(fetchLowStockProducts, 30000);
        return () => clearInterval(interval);
    }, []);

    const fetchLowStockProducts = async () => {
        try {
            setLoading(true);
            const response = await productsAPI.getAll();
            const products = response.data || [];

            // Filter products with stock less than threshold
            const lowStock = products.filter(
                product => product.current_stock_level < LOW_STOCK_THRESHOLD && product.status === 'active'
            );

            setLowStockProducts(lowStock);
        } catch (error) {
            console.error("Failed to fetch low stock products:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = () => {
        setShowProfileMenu(false);
        logout();
        navigate("/");
    };

    const handleProfileClick = () => {
        setShowProfileMenu(!showProfileMenu);
        setShowNotifications(false); // Close notifications if open
    };

    const goToSettings = () => {
        setShowProfileMenu(false);
        navigate("/settings");
    };

    const goToProfile = () => {
        setShowProfileMenu(false);
        navigate("/settings"); // Or create a separate profile page
    };

    const handleNotificationClick = () => {
        setShowNotifications(!showNotifications);
        setShowProfileMenu(false); // Close profile menu if open
        if (!showNotifications) {
            fetchLowStockProducts(); // Refresh on open
        }
    };

    const goToInventory = () => {
        setShowNotifications(false);
        navigate("/inventory");
    };

    return (
        <header className="bg-white border-b border-gray-200 px-4 md:px-6 py-3 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3 flex-1 min-w-0">
                {/* Hamburger Menu - Mobile only */}
                <button
                    onClick={onMenuClick}
                    className="lg:hidden flex-shrink-0 w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center text-gray-600 hover:bg-gray-200 transition-colors"
                >
                    <MdMenu size={20} />
                </button>

                {/* Search Bar */}
                <div className="relative w-full max-w-xs">
                    <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search..."
                        className="w-full bg-gray-50 rounded-lg pl-9 pr-4 py-2 text-sm text-gray-700 placeholder-gray-400 outline-none border border-gray-200 focus:border-blue-500 focus:bg-white transition-all"
                    />
                </div>
            </div>

            {/* Right Section */}
            <div className="flex items-center gap-4 flex-shrink-0">
                {/* Notification Bell */}
                <div className="relative">
                    <button
                        onClick={handleNotificationClick}
                        className="relative w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center text-gray-600 hover:bg-gray-200 transition-colors"
                    >
                        <MdNotifications size={20} />
                        {lowStockProducts.length > 0 && (
                            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center px-1">
                                {lowStockProducts.length > 9 ? '9+' : lowStockProducts.length}
                            </span>
                        )}
                    </button>

                    {/* Notification Dropdown */}
                    {showNotifications && (
                        <>
                            {/* Backdrop */}
                            <div
                                className="fixed inset-0 z-40"
                                onClick={() => setShowNotifications(false)}
                            />

                            {/* Dropdown */}
                            <div className="absolute right-0 mt-2 w-96 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 overflow-hidden">
                                {/* Header */}
                                <div className="bg-gradient-to-r from-red-500 to-red-600 px-4 py-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <MdWarning size={20} className="text-white" />
                                        <h3 className="font-semibold text-white">Low Stock Alerts</h3>
                                    </div>
                                    <button
                                        onClick={() => setShowNotifications(false)}
                                        className="text-white hover:bg-white/20 rounded p-1 transition"
                                    >
                                        <MdClose size={18} />
                                    </button>
                                </div>

                                {/* Content */}
                                <div className="max-h-96 overflow-y-auto">
                                    {loading ? (
                                        <div className="p-6 text-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mx-auto mb-2"></div>
                                            <p className="text-sm text-gray-500">Loading notifications...</p>
                                        </div>
                                    ) : lowStockProducts.length === 0 ? (
                                        <div className="p-6 text-center">
                                            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                                                </svg>
                                            </div>
                                            <p className="text-sm font-medium text-gray-800">All Stock Levels Good!</p>
                                            <p className="text-xs text-gray-500 mt-1">No products below {LOW_STOCK_THRESHOLD} items</p>
                                        </div>
                                    ) : (
                                        <div className="divide-y divide-gray-100">
                                            {lowStockProducts.map((product) => (
                                                <div
                                                    key={product.id}
                                                    className="p-4 hover:bg-gray-50 transition cursor-pointer"
                                                    onClick={goToInventory}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                                                            <MdWarning size={20} className="text-red-600" />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-sm font-semibold text-gray-800 truncate">
                                                                {product.product_name}
                                                            </p>
                                                            <p className="text-xs text-gray-500 truncate mt-0.5">
                                                                Category: {product.category_name || "Uncategorized"}
                                                            </p>
                                                            <div className="flex items-center gap-2 mt-2">
                                                                <span className="inline-flex items-center px-2 py-1 rounded text-xs font-semibold bg-red-100 text-red-700">
                                                                    {product.current_stock_level} {product.current_stock_level === 1 ? 'item' : 'items'} left
                                                                </span>
                                                                {product.current_stock_level === 0 && (
                                                                    <span className="text-xs text-red-600 font-semibold">
                                                                        OUT OF STOCK
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Footer */}
                                {lowStockProducts.length > 0 && (
                                    <div className="bg-gray-50 px-4 py-3 border-t border-gray-200">
                                        <button
                                            onClick={goToInventory}
                                            className="w-full text-sm font-medium text-blue-600 hover:text-blue-700 transition"
                                        >
                                            View All Inventory →
                                        </button>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>

                {/* User Profile with Dropdown */}
                <div className="relative">
                    <div
                        className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={handleProfileClick}
                    >
                        <div className="hidden sm:block text-right">
                            <p className="text-gray-800 text-sm font-semibold">{user?.name || "User"}</p>
                            <p className="text-gray-500 text-xs">{userRoleLabel}</p>
                        </div>
                        <div className="w-9 h-9 rounded-lg overflow-hidden flex items-center justify-center text-white text-sm font-bold flex-shrink-0 bg-gradient-to-br from-blue-600 to-blue-800">
                            {(user?.profilePicture || user?.profile_pic_url || user?.profile_pic) ? (
                                <img
                                    src={(user?.profilePicture || user?.profile_pic_url || user?.profile_pic).startsWith('http') ?
                                        (user?.profilePicture || user?.profile_pic_url || user?.profile_pic) :
                                        `http://localhost:3000${user?.profilePicture || user?.profile_pic_url || user?.profile_pic}`
                                    }
                                    alt={user?.name || "User"}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                        e.target.style.display = 'none';
                                        e.target.parentElement.innerHTML = (user?.name || "U")
                                            .split(" ")
                                            .map((n) => n[0])
                                            .join("")
                                            .slice(0, 2)
                                            .toUpperCase();
                                    }}
                                />
                            ) : (
                                (user?.name || "U")
                                    .split(" ")
                                    .map((n) => n[0])
                                    .join("")
                                    .slice(0, 2)
                                    .toUpperCase()
                            )}
                        </div>
                    </div>

                    {/* Profile Dropdown Menu */}
                    {showProfileMenu && (
                        <>
                            {/* Backdrop */}
                            <div
                                className="fixed inset-0 z-40"
                                onClick={() => setShowProfileMenu(false)}
                            />

                            {/* Dropdown */}
                            <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 overflow-hidden">
                                {/* Profile Header */}
                                <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center text-white text-lg font-bold bg-white/20">
                                            {(user?.profilePicture || user?.profile_pic_url || user?.profile_pic) ? (
                                                <img
                                                    src={(user?.profilePicture || user?.profile_pic_url || user?.profile_pic).startsWith('http') ?
                                                        (user?.profilePicture || user?.profile_pic_url || user?.profile_pic) :
                                                        `http://localhost:3000${user?.profilePicture || user?.profile_pic_url || user?.profile_pic}`
                                                    }
                                                    alt={user?.name || "User"}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                (user?.name || "U")
                                                    .split(" ")
                                                    .map((n) => n[0])
                                                    .join("")
                                                    .slice(0, 2)
                                                    .toUpperCase()
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-white text-sm font-semibold truncate">{user?.name || "User"}</p>
                                            <p className="text-blue-100 text-xs truncate">{user?.email || ""}</p>
                                            {user?.shopname && (
                                                <p className="text-blue-200 text-xs truncate flex items-center gap-1 mt-0.5">
                                                    <MdStorefront size={12} />
                                                    {user.shopname}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Menu Items */}
                                <div className="py-2">
                                    <button
                                        onClick={goToProfile}
                                        className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-gray-50 transition text-left"
                                    >
                                        <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                                            <MdPerson size={18} className="text-blue-600" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-gray-800">My Profile</p>
                                            <p className="text-xs text-gray-500">View your profile</p>
                                        </div>
                                    </button>

                                    <button
                                        onClick={goToSettings}
                                        className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-gray-50 transition text-left"
                                    >
                                        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">
                                            <MdSettings size={18} className="text-gray-600" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-gray-800">Settings</p>
                                            <p className="text-xs text-gray-500">Manage your account</p>
                                        </div>
                                    </button>
                                </div>

                                {/* Logout */}
                                <div className="border-t border-gray-200 py-2">
                                    <button
                                        onClick={handleLogout}
                                        className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-red-50 transition text-left"
                                    >
                                        <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center">
                                            <MdLogout size={18} className="text-red-600" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-red-600">Logout</p>
                                            <p className="text-xs text-red-400">Sign out of your account</p>
                                        </div>
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
