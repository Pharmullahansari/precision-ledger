import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function ProtectedRoute({ children }) {
    const { token, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f5f1ea]">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 rounded-full border-2 border-[#1a3a8f] border-t-transparent animate-spin" />
                    <p className="text-[#1a2b5f] text-sm font-medium">Loading...</p>
                </div>
            </div>
        );
    }

    return token ? children : <Navigate to="/" replace />;
}