import React, { useState, useEffect, useCallback } from "react";
import {
    ArrowLeft,
    Save,
    Building2,
    ShieldCheck,
    Power,
    User,
    Mail,
    Lock,
    Eye,
    EyeOff,
    KeyRound,
    CheckCircle2,
    UserCog,
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import { useNavigate, useParams } from "react-router-dom";
import Select from "react-select";
import { useLanguage } from "../../context/LanguageContext";

const UserForm = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEditMode = !!id;
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";

    const currentUserRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin =
        currentUserRole === "super-admin" || localStorage.getItem("role_id") === "1";

    useEffect(() => {
        if (!isSuperAdmin) {
            SweetAlert.error("Access Denied", "You are not authorized to manage users.");
            navigate("/user-management");
        }
    }, [isSuperAdmin, navigate]);

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        password_confirmation: "",
        role_id: "",
        depot_id: "",
        status: 1,
    });

    const [depots, setDepots] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(false);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "var(--primary)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.875rem",
            minHeight: "40px",
            height: "40px",
            boxShadow: state.isFocused
                ? "0 0 0 2px color-mix(in srgb, var(--primary) 18%, transparent), var(--neu-inset-sm)"
                : "var(--neu-inset-sm)",
            transition: "all 150ms ease",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        valueContainer: (base) => ({ ...base, padding: "0 10px" }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)", margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            border: "1px solid var(--neu-bevel, var(--border))",
            borderRadius: "14px",
            boxShadow: "var(--neu-shadow-lg)",
            overflow: "hidden",
            padding: "4px",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            borderRadius: "9px",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "transparent",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const fetchDependencies = useCallback(async () => {
        try {
            const [roleRes, depotRes] = await Promise.all([
                axios.get("/api/role-list"),
                axios.get("/api/depot-list"),
            ]);

            const roleOptions = (roleRes.data.data || roleRes.data || []).map((r) => ({
                value: String(r.id),
                label: r.name,
            }));
            setRoles(roleOptions);

            const depotOptions = (depotRes.data.data || depotRes.data || []).map((d) => ({
                value: String(d.id),
                label: d.name,
            }));
            setDepots(depotOptions);
        } catch (error) {
            console.error("Dependency fetch error:", error);
        }
    }, []);

    const [currentPassword, setCurrentPassword] = useState(null);
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const fetchUserData = useCallback(async () => {
        if (id) {
            try {
                const response = await axios.get(`/api/user-show/${id}`);
                const userData = response.data.data || response.data;
                setCurrentPassword(userData.current_password ?? null);
                setFormData({
                    name: userData.name || "",
                    email: userData.email || "",
                    password: "",
                    password_confirmation: "",
                    role_id: userData.role_id ? String(userData.role_id) : "",
                    depot_id: userData.depot_id ? String(userData.depot_id) : "",
                    status: Number(userData.status ?? 1),
                });
            } catch {
                SweetAlert.error("Error!", "Could not load user data.");
                navigate("/user-management");
            }
        }
    }, [id, navigate]);

    useEffect(() => {
        if (isSuperAdmin) {
            fetchDependencies();
            fetchUserData();
        }
    }, [isSuperAdmin, fetchDependencies, fetchUserData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSelectChange = (field, selectedOption) => {
        setFormData((prev) => ({
            ...prev,
            [field]: selectedOption ? selectedOption.value : "",
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const isTargetSuperAdmin = String(formData.role_id) === "1";

        if (!isTargetSuperAdmin && !formData.depot_id) {
            SweetAlert.error("Error!", isBn ? "অনুগ্রহ করে একটি ডিপো নির্ধারণ করুন।" : "Please assign a depot.");
            return;
        }

        if (!formData.role_id) {
            SweetAlert.error("Error!", isBn ? "অনুগ্রহ করে একটি রোল নির্বাচন করুন।" : "Select a role.");
            return;
        }

        if (!id && !formData.password) {
            SweetAlert.error("Error!", isBn ? "নতুন ইউজারের জন্য পাসওয়ার্ড আবশ্যক।" : "Password is required for new user.");
            return;
        }

        if (formData.password && formData.password.length < 6) {
            SweetAlert.error("Error!", isBn ? "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" : "Password must be at least 6 characters.");
            return;
        }

        if (formData.password && formData.password !== formData.password_confirmation) {
            SweetAlert.error("Error!", isBn ? "পাসওয়ার্ড কনফার্মেশন মিলছে না।" : "Password confirmation does not match.");
            return;
        }

        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? "সুপার অ্যাডমিন পাসওয়ার্ড দিন" : "Super Admin Password",
            isBn
                ? (id ? "ইউজার ডেটা বা পাসওয়ার্ড পরিবর্তনের জন্য আপনার বর্তমান পাসওয়ার্ড দিন।" : "নতুন ইউজার তৈরির জন্য আপনার বর্তমান পাসওয়ার্ড দিন।")
                : (id ? "Enter your Super Admin password to update this user." : "Enter your Super Admin password to create this user.")
        );
        if (!adminPassword) return;

        setLoading(true);
        try {
            const dataToSubmit = {
                ...formData,
                depot_id: formData.depot_id || null,
                status: Number(formData.status),
                admin_password: adminPassword,
            };
            if (id && !dataToSubmit.password) {
                delete dataToSubmit.password;
                delete dataToSubmit.password_confirmation;
            }

            if (id) {
                await axios.put(`/api/user-update/${id}`, dataToSubmit);
                SweetAlert.toast("User modified successfully.", "success");
            } else {
                await axios.post("/api/user-store", dataToSubmit);
                SweetAlert.toast("User registered successfully.", "success");
            }
            navigate("/user-management");
        } catch (error) {
            const validationErrors = error.response?.data?.errors;
            const firstFieldError = validationErrors
                ? Object.values(validationErrors).flat()[0]
                : null;
            const errorMsg =
                firstFieldError ||
                error.response?.data?.message ||
                "Failed to save user.";
            SweetAlert.error("Error!", errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const inputClass =
        "neu-well-inline w-full h-10 px-3 rounded-xl border border-[var(--neu-bevel)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition";
    const labelClass =
        "text-xs sm:text-[13px] font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5";

    return (
        <div className="neu-user-form w-full p-2.5 sm:p-3 space-y-3">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <UserCog size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t("update_user_access", "Update User Access") : t("create_new_user", "Create New User")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("user_form_sub", "Assign depot, security role, login credentials, and account status.")}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/user-management")}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? "ব্যবহারকারী তালিকা" : "User List"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="neu-card rounded-2xl overflow-hidden">
                {/* SECTION 1: ASSIGNMENT */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <ShieldCheck size={14} className="text-[var(--primary)]" />
                        {t("depot_role_assignment", "1. Depot & Role Assignment")}
                    </span>
                    <span className="neu-chip px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">
                        {isEditMode ? (isBn ? `আইডি #${id}` : `User ID #${id}`) : (isBn ? "নতুন অ্যাকাউন্ট" : "New Account")}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)]">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div>
                            <label className={labelClass}>
                                <Building2 size={13} className="text-[var(--primary)]" />
                                {t("assigned_depot", "Assigned Depot")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={depots}
                                value={depots.find((d) => d.value === String(formData.depot_id)) || null}
                                onChange={(opt) => handleSelectChange("depot_id", opt)}
                                styles={customSelectStyles}
                                placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Select Depot..."}
                                isClearable
                                classNamePrefix="react-select"
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <ShieldCheck size={13} className="text-[var(--primary)]" />
                                {t("assign_role", "Assign Role")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={roles}
                                value={roles.find((r) => r.value === String(formData.role_id)) || null}
                                onChange={(opt) => handleSelectChange("role_id", opt)}
                                styles={customSelectStyles}
                                placeholder={isBn ? "রোল নির্ধারণ করুন..." : "Select Role..."}
                                isClearable
                                classNamePrefix="react-select"
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    </div>
                </div>

                {/* SECTION 2: ACCOUNT CREDENTIALS */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)]">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Lock size={14} className="text-[var(--primary)]" />
                        {t("user_credentials_status", "2. User Credentials & Status")}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div>
                            <label className={labelClass}>
                                <User size={13} className="text-[var(--primary)]" />
                                {t("full_name", "Full Name")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder={isBn ? "পূর্ণ নাম লিখুন" : "Full name"}
                                required
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Mail size={13} className="text-[var(--primary)]" />
                                {isBn ? "ইমেইল" : "Email"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="example@mail.com"
                                required
                                className={inputClass}
                            />
                        </div>

                        {isEditMode && isSuperAdmin && (
                            <div className="md:col-span-2">
                                <label className={labelClass}>
                                    <KeyRound size={13} className="text-[var(--primary)]" />
                                    {isBn ? "বর্তমান পাসওয়ার্ড" : "Current Password"}
                                </label>
                                {currentPassword ? (
                                    <div className="relative">
                                        <input
                                            type={showCurrentPassword ? "text" : "password"}
                                            value={currentPassword}
                                            readOnly
                                            className={`${inputClass} pr-10 font-mono`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowCurrentPassword((v) => !v)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
                                            title={showCurrentPassword ? (isBn ? "লুকান" : "Hide") : (isBn ? "দেখুন" : "Show")}
                                        >
                                            {showCurrentPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="neu-well-inline h-10 px-3 rounded-xl border border-dashed border-[var(--neu-bevel)] text-[var(--text-muted)] text-xs flex items-center">
                                        {isBn
                                            ? "পুরোনো পাসওয়ার্ড সংরক্ষিত নেই — পরবর্তী পাসওয়ার্ড পরিবর্তনের পর থেকে এখানে দেখা যাবে।"
                                            : "Not stored yet for this existing user — it will be visible after the next password change."}
                                    </div>
                                )}
                            </div>
                        )}

                        <div>
                            <label className={labelClass}>
                                <Lock size={13} className="text-[var(--primary)]" />
                                {isEditMode ? (isBn ? "নতুন পাসওয়ার্ড" : "New Password") : t("password_label", "Password")}{" "}
                                {!isEditMode && <span style={{ color: "var(--danger)" }}>*</span>}
                            </label>
                            <div className="relative">
                                <input
                                    type={showNewPassword ? "text" : "password"}
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="••••••••"
                                    required={!isEditMode}
                                    className={`${inputClass} pr-10`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNewPassword((v) => !v)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
                                    title={showNewPassword ? (isBn ? "লুকান" : "Hide") : (isBn ? "দেখুন" : "Show")}
                                >
                                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Lock size={13} className="text-[var(--primary)]" />
                                {t("confirm_password", "Confirm Password")}{" "}
                                {(!isEditMode || !!formData.password) && <span style={{ color: "var(--danger)" }}>*</span>}
                            </label>
                            <div className="relative">
                                <input
                                    type={showConfirmPassword ? "text" : "password"}
                                    name="password_confirmation"
                                    value={formData.password_confirmation}
                                    onChange={handleChange}
                                    placeholder="••••••••"
                                    required={!isEditMode || !!formData.password}
                                    className={`${inputClass} pr-10`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword((v) => !v)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
                                    title={showConfirmPassword ? (isBn ? "লুকান" : "Hide") : (isBn ? "দেখুন" : "Show")}
                                >
                                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Power size={13} className="text-[var(--primary)]" />
                                {t("status_label", "Status")}
                            </label>
                            <select
                                name="status"
                                value={formData.status}
                                onChange={handleChange}
                                className={inputClass}
                            >
                                <option value={1}>{isBn ? "চালু" : "Active"}</option>
                                <option value={0}>{isBn ? "বন্ধ" : "Inactive"}</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-[var(--primary)] shrink-0" />
                        {isEditMode
                            ? (isBn ? "আগের পাসওয়ার্ড রাখতে পাসওয়ার্ড ঘর ফাঁকা রাখুন।" : "Leave password blank to keep the existing password.")
                            : (isBn ? "সংরক্ষণের আগে ডিপো ও রোল যাচাই করে নিন।" : "Verify assigned depot and role before saving.")}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate("/user-management")}
                            className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                        >
                            {t("cancel", "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            <Save size={14} />
                            {loading ? t("processing", "Processing...") : isEditMode ? t("update_user", "Update User") : t("register_user", "Register User")}
                        </button>
                    </div>
                </div>
            </form>
            <style>{`
                @media (min-width: 1024px) {
                    .neu-user-form h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-user-form p {
                        font-size: 0.875rem !important;
                    }
                    .neu-user-form label {
                        font-size: 0.86rem !important;
                    }
                    .neu-user-form input,
                    .neu-user-form select,
                    .neu-user-form .react-select__control {
                        font-size: 0.92rem !important;
                    }
                    .neu-user-form button {
                        font-size: 0.84rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default UserForm;
