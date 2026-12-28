import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { ShieldCheck, Save, CheckSquare, Square, Search, ArrowLeft } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import { PERMISSION_MODULES, ALL_PERMISSION_NAMES } from "./PermissionData";
import { useLanguage } from "../../context/LanguageContext";

const RolePermissionsPage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { roleId: routeRoleId } = useParams();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [roles, setRoles] = useState([]);
    const [selectedRole, setSelectedRole] = useState(null);
    const [activeModuleKey, setActiveModuleKey] = useState(PERMISSION_MODULES[0].key);
    const [searchTerm, setSearchTerm] = useState("");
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

    const activeSet = useMemo(
        () => new Set(isSuperAdminRole ? ALL_PERMISSION_NAMES : activePermissions),
        [isSuperAdminRole, activePermissions]
    );

    const activeModule =
        PERMISSION_MODULES.find((m) => m.key === activeModuleKey) || PERMISSION_MODULES[0];

    const visiblePermissions = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return activeModule.permissions;
        return PERMISSION_MODULES.flatMap((m) =>
            m.permissions.filter(
                (p) =>
                    p.label.toLowerCase().includes(q) ||
                    p.name.toLowerCase().includes(q)
            )
        );
    }, [activeModule, searchTerm]);

    const togglePermission = (permName) => {
        if (isSuperAdminRole) return;
        setActivePermissions((prev) => {
            const set = new Set(prev);
            if (set.has(permName)) set.delete(permName);
            else set.add(permName);
            return Array.from(set);
        });
    };

    const toggleModuleAll = (module, enable) => {
        if (isSuperAdminRole) return;
        setActivePermissions((prev) => {
            const set = new Set(prev);
            module.permissions.forEach((p) => {
                if (enable) set.add(p.name);
                else set.delete(p.name);
            });
            return Array.from(set);
        });
    };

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

    const modCheckedCount = activeModule.permissions.filter((p) => activeSet.has(p.name)).length;
    const allModChecked = modCheckedCount === activeModule.permissions.length;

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
                                {activeSet.size}/{ALL_PERMISSION_NAMES.length}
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

            {/* ROLE SELECTOR + SEARCH TOOLBAR */}
            <div className="py-2 border-y border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                {!routeRoleId ? (
                    <div className="flex flex-wrap items-center gap-1.5">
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
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] capitalize">
                        <ShieldCheck size={14} className="text-[var(--primary)]" />
                        <span>{selectedRole?.name || (isBn ? "লোড হচ্ছে..." : "Loading...")}</span>
                    </div>
                )}
                <div className="flex items-center gap-2 px-2.5 h-[36px] rounded border border-[var(--border)] bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-card)] focus-within:border-[var(--primary)] text-sm w-full sm:w-64 transition">
                    <Search size={14} className="text-[var(--text-muted)] shrink-0" />
                    <input
                        type="text"
                        placeholder={isBn ? "পারমিশন সার্চ করুন..." : "Search permission..."}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none text-xs"
                    />
                </div>
            </div>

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
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    {/* Right Module List */}
                    <div className="lg:col-span-4 xl:col-span-3 lg:order-2 tvx-card !rounded-md !shadow-none overflow-hidden">
                        <div className="px-3 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] text-xs font-semibold text-[var(--text-secondary)]">
                            {isBn ? "মডিউলসমূহ" : "Modules"} ({PERMISSION_MODULES.length})
                        </div>
                        <div className="divide-y divide-[var(--border-subtle)] max-h-[540px] overflow-y-auto">
                            {PERMISSION_MODULES.map((mod) => {
                                const count = mod.permissions.filter((p) => activeSet.has(p.name)).length;
                                const isActive = !searchTerm && mod.key === activeModuleKey;
                                return (
                                    <button
                                        key={mod.key}
                                        type="button"
                                        onClick={() => {
                                            setSearchTerm("");
                                            setActiveModuleKey(mod.key);
                                        }}
                                        className="w-full flex items-center justify-between px-3 py-2.5 text-left text-xs transition"
                                        style={{
                                            backgroundColor: isActive ? "var(--primary-soft)" : "transparent",
                                            color: isActive ? "var(--primary)" : "var(--text-primary)",
                                            borderLeft: isActive
                                                ? "3px solid var(--primary)"
                                                : "3px solid transparent",
                                        }}
                                    >
                                        <span className="font-medium truncate pr-2">{mod.title}</span>
                                        <span className="text-[11px] tabular-nums text-[var(--text-secondary)] shrink-0">
                                            {count}/{mod.permissions.length}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Left Permission Toggles */}
                    <div className="lg:col-span-8 xl:col-span-9 lg:order-1 tvx-card !rounded-md !shadow-none overflow-hidden">
                        <div className="flex items-center justify-between px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                            <span className="text-xs font-semibold tracking-wider text-[var(--text-primary)]">
                                {searchTerm
                                    ? `${isBn ? "সার্চ ফলাফল" : "Search Results"} (${visiblePermissions.length})`
                                    : `${activeModule.title} (${modCheckedCount}/${activeModule.permissions.length})`}
                            </span>
                            {!searchTerm && !isSuperAdminRole && (
                                <button
                                    type="button"
                                    onClick={() => toggleModuleAll(activeModule, !allModChecked)}
                                    className="text-xs text-[var(--primary)] font-semibold inline-flex items-center gap-1 hover:underline"
                                >
                                    {allModChecked ? (
                                        <>
                                            <Square size={12} /> {isBn ? "মডিউল খালি করুন" : "Clear Module"}
                                        </>
                                    ) : (
                                        <>
                                            <CheckSquare size={12} /> {isBn ? "সব চালু করুন" : "Enable All"}
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                        <div className="divide-y divide-[var(--border-subtle)]">
                            {visiblePermissions.length === 0 ? (
                                <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                                    {isBn ? "কোনো মিল পাওয়া যায়নি।" : "No matching permissions found."}
                                </div>
                            ) : (
                                visiblePermissions.map((perm) => {
                                    const checked = activeSet.has(perm.name);
                                    return (
                                        <label
                                            key={perm.name}
                                            className={`flex items-center justify-between px-3.5 py-2 ${
                                                isSuperAdminRole
                                                    ? "opacity-75 cursor-not-allowed"
                                                    : "cursor-pointer hover:bg-[var(--bg-hover)]"
                                            }`}
                                        >
                                            <div className="pr-3">
                                                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                                                    {perm.label}
                                                </div>
                                                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                                                    {perm.name}
                                                </div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                disabled={isSuperAdminRole}
                                                onChange={() => togglePermission(perm.name)}
                                                className="w-4 h-4 accent-[var(--primary)] shrink-0"
                                            />
                                        </label>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RolePermissionsPage;
