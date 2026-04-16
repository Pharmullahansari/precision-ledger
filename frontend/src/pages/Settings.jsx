import { useEffect, useState } from "react";
import { MdPerson, MdTune, MdSecurity, MdSave, MdPhotoCamera, MdVisibility, MdVisibilityOff, MdLock, MdNotifications, MdLanguage, MdDarkMode } from "react-icons/md";
import { useAuth } from "../context/useAuth";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const defaultPrefs = {
    currency: "INR",
    timezone: "Asia/Kolkata",
    dateFormat: "DD/MM/YYYY",
    lowStockThreshold: 10,
    emailAlerts: true,
    browserAlerts: true,
};

export default function Settings() {
    const { user, updateProfile, token, logout } = useAuth();
    const navigate = useNavigate();

    const [profile, setProfile] = useState({
        name: user?.name || user?.full_name || "",
        shopname: user?.shopname || "",
        email: user?.email || "",
        profilePicture: user?.profilePicture || user?.profile_pic_url || user?.profile_pic || "",
    });

    const [password, setPassword] = useState({ current: "", next: "", confirm: "" });
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNext, setShowNext] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const [prefs, setPrefs] = useState(defaultPrefs);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        setProfile({
            name: user?.name || user?.full_name || "",
            shopname: user?.shopname || "",
            email: user?.email || "",
            profilePicture: user?.profilePicture || user?.profile_pic_url || user?.profile_pic || "",
        });
    }, [user]);

    const handleProfileImageChange = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowedTypes.includes(file.type)) {
            setError("Please upload JPG, PNG, WEBP, or GIF image");
            setSuccess("");
            return;
        }

        const maxSize = 2 * 1024 * 1024;
        if (file.size > maxSize) {
            setError("Profile image size must be less than 2MB");
            setSuccess("");
            return;
        }

        // Upload to backend immediately
        try {
            setError("");
            setSuccess("");

            const formData = new FormData();
            formData.append("profilePic", file);

            const response = await axios.post(
                "http://localhost:3000/api/upload-profile-pic",
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "multipart/form-data",
                    },
                }
            );

            // Update profile with the server URL
            const profilePicUrl = response.data.profilePicture || response.data.profile_pic_url || response.data.profile_pic;

            console.log("📸 Profile picture uploaded:", profilePicUrl);

            setProfile((prev) => ({ ...prev, profilePicture: profilePicUrl }));

            // Update global user context with ALL possible field names for immediate update
            updateProfile({
                profilePicture: profilePicUrl,
                profile_pic_url: profilePicUrl,
                profile_pic: profilePicUrl,
                _updated: Date.now(), // Force re-render trigger
            });

            setSuccess("Profile picture uploaded successfully ✅");
        } catch (err) {
            console.error("Upload error:", err);
            setError(err.response?.data?.message || "Failed to upload profile picture");
        }
    };

    useEffect(() => {
        const storedPrefs = localStorage.getItem("pl_preferences");
        if (storedPrefs) {
            try {
                setPrefs({ ...defaultPrefs, ...JSON.parse(storedPrefs) });
            } catch {
                setPrefs(defaultPrefs);
            }
        }
    }, []);

    const handleRemoveProfilePicture = async () => {
        try {
            setError("");
            setSuccess("");

            // Remove from backend
            await axios.delete("http://localhost:3000/api/profile-pic", {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            // Clear from local state
            setProfile((prev) => ({ ...prev, profilePicture: "" }));

            // Update global user context with ALL field names
            updateProfile({
                profilePicture: "",
                profile_pic_url: "",
                profile_pic: "",
            });

            setSuccess("Profile picture removed successfully ✅");
        } catch (err) {
            console.error("Remove error:", err);
            setError(err.response?.data?.message || "Failed to remove profile picture");
        }
    };

    const saveProfile = async () => {
        setError("");
        setSuccess("");

        if (!profile.name.trim() || !profile.email.trim()) {
            setError("Name and email are required");
            return;
        }

        if (!/^\S+@\S+\.\S+$/.test(profile.email)) {
            setError("Please enter a valid email address");
            return;
        }

        try {
            // Update profile info on backend
            const response = await axios.put(
                "http://localhost:3000/api/profile",
                {
                    full_name: profile.name.trim(),
                    shopname: profile.shopname.trim(),
                    email: profile.email.trim().toLowerCase(),
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            // Update local context
            updateProfile({
                name: profile.name.trim(),
                shopname: profile.shopname.trim(),
                email: profile.email.trim().toLowerCase(),
            });

            setSuccess("Profile settings updated successfully ✅");
        } catch (err) {
            console.error("Update error:", err);
            setError(err.response?.data?.message || "Failed to update profile");
        }
    };

    const savePreferences = () => {
        setError("");
        setSuccess("");

        if (Number(prefs.lowStockThreshold) < 0) {
            setError("Low stock threshold must be 0 or greater");
            return;
        }

        localStorage.setItem(
            "pl_preferences",
            JSON.stringify({
                ...prefs,
                lowStockThreshold: Number(prefs.lowStockThreshold) || 0,
            }),
        );

        // Dispatch custom event to notify all components about preference changes
        window.dispatchEvent(new Event("currencyChanged"));

        setSuccess("Application preferences saved");
    };

    const changePassword = async () => {
        setError("");
        setSuccess("");

        if (!password.current || !password.next || !password.confirm) {
            setError("Fill all password fields");
            return;
        }

        if (password.next.length < 6) {
            setError("New password must be at least 6 characters");
            return;
        }

        if (password.next !== password.confirm) {
            setError("New password and confirm password do not match");
            return;
        }

        try {
            const response = await axios.put(
                "http://localhost:3000/api/change-password",
                {
                    currentPassword: password.current,
                    newPassword: password.next,
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setPassword({ current: "", next: "", confirm: "" });
            setSuccess(response.data.message || "Password changed successfully ✅");

            // Log out the user and redirect to login so they re-authenticate with new password
            try {
                logout();
            } catch (e) {
                // ignore logout errors
            }
            navigate('/login');
        } catch (err) {
            setError(err.response?.data?.message || "Failed to change password. Please try again.");
        }
    };

    return (
        <div className="space-y-6">
            {/* Header with Breadcrumb */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-gray-800 text-3xl font-bold">Account Settings</h1>
                    <p className="text-gray-600 text-sm mt-1">
                        Manage your account profile, security and application preferences
                    </p>
                </div>
            </div>

            {/* Messages */}
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm flex items-start gap-2">
                    <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    <span>{error}</span>
                </div>
            )}
            {success && (
                <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-4 text-sm flex items-start gap-2">
                    <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>{success}</span>
                </div>
            )}

            {/* Settings Sections */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Profile Section */}
                <section className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                    <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
                            <MdPerson size={20} className="text-white" />
                        </div>
                        <div>
                            <h2 className="font-semibold text-white text-lg">Profile Information</h2>
                            <p className="text-blue-100 text-xs">Update your personal details</p>
                        </div>
                    </div>

                    <div className="p-6 space-y-5">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-3">Profile Picture</label>
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 rounded-full overflow-hidden bg-gray-100 border border-gray-200 flex items-center justify-center">
                                    {profile.profilePicture ? (
                                        <img
                                            src={profile.profilePicture.startsWith('http') ?
                                                profile.profilePicture :
                                                `http://localhost:3000${profile.profilePicture}`
                                            }
                                            alt="Profile"
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                                e.target.style.display = 'none';
                                                e.target.parentElement.innerHTML = '<span class="text-gray-500 text-xs">No Image</span>';
                                            }}
                                        />
                                    ) : (
                                        <span className="text-gray-500 text-xs">No Image</span>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <label className="inline-flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 cursor-pointer hover:bg-gray-50 transition">
                                        <MdPhotoCamera size={16} /> Upload
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp,image/gif"
                                            className="hidden"
                                            onChange={handleProfileImageChange}
                                        />
                                    </label>
                                    {profile.profilePicture && (
                                        <button
                                            type="button"
                                            onClick={handleRemoveProfilePicture}
                                            className="px-3 py-2 border border-red-200 rounded-lg text-sm text-red-600 hover:bg-red-50 transition"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Full Name</label>
                            <input
                                value={profile.name}
                                onChange={(e) => setProfile((prev) => ({ ...prev, name: e.target.value }))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Business / Shop Name</label>
                            <input
                                value={profile.shopname}
                                onChange={(e) => setProfile((prev) => ({ ...prev, shopname: e.target.value }))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Email</label>
                            <input
                                type="email"
                                value={profile.email}
                                onChange={(e) => setProfile((prev) => ({ ...prev, email: e.target.value }))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                        </div>
                    </div>

                    <button
                        onClick={saveProfile}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition shadow-sm"
                    >
                        <MdSave size={18} /> Save Profile Changes
                    </button>
                </section>

                {/* Security Section */}
                <section className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                    <div className="bg-gradient-to-r from-gray-700 to-gray-800 px-6 py-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
                            <MdLock size={20} className="text-white" />
                        </div>
                        <div>
                            <h2 className="font-semibold text-white text-lg">Security</h2>
                            <p className="text-gray-300 text-xs">Change your password</p>
                        </div>
                    </div>

                    <div className="p-6 space-y-5">
                        <div className="relative">
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Current Password</label>
                            <input
                                type={showCurrent ? "text" : "password"}
                                value={password.current}
                                onChange={(e) => setPassword((prev) => ({ ...prev, current: e.target.value }))}
                                className="w-full pr-10 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                            <button type="button" onClick={() => setShowCurrent(s => !s)} className="absolute right-2 top-9 text-gray-600" aria-label="Toggle current password visibility">
                                {showCurrent ? <MdVisibilityOff /> : <MdVisibility />}
                            </button>
                        </div>

                        <div className="relative">
                            <label className="block text-xs font-semibold text-gray-600 mb-1">New Password</label>
                            <input
                                type={showNext ? "text" : "password"}
                                value={password.next}
                                onChange={(e) => setPassword((prev) => ({ ...prev, next: e.target.value }))}
                                className="w-full pr-10 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                            <button type="button" onClick={() => setShowNext(s => !s)} className="absolute right-2 top-9 text-gray-600" aria-label="Toggle new password visibility">
                                {showNext ? <MdVisibilityOff /> : <MdVisibility />}
                            </button>
                        </div>

                        <div className="relative">
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Confirm New Password</label>
                            <input
                                type={showConfirm ? "text" : "password"}
                                value={password.confirm}
                                onChange={(e) => setPassword((prev) => ({ ...prev, confirm: e.target.value }))}
                                className="w-full pr-10 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                            <button type="button" onClick={() => setShowConfirm(s => !s)} className="absolute right-2 top-9 text-gray-600" aria-label="Toggle confirm password visibility">
                                {showConfirm ? <MdVisibilityOff /> : <MdVisibility />}
                            </button>
                        </div>
                    </div>

                    <button
                        onClick={changePassword}
                        className="inline-flex items-center gap-2 ml-6 px-4 py-2 rounded-lg bg-gray-800 text-white text-sm font-medium hover:bg-black transition"
                    >
                        <MdSave size={18} /> Update Password
                    </button>
                </section>
            </div>

            <section className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 space-y-4">
                <div className="flex items-center gap-2 text-gray-800">
                    <MdTune size={20} />
                    <h2 className="font-semibold">Application Preferences</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Currency</label>
                        <select
                            value={prefs.currency}
                            onChange={(e) => setPrefs((prev) => ({ ...prev, currency: e.target.value }))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                        >
                            <option value="INR">INR - Indian Rupee</option>
                            <option value="USD">USD - US Dollar</option>
                            <option value="EUR">EUR - Euro</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Timezone</label>
                        <select
                            value={prefs.timezone}
                            onChange={(e) => setPrefs((prev) => ({ ...prev, timezone: e.target.value }))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                        >
                            <option value="Asia/Kolkata">Asia/Kolkata</option>
                            <option value="UTC">UTC</option>
                            <option value="America/New_York">America/New_York</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Date Format</label>
                        <select
                            value={prefs.dateFormat}
                            onChange={(e) => setPrefs((prev) => ({ ...prev, dateFormat: e.target.value }))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                        >
                            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Low Stock Threshold</label>
                        <input
                            type="number"
                            min="0"
                            value={prefs.lowStockThreshold}
                            onChange={(e) =>
                                setPrefs((prev) => ({
                                    ...prev,
                                    lowStockThreshold: Number(e.target.value),
                                }))
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                        />
                    </div>

                    <div className="flex items-center gap-2 mt-6">
                        <input
                            id="emailAlerts"
                            type="checkbox"
                            checked={prefs.emailAlerts}
                            onChange={(e) => setPrefs((prev) => ({ ...prev, emailAlerts: e.target.checked }))}
                        />
                        <label htmlFor="emailAlerts" className="text-sm text-gray-700">
                            Email alerts
                        </label>
                    </div>

                    <div className="flex items-center gap-2 mt-6">
                        <input
                            id="browserAlerts"
                            type="checkbox"
                            checked={prefs.browserAlerts}
                            onChange={(e) => setPrefs((prev) => ({ ...prev, browserAlerts: e.target.checked }))}
                        />
                        <label htmlFor="browserAlerts" className="text-sm text-gray-700">
                            Browser alerts
                        </label>
                    </div>
                </div>

                <button
                    onClick={savePreferences}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition"
                >
                    <MdSave size={18} /> Save Preferences
                </button>
            </section>
        </div>
    );
}
