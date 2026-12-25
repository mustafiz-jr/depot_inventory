import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import axios from "axios";

const PermissionContext = createContext({
    permissions: [],
    isSuperAdmin: false,
    loaded: false,
    hasPermission: () => false,
    refreshPermissions: () => {},
});

export const PermissionProvider = ({ children }) => {
    const [permissions, setPermissions] = useState([]);
    const [isSuperAdmin, setIsSuperAdmin] = useState(
        localStorage.getItem("user_role") === "super-admin" ||
        localStorage.getItem("role_id") === "1"
    );
    const [loaded, setLoaded] = useState(false);

    const refreshPermissions = useCallback(async () => {
        try {
            const res = await axios.get("/api/my-permissions");
            setIsSuperAdmin(Boolean(res.data?.is_super_admin));
            setPermissions(res.data?.permissions || []);
        } catch (_) {
            /* fail closed if permissions cannot be fetched for non-super-admin */
        } finally {
            setLoaded(true);
        }
    }, []);

    useEffect(() => {
        refreshPermissions();
    }, [refreshPermissions]);

    const hasPermission = useCallback(
        (perm) => {
            if (!perm) return true;
            if (isSuperAdmin) return true;
            if (!loaded) return false;
            return permissions.includes(perm);
        },
        [isSuperAdmin, loaded, permissions]
    );

    return (
        <PermissionContext.Provider
            value={{ permissions, isSuperAdmin, loaded, hasPermission, refreshPermissions }}
        >
            {children}
        </PermissionContext.Provider>
    );
};

export const usePermissions = () => useContext(PermissionContext);

export const Can = ({ permission, children, fallback = null }) => {
    const { hasPermission } = usePermissions();
    return hasPermission(permission) ? children : fallback;
};

export const AccessDenied = ({ message = "You do not have permission to access this page." }) => {
    const navigate = useNavigate();
    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
            <div className="bg-white border border-[var(--border)] rounded-md p-6 max-w-md w-full">
                <ShieldAlert size={36} className="mx-auto text-red-600 mb-3" />
                <h2 className="text-lg font-bold text-gray-800">403 — Access Denied</h2>
                <p className="text-xs text-gray-500 mt-1 mb-4">{message}</p>
                <button
                    type="button"
                    onClick={() => navigate("/dashboard")}
                    className="btn btn-primary inline-flex items-center gap-2"
                >
                    <ArrowLeft size={14} /> Back to Dashboard
                </button>
            </div>
        </div>
    );
};

export const ProtectedRoute = ({ permission, superAdminOnly = false, children }) => {
    const { hasPermission, isSuperAdmin, loaded } = usePermissions();

    if (isSuperAdmin) return children;
    if (!loaded) {
        return (
            <div className="p-8 text-center text-xs text-gray-400">
                Checking permissions...
            </div>
        );
    }
    if (superAdminOnly && !isSuperAdmin) {
        return <AccessDenied message="Only Super Admin can access this page." />;
    }
    if (permission && !hasPermission(permission)) {
        return <AccessDenied />;
    }
    return children;
};
