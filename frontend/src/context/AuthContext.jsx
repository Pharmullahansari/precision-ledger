import { useState, useEffect } from "react";
import { AuthContext } from "./auth-context";

export function AuthProvider({ children }) {
    const normalizeUser = (userData) => {
        if (!userData) return null;
        return {
            ...userData,
            role: userData.role === "user" ? "user" : "admin",
        };
    };

    const [loading, setLoading] = useState(true);
    const [token, setToken] = useState(() => {
        if (typeof window === "undefined") return null;
        return localStorage.getItem("pl_token");
    });
    const [user, setUser] = useState(() => {
        if (typeof window === "undefined") return null;
        const savedUser = localStorage.getItem("pl_user");
        if (!savedUser) return null;
        try {
            return normalizeUser(JSON.parse(savedUser));
        } catch {
            return null;
        }
    });

    useEffect(() => {
        // Simulate initial auth check
        setLoading(false);
    }, []);

    const login = (tokenVal, userData) => {
        const normalizedUser = normalizeUser(userData);
        localStorage.setItem("pl_token", tokenVal);
        localStorage.setItem("pl_user", JSON.stringify(normalizedUser));
        setToken(tokenVal);
        setUser(normalizedUser);
    };

    const logout = () => {
        localStorage.removeItem("pl_token");
        localStorage.removeItem("pl_user");
        setToken(null);
        setUser(null);
    };

    const updateProfile = (updates) => {
        setUser((prevUser) => {
            const merged = normalizeUser({ ...(prevUser || {}), ...(updates || {}) });
            localStorage.setItem("pl_user", JSON.stringify(merged));
            return merged;
        });
    };

    return (
        <AuthContext.Provider value={{ user, token, login, logout, updateProfile, loading }}>
            {children}
        </AuthContext.Provider>
    );
}





// import { useState } from "react";
// import { AuthContext } from "./auth-context";

// export function AuthProvider({ children }) {
//     const [token, setToken] = useState(() => {
//         if (typeof window === "undefined") return null;
//         return localStorage.getItem("pl_token");
//     });
//     const [user, setUser] = useState(() => {
//         if (typeof window === "undefined") return null;
//         const savedUser = localStorage.getItem("pl_user");
//         if (!savedUser) return null;
//         try {
//             return JSON.parse(savedUser);
//         } catch {
//             return null;
//         }
//     });
//     const loading = false;

//     const login = (tokenVal, userData) => {
//         localStorage.setItem("pl_token", tokenVal);
//         localStorage.setItem("pl_user", JSON.stringify(userData));
//         setToken(tokenVal);
//         setUser(userData);
//     };

//     const logout = () => {
//         localStorage.removeItem("pl_token");
//         localStorage.removeItem("pl_user");
//         setToken(null);
//         setUser(null);
//     };

//     const updateProfile = (updates) => {
//         setUser((prevUser) => {
//             const merged = { ...(prevUser || {}), ...(updates || {}) };
//             localStorage.setItem("pl_user", JSON.stringify(merged));
//             return merged;
//         });
//     };

//     return (
//         <AuthContext.Provider value={{ user, token, login, logout, updateProfile, loading }}>
//             {children}
//         </AuthContext.Provider>
//     );
// }