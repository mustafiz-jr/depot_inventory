import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import axios from "axios";

const PermissionContext = createContext({
    permissions: [],
    isSuperAdmin: false,
    isImpersonating: false,
    impersonatingAdminName: null,
    depotLogoUrl: null,
    loaded: false,
    packageKey: "full",
    packageName: "Full ERP",
    monthlyPrice: 1250,
    yearlyPrice: 15000,
    enabledFlows: [],
    contract: null,
    hasPermission: () => false,
    hasAnyPermission: () => false,
    refreshPermissions: () => {},
});

export const PermissionProvider = ({ children }) => {
    const [permissions, setPermissions] = useState([]);
    const [packageKey, setPackageKey] = useState("full");
    const [packageName, setPackageName] = useState("Full ERP");
    const [monthlyPrice, setMonthlyPrice] = useState(1250);
    const [yearlyPrice, setYearlyPrice] = useState(15000);
    const [enabledFlows, setEnabledFlows] = useState([]);
    const [contract, setContract] = useState(null);
    const [isSuperAdmin, setIsSuperAdmin] = useState(false);
    const [isImpersonating, setIsImpersonating] = useState(false);
    const [impersonatingAdminName, setImpersonatingAdminName] = useState(null);
    const [depotLogoUrl, setDepotLogoUrl] = useState(() => {
        try {
            return localStorage.getItem("depot_logo_url") || null;
        } catch {
            return null;
        }
    });
    const [loaded, setLoaded] = useState(false);

    const refreshPermissions = useCallback(async () => {
        try {
            const res = await axios.get("/api/my-permissions");
            const superAdminFlag = Boolean(res.data?.is_super_admin);
            const resolvedLogo = !superAdminFlag ? (res.data?.depot_logo_url || null) : null;
            setIsSuperAdmin(superAdminFlag);
            setIsImpersonating(Boolean(res.data?.is_impersonating));
            setImpersonatingAdminName(res.data?.impersonating_admin_name || null);
            setDepotLogoUrl(resolvedLogo);
            try {
                if (resolvedLogo) {
                    localStorage.setItem("depot_logo_url", resolvedLogo);
                } else {
                    localStorage.removeItem("depot_logo_url");
                }
            } catch (_) { /* ignore */ }
            setPermissions(res.data?.permissions || []);
            if (res.data?.package_key) setPackageKey(res.data.package_key);
            if (res.data?.package_name) setPackageName(res.data.package_name);
            if (res.data?.monthly_price !== undefined) {
                setMonthlyPrice(Number(res.data.monthly_price));
            }
            if (res.data?.yearly_price !== undefined) {
                setYearlyPrice(Number(res.data.yearly_price));
            }
            setEnabledFlows(res.data?.enabled_flows || []);
            setContract(res.data?.contract || null);
        } catch (_) {
            // Fail closed on error: clear privileged state
            setIsSuperAdmin(false);
            setIsImpersonating(false);
            setImpersonatingAdminName(null);
            setDepotLogoUrl(null);
            setPermissions([]);
            setEnabledFlows([]);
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

    const hasAnyPermission = useCallback(
        (perms) => {
            if (!perms || perms.length === 0) return true;
            if (isSuperAdmin) return true;
            if (!loaded) return false;
            return perms.some((perm) => permissions.includes(perm));
        },
        [isSuperAdmin, loaded, permissions]
    );

    return (
        <PermissionContext.Provider
            value={{
                permissions,
                isSuperAdmin,
                isImpersonating,
                impersonatingAdminName,
                depotLogoUrl,
                loaded,
                packageKey,
                packageName,
                monthlyPrice,
                yearlyPrice,
                enabledFlows,
                contract,
                hasPermission,
                hasAnyPermission,
                refreshPermissions,
            }}
        >
            {children}
        </PermissionContext.Provider>
    );
};

export const usePermissions = () => useContext(PermissionContext);

export const Can = ({ permission, anyOf, children, fallback = null }) => {
    const { hasPermission, hasAnyPermission } = usePermissions();
    const allowed = anyOf ? hasAnyPermission(anyOf) : hasPermission(permission);
    return allowed ? children : fallback;
};

export const AccessDenied = ({ message = "You do not have permission to access this page." }) => {
    const navigate = useNavigate();
    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
            <div className="tvx-card p-8 max-w-md w-full rounded-[22px]">
                <div
                    className="neu-icon-well w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center"
                    style={{ color: "var(--danger)" }}
                >
                    <ShieldAlert size={30} />
                </div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">403 — Access Denied</h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1.5 mb-5">{message}</p>
                <button
                    type="button"
                    onClick={() => navigate("/")}
                    className="neu-btn-primary h-9 px-5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                    <ArrowLeft size={14} /> Go Home
                </button>
            </div>
        </div>
    );
};

export const ProtectedRoute = ({ permission, anyOf, superAdminOnly = false, children }) => {
    const { hasPermission, hasAnyPermission, isSuperAdmin, loaded } = usePermissions();

    if (!loaded) {
        return (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                Checking permissions...
            </div>
        );
    }
    if (isSuperAdmin) return children;
    if (superAdminOnly && !isSuperAdmin) {
        return <AccessDenied message="Only Super Admin can access this page." />;
    }
    if (Array.isArray(anyOf) && anyOf.length > 0 && !hasAnyPermission(anyOf)) {
        return <AccessDenied />;
    }
    if (permission && !hasPermission(permission)) {
        return <AccessDenied />;
    }
    return children;
};
