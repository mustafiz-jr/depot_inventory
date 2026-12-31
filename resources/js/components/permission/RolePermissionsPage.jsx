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
        <div className="neu-role-perms w-full p-2.5 sm:p-3 space-y-3">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <ShieldCheck size={18} />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight capitalize">
                                {t("role_permissions_title", "Role Permissions")}
                                {selectedRole?.name ? ` — ${selectedRole.name}` : ""}
                            </h1>
                            <span className="neu-chip px-2.5 py-0.5 rounded-full text-[var(--text-secondary)] text-[11px] font-semibold tabular-nums">
                                {effectivePermissions.length}/{ALL_PERMISSION_NAMES.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("role_permissions_sub", "Control what each role can view, create, edit, or manage across depots.")}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-fit">
                    <button
                        type="button"
                        onClick={() => navigate("/role-permissions")}
                        className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <ArrowLeft size={14} />
                        {isBn ? "রোল তালিকা" : "Role List"}
                    </button>
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSuperAdminRole || saving || loading || !selectedRole}
                        className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 w-fit disabled:opacity-50 cursor-pointer"
                    >
                        <Save size={14} />
                        {saving ? t("processing", "Saving...") : t("save_role_permissions", "Save Role Permissions")}
                    </button>
                </div>
            </div>

            {/* ROLE SELECTOR */}
            {!routeRoleId ? (
                <div className="neu-card rounded-2xl p-2.5 sm:p-3">
                    <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                        {roles.map((role) => {
                            const isActive = selectedRole?.id === role.id;
                            return (
                                <button
                                    key={role.id}
                                    type="button"
                                    onClick={() => setSelectedRole(role)}
                                    className={`neu-tab-btn px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold capitalize transition cursor-pointer ${
                                        isActive ? "neu-tab-btn--active" : ""
                                    }`}
                                >
                                    {role.name}
                                </button>
                            );
                        })}
                    </div>
                </div>
            ) : (
                <div className="neu-card rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] capitalize">
                    <span className="neu-well-inline w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--primary)] shrink-0">
                        <ShieldCheck size={14} />
                    </span>
                    <span>{selectedRole?.name || (isBn ? "লোড হচ্ছে..." : "Loading...")}</span>
                </div>
            )}

            {isSuperAdminRole && (
                <div className="neu-well-inline px-3.5 py-2.5 text-xs rounded-xl border border-[var(--neu-bevel)] text-[var(--text-primary)]">
                    {isBn
                        ? "সুপার অ্যাডমিনের সব পারমিশনের পূর্ণ অ্যাক্সেস সবসময় চালু থাকে এবং এটি সীমাবদ্ধ করা যায় না।"
                        : "Super Admin always has full access to all permissions and cannot be restricted."}
                </div>
            )}

            {loading ? (
                <div className="neu-card rounded-2xl p-8 text-center text-sm text-[var(--text-muted)]">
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
            <style>{`
                @media (min-width: 1024px) {
                    .neu-role-perms h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-role-perms p {
                        font-size: 0.875rem !important;
                    }
                    .neu-role-perms .text-\\[11px\\] {
                        font-size: 0.78rem !important;
                    }
                    .neu-role-perms .text-xs {
                        font-size: 0.84rem !important;
                    }
                    .neu-role-perms button {
                        font-size: 0.84rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default RolePermissionsPage;
