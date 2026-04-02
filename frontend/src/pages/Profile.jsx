import { useState, useEffect } from "react";
import { useAuth } from "../context/useAuth";
import { MdPerson, MdEmail, MdStorefront, MdCalendarToday, MdEdit, MdPhotoCamera, MdVerified } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import axios from "axios";

export default function Profile() {
    const { user, updateProfile, token } = useAuth();
    const navigate = useNavigate();
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [profile, setProfile] = useState({
        name: user?.name || "",
        shopname: user?.shopname || "",
        email: user?.email || "",
        profilePicture: user?.profilePicture || user?.profile_pic_url || user?.profile_pic || "",
    });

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

        try {
            setError("");
            setSuccess("");
            setLoading(true);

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

            const profilePicUrl = response.data.profilePicture || response.data.profile_pic_url || response.data.profile_pic;
            setProfile((prev) => ({ ...prev, profilePicture: profilePicUrl }));

            updateProfile({
                profilePicture: profilePicUrl,
                profile_pic_url: profilePicUrl,
                profile_pic: profilePicUrl,
                _updated: Date.now(),
            });

            setSuccess("Profile picture updated successfully ✅");
        } catch (err) {
            console.error("Upload error:", err);
            setError(err.response?.data?.message || "Failed to upload profile picture");
        } finally {
            setLoading(false);
        }
    };

    const handleSaveProfile = async () => {
        if (!profile.name.trim() || !profile.email.trim()) {
            setError("Name and email are required");
            return;
        }

        if (!/^\S+@\S+\.\S+$/.test(profile.email)) {
            setError("Please enter a valid email address");
            return;
        }

        try {
            setError("");
            setSuccess("");
            setLoading(true);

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

            updateProfile({
                name: profile.name.trim(),
                shopname: profile.shopname.trim(),
                email: profile.email.trim().toLowerCase(),
            });

            setSuccess("Profile updated successfully ✅");
            setIsEditing(false);
        } catch (err) {
            console.error("Update error:", err);
            setError(err.response?.data?.message || "Failed to update profile");
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return "N/A";
        return new Date(dateString).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-gray-800 text-3xl font-bold">My Profile</h1>
                    <p className="text-gray-600 text-sm mt-1">
                        View and manage your personal information
                    </p>
                </div>
                <button
                    onClick={() => navigate("/settings")}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition flex items-center gap-2"
                >
                    <MdEdit size={16} />
                    Go to Settings
                </button>
            </div>

            {/* Messages */}
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                    {error}
                </div>
            )}
            {success && (
                <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-3 text-sm">
                    {success}
                </div>
            )}

            {/* Profile Card */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                {/* Cover Image */}
                <div className="h-32 bg-gradient-to-r from-blue-600 via-blue-700 to-blue-800 relative">
                    <div className="absolute inset-0 bg-black/10"></div>
                </div>

                {/* Profile Content */}
                <div className="px-6 pb-6">
                    {/* Profile Picture */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 -mt-16 relative z-10">
                        <div className="relative group">
                            <div className="w-32 h-32 rounded-2xl overflow-hidden border-4 border-white shadow-xl bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center">
                                {profile.profilePicture ? (
                                    <img
                                        src={
                                            profile.profilePicture.startsWith("http")
                                                ? profile.profilePicture
                                                : `http://localhost:3000${profile.profilePicture}`
                                        }
                                        alt={profile.name}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <span className="text-white text-4xl font-bold">
                                        {(profile.name || "U")
                                            .split(" ")
                                            .map((n) => n[0])
                                            .join("")
                                            .slice(0, 2)
                                            .toUpperCase()}
                                    </span>
                                )}
                            </div>

                            {/* Upload Overlay */}
                            <label className="absolute inset-0 bg-black/60 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                                <div className="text-white text-center">
                                    <MdPhotoCamera size={24} className="mx-auto mb-1" />
                                    <span className="text-xs font-medium">Change Photo</span>
                                </div>
                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                    className="hidden"
                                    onChange={handleProfileImageChange}
                                    disabled={loading}
                                />
                            </label>
                        </div>

                        <div className="flex-1 sm:mb-4">
                            <div className="flex items-center gap-2">
                                <h2 className="text-2xl font-bold text-gray-800">
                                    {profile.name || "User Name"}
                                </h2>
                                <MdVerified size={20} className="text-blue-600" />
                            </div>
                            {profile.shopname && (
                                <p className="text-gray-600 flex items-center gap-1 mt-1">
                                    <MdStorefront size={16} />
                                    {profile.shopname}
                                </p>
                            )}
                            <p className="text-gray-500 text-sm mt-1">Administrator</p>
                        </div>

                        <button
                            onClick={() => setIsEditing(!isEditing)}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition flex items-center gap-2"
                        >
                            <MdEdit size={16} />
                            {isEditing ? "Cancel Edit" : "Edit Profile"}
                        </button>
                    </div>

                    {/* Profile Information */}
                    <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Full Name */}
                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex items-center gap-2">
                                <MdPerson size={16} />
                                Full Name
                            </label>
                            {isEditing ? (
                                <input
                                    type="text"
                                    value={profile.name}
                                    onChange={(e) =>
                                        setProfile((prev) => ({ ...prev, name: e.target.value }))
                                    }
                                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="Enter your full name"
                                />
                            ) : (
                                <p className="text-gray-800 font-medium px-4 py-2.5 bg-gray-50 rounded-lg">
                                    {profile.name || "Not provided"}
                                </p>
                            )}
                        </div>

                        {/* Email */}
                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex items-center gap-2">
                                <MdEmail size={16} />
                                Email Address
                            </label>
                            {isEditing ? (
                                <input
                                    type="email"
                                    value={profile.email}
                                    onChange={(e) =>
                                        setProfile((prev) => ({ ...prev, email: e.target.value }))
                                    }
                                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="Enter your email"
                                />
                            ) : (
                                <p className="text-gray-800 font-medium px-4 py-2.5 bg-gray-50 rounded-lg">
                                    {profile.email || "Not provided"}
                                </p>
                            )}
                        </div>

                        {/* Shop Name */}
                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex items-center gap-2">
                                <MdStorefront size={16} />
                                Business / Shop Name
                            </label>
                            {isEditing ? (
                                <input
                                    type="text"
                                    value={profile.shopname}
                                    onChange={(e) =>
                                        setProfile((prev) => ({ ...prev, shopname: e.target.value }))
                                    }
                                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="Enter business name"
                                />
                            ) : (
                                <p className="text-gray-800 font-medium px-4 py-2.5 bg-gray-50 rounded-lg">
                                    {profile.shopname || "Not provided"}
                                </p>
                            )}
                        </div>

                        {/* Member Since */}
                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex items-center gap-2">
                                <MdCalendarToday size={16} />
                                Member Since
                            </label>
                            <p className="text-gray-800 font-medium px-4 py-2.5 bg-gray-50 rounded-lg">
                                {formatDate(user?.created_at)}
                            </p>
                        </div>
                    </div>

                    {/* Save Button */}
                    {isEditing && (
                        <div className="mt-6 flex gap-3">
                            <button
                                onClick={handleSaveProfile}
                                disabled={loading}
                                className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50"
                            >
                                {loading ? "Saving..." : "Save Changes"}
                            </button>
                            <button
                                onClick={() => setIsEditing(false)}
                                className="px-6 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition"
                            >
                                Cancel
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition cursor-pointer">
                    <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center mb-3">
                        <MdEdit size={20} className="text-blue-600" />
                    </div>
                    <h3 className="font-semibold text-gray-800 mb-1">Edit Profile</h3>
                    <p className="text-sm text-gray-600">Update your personal information</p>
                </div>

                <div
                    onClick={() => navigate("/settings")}
                    className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition cursor-pointer"
                >
                    <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center mb-3">
                        <MdEdit size={20} className="text-gray-600" />
                    </div>
                    <h3 className="font-semibold text-gray-800 mb-1">Account Settings</h3>
                    <p className="text-sm text-gray-600">Manage password and preferences</p>
                </div>

                <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition cursor-pointer">
                    <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center mb-3">
                        <MdVerified size={20} className="text-green-600" />
                    </div>
                    <h3 className="font-semibold text-gray-800 mb-1">Verified Account</h3>
                    <p className="text-sm text-gray-600">Your account is verified</p>
                </div>
            </div>
        </div>
    );
}
