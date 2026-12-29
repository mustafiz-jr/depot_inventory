import React, { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { ShieldCheck, Save, ArrowLeft } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import { ALL_PERMISSION_NAMES } from "./PermissionData";
import PermissionMatrix from "./PermissionMatrix";
import { useLanguage } from "../../context/LanguageContext";

const RolePermissionsPage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { roleId: routeRoleId } = useParams();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [roles, setRoles] = useState([]);
    const [selectedRole, setSelectedRole] = useState(null);
    const [activePermissions, setActivePermissions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (routeRoleId) {
            setSelectedRole({ id: Number(routeRoleId), name: "" });
            return;
        }
        const queryRoleId = new URLSearchParams(location.search).get("role");
        axios
            .get("/api/role-list")
            .then((res) => {
                const list = res.data?.data || res.data || [];
                const roleArr = Array.isArray(list) ? list : [];
                setRoles(roleArr);
                const matched = queryRoleId
                    ? roleArr.find((r) => String(r.id) === String(queryRoleId))
                    : null;
                const defaultRole =
                    matched ||
                    roleArr.find((r) => String(r.name).toLowerCase() === "admin") ||
                    roleArr[0];
                if (defaultRole) setSelectedRole(defaultRole);
            })
            .catch(() => SweetAlert.error("Error", "Failed to load roles."));
    }, [routeRoleId, location.search]);

    useEffect(() => {
        if (!selectedRole?.id) return;
        setLoading(true);
        axios
            .get(`/api/role-permissions/${selectedRole.id}`)
            .then((res) => {
                if (res.data?.role) {
                    setSelectedRole((prev) =>
                        prev && Number(prev.id) === Number(res.data.role.id) && !prev.name
                            ? res.data.role
                            : prev
                    );
                }
                setActivePermissions(res.data?.permissions || []);
            })
            .catch(() => {
                SweetAlert.error("Error", "Failed to load role permissions.");
                setActivePermissions([]);
            })
            .finally(() => setLoading(false));
    }, [selectedRole?.id]);

    const isSuperAdminRole =
        selectedRole &&
        (Number(selectedRole.id) === 1 ||
            String(selectedRole.name).toLowerCase().trim() === "super-admin");

    const effectivePermissions = isSuperAdminRole ? ALL_PERMISSION_NAMES : activePermissions;

    const handleSave = async () => {
        if (!selectedRole || isSuperAdminRole) return;
        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? "সুপার অ্যাডমিন পাসওয়ার্ড দিন" : "Super Admin Password",
            isBn
                ? "রোল পারমিশন পরিবর্তনের জন্য আপনার বর্তমান পাসওয়ার্ড দিন।"
                : "Enter your Super Admin password to save role permissions."
        );
        if (!adminPassword) return;

        setSaving(true);
        try {
            const res = await axios.post(`/api/role-permissions/${selectedRole.id}`, {
                permissions: activePermissions,
                admin_password: adminPassword,
            });
            SweetAlert.toast(
                res.data?.message || "Role permissions saved successfully.",
                "success"
            );
            navigate("/role-permissions");
        } catch (error) {
            SweetAlert.error(
                "Error",
                error.response?.data?.message || "Failed to save role permissions."
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-2.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--border)",
                            color: "var(--primary)",
                        }}
                    >
                        <ShieldCheck size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight capitalize">
                                {t("role_permissions_title", "Role Permissions")}
                                {selectedRole?.name ? ` — ${selectedRole.name}` : ""}
                            </h1>
                            <span className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-medium tabular-nums">
                                {effectivePermissions.length}/{ALL_PERMISSION_NAMES.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("role_permissions_sub", "Control what each role can view, create, edit, or manage across depots.")}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2 w-fit">
                    <button
                        type="button"
                        onClick={() => navigate("/role-permissions")}
                        className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-none"
                    >
                        <ArrowLeft size={14} />
                        {isBn ? "রোল তালিকা" : "Role List"}
                    </button>
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSuperAdminRole || saving || loading || !selectedRole}
                        className="h-8 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 w-fit disabled:opacity-50 shadow-none"
                    >
                        <Save size={14} />
                        {saving ? t("processing", "Saving...") : t("save_role_permissions", "Save Role Permissions")}
                    </button>
                </div>
            </div>

            {/* ROLE SELECTOR */}
            {!routeRoleId ? (
                <div className="py-2 border-y border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5">
                    {roles.map((role) => {
                        const isActive = selectedRole?.id === role.id;
                        return (
                            <button
                                key={role.id}
                                type="button"
                                onClick={() => setSelectedRole(role)}
                                className="h-8 px-3 rounded text-xs font-semibold border capitalize transition"
                                style={{
                                    backgroundColor: isActive ? "var(--primary)" : "var(--bg-card)",
                                    color: isActive ? "#ffffff" : "var(--text-secondary)",
                                    borderColor: isActive ? "var(--primary)" : "var(--border)",
                                }}
                            >
                                {role.name}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <div className="py-2 border-y border-[var(--border-subtle)] flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] capitalize">
                    <ShieldCheck size={14} className="text-[var(--primary)]" />
                    <span>{selectedRole?.name || (isBn ? "লোড হচ্ছে..." : "Loading...")}</span>
                </div>
            )}

            {isSuperAdminRole && (
                <div className="px-3 py-2 text-xs rounded bg-[var(--primary-soft)] border border-[var(--border)] text-[var(--text-primary)]">
                    {isBn
                        ? "সুপার অ্যাডমিনের সব পারমিশনের পূর্ণ অ্যাক্সেস সবসময় চালু থাকে এবং এটি সীমাবদ্ধ করা যায় না।"
                        : "Super Admin always has full access to all permissions and cannot be restricted."}
                </div>
            )}

            {loading ? (
                <div className="tvx-card !rounded-md !shadow-none p-8 text-center text-sm text-[var(--text-muted)]">
                    {isBn ? "পারমিশন লোড হচ্ছে..." : "Loading permissions..."}
                </div>
            ) : (
                <PermissionMatrix
                    activePermissions={effectivePermissions}
                    onChange={setActivePermissions}
                    readOnly={Boolean(isSuperAdminRole)}
                    title={isBn ? "মডিউলভিত্তিক রোল পারমিশন" : "Module Permissions"}
                    subtitle={
                        isBn
                            ? "এই রোলের জন্য প্রতিটি আলাদা ফিচার চালু বা বন্ধ করুন।"
                            : "Enable or disable each individual feature for this role."
                    }
                />
            )}
        </div>
    );
};

export default RolePermissionsPage;
