import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
    Calendar,
    FileText,
    Building2,
    ArrowLeft,
    CheckCircle2,
    Tag,
    Wallet,
    ArrowDownLeft,
    ArrowUpRight,
    Save,
} from "lucide-react";
import Select from "react-select";
import { toWords } from "number-to-words";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";

const INCOME_CATEGORIES = [
    "Customer Collection",
    "Loan Taking",
    "Others Collection",
];

const EXPENSE_CATEGORIES = [
    "Supplier Payment",
    "Employee Salary",
    "Advance Pay to Employee",
    "Transport Fee",
    "Vehicle Service",
    "Office Expense",
    "Hospitality Bill",
    "Food Expenses",
    "House Rent",
    "Electricity Bill",
    "Internet Bill",
    "Others Expense",
];

const BANGLADESH_BANKS = [
    "IBBL (Islami Bank Bangladesh PLC)",
    "Pubali Bank PLC",
    "DBBL (Dutch-Bangla Bank PLC)",
    "Sonali Bank PLC",
    "Janata Bank PLC",
    "Agrani Bank PLC",
    "Rupali Bank PLC",
    "BRAC Bank PLC",
    "City Bank PLC",
    "EBL (Eastern Bank PLC)",
    "UCB (United Commercial Bank PLC)",
    "Mutual Trust Bank PLC (MTB)",
    "Prime Bank PLC",
    "Southeast Bank PLC",
    "Dhaka Bank PLC",
    "Jamuna Bank PLC",
    "Mercantile Bank PLC",
    "One Bank PLC",
    "AB Bank PLC",
    "Al-Arafah Islami Bank PLC",
    "EXIM Bank PLC",
    "First Security Islami Bank PLC",
    "Shahjalal Islami Bank PLC",
    "Social Islami Bank PLC (SIBL)",
    "Standard Bank PLC",
    "Trust Bank PLC",
    "Bank Asia PLC",
    "NCC Bank PLC",
    "NRB Bank PLC",
    "NRBC Bank PLC",
    "Modhumoti Bank PLC",
    "Midland Bank PLC",
    "Meghna Bank PLC",
    "SBAC Bank PLC",
    "Uttara Bank PLC",
    "IFIC Bank PLC",
    "Standard Chartered Bank",
    "HSBC Bangladesh",
    "Other Bank",
];

const MOBILE_BANKS = [
    "bKash",
    "Nagad",
    "Rocket (DBBL)",
    "Upay",
    "CellFin (IBBL)",
    "mCash (IBBL)",
    "Tap (Trust Bank)",
    "OK Wallet (One Bank)",
    "MyCash (Mercantile Bank)",
    "TeleCash (Southeast Bank)",
    "Islamic Wallet (Al-Arafah)",
    "FirstPay (FSIBL)",
    "SureCash",
    "Pathao Pay",
    "Other Mobile Bank",
];

const PAYMENT_METHOD_OPTIONS = [
    { value: "cash", label: "Hand Cash", bn: "হ্যান্ড ক্যাশ" },
    { value: "bank", label: "Corporate Bank", bn: "কর্পোরেট ব্যাংক" },
    { value: "mobile_bank", label: "Mobile Banking", bn: "মোবাইল ব্যাংকিং" },
];

const CATEGORY_BN = {
    "Customer Collection": "কাস্টমার কালেকশন",
    "Bank Withdraw": "ব্যাংক থেকে উত্তোলন",
    "Loan Taking": "লোন গ্রহণ",
    "Others Collection": "অন্যান্য কালেকশন",
    "Supplier Payment": "সাপ্লায়ার পেমেন্ট",
    "Bank Deposit": "ব্যাংকে জমা",
    "Employee Salary": "কর্মচারীর বেতন",
    "Advance Pay to Employee": "কর্মচারীকে অগ্রিম প্রদান",
    "Transport Fee": "পরিবহন খরচ",
    "Vehicle Service": "গাড়ি সার্ভিসিং",
    "Office Expense": "অফিস খরচ",
    "Hospitality Bill": "আপ্যায়ন বিল",
    "Food Expenses": "খাবার খরচ",
    "House Rent": "বাসা/দোকান ভাড়া",
    "Electricity Bill": "বিদ্যুৎ বিল",
    "Internet Bill": "ইন্টারনেট বিল",
    "Others Expense": "অন্যান্য খরচ",
};

const BANK_BN = {
    "IBBL (Islami Bank Bangladesh PLC)": "ইসলামী ব্যাংক বাংলাদেশ পিএলসি (IBBL)",
    "Pubali Bank PLC": "পূবালী ব্যাংক পিএলসি",
    "DBBL (Dutch-Bangla Bank PLC)": "ডাচ-বাংলা ব্যাংক পিএলসি (DBBL)",
    "Sonali Bank PLC": "সোনালী ব্যাংক পিএলসি",
    "Janata Bank PLC": "জনতা ব্যাংক পিএলসি",
    "Agrani Bank PLC": "অগ্রণী ব্যাংক পিএলসি",
    "Rupali Bank PLC": "রূপালী ব্যাংক পিএলসি",
    "BRAC Bank PLC": "ব্র্যাক ব্যাংক পিএলসি",
    "City Bank PLC": "সিটি ব্যাংক পিএলসি",
    "EBL (Eastern Bank PLC)": "ইস্টার্ন ব্যাংক পিএলসি (EBL)",
    "UCB (United Commercial Bank PLC)": "ইউনাইটেড কমার্শিয়াল ব্যাংক পিএলসি (UCB)",
    "Mutual Trust Bank PLC (MTB)": "মিউচুয়াল ট্রাস্ট ব্যাংক পিএলসি (MTB)",
    "Prime Bank PLC": "প্রাইম ব্যাংক পিএলসি",
    "Southeast Bank PLC": "সাউথইস্ট ব্যাংক পিএলসি",
    "Dhaka Bank PLC": "ঢাকা ব্যাংক পিএলসি",
    "Jamuna Bank PLC": "যমুনা ব্যাংক পিএলসি",
    "Mercantile Bank PLC": "মার্কেন্টাইল ব্যাংক পিএলসি",
    "One Bank PLC": "ওয়ান ব্যাংক পিএলসি",
    "AB Bank PLC": "এবি ব্যাংক পিএলসি",
    "Al-Arafah Islami Bank PLC": "আল-আরাফাহ ইসলামী ব্যাংক পিএলসি",
    "EXIM Bank PLC": "এক্সিম ব্যাংক পিএলসি",
    "First Security Islami Bank PLC": "ফার্স্ট সিকিউরিটি ইসলামী ব্যাংক পিএলসি",
    "Shahjalal Islami Bank PLC": "শাহজালাল ইসলামী ব্যাংক পিএলসি",
    "Social Islami Bank PLC (SIBL)": "সোশ্যাল ইসলামী ব্যাংক পিএলসি (SIBL)",
    "Standard Bank PLC": "স্ট্যান্ডার্ড ব্যাংক পিএলসি",
    "Trust Bank PLC": "ট্রাস্ট ব্যাংক পিএলসি",
    "Bank Asia PLC": "ব্যাংক এশিয়া পিএলসি",
    "NCC Bank PLC": "এনসিসি ব্যাংক পিএলসি",
    "NRB Bank PLC": "এনআরবি ব্যাংক পিএলসি",
    "NRBC Bank PLC": "এনআরবিসি ব্যাংক পিএলসি",
    "Modhumoti Bank PLC": "মধুমতি ব্যাংক পিএলসি",
    "Midland Bank PLC": "মিডল্যান্ড ব্যাংক পিএলসি",
    "Meghna Bank PLC": "মেঘনা ব্যাংক পিএলসি",
    "SBAC Bank PLC": "এসবিএসি ব্যাংক পিএলসি",
    "Uttara Bank PLC": "উত্তরা ব্যাংক পিএলসি",
    "IFIC Bank PLC": "আইএফআইসি ব্যাংক পিএলসি",
    "Standard Chartered Bank": "স্ট্যান্ডার্ড চার্টার্ড ব্যাংক",
    "HSBC Bangladesh": "এইচএসবিসি বাংলাদেশ",
    "Other Bank": "অন্যান্য ব্যাংক",
};

const MOBILE_BANK_BN = {
    "bKash": "বিকাশ (bKash)",
    "Nagad": "নগদ (Nagad)",
    "Rocket (DBBL)": "রকেট (DBBL)",
    "Upay": "উপায় (Upay)",
    "CellFin (IBBL)": "সেলফিন (IBBL)",
    "mCash (IBBL)": "এমক্যাশ (IBBL)",
    "Tap (Trust Bank)": "ট্যাপ (ট্রাস্ট ব্যাংক)",
    "OK Wallet (One Bank)": "ওকে ওয়ালেট (ওয়ান ব্যাংক)",
    "MyCash (Mercantile Bank)": "মাইক্যাশ (মার্কেন্টাইল ব্যাংক)",
    "TeleCash (Southeast Bank)": "টেলিক্যাশ (সাউথইস্ট ব্যাংক)",
    "Islamic Wallet (Al-Arafah)": "ইসলামিক ওয়ালেট (আল-আরাফাহ)",
    "FirstPay (FSIBL)": "ফার্স্টপে (FSIBL)",
    "SureCash": "শিওরক্যাশ (SureCash)",
    "Pathao Pay": "পাঠাও পে (Pathao Pay)",
    "Other Mobile Bank": "অন্যান্য মোবাইল ব্যাংক",
};

const DailyTransactionForm = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";

    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [depots, setDepots] = useState([]);
    const [depotEmployees, setDepotEmployees] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
            boxShadow: state.isFocused ? "0 0 0 2px var(--focus-ring)" : "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 50,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.85rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const [selectedBank, setSelectedBank] = useState("");
    const [selectedMobileBank, setSelectedMobileBank] = useState("");
    const [selectedHandUser, setSelectedHandUser] = useState("");
    const [formData, setFormData] = useState({
        depot_id: userDepotId || "",
        date: new Date().toISOString().split("T")[0],
        type: "income",
        payment_method: "cash",
        amount: "",
        category: "",
        reference_no: "",
        note: "",
    });

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();

                if (userRole === "super-admin") {
                    const depotRes = await axios.get("/api/depot-list", config);
                    setDepots(depotRes.data || []);
                }

                try {
                    const empRes = await axios.get("/api/employee-list", config);
                    const allEmployees = empRes.data?.data || empRes.data || [];
                    setDepotEmployees(Array.isArray(allEmployees) ? allEmployees : []);
                } catch (_) {
                    setDepotEmployees([]);
                }

                if (isEditMode) {
                    const res = await axios.get(`/api/daily-transaction/${id}`, config);
                    const data = res.data;

                    setFormData({
                        depot_id: data.depot_id,
                        date: data.date || new Date().toISOString().split("T")[0],
                        type: data.type || "income",
                        payment_method:
                            data.payment_method === "online"
                                ? "mobile_bank"
                                : (data.payment_method || "cash"),
                        amount: data.amount.toString(),
                        category: data.category || "",
                        reference_no: data.reference_no || "",
                        note: data.note || "",
                    });
                }
            } catch (error) {
                console.error("Error fetching data:", error);
                if (isEditMode) {
                    SweetAlert.error("Error!", "Could not load entry details.");
                    navigate("/daily-transactions");
                }
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, userRole, isEditMode, navigate]);

    const activeDepotId = userRole === "super-admin" ? formData.depot_id : userDepotId;
    const filteredDepotEmployees = depotEmployees.filter(
        (emp) =>
            String(emp.depot_id) === String(activeDepotId) &&
            (!emp.status || String(emp.status).toLowerCase() === "active")
    );

    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    const isIncome = formData.type === "income";
    const baseCategories = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const categoryOptions =
        formData.category && !baseCategories.includes(formData.category)
            ? [formData.category, ...baseCategories]
            : baseCategories;

    const handleToggleType = (type) => {
        if (formData.type === type) return;
        setFormData((prev) => ({
            ...prev,
            type,
            amount: isEditMode ? prev.amount : "",
            category: "",
        }));
    };

    const handleMethodSelect = (method) => {
        setFormData((prev) => ({ ...prev, payment_method: method }));
        if (method !== "bank") setSelectedBank("");
        if (method !== "mobile_bank") setSelectedMobileBank("");
        if (method !== "cash") setSelectedHandUser("");
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "amount") {
            let cleaned = value.replace(/[^0-9.]/g, "");
            const firstDotIndex = cleaned.indexOf(".");
            if (firstDotIndex !== -1) {
                const beforeDot = cleaned.slice(0, firstDotIndex + 1);
                const afterDot = cleaned.slice(firstDotIndex + 1).replace(/\./g, "");
                cleaned = beforeDot + afterDot;
            }
            if (cleaned.includes(".")) {
                const parts = cleaned.split(".");
                if (parts[1] && parts[1].length > 2) {
                    parts[1] = parts[1].slice(0, 2);
                    cleaned = parts.join(".");
                }
            }
            setFormData((prev) => ({ ...prev, [name]: cleaned }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    const formatCurrency = (num) => {
        if (!num) return "";
        const cleanNum = num.toString().replace(/,/g, "");
        if (isNaN(cleanNum) || cleanNum === "") return "";
        const parts = cleanNum.split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return parts.join(".");
    };

    const numberToWords = (num) => {
        if (!num || isNaN(num) || parseFloat(num) === 0) return "";
        try {
            const floatNum = parseFloat(num);
            const integerPart = Math.floor(floatNum);
            const decimalPart = Math.round((floatNum - integerPart) * 100);

            let words = toWords(integerPart);
            words = words.replace(/-/g, " ");
            words = words.charAt(0).toUpperCase() + words.slice(1);

            if (decimalPart > 0) {
                words += ` point ${toWords(decimalPart)}`;
            }
            return `${words} Taka Only`;
        } catch (e) {
            return "";
        }
    };

    const enteredAmount = parseFloat(formData.amount || 0) || 0;

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.type) {
            return SweetAlert.error("Selection Required", "Please select Income or Expense first!");
        }
        if (!formData.category) {
            return SweetAlert.error("Category Required", "Please select a category.");
        }
        if (!formData.amount || parseFloat(formData.amount) <= 0) {
            return SweetAlert.error("Invalid Amount", "Please enter a valid positive amount.");
        }

        const typeLabel = isIncome ? (isBn ? "আয়" : "Income") : (isBn ? "ব্যয়" : "Expense");
        const methodObj = PAYMENT_METHOD_OPTIONS.find((m) => m.value === formData.payment_method);
        const methodLabel = methodObj ? (isBn ? methodObj.bn : methodObj.label) : formData.payment_method;
        const result = await SweetAlert.confirm(
            isEditMode
                ? (isBn ? "এন্ট্রি আপডেট করবেন?" : "Update Entry?")
                : (isBn ? "এন্ট্রি নিশ্চিত করবেন?" : "Confirm Entry?"),
            isBn
                ? `${typeLabel} (${methodLabel}) — ৳ ${formData.amount} সংরক্ষণ নিশ্চিত করুন`
                : `Confirming ${typeLabel} (${methodLabel}) of BDT ${formData.amount}`
        );

        if (!result.isConfirmed) return;

        setIsSubmitting(true);

        const finalDepotId = userRole === "super-admin" ? formData.depot_id : userDepotId;

        let finalNote = formData.note || "";
        if (formData.payment_method === "bank" && selectedBank) {
            finalNote = finalNote
                ? `[Bank: ${selectedBank}] ${finalNote}`
                : `[Bank: ${selectedBank}]`;
        } else if (formData.payment_method === "mobile_bank" && selectedMobileBank) {
            finalNote = finalNote
                ? `[Mobile Bank: ${selectedMobileBank}] ${finalNote}`
                : `[Mobile Bank: ${selectedMobileBank}]`;
        } else if (formData.payment_method === "cash" && selectedHandUser) {
            finalNote = finalNote
                ? `[Hand: ${selectedHandUser}] ${finalNote}`
                : `[Hand: ${selectedHandUser}]`;
        }

        const payload = {
            ...formData,
            depot_id: finalDepotId,
            amount: parseFloat(formData.amount),
            note: finalNote,
        };

        const endpoint = isEditMode
            ? `/api/daily-transaction/${id}`
            : isIncome
                ? "/api/daily-transaction-income"
                : "/api/daily-transaction-expense";

        try {
            const response = isEditMode
                ? await axios.put(endpoint, payload, getAuthConfig())
                : await axios.post(endpoint, payload, getAuthConfig());

            if (response.status === 201 || response.status === 200 || response.data.status === "success") {
                SweetAlert.toast(response.data.message || "Entry saved successfully.", "success");
                navigate("/daily-transactions");
            }
        } catch (error) {
            SweetAlert.error(
                "Failed",
                error.response?.data?.message || "Error occurred."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoading && isEditMode) {
        return (
            <div className="p-6 text-center text-sm text-[var(--text-muted)]">
                {isBn ? "লেনদেনের তথ্য লোড হচ্ছে..." : "Loading transaction details..."}
            </div>
        );
    }

    const methodBadgeText =
        formData.payment_method === "cash"
            ? (isBn ? "হ্যান্ড ক্যাশ" : "Hand Cash")
            : formData.payment_method === "bank"
                ? (isBn ? "কর্পোরেট ব্যাংক" : "Corporate Bank")
                : (isBn ? "মোবাইল ব্যাংকিং" : "Mobile Banking");

    return (
        <div className="w-full p-3 sm:p-5 space-y-2.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2">
                    <div
                        className="w-10 h-10 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: isIncome ? "var(--subtle-bg)" : "var(--danger-bg)",
                            borderColor: isIncome ? "var(--subtle-border)" : "var(--danger-border)",
                            color: isIncome ? "var(--success)" : "var(--danger)",
                        }}
                    >
                        {isIncome ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t("edit_transaction", "Edit Transaction") : t("add_daily_transaction", "Add Daily Transaction")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("daily_tx_sub", "Record daily cash, bank, or mobile bank income and expense entries.")}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/daily-transactions")}
                    className="h-9 px-3.5 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0"
                >
                    <ArrowLeft size={14} /> {isBn ? "লেনদেন তালিকা" : "Transaction List"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden !rounded-md !shadow-none">
                {/* VOUCHER TYPE BAR */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)]">
                        {t("transaction_details", "1. Transaction Details")}
                    </span>
                    <div className="inline-flex p-0.5 rounded border border-[var(--border)] bg-[var(--bg-card)]">
                        <button
                            type="button"
                            disabled={isEditMode}
                            onClick={() => handleToggleType("income")}
                            className="px-3.5 py-1.5 rounded-sm text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-60"
                            style={{
                                backgroundColor: isIncome ? "#15803D" : "transparent",
                                color: isIncome ? "#ffffff" : "var(--text-secondary)",
                            }}
                        >
                            <ArrowDownLeft size={14} /> {t("income_tab", "Income")}
                        </button>
                        <button
                            type="button"
                            disabled={isEditMode}
                            onClick={() => handleToggleType("expense")}
                            className="px-3.5 py-1.5 rounded-sm text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-60"
                            style={{
                                backgroundColor: !isIncome ? "#B91C1C" : "transparent",
                                color: !isIncome ? "#ffffff" : "var(--text-secondary)",
                            }}
                        >
                            <ArrowUpRight size={14} /> {t("expense_tab", "Expense")}
                        </button>
                    </div>
                </div>

                {/* SECTION 1: DEPOT, DATE, CATEGORY & TYPE BADGE */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-end">
                        {userRole === "super-admin" && (
                            <div className="lg:col-span-3">
                                <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                    <Building2 size={13} className="text-[var(--primary)]" /> {isBn ? "ডিপো" : "Depot"}
                                </label>
                                <Select
                                    options={depotOptions}
                                    value={
                                        depotOptions.find(
                                            (opt) => opt.value === parseInt(formData.depot_id, 10)
                                        ) || null
                                    }
                                    onChange={(selected) => {
                                        setSelectedHandUser("");
                                        setFormData((prev) => ({
                                            ...prev,
                                            depot_id: selected ? selected.value : "",
                                        }));
                                    }}
                                    isClearable
                                    placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Select depot..."}
                                    classNamePrefix="react-select"
                                    styles={customSelectStyles}
                                />
                            </div>
                        )}

                        <div className={userRole === "super-admin" ? "lg:col-span-4" : "lg:col-span-6"}>
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <Tag size={13} className="text-[var(--primary)]" /> {t("category_label", "Category")}{" "}
                                <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <select
                                name="category"
                                value={formData.category}
                                onChange={handleChange}
                                required
                                className="w-full h-[36px] px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                            >
                                <option value="">{isBn ? "ক্যাটাগরি নির্ধারণ করুন..." : "Select Category..."}</option>
                                {categoryOptions.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {isBn ? (CATEGORY_BN[cat] || cat) : cat}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="lg:col-span-2">
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <Calendar size={13} className="text-[var(--primary)]" /> {t("date_label", "Date")}
                            </label>
                            <input
                                type="date"
                                name="date"
                                value={formData.date}
                                onChange={handleChange}
                                required
                                className="w-full h-[36px] px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                            />
                        </div>

                        <div className={userRole === "super-admin" ? "lg:col-span-3" : "lg:col-span-4"}>
                            <div
                                className="h-[36px] px-3 rounded border flex items-center justify-between gap-2"
                                style={{
                                    backgroundColor: isIncome ? "var(--success-bg)" : "var(--danger-bg)",
                                    borderColor: isIncome ? "var(--success-border)" : "var(--danger-border)",
                                }}
                            >
                                <span className="text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
                                    {isIncome ? (isBn ? "টাকা জমা" : "Money In") : (isBn ? "টাকা খরচ" : "Money Out")}
                                </span>
                                <span
                                    className="text-sm font-bold truncate"
                                    style={{ color: isIncome ? "var(--success)" : "var(--danger)" }}
                                >
                                    {isIncome ? (isBn ? "আয়" : "Income") : (isBn ? "ব্যয়" : "Expense")} • {methodBadgeText}
                                </span>
                            </div>
                        </div>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-2">
                        {isBn
                            ? "নোট: হ্যান্ড ক্যাশ ↔ কর্পোরেট ব্যাংক ↔ মোবাইল ব্যাংকিংয়ের মধ্যে টাকা ট্রান্সফারের জন্য লিস্ট পেজের 'কন্ট্রা ট্রান্সফার' বাটন ব্যবহার করুন।"
                            : "Note: For Cash ↔ Corporate Bank ↔ Mobile Banking transfers, use 'Contra Transfer' on the Daily Transactions list page."}
                    </p>
                </div>

                {/* SECTION 2: AMOUNT, PAYMENT METHOD & CONDITIONAL SELECTOR */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] mb-3">
                        {t("payment_details_sec", "2. Payment Details")}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-start">
                        <div className="lg:col-span-4">
                            <label
                                htmlFor="daily-tx-amount"
                                className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5"
                            >
                                {t("amount_bdt", "Amount (BDT)")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <div className="relative flex items-center">
                                <span className="absolute left-3.5 text-lg font-bold text-[var(--text-muted)]">
                                    ৳
                                </span>
                                <input
                                    id="daily-tx-amount"
                                    name="amount"
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0.00"
                                    value={formatCurrency(formData.amount)}
                                    onChange={handleChange}
                                    required
                                    className="w-full h-10 pl-9 pr-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-xl font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                                />
                            </div>
                            {enteredAmount > 0 && (
                                <p className="text-[11px] font-medium text-[var(--primary)] mt-1">
                                    {numberToWords(formData.amount)}
                                </p>
                            )}
                        </div>

                        <div className="lg:col-span-4">
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <Wallet size={13} className="text-[var(--primary)]" /> {t("payment_method", "Payment Method")}
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {PAYMENT_METHOD_OPTIONS.map((m) => {
                                    const active = formData.payment_method === m.value;
                                    return (
                                        <button
                                            key={m.value}
                                            type="button"
                                            onClick={() => handleMethodSelect(m.value)}
                                            className="h-10 px-3 rounded text-xs font-semibold border transition"
                                            style={{
                                                backgroundColor: active ? "var(--primary)" : "var(--bg-card)",
                                                color: active ? "#ffffff" : "var(--text-secondary)",
                                                borderColor: active ? "var(--primary)" : "var(--border)",
                                            }}
                                        >
                                            {isBn ? m.bn : m.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="lg:col-span-4">
                            {formData.payment_method === "cash" && (
                                <>
                                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                        {isBn ? "হ্যান্ড ক্যাশ (কর্মচারী)" : "Hand Cash By (Employee)"}
                                    </label>
                                    <select
                                        name="hand_employee"
                                        value={selectedHandUser}
                                        onChange={(e) => setSelectedHandUser(e.target.value)}
                                        className="w-full h-10 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                                    >
                                        <option value="">{isBn ? "কর্মচারী নির্ধারণ করুন..." : "Select Employee..."}</option>
                                        {filteredDepotEmployees.map((emp) => (
                                            <option key={emp.id} value={emp.name}>
                                                {emp.name}
                                                {emp.designation ? ` (${emp.designation})` : ""}
                                            </option>
                                        ))}
                                    </select>
                                </>
                            )}

                            {formData.payment_method === "bank" && (
                                <>
                                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                        {isBn ? "ব্যাংক নির্ধারণ করুন" : "Select Bank"}
                                    </label>
                                    <select
                                        name="bank_name"
                                        value={selectedBank}
                                        onChange={(e) => setSelectedBank(e.target.value)}
                                        className="w-full h-10 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                                    >
                                        <option value="">{isBn ? "ব্যাংক নির্ধারণ করুন..." : "Select Bank..."}</option>
                                        {BANGLADESH_BANKS.map((bank) => (
                                            <option key={bank} value={bank}>
                                                {isBn ? (BANK_BN[bank] || bank) : bank}
                                            </option>
                                        ))}
                                    </select>
                                </>
                            )}

                            {formData.payment_method === "mobile_bank" && (
                                <>
                                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                        {isBn ? "মোবাইল ব্যাংক নির্ধারণ করুন" : "Select Mobile Bank"}
                                    </label>
                                    <select
                                        name="mobile_bank_name"
                                        value={selectedMobileBank}
                                        onChange={(e) => setSelectedMobileBank(e.target.value)}
                                        className="w-full h-10 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                                    >
                                        <option value="">{isBn ? "মোবাইল ব্যাংক নির্ধারণ করুন..." : "Select Mobile Bank..."}</option>
                                        {MOBILE_BANKS.map((mfs) => (
                                            <option key={mfs} value={mfs}>
                                                {isBn ? (MOBILE_BANK_BN[mfs] || mfs) : mfs}
                                            </option>
                                        ))}
                                    </select>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* SECTION 3: NARRATION */}
                <div className="p-3 sm:p-3.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                        <FileText size={13} className="text-[var(--primary)]" /> {t("note_remarks", "Narration / Remarks")}
                    </label>
                    <textarea
                        rows="2"
                        name="note"
                        value={formData.note}
                        onChange={handleChange}
                        placeholder={isBn ? "লেনদেনের বিবরণ লিখুন..." : "Describe the transaction details..."}
                        className="w-full rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] px-3 py-2 text-sm resize-none focus:outline-none"
                    />
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? "লেজার-নিরপেক্ষ এন্ট্রি, স্বয়ংক্রিয় DT রেফারেন্স নম্বর তৈরি হবে।"
                            : "Ledger-independent entry with auto-generated DT reference number."}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate("/daily-transactions")}
                            className="h-10 px-4 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold"
                        >
                            {t("cancel", "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="h-10 px-5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Save size={15} />
                            {isSubmitting
                                ? t("processing", "Processing...")
                                : isEditMode
                                    ? t("update_entry", "Update Entry")
                                    : isIncome
                                        ? t("post_income", "Post Income")
                                        : t("post_expense", "Post Expense")}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default DailyTransactionForm;
