import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Save,
    Building2,
    User,
    Phone,
    MapPin,
    Mail,
    Lock,
    CheckCircle2,
    Info,
    Wallet,
    Calendar,
    Banknote,
    Smartphone,
    Coins,
    ImagePlus,
    Trash2,
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";
import {
    calculateExactExpiry,
    diffDaysBetween,
    PAYMENT_METHOD_OPTIONS,
} from "../../utils/subscriptionDate";

const PACKAGE_DEFAULTS = {
    half_inventory: 1000,
    full: 1250,
};

const DepotForm = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const { id } = useParams();
    const [loading, setLoading] = useState(false);
    const isEditMode = !!id;

    const todayStr = new Date().toISOString().split("T")[0];
    const [formData, setFormData] = useState({
        name: "",
        username: "",
        owner_name: "",
        phone: "",
        address: "",
        // Opening balances
        opening_bank_balance: 0,
        opening_mobile_bank_balance: 0,
        opening_cash_balance: 0,
        accounting_spine_cutoff_date: "",
        // Credentials
        email: "",
        password: "",
        // Subscription (create only)
        package_key: "full",
        monthly_price: 1250,
        initial_paid_amount: 1250,
        payment_date: todayStr,
        payment_method: "cash",
        expiry_date: calculateExactExpiry(todayStr, 1250, 1250).expiryDate,
        note: "",
    });
    const [manualExpiryEdited, setManualExpiryEdited] = useState(false);
    const [logoFile, setLogoFile] = useState(null);
    const [logoPreview, setLogoPreview] = useState("");
    const [removeLogo, setRemoveLogo] = useState(false);

    useEffect(() => {
        return () => {
            if (logoPreview && logoPreview.startsWith("blob:")) {
                URL.revokeObjectURL(logoPreview);
            }
        };
    }, [logoPreview]);

    const handleLogoSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowedTypes.includes(file.type)) {
            SweetAlert.error(
                isBn ? "অসমর্থিত ফাইল" : "Unsupported File",
                isBn
                    ? "শুধু JPG, PNG, WEBP বা GIF ছবি আপলোড করুন।"
                    : "Please upload a JPG, PNG, WEBP, or GIF image."
            );
            e.target.value = "";
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            SweetAlert.error(
                isBn ? "ফাইল অনেক বড়" : "File Too Large",
                isBn
                    ? "লোগো ছবির সর্বোচ্চ সাইজ ২MB হতে পারবে।"
                    : "Brand logo must be 2MB or smaller."
            );
            e.target.value = "";
            return;
        }
        if (logoPreview && logoPreview.startsWith("blob:")) {
            URL.revokeObjectURL(logoPreview);
        }
        setLogoFile(file);
        setLogoPreview(URL.createObjectURL(file));
        setRemoveLogo(false);
    };

    const handleRemoveLogo = () => {
        if (logoPreview && logoPreview.startsWith("blob:")) {
            URL.revokeObjectURL(logoPreview);
        }
        setLogoFile(null);
        setLogoPreview("");
        setRemoveLogo(true);
    };

    const activeMonthlyRate =
        formData.package_key === "custom"
            ? Math.max(0, Number(formData.monthly_price) || 0)
            : PACKAGE_DEFAULTS[formData.package_key] || 1250;

    const liveCalc = calculateExactExpiry(
        formData.payment_date,
        formData.initial_paid_amount,
        activeMonthlyRate,
    );

    useEffect(() => {
        if (isEditMode || manualExpiryEdited) return;
        setFormData((prev) => {
            if (prev.expiry_date === liveCalc.expiryDate) return prev;
            return { ...prev, expiry_date: liveCalc.expiryDate };
        });
    }, [isEditMode, manualExpiryEdited, liveCalc.expiryDate]);

    const finalDaysCovered = diffDaysBetween(
        formData.payment_date,
        formData.expiry_date,
    );

    const totalOpeningBalance =
        (Number(formData.opening_bank_balance) || 0) +
        (Number(formData.opening_mobile_bank_balance) || 0) +
        (Number(formData.opening_cash_balance) || 0);

    const fetchDepotData = useCallback(async () => {
        if (!isEditMode) return;
        setLoading(true);
        try {
            const response = await axios.get(`/api/depot-show/${id}`);
            const data = response.data;
            setFormData((prev) => ({
                ...prev,
                name: data.name || "",
                username: data.username || "",
                owner_name: data.owner_name || "",
                phone: data.phone || "",
                address: data.address || "",
                opening_bank_balance: Number(data.opening_bank_balance) || 0,
                opening_mobile_bank_balance:
                    Number(data.opening_mobile_bank_balance) || 0,
                opening_cash_balance: Number(data.opening_cash_balance) || 0,
                accounting_spine_cutoff_date:
                    data.accounting_spine_cutoff_date || "",
                email: data.user?.email || "",
                password: "",
            }));
            setLogoPreview(data.logo_url || (data.logo ? `/${data.logo}` : ""));
            setLogoFile(null);
            setRemoveLogo(false);
        } catch (error) {
            SweetAlert.error("Error!", "Failed to retrieve depot details.");
            navigate("/depot-management");
        } finally {
            setLoading(false);
        }
    }, [id, isEditMode, navigate]);

    useEffect(() => {
        fetchDepotData();
    }, [fetchDepotData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "name") {
            const generatedUsername = value
                .toLowerCase()
                .replace(/\s+/g, "_")
                .replace(/[^a-z0-9_]/g, "");
            setFormData({
                ...formData,
                name: value,
                username: generatedUsername,
            });
        } else {
            setFormData({ ...formData, [name]: value });
        }
    };

    // ✅ Numeric-only input handler (শুধু digit + একটি dot allow করে)
    const handleNumericChange = (e) => {
        const { name, value } = e.target;
        const cleaned = value
            .replace(/[^0-9.]/g, "") // digit/dot ছাড়া সব বাদ
            .replace(/(\..*)\./g, "$1"); // একাধিক dot থাকলে শুধু প্রথমটি
        setFormData((prev) => ({ ...prev, [name]: cleaned }));
    };

    // Numeric field-এর onChange (manual expiry reset সহ)
    const handleNumericChangeWithAutoReset = (e) => {
        setManualExpiryEdited(false);
        handleNumericChange(e);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!isEditMode) {
            if (!formData.email) {
                return SweetAlert.error("Error", "Email is required.");
            }
            if (!formData.password || formData.password.length < 6) {
                return SweetAlert.error(
                    "Error",
                    "Password must be at least 6 characters.",
                );
            }
            if (
                !Number(formData.initial_paid_amount) ||
                Number(formData.initial_paid_amount) <= 0
            ) {
                return SweetAlert.error(
                    isBn ? "পেমেন্ট আবশ্যক" : "Payment Required",
                    isBn
                        ? "ডিপো খোলার সময় প্রাথমিক সাবস্ক্রিপশন ফি প্রদান করতে হবে।"
                        : "Initial subscription payment is required when opening a depot.",
                );
            }
            if (
                formData.package_key === "custom" &&
                (!Number(formData.monthly_price) ||
                    Number(formData.monthly_price) <= 0)
            ) {
                return SweetAlert.error(
                    isBn ? "মাসিক রেট দিন" : "Monthly Rate Required",
                    isBn
                        ? "কাস্টম প্যাকেজের জন্য সঠিক মাসিক রেট লিখুন।"
                        : "Please enter a valid monthly price for the custom package.",
                );
            }
            if (
                !formData.expiry_date ||
                formData.expiry_date < formData.payment_date
            ) {
                return SweetAlert.error(
                    isBn ? "ভুল মেয়াদ তারিখ" : "Invalid Expiry Date",
                    isBn
                        ? "মেয়াদ শেষের তারিখ অবশ্যই শুরুর তারিখের সমান বা পরে হতে হবে।"
                        : "Expiry date must be on or after the payment date.",
                );
            }
        }

        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? "সুপার অ্যাডমিন পাসওয়ার্ড দিন" : "Super Admin Password",
            isBn
                ? isEditMode
                    ? "ডিপো তথ্য পরিবর্তনের জন্য আপনার বর্তমান পাসওয়ার্ড দিন।"
                    : "নতুন ডিপো তৈরির জন্য আপনার বর্তমান পাসওয়ার্ড দিন।"
                : isEditMode
                  ? "Enter your Super Admin password to update this depot."
                  : "Enter your Super Admin password to register this depot.",
        );
        if (!adminPassword) return;

        setLoading(true);
        try {
            const fd = new FormData();
            fd.append("name", formData.name);
            fd.append("username", formData.username);
            fd.append("owner_name", formData.owner_name);
            fd.append("phone", formData.phone);
            fd.append("address", formData.address || "");
            fd.append("opening_bank_balance", String(Number(formData.opening_bank_balance) || 0));
            fd.append("opening_mobile_bank_balance", String(Number(formData.opening_mobile_bank_balance) || 0));
            fd.append("opening_cash_balance", String(Number(formData.opening_cash_balance) || 0));
            if (formData.accounting_spine_cutoff_date) {
                fd.append("accounting_spine_cutoff_date", formData.accounting_spine_cutoff_date);
            }
            fd.append("admin_password", adminPassword);

            if (logoFile) {
                fd.append("logo", logoFile);
            } else if (isEditMode && removeLogo) {
                fd.append("remove_logo", "1");
            }

            if (isEditMode) {
                fd.append("_method", "PUT");
                await axios.post(`/api/depot-update/${id}`, fd, {
                    headers: { "Content-Type": "multipart/form-data" },
                });
                SweetAlert.toast("Depot updated successfully.", "success");
            } else {
                fd.append("email", formData.email);
                fd.append("password", formData.password);
                fd.append("password_confirmation", formData.password);
                fd.append("package_key", formData.package_key);
                fd.append("monthly_price", String(activeMonthlyRate));
                fd.append("initial_paid_amount", String(Number(formData.initial_paid_amount)));
                fd.append("payment_date", formData.payment_date);
                fd.append("payment_method", formData.payment_method);
                fd.append("expiry_date", formData.expiry_date);
                if (formData.note) {
                    fd.append("note", formData.note);
                }
                const res = await axios.post("/api/depot-store", fd, {
                    headers: { "Content-Type": "multipart/form-data" },
                });
                const memoUrl = res.data?.data?.memo_url;
                if (memoUrl) {
                    const openMemo = await SweetAlert.confirm(
                        isBn
                            ? "ডিপো সফলভাবে তৈরি হয়েছে!"
                            : "Depot Created Successfully!",
                        isBn
                            ? "প্রাথমিক সাবস্ক্রিপশন মেমো PDF এখনই খুলবেন?"
                            : "Would you like to open the Initial Subscription Memo PDF now?",
                    );
                    if (openMemo.isConfirmed) {
                        window.open(`${memoUrl}?lang=${lang}`, "_blank");
                    }
                } else {
                    SweetAlert.toast(
                        "New Depot Registered successfully.",
                        "success",
                    );
                }
            }

            navigate("/depot-management");
        } catch (error) {
            const errorMsg =
                error.response?.data?.message || "Transaction failed.";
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
        <div className="neu-depot-form w-full p-2.5 sm:p-3 space-y-3">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Building2 size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode
                                ? t("modify_depot", "Modify Depot")
                                : t("register_new_depot", "Register New Depot")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t(
                                "depot_form_sub",
                                "Configure depot profile, owner contact, and admin login credentials.",
                            )}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/depot-management")}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer"
                >
                    <ArrowLeft size={14} />{" "}
                    {isBn ? "ডিপো তালিকা" : "Depot List"}
                </button>
            </div>

            <form
                onSubmit={handleSubmit}
                className="neu-card rounded-2xl overflow-hidden"
            >
                {/* SECTION 1: DEPOT INFORMATION */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Building2
                            size={14}
                            className="text-[var(--primary)]"
                        />
                        {t("depot_information", "1. Depot Information")}
                    </span>
                    <span className="neu-chip px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">
                        {isEditMode
                            ? isBn
                                ? `ডিপো আইডি #${id}`
                                : `Depot ID #${id}`
                            : isBn
                              ? "নতুন ক্লায়েন্ট"
                              : "New Client"}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] space-y-3.5">
                    {/* Brand Logo Upload */}
                    <div className="neu-well-inline p-3 rounded-2xl border border-[var(--neu-bevel)] flex flex-col sm:flex-row sm:items-center gap-3.5">
                        <div className="w-20 h-20 rounded-2xl border border-[var(--neu-bevel)] bg-[var(--bg-card)] flex items-center justify-center overflow-hidden shrink-0">
                            {logoPreview ? (
                                <img
                                    src={logoPreview}
                                    alt={formData.name || "Depot logo"}
                                    className="w-full h-full object-contain p-1"
                                />
                            ) : (
                                <Building2
                                    size={28}
                                    className="text-[var(--text-muted)] opacity-60"
                                />
                            )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="text-xs sm:text-[13px] font-semibold text-[var(--text-primary)]">
                                {isBn ? "ডিপো ব্র্যান্ড লোগো (ঐচ্ছিক)" : "Depot Brand Logo (Optional)"}
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)]">
                                {isBn
                                    ? "JPG, PNG, WEBP বা GIF ফরম্যাট (সর্বোচ্চ ২MB)। পরে যেকোনো সময় পরিবর্তন করা যাবে।"
                                    : "JPG, PNG, WEBP, or GIF image (max 2MB). You can update it anytime."}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                <label className="h-8 px-3 rounded-xl neu-btn border border-[var(--neu-bevel)] text-xs font-semibold text-[var(--primary)] inline-flex items-center gap-1.5 cursor-pointer">
                                    <ImagePlus size={13} />
                                    <span>
                                        {logoPreview
                                            ? isBn
                                                ? "লোগো পরিবর্তন করুন"
                                                : "Change Logo"
                                            : isBn
                                              ? "লোগো আপলোড করুন"
                                              : "Upload Logo"}
                                    </span>
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/gif"
                                        onChange={handleLogoSelect}
                                        className="hidden"
                                    />
                                </label>
                                {logoPreview && (
                                    <button
                                        type="button"
                                        onClick={handleRemoveLogo}
                                        className="h-8 px-3 rounded-xl neu-btn border border-[var(--neu-bevel)] text-xs font-semibold text-[var(--danger)] inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <Trash2 size={13} />
                                        <span>{isBn ? "সরান" : "Remove"}</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div>
                            <label className={labelClass}>
                                <Building2
                                    size={13}
                                    className="text-[var(--primary)]"
                                />
                                {t("depot_name", "Depot Name")}{" "}
                                <span style={{ color: "var(--danger)" }}>
                                    *
                                </span>
                            </label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                                placeholder={
                                    isBn
                                        ? "ডিপোর নাম লিখুন"
                                        : "Enter depot name"
                                }
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Building2
                                    size={13}
                                    className="text-[var(--primary)]"
                                />
                                {t("system_username", "System Username")}{" "}
                                <span style={{ color: "var(--danger)" }}>
                                    *
                                </span>
                            </label>
                            <input
                                type="text"
                                name="username"
                                value={formData.username}
                                onChange={handleChange}
                                required
                                placeholder={
                                    isBn
                                        ? "স্বয়ংক্রিয় ইউজারনেম"
                                        : "auto_generated_username"
                                }
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <User
                                    size={13}
                                    className="text-[var(--primary)]"
                                />
                                {t("owner_name", "Owner Name")}{" "}
                                <span style={{ color: "var(--danger)" }}>
                                    *
                                </span>
                            </label>
                            <input
                                type="text"
                                name="owner_name"
                                value={formData.owner_name}
                                onChange={handleChange}
                                required
                                placeholder={
                                    isBn
                                        ? "মালিকের পূর্ণ নাম"
                                        : "Owner full name"
                                }
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Phone
                                    size={13}
                                    className="text-[var(--primary)]"
                                />
                                {t("contact_number", "Contact Number")}{" "}
                                <span style={{ color: "var(--danger)" }}>
                                    *
                                </span>
                            </label>
                            <input
                                type="text"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                required
                                placeholder="01XXXXXXXXX"
                                className={inputClass}
                            />
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>
                            <MapPin
                                size={13}
                                className="text-[var(--primary)]"
                            />
                            {t("company_location", "Company Location")}
                        </label>
                        <textarea
                            name="address"
                            rows="2"
                            value={formData.address}
                            onChange={handleChange}
                            className="neu-well-inline w-full px-3 py-2.5 rounded-xl border border-[var(--neu-bevel)] text-[var(--text-primary)] text-sm resize-none focus:outline-none focus:border-[var(--primary)] transition"
                            placeholder={
                                isBn
                                    ? "সম্পূর্ণ ঠিকানা লিখুন"
                                    : "Complete street address"
                            }
                        />
                    </div>
                </div>

                {/* SECTION 1B: OPENING BALANCE & ACCOUNTING */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Wallet size={14} className="text-[var(--primary)]" />
                        {isBn
                            ? "১খ. ওপেনিং ব্যালেন্স ও হিসাব"
                            : "1b. Opening Balance & Accounting"}
                    </span>
                    <span className="neu-chip px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[var(--primary)] tabular-nums">
                        {isBn ? "মোট" : "Total"}: ৳{" "}
                        {totalOpeningBalance.toLocaleString("en-US")}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        {/* Bank Opening Balance */}
                        <div>
                            <label className={labelClass}>
                                <Banknote
                                    size={13}
                                    className="text-[var(--primary)]"
                                />
                                {isBn
                                    ? "ব্যাংক ওপেনিং ব্যালেন্স (৳)"
                                    : "Bank Opening Balance (৳)"}
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                name="opening_bank_balance"
                                value={formData.opening_bank_balance}
                                onChange={handleNumericChange}
                                placeholder="0.00"
                                className={inputClass}
                            />
                        </div>

                        {/* Mobile Bank Opening */}
                        <div>
                            <label className={labelClass}>
                                <Smartphone
                                    size={13}
                                    className="text-[var(--primary)]"
                                />
                                {isBn
                                    ? "মোবাইল ব্যাংক ওপেনিং (৳)"
                                    : "Mobile Bank Opening (৳)"}
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                name="opening_mobile_bank_balance"
                                value={formData.opening_mobile_bank_balance}
                                onChange={handleNumericChange}
                                placeholder="0.00"
                                className={inputClass}
                            />
                        </div>

                        {/* Cash Opening Balance */}
                        <div>
                            <label className={labelClass}>
                                <Coins
                                    size={13}
                                    className="text-[var(--primary)]"
                                />
                                {isBn
                                    ? "ক্যাশ ওপেনিং ব্যালেন্স (৳)"
                                    : "Cash Opening Balance (৳)"}
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                name="opening_cash_balance"
                                value={formData.opening_cash_balance}
                                onChange={handleNumericChange}
                                placeholder="0.00"
                                className={inputClass}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div>
                            <label className={labelClass}>
                                <Calendar
                                    size={13}
                                    className="text-[var(--primary)]"
                                />
                                {isBn
                                    ? "হিসাব শুরুর কাটঅফ তারিখ"
                                    : "Accounting Cutoff Date"}
                            </label>
                            <input
                                type="date"
                                name="accounting_spine_cutoff_date"
                                value={formData.accounting_spine_cutoff_date}
                                onChange={handleChange}
                                className={inputClass}
                            />
                            <p className="text-[11px] text-[var(--text-muted)] mt-1">
                                {isBn
                                    ? "এই তারিখের আগের সব লেনদেন কাটঅফ হিসেবে গণ্য হবে।"
                                    : "All transactions before this date are treated as cut-off."}
                            </p>
                        </div>
                    </div>
                </div>

                {/* SECTION 2: CREDENTIALS */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)]">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Lock size={14} className="text-[var(--primary)]" />
                        {t("admin_credentials", "2. Admin Account Credentials")}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4">
                    {!isEditMode ? (
                        <div className="space-y-3.5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                <div>
                                    <label className={labelClass}>
                                        <Mail
                                            size={13}
                                            className="text-[var(--primary)]"
                                        />
                                        {t("login_email", "Login Email")}{" "}
                                        <span
                                            style={{ color: "var(--danger)" }}
                                        >
                                            *
                                        </span>
                                    </label>
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        required
                                        placeholder="admin@depot.com"
                                        className={inputClass}
                                    />
                                </div>

                                <div>
                                    <label className={labelClass}>
                                        <Lock
                                            size={13}
                                            className="text-[var(--primary)]"
                                        />
                                        {t("password_label", "Password")}{" "}
                                        <span
                                            style={{ color: "var(--danger)" }}
                                        >
                                            *
                                        </span>
                                    </label>
                                    <input
                                        type="password"
                                        name="password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        required
                                        placeholder={
                                            isBn
                                                ? "কমপক্ষে ৬ অক্ষর"
                                                : "Min 6 characters"
                                        }
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                            <div className="pt-3 space-y-3.5 border-t border-[var(--border-subtle)]">
                                <div>
                                    <label className={labelClass}>
                                        <Building2
                                            size={13}
                                            className="text-[var(--primary)]"
                                        />
                                        {isBn
                                            ? "ডিপো প্যাকেজ নির্বাচন করুন"
                                            : "Select Depot Package"}
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                        {[
                                            {
                                                key: "half_inventory",
                                                title: "Half Inventory",
                                                price: isBn
                                                    ? "৳১,০০০/মাস"
                                                    : "৳1,000/mo",
                                                sub: isBn
                                                    ? "১ম–৭ম ফ্লো অন্তর্ভুক্ত"
                                                    : "1st–7th Flows Included",
                                            },
                                            {
                                                key: "full",
                                                title: "Full ERP",
                                                price: isBn
                                                    ? "৳১,২৫০/মাস"
                                                    : "৳1,250/mo",
                                                sub: isBn
                                                    ? "সকল ১৩টি ফ্লো অন্তর্ভুক্ত"
                                                    : "All 13 Flows Included",
                                            },
                                            {
                                                key: "custom",
                                                title: isBn
                                                    ? "কাস্টম"
                                                    : "Custom",
                                                price: isBn
                                                    ? `৳${activeMonthlyRate}/মাস`
                                                    : `৳${activeMonthlyRate}/mo`,
                                                sub: isBn
                                                    ? "নিজের মতো রেট নির্ধারণ"
                                                    : "Custom monthly rate",
                                            },
                                        ].map((pkg) => {
                                            const active =
                                                formData.package_key ===
                                                pkg.key;
                                            return (
                                                <button
                                                    key={pkg.key}
                                                    type="button"
                                                    onClick={() => {
                                                        const nextRate =
                                                            pkg.key === "custom"
                                                                ? formData.monthly_price ||
                                                                  1250
                                                                : PACKAGE_DEFAULTS[
                                                                      pkg.key
                                                                  ];
                                                        setManualExpiryEdited(
                                                            false,
                                                        );
                                                        setFormData((prev) => ({
                                                            ...prev,
                                                            package_key:
                                                                pkg.key,
                                                            monthly_price:
                                                                nextRate,
                                                            initial_paid_amount:
                                                                nextRate,
                                                        }));
                                                    }}
                                                    className={`text-left p-3 rounded-xl border transition cursor-pointer ${active ? "neu-well-inline" : "neu-btn"}`}
                                                    style={{
                                                        backgroundColor: active
                                                            ? "var(--primary-soft)"
                                                            : undefined,
                                                        borderColor: active
                                                            ? "var(--primary)"
                                                            : "var(--neu-bevel)",
                                                    }}
                                                >
                                                    <div className="flex items-center justify-between text-xs font-bold">
                                                        <span className="text-[var(--text-primary)]">
                                                            {pkg.title}
                                                        </span>
                                                        <span
                                                            className="tabular-nums"
                                                            style={{
                                                                color: "var(--primary)",
                                                            }}
                                                        >
                                                            {pkg.price}
                                                        </span>
                                                    </div>
                                                    <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                                                        {pkg.sub}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="neu-well-inline p-3.5 rounded-2xl border border-[var(--neu-bevel)] space-y-3">
                                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                                        <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                                            <Wallet
                                                size={14}
                                                className="text-[var(--primary)]"
                                            />
                                            {isBn
                                                ? "৩. প্রাথমিক সাবস্ক্রিপশন পেমেন্ট (বাধ্যতামূলক)"
                                                : "3. Opening Subscription Payment (Required)"}
                                        </span>
                                        <span className="neu-chip px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[var(--primary)] tabular-nums">
                                            {liveCalc.monthsCovered}{" "}
                                            {isBn ? "মাস" : "mo"} (
                                            {finalDaysCovered}{" "}
                                            {isBn ? "দিন" : "days"})
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                        {formData.package_key === "custom" && (
                                            <div>
                                                <label className={labelClass}>
                                                    {isBn
                                                        ? "মাসিক রেট (৳)"
                                                        : "Monthly Rate (৳)"}{" "}
                                                    <span
                                                        style={{
                                                            color: "var(--danger)",
                                                        }}
                                                    >
                                                        *
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    name="monthly_price"
                                                    value={
                                                        formData.monthly_price
                                                    }
                                                    onChange={
                                                        handleNumericChangeWithAutoReset
                                                    }
                                                    className={inputClass}
                                                />
                                            </div>
                                        )}
                                        <div>
                                            <label className={labelClass}>
                                                {isBn
                                                    ? "পরিশোধিত টাকা (৳)"
                                                    : "Initial Paid Amount (৳)"}{" "}
                                                <span
                                                    style={{
                                                        color: "var(--danger)",
                                                    }}
                                                >
                                                    *
                                                </span>
                                            </label>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                name="initial_paid_amount"
                                                required
                                                value={
                                                    formData.initial_paid_amount
                                                }
                                                onChange={
                                                    handleNumericChangeWithAutoReset
                                                }
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelClass}>
                                                <Calendar
                                                    size={12}
                                                    className="text-[var(--primary)]"
                                                />
                                                {isBn
                                                    ? "শুরুর / পেমেন্ট তারিখ"
                                                    : "Start / Payment Date"}
                                            </label>
                                            <input
                                                type="date"
                                                required
                                                value={formData.payment_date}
                                                onChange={(e) => {
                                                    setManualExpiryEdited(
                                                        false,
                                                    );
                                                    setFormData({
                                                        ...formData,
                                                        payment_date:
                                                            e.target.value,
                                                    });
                                                }}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelClass}>
                                                {isBn
                                                    ? "পেমেন্ট পদ্ধতি"
                                                    : "Payment Method"}
                                            </label>
                                            <select
                                                value={formData.payment_method}
                                                onChange={(e) =>
                                                    setFormData({
                                                        ...formData,
                                                        payment_method:
                                                            e.target.value,
                                                    })
                                                }
                                                className={inputClass}
                                            >
                                                {PAYMENT_METHOD_OPTIONS.map(
                                                    (m) => (
                                                        <option
                                                            key={m.value}
                                                            value={m.value}
                                                        >
                                                            {isBn
                                                                ? m.bn
                                                                : m.label}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </div>
                                        <div>
                                            <div className="flex items-center justify-between mb-1.5">
                                                <label className="text-xs sm:text-[13px] font-semibold text-[var(--text-secondary)]">
                                                    {isBn
                                                        ? "মেয়াদ শেষের তারিখ"
                                                        : "Expiry Date"}{" "}
                                                    <span
                                                        style={{
                                                            color: "var(--danger)",
                                                        }}
                                                    >
                                                        *
                                                    </span>
                                                </label>
                                                {manualExpiryEdited && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setManualExpiryEdited(
                                                                false,
                                                            )
                                                        }
                                                        className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                                                    >
                                                        {isBn ? "অটো" : "Auto"}
                                                    </button>
                                                )}
                                            </div>
                                            <input
                                                type="date"
                                                required
                                                min={formData.payment_date}
                                                value={formData.expiry_date}
                                                onChange={(e) => {
                                                    setManualExpiryEdited(true);
                                                    setFormData({
                                                        ...formData,
                                                        expiry_date:
                                                            e.target.value,
                                                    });
                                                }}
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <input
                                            type="text"
                                            value={formData.note}
                                            onChange={(e) =>
                                                setFormData({
                                                    ...formData,
                                                    note: e.target.value,
                                                })
                                            }
                                            placeholder={
                                                isBn
                                                    ? "পেমেন্ট নোট (ঐচ্ছিক, যেমন: রসিদ নং / রেফারেন্স)..."
                                                    : "Payment note (optional, e.g. receipt / reference)..."
                                            }
                                            className={inputClass}
                                        />
                                    </div>
                                </div>
                            </div>
                            <p className="text-xs text-[var(--text-muted)]">
                                {isBn ? (
                                    <>
                                        ব্যবহারকারীকে ডিফল্টভাবে{" "}
                                        <strong>Admin</strong> রোল দেওয়া হবে।
                                        পরে ব্যবহারকারী ম্যানেজমেন্ট থেকে
                                        পরিবর্তন করা যাবে।
                                    </>
                                ) : (
                                    <>
                                        The user will be created with{" "}
                                        <strong>Admin</strong> role by default.
                                        You can change roles later from User
                                        Management.
                                    </>
                                )}
                            </p>
                        </div>
                    ) : (
                        <div className="neu-well-inline p-3 rounded-xl border border-[var(--neu-bevel)] flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                            <Info
                                size={15}
                                className="text-[var(--primary)] shrink-0 mt-0.5"
                            />
                            <div>
                                <p>
                                    {isBn ? (
                                        <>
                                            লগইন ইমেইল বা পাসওয়ার্ড পরিবর্তন
                                            করতে{" "}
                                            <strong>
                                                ব্যবহারকারী ম্যানেজমেন্ট
                                            </strong>{" "}
                                            সেকশন ব্যবহার করুন।
                                        </>
                                    ) : (
                                        <>
                                            To update login email or password,
                                            please use the{" "}
                                            <strong>User Management</strong>{" "}
                                            section.
                                        </>
                                    )}
                                </p>
                                {formData.email && (
                                    <p className="mt-0.5 text-[var(--text-muted)]">
                                        {isBn
                                            ? "বর্তমান লগইন ইমেইল"
                                            : "Current login email"}
                                        :{" "}
                                        <strong className="text-[var(--text-primary)]">
                                            {formData.email}
                                        </strong>
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* FOOTER */}
                <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2
                            size={14}
                            className="text-[var(--primary)] shrink-0"
                        />
                        {isBn
                            ? "ডিপোর নাম থেকে ইউজারনেম স্বয়ংক্রিয়ভাবে তৈরি হবে।"
                            : "System username auto-generates from the depot name."}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate("/depot-management")}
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
                            {loading
                                ? t("processing", "Processing...")
                                : isEditMode
                                  ? t("update_depot", "Update Depot")
                                  : t("register_depot", "Register Depot")}
                        </button>
                    </div>
                </div>
            </form>
            <style>{`
                @media (min-width: 1024px) {
                    .neu-depot-form h1 { font-size: 1.4rem !important; }
                    .neu-depot-form p { font-size: 0.875rem !important; }
                    .neu-depot-form label { font-size: 0.86rem !important; }
                    .neu-depot-form input,
                    .neu-depot-form select,
                    .neu-depot-form textarea { font-size: 0.92rem !important; }
                    .neu-depot-form button { font-size: 0.84rem !important; }
                }
            `}</style>
        </div>
    );
};

export default DepotForm;
