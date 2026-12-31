import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
    Calendar,
    FileText,
    User,
    ArrowLeft,
    Building2,
    Wallet,
    ArrowDownLeft,
    SlidersHorizontal,
    Save,
    ArrowRight,
    CheckCircle2,
} from "lucide-react";
import Select from "react-select";
import { toWords } from "number-to-words";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";
import BalanceBadge from "../BalanceBadge";
import { usePermissions } from "../permission/PermissionContext";

const PAYMENT_METHODS = [
    { key: "cash", dbValue: "cash", label: "Cash Payment", bn: "নগদ পেমেন্ট" },
    { key: "bank", dbValue: "bank", label: "Bank Payment", bn: "ব্যাংক পেমেন্ট" },
    { key: "mobile_bank", dbValue: "other", label: "Mobile Banking", bn: "মোবাইল ব্যাংকিং" },
    { key: "commission", dbValue: "discount", label: "Commission", bn: "কমিশন" },
    { key: "gift", dbValue: "gift", label: "Gift Purpose", bn: "উপহার" },
    { key: "damage", dbValue: "other", label: "Damage Purpose", bn: "ড্যামেজ" },
    { key: "other", dbValue: "other", label: "Other", bn: "অন্যান্য" },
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

const BANK_TRANSFER_METHODS = [
    { value: "Online Transfer", label: "Online Transfer", bn: "অনলাইন ট্রান্সফার" },
    { value: "Internet Banking (App / Portal)", label: "Internet Banking (App / Portal)", bn: "ইন্টারনেট ব্যাংকিং (অ্যাপ / পোর্টাল)" },
    { value: "BEFTN", label: "BEFTN (Electronic Fund Transfer)", bn: "বিইএফটিএন (BEFTN)" },
    { value: "RTGS", label: "RTGS (Real-Time Gross Settlement)", bn: "আরটিজিএস (RTGS)" },
    { value: "NPSB", label: "NPSB (Instant Interbank Transfer)", bn: "এনপিএসবি (NPSB)" },
    { value: "ATM Card", label: "ATM Card", bn: "এটিএম কার্ড (ATM)" },
    { value: "Debit / Credit Card (POS)", label: "Debit / Credit Card (POS)", bn: "ডেবিট / ক্রেডিট কার্ড (POS)" },
    { value: "Cheque", label: "Cheque", bn: "চেক" },
    { value: "Pay Order / DD", label: "Pay Order / Demand Draft (DD)", bn: "পে-অর্ডার / ডিমান্ড ড্রাফট (DD)" },
    { value: "Cash Deposit (Branch / Counter)", label: "Cash Deposit (Branch / Counter)", bn: "ক্যাশ ডিপোজিট (ব্রাঞ্চ / কাউন্টার)" },
    { value: "CRM / CDM Machine", label: "CRM / CDM (Cash Deposit Machine)", bn: "সিআরএম / সিডিএম মেশিন" },
    { value: "Agent Banking", label: "Agent Banking", bn: "এজেন্ট ব্যাংকিং" },
    { value: "Sub-Branch / Booth Transfer", label: "Sub-Branch / Booth Transfer", bn: "উপ-শাখা / বুথ ট্রান্সফার" },
    { value: "Bangla QR Payment", label: "QR Code Payment (Bangla QR)", bn: "কিউআর কোড পেমেন্ট (বাংলা QR)" },
    { value: "SWIFT / Wire Transfer", label: "SWIFT / International Wire Transfer", bn: "সুইফট / আন্তর্জাতিক ওয়্যার ট্রান্সফার" },
    { value: "Standing Instruction / Auto Debit", label: "Standing Instruction / Auto Debit", bn: "অটো ডেবিট / স্ট্যান্ডিং ইনস্ট্রাকশন" },
    { value: "Other", label: "Other", bn: "অন্যান্য" },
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

const CustomerCollection = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const canViewEmployees = hasPermission("employees.view");
    const isBn = lang === "bn";

    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [customers, setCustomers] = useState([]);
    const [depots, setDepots] = useState([]);
    const [depotEmployees, setDepotEmployees] = useState([]);
    const [depotUsers, setDepotUsers] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [uiMethod, setUiMethod] = useState("cash");
    const [selectedEmployee, setSelectedEmployee] = useState("");
    const [collectedByEmployeeId, setCollectedByEmployeeId] = useState("");
    const [selectedBank, setSelectedBank] = useState("");
    const [selectedTransferMethod, setSelectedTransferMethod] = useState("");
    const [selectedMobileBank, setSelectedMobileBank] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [presentBalance, setPresentBalance] = useState(null);
    const [isBalanceLoading, setIsBalanceLoading] = useState(false);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "color-mix(in srgb, var(--primary) 55%, transparent)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.875rem",
            minHeight: "40px",
            boxShadow: state.isFocused ? "var(--neu-inset-sm), 0 0 0 3px color-mix(in srgb, var(--primary) 18%, transparent)" : "var(--neu-inset-sm)",
            "&:hover": { borderColor: "color-mix(in srgb, var(--primary) 45%, transparent)" },
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            border: "1px solid var(--neu-bevel, var(--border))",
            borderRadius: "14px",
            padding: "4px",
            boxShadow: "var(--neu-shadow-lg)",
            overflow: "hidden",
        }),
        menuPortal: (base) => ({
            ...base,
            zIndex: 9999,
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.85rem",
            borderRadius: "9px",
            margin: "2px 0",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "color-mix(in srgb, var(--primary) 12%, var(--neu-surface, var(--bg-card)))"
                    : "transparent",
            color: state.isSelected ? "#ffffff" : state.isFocused ? "var(--primary)" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const [formData, setFormData] = useState({
        depot_id: "",
        customer_id: "",
        transaction_type: "payment",
        payment_date: new Date().toISOString().split("T")[0],
        payment_method: "cash",
        amount: "",
        note: "",
    });

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const [custRes, depotRes] = await Promise.all([
                    axios.get("/api/customer-list", config),
                    userRole === "super-admin"
                        ? axios.get("/api/depot-list", config)
                        : Promise.resolve({ data: [] }),
                ]);

                setCustomers(custRes.data || []);
                if (userRole === "super-admin") setDepots(depotRes.data || []);

                try {
                    const userRes = await axios.get("/api/user-list", config);
                    const allUsers = userRes.data?.data || userRes.data || [];
                    setDepotUsers(Array.isArray(allUsers) ? allUsers : []);
                } catch (_) {
                    setDepotUsers([]);
                }

                if (canViewEmployees) {
                    try {
                        const empRes = await axios.get("/api/employee-list", config);
                        const allEmployees = empRes.data?.data || empRes.data || [];
                        setDepotEmployees(Array.isArray(allEmployees) ? allEmployees : []);
                    } catch (_) {
                        setDepotEmployees([]);
                    }
                } else {
                    setDepotEmployees([]);
                }

                if (isEditMode) {
                    const editRes = await axios.get(
                        `/api/customer-collection-details/${id}`,
                        config
                    );
                    const data = editRes.data;
                    const dbMethod = data.payment_method || "cash";
                    setCollectedByEmployeeId(data.collected_by_employee_id ? String(data.collected_by_employee_id) : "");
                    let parsedNote = data.note || "";
                    let nextUiMethod = "cash";

                    if (dbMethod === "cash") {
                        nextUiMethod = "cash";
                        const cashMatch = parsedNote.match(/^\[Cash By:\s*([^\]]+)\]\s*/i);
                        if (cashMatch) {
                            setSelectedEmployee(cashMatch[1].trim());
                            parsedNote = parsedNote.slice(cashMatch[0].length);
                        }
                    } else if (dbMethod === "bank") {
                        nextUiMethod = "bank";
                        const bankMatch = parsedNote.match(/^\[Bank:\s*([^|\]]+?)(?:\s*\|\s*Transfer:\s*([^\]]+))?\]\s*/i);
                        const transferOnlyMatch = !bankMatch && parsedNote.match(/^\[Transfer:\s*([^\]]+)\]\s*/i);
                        if (bankMatch) {
                            setSelectedBank(bankMatch[1].trim());
                            if (bankMatch[2]) setSelectedTransferMethod(bankMatch[2].trim());
                            parsedNote = parsedNote.slice(bankMatch[0].length);
                        } else if (transferOnlyMatch) {
                            setSelectedTransferMethod(transferOnlyMatch[1].trim());
                            parsedNote = parsedNote.slice(transferOnlyMatch[0].length);
                        }
                    } else if (dbMethod === "discount") {
                        nextUiMethod = "commission";
                    } else if (dbMethod === "gift") {
                        nextUiMethod = "gift";
                    } else if (dbMethod === "other") {
                        const mfsMatch = parsedNote.match(/^\[Mobile Bank(?::\s*([^\]]+))?\]\s*/i);
                        const dmgMatch = parsedNote.match(/^\[Purpose:\s*Damage\]\s*/i);
                        if (mfsMatch) {
                            nextUiMethod = "mobile_bank";
                            if (mfsMatch[1]) setSelectedMobileBank(mfsMatch[1].trim());
                            parsedNote = parsedNote.slice(mfsMatch[0].length);
                        } else if (dmgMatch) {
                            nextUiMethod = "damage";
                            parsedNote = parsedNote.slice(dmgMatch[0].length);
                        } else {
                            nextUiMethod = "other";
                        }
                    } else {
                        nextUiMethod = "other";
                    }

                    setUiMethod(nextUiMethod);
                    setFormData({
                        depot_id: data.depot_id,
                        customer_id: data.customer_id,
                        transaction_type: data.transaction_type || "payment",
                        payment_date: data.payment_date,
                        payment_method: dbMethod,
                        amount:
                            data.amount !== undefined && data.amount !== null
                                ? data.amount.toString()
                                : "",
                        note: parsedNote,
                    });
                    setSelectedDepot(data.depot_id);
                    fetchPresentBalance(data.customer_id);
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, userRole, isEditMode, canViewEmployees]);

    const fetchPresentBalance = async (customerId) => {
        setIsBalanceLoading(true);
        try {
            const response = await axios.get("/api/customer-balance", {
                params: { customer_id: customerId },
                ...getAuthConfig(),
            });
            setPresentBalance(Number(response.data?.balance ?? 0));
        } catch (_) {
            setPresentBalance(0);
        } finally {
            setIsBalanceLoading(false);
        }
    };

    const depotOptions = depots.map((d) => ({ value: d.id, label: d.name }));

    const filteredCustomerOptions = customers
        .filter((c) => !selectedDepot || c.depot_id === parseInt(selectedDepot, 10))
        .map((c) => ({
            value: c.id,
            label: `${c.organization_name} (${c.owner_name}) | ${c.address}`,
            depot_id: c.depot_id,
            orgName: c.organization_name,
        }));

    const activeDepotId =
        userRole === "super-admin"
            ? formData.depot_id || selectedDepot
            : userDepotId;

    const seenNames = new Set();
    const cashReceivedByOptions = [];

    depotUsers
        .filter((u) => !activeDepotId || String(u.depot_id) === String(activeDepotId))
        .forEach((u) => {
            const key = (u.name || "").trim().toLowerCase();
            if (key && !seenNames.has(key)) {
                seenNames.add(key);
                cashReceivedByOptions.push({
                    value: u.name,
                    label: u.name,
                });
            }
        });

    depotEmployees
        .filter(
            (emp) =>
                (!activeDepotId || String(emp.depot_id) === String(activeDepotId)) &&
                (!emp.status || String(emp.status).toLowerCase() === "active")
        )
        .forEach((emp) => {
            const key = (emp.name || "").trim().toLowerCase();
            if (key && !seenNames.has(key)) {
                seenNames.add(key);
                cashReceivedByOptions.push({
                    value: emp.name,
                    label: emp.designation ? `${emp.name} (${emp.designation})` : emp.name,
                });
            }
        });

    const bankOptions = BANGLADESH_BANKS.map((bank) => ({
        value: bank,
        label: isBn ? BANK_BN[bank] || bank : bank,
    }));

    const transferMethodOptions = BANK_TRANSFER_METHODS.map((item) => ({
        value: item.value,
        label: isBn ? item.bn : item.label,
    }));

    const mobileBankOptions = MOBILE_BANKS.map((bank) => ({
        value: bank,
        label: isBn ? MOBILE_BANK_BN[bank] || bank : bank,
    }));

    const selectedCustomerObj =
        filteredCustomerOptions.find((c) => c.value === formData.customer_id) || null;

    const handleCustomerChange = (selectedOption) => {
        if (selectedOption) {
            setFormData((prev) => ({
                ...prev,
                customer_id: selectedOption.value,
                depot_id: selectedOption.depot_id,
            }));
            fetchPresentBalance(selectedOption.value);
        } else {
            setFormData((prev) => ({ ...prev, customer_id: "", depot_id: "" }));
            setSelectedEmployee("");
            setPresentBalance(null);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "amount") {
            let cleaned = value.replace(/[^0-9.]/g, "");
            const firstDotIndex = cleaned.indexOf(".");
            if (firstDotIndex !== -1) {
                cleaned =
                    cleaned.slice(0, firstDotIndex + 1) +
                    cleaned.slice(firstDotIndex + 1).replace(/\./g, "");
            }
            if (cleaned.includes(".")) {
                const parts = cleaned.split(".");
                if (parts[1] && parts[1].length > 2) {
                    cleaned = `${parts[0]}.${parts[1].slice(0, 2)}`;
                }
            }
            setFormData((prev) => ({ ...prev, [name]: cleaned }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    const formatCurrency = (num) => {
        if (num === "" || num === null || num === undefined) return "";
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
            let words = toWords(integerPart).replace(/-/g, " ");
            words = words.charAt(0).toUpperCase() + words.slice(1);
            if (decimalPart > 0) words += ` point ${toWords(decimalPart)}`;
            return `${words} Taka Only`;
        } catch (_) {
            return "";
        }
    };

    const handleUiMethodSelect = (methodKey) => {
        const methodObj = PAYMENT_METHODS.find((m) => m.key === methodKey);
        setUiMethod(methodKey);
        setFormData((prev) => ({
            ...prev,
            payment_method: methodObj ? methodObj.dbValue : "other",
        }));
        if (methodKey !== "cash") setSelectedEmployee("");
        if (methodKey !== "bank") {
            setSelectedBank("");
            setSelectedTransferMethod("");
        }
        if (methodKey !== "mobile_bank") setSelectedMobileBank("");
    };

    const handleToggleType = (type) => {
        setUiMethod(type === "payment" ? "cash" : "other");
        setSelectedEmployee("");
        setSelectedBank("");
        setSelectedTransferMethod("");
        setSelectedMobileBank("");
        setFormData((prev) => ({
            ...prev,
            transaction_type: type,
            payment_method: type === "payment" ? "cash" : "other",
            amount: isEditMode ? prev.amount : "",
        }));
    };

    const enteredAmount = parseFloat(formData.amount) || 0;
    const isPayment = formData.transaction_type === "payment";
    const projectedBalance =
        presentBalance === null
            ? null
            : isPayment
                ? presentBalance + enteredAmount
                : presentBalance - enteredAmount;

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.customer_id) {
            return SweetAlert.error(
                isBn ? "কাস্টমার নির্ধারণ করুন" : "Select Customer",
                isBn ? "অনুগ্রহ করে প্রথমে একজন কাস্টমার নির্ধারণ করুন।" : "Please select a customer first."
            );
        }
        if (!enteredAmount || enteredAmount <= 0) {
            return SweetAlert.error(
                isBn ? "সঠিক পরিমাণ লিখুন" : "Invalid Amount",
                isBn ? "অনুগ্রহ করে শূন্যের বেশি সঠিক পরিমাণ লিখুন।" : "Please enter a valid positive amount."
            );
        }

        const activeMethodObj = PAYMENT_METHODS.find((m) => m.key === uiMethod);
        const methodDisplay = isPayment
            ? activeMethodObj
                ? isBn
                    ? activeMethodObj.bn
                    : activeMethodObj.label
                : ""
            : isBn
                ? "সমন্বয়"
                : "Adjustment";

        const result = await SweetAlert.confirm(
            isEditMode
                ? isBn
                    ? "এন্ট্রি আপডেট করবেন?"
                    : "Update Entry?"
                : isBn
                    ? "পোস্টিং নিশ্চিত করবেন?"
                    : "Confirm Posting?",
            isBn
                ? `${isPayment ? "কালেকশন" : "সমন্বয়"} (${methodDisplay}) ৳${formatCurrency(enteredAmount)} নিশ্চিত করছেন`
                : `Confirming a ${isPayment ? "Collection" : "Adjustment"} (${methodDisplay}) of ৳${formatCurrency(enteredAmount)}`
        );
        if (!result.isConfirmed) return;

        setIsSubmitting(true);

        const rawNote = (formData.note || "").trim();
        let metaTag = "";
        if (isPayment) {
            if (uiMethod === "cash" && selectedEmployee) {
                metaTag = `[Cash By: ${selectedEmployee}]`;
            } else if (uiMethod === "bank") {
                if (selectedBank && selectedTransferMethod) {
                    metaTag = `[Bank: ${selectedBank} | Transfer: ${selectedTransferMethod}]`;
                } else if (selectedBank) {
                    metaTag = `[Bank: ${selectedBank}]`;
                } else if (selectedTransferMethod) {
                    metaTag = `[Transfer: ${selectedTransferMethod}]`;
                }
            } else if (uiMethod === "mobile_bank") {
                metaTag = selectedMobileBank
                    ? `[Mobile Bank: ${selectedMobileBank}]`
                    : "[Mobile Bank]";
            } else if (uiMethod === "damage") {
                metaTag = "[Purpose: Damage]";
            }
        }
        const finalNote = metaTag ? (rawNote ? `${metaTag} ${rawNote}` : metaTag) : rawNote;

        const finalDepotId = userRole === "super-admin" ? formData.depot_id : userDepotId;
        const collectionMethodMap = {
            cash: "cash",
            mobile_bank: "mobile_bank",
            bank: "corporate_bank",
        };
        const payload = {
            ...formData,
            depot_id: finalDepotId,
            payment_method: isPayment ? (activeMethodObj?.dbValue || "cash") : "other",
            collected_by_employee_id: isPayment && collectedByEmployeeId ? Number(collectedByEmployeeId) : null,
            collection_method: isPayment ? (collectionMethodMap[uiMethod] || null) : null,
            amount: enteredAmount,
            note: finalNote,
        };

        const endpoint = isEditMode
            ? isPayment
                ? `/api/customer-collection-update/${id}`
                : `/api/customer-adjustment-update/${id}`
            : isPayment
                ? "/api/customer-ledger-collection"
                : "/api/customer-ledger-adjustment";

        try {
            const response = await axios.post(endpoint, payload, getAuthConfig());
            if (response.status === 201 || response.data.status === "success") {
                SweetAlert.toast(
                    response.data.message || (isBn ? "সফলভাবে সংরক্ষিত হয়েছে।" : "Saved successfully."),
                    "success"
                );
                if (isEditMode) {
                    navigate(-1);
                } else {
                    const custId = formData.customer_id;
                    setFormData((prev) => ({ ...prev, amount: "", note: "" }));
                    setSelectedEmployee("");
                    setSelectedBank("");
                    setSelectedTransferMethod("");
                    setSelectedMobileBank("");
                    fetchPresentBalance(custId);
                }
            }
        } catch (error) {
            SweetAlert.error(
                isBn ? "ব্যর্থ হয়েছে" : "Failed",
                error.response?.data?.message || (isBn ? "একটি ত্রুটি ঘটেছে।" : "Error occurred.")
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const money = (v) =>
        `৳${Math.abs(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;

    return (
        <div className="neu-customer-collection p-3 sm:p-4 lg:p-5 w-full space-y-2.5">
            {/* Voucher Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-2.5">
                    <span className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Wallet size={19} />
                    </span>
                    <div>
                        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                            {isEditMode ? t("edit_customer_voucher", "Edit Customer Voucher") : t("customer_collection_voucher", "Customer Collection Voucher")}
                        </h1>
                        <p className="text-xs text-[var(--text-secondary)]">
                            {t("customer_voucher_sub", "Record received payment or ledger adjustment against a customer account.")}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/customer-list")}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0"
                >
                    <ArrowLeft size={14} /> {isBn ? "কাস্টমার তালিকা" : "Customer List"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden">
                {/* VOUCHER TYPE BAR */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)]">
                        {isBn ? "১. কাস্টমার অ্যাকাউন্টের বিবরণ" : "1. Party Account Details"}
                    </span>
                    <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                        <button
                            type="button"
                            disabled={isEditMode}
                            onClick={() => handleToggleType("payment")}
                            className="neu-tab-btn px-3.5 py-1.5 min-h-[36px] sm:min-h-[32px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            style={
                                isPayment
                                    ? {
                                        background: "linear-gradient(145deg, color-mix(in srgb, var(--success) 88%, #ffffff), var(--success))",
                                        color: "#ffffff",
                                        borderColor: "color-mix(in srgb, var(--success) 45%, transparent)",
                                        boxShadow: "2.5px 3px 8px color-mix(in srgb, var(--success) 42%, var(--neu-dark)), -1.5px -1.5px 4px var(--neu-light)",
                                    }
                                    : {
                                        background: "transparent",
                                        color: "var(--text-secondary)",
                                    }
                            }
                        >
                            <ArrowDownLeft size={14} /> {t("collection_tab", "Collection")}
                        </button>
                        <button
                            type="button"
                            disabled={isEditMode}
                            onClick={() => handleToggleType("adjustment")}
                            className="neu-tab-btn px-3.5 py-1.5 min-h-[36px] sm:min-h-[32px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            style={
                                !isPayment
                                    ? {
                                        background: "linear-gradient(145deg, color-mix(in srgb, var(--danger) 88%, #ffffff), var(--danger))",
                                        color: "#ffffff",
                                        borderColor: "color-mix(in srgb, var(--danger) 45%, transparent)",
                                        boxShadow: "2.5px 3px 8px color-mix(in srgb, var(--danger) 42%, var(--neu-dark)), -1.5px -1.5px 4px var(--neu-light)",
                                    }
                                    : {
                                        background: "transparent",
                                        color: "var(--text-secondary)",
                                    }
                            }
                        >
                            <SlidersHorizontal size={14} /> {t("adjustment_tab", "Adjustment")}
                        </button>
                    </div>
                </div>

                {/* SECTION 1: PARTY & LIVE PROJECTION */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
                        {userRole === "super-admin" && (
                            <div className="lg:col-span-2">
                                <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                    <Building2 size={13} className="text-[var(--primary)]" /> {isBn ? "ডিপো" : "Depot"}
                                </label>
                                <Select
                                    options={depotOptions}
                                    value={depotOptions.find((opt) => opt.value === parseInt(selectedDepot, 10)) || null}
                                    onChange={(selected) => {
                                        setSelectedDepot(selected ? selected.value : "");
                                        setFormData((prev) => ({ ...prev, customer_id: "", depot_id: "" }));
                                        setPresentBalance(null);
                                    }}
                                    isClearable
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                    placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Select depot..."}
                                    classNamePrefix="react-select"
                                    styles={customSelectStyles}
                                />
                            </div>
                        )}

                        <div className={userRole === "super-admin" ? "lg:col-span-4" : "lg:col-span-5"}>
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <User size={13} className="text-[var(--primary)]" /> {t("customer_account", "Customer Account")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={filteredCustomerOptions}
                                value={selectedCustomerObj}
                                onChange={handleCustomerChange}
                                isLoading={isLoading}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                                placeholder={isBn ? "প্রতিষ্ঠান বা মালিকের নাম লিখুন..." : "Search organization or owner name..."}
                                isClearable
                                classNamePrefix="react-select"
                                styles={customSelectStyles}
                            />
                        </div>

                        <div className={userRole === "super-admin" ? "lg:col-span-2" : "lg:col-span-3"}>
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <Calendar size={13} className="text-[var(--primary)]" /> {t("voucher_date", "Voucher Date")}
                            </label>
                            <input
                                type="date"
                                name="payment_date"
                                value={formData.payment_date}
                                onChange={handleChange}
                                required
                                className="w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition"
                            />
                        </div>

                        <div className="lg:col-span-4">
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center justify-between mb-1.5">
                                <span>{t("live_balance_projection", "Live Balance Projection")}</span>
                                {isBalanceLoading && (
                                    <span className="text-[11px] text-[var(--text-muted)]">
                                        {isBn ? "যাচাই হচ্ছে..." : "Checking..."}
                                    </span>
                                )}
                            </label>
                            <div className="neu-well-inline p-3 rounded-2xl border border-[var(--neu-bevel)] space-y-1.5 text-xs lg:text-[13px] tabular-nums">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[var(--text-muted)] font-medium">{isBn ? "বর্তমান" : "Current"}</span>
                                    <BalanceBadge
                                        entity="customer"
                                        value={presentBalance === null ? 0 : -presentBalance}
                                        isBn={isBn}
                                        showAmount
                                        compact
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[var(--text-muted)] font-medium">
                                        {isPayment ? (isBn ? "কালেকশন বাদ" : "Less Collection") : (isBn ? "বাকি সমন্বয়" : "Plus Due Adj.")}
                                    </span>
                                    <span className="font-bold whitespace-nowrap" style={{ color: isPayment ? "var(--success)" : "var(--danger)" }}>
                                        {isPayment ? "-" : "+"}{money(enteredAmount)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)] font-bold">
                                    <span className="text-[var(--text-primary)]">{isBn ? "সর্বশেষ" : "Closing"}</span>
                                    <BalanceBadge
                                        entity="customer"
                                        value={projectedBalance === null ? 0 : -projectedBalance}
                                        isBn={isBn}
                                        showAmount
                                        compact
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION 2: PAYMENT & CALCULATION */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] mb-3">
                        {isBn
                            ? `২. ${isPayment ? "পেমেন্টের বিবরণ" : "সমন্বয়ের বিবরণ"}`
                            : `2. ${isPayment ? "Payment Details" : "Adjustment Details"}`}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-start">
                        <div className="lg:col-span-4">
                            <div className="flex items-center justify-between mb-1.5">
                                <label htmlFor="voucher-amount" className="text-xs font-medium text-[var(--text-secondary)]">
                                    {t("amount_bdt", "Amount (BDT)")} <span style={{ color: "var(--danger)" }}>*</span>
                                </label>
                                {presentBalance !== null && presentBalance < 0 && isPayment && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                amount: Math.abs(presentBalance).toFixed(2),
                                            }))
                                        }
                                        className="text-[11px] font-semibold text-[var(--primary)] hover:underline"
                                    >
                                        {isBn ? "সম্পূর্ণ বাকি বসান" : "Fill Full Due"}
                                    </button>
                                )}
                            </div>
                            <div className="relative flex items-center">
                                <span className="absolute left-3.5 text-lg font-bold text-[var(--text-muted)]">৳</span>
                                <input
                                    id="voucher-amount"
                                    name="amount"
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0.00"
                                    value={formatCurrency(formData.amount)}
                                    onChange={handleChange}
                                    required
                                    className="w-full h-10 pl-9 pr-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-xl font-bold tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition"
                                />
                            </div>
                            {enteredAmount > 0 && (
                                <p className="text-[11px] font-medium text-[var(--primary)] mt-1">
                                    {numberToWords(formData.amount)}
                                </p>
                            )}
                        </div>

                        <div className="lg:col-span-8">
                            {isPayment ? (
                                <div
                                    className={`grid grid-cols-1 gap-2 ${
                                        uiMethod === "bank"
                                            ? "sm:grid-cols-3"
                                            : uiMethod === "cash" || uiMethod === "mobile_bank"
                                                ? "sm:grid-cols-2"
                                                : "sm:grid-cols-2"
                                    }`}
                                >
                                    <div>
                                        <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                            {t("payment_method", "Payment Method")}
                                        </label>
                                        <Select
                                            options={PAYMENT_METHODS.map((m) => ({
                                                value: m.key,
                                                label: isBn ? m.bn : m.label,
                                            }))}
                                            value={
                                                PAYMENT_METHODS.filter((m) => m.key === uiMethod).map((m) => ({
                                                    value: m.key,
                                                    label: isBn ? m.bn : m.label,
                                                }))[0] || null
                                            }
                                            onChange={(opt) => handleUiMethodSelect(opt ? opt.value : "cash")}
                                            menuPortalTarget={document.body}
                                            menuPosition="fixed"
                                            placeholder={isBn ? "পেমেন্ট পদ্ধতি নির্ধারণ করুন..." : "Select payment method..."}
                                            classNamePrefix="react-select"
                                            styles={customSelectStyles}
                                        />
                                    </div>

                                    {uiMethod === "cash" && (canViewEmployees || cashReceivedByOptions.length > 0) && (
                                        <div>
                                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                                {isBn ? "ক্যাশ গ্রহণকারী" : "Cash Received By"}
                                            </label>
                                            <Select
                                                options={cashReceivedByOptions}
                                                value={
                                                    selectedEmployee
                                                        ? cashReceivedByOptions.find((opt) => opt.value === selectedEmployee) || {
                                                              value: selectedEmployee,
                                                              label: selectedEmployee,
                                                          }
                                                        : null
                                                }
                                                onChange={(opt) => setSelectedEmployee(opt ? opt.value : "")}
                                                isClearable
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                                placeholder={
                                                    isBn
                                                        ? "ইউজার বা কর্মচারী নির্ধারণ করুন..."
                                                        : "Select user or employee..."
                                                }
                                                classNamePrefix="react-select"
                                                styles={customSelectStyles}
                                            />
                                        </div>
                                    )}

                                    {(uiMethod === "cash" || uiMethod === "mobile_bank" || uiMethod === "bank") && depotEmployees.length > 0 && (
                                        <div>
                                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                                {isBn ? "কালেকশনকারী কর্মচারী (কমিশন ট্র্যাকিং)" : "Collected By (Employee)"}
                                            </label>
                                            <Select
                                                options={depotEmployees.map((emp) => ({
                                                    value: String(emp.id),
                                                    label: `${emp.name}${emp.designation ? ` (${emp.designation})` : ""}`,
                                                }))}
                                                value={
                                                    collectedByEmployeeId
                                                        ? depotEmployees
                                                              .map((emp) => ({
                                                                  value: String(emp.id),
                                                                  label: `${emp.name}${emp.designation ? ` (${emp.designation})` : ""}`,
                                                              }))
                                                              .find((opt) => opt.value === String(collectedByEmployeeId)) || null
                                                        : null
                                                }
                                                onChange={(opt) => setCollectedByEmployeeId(opt ? opt.value : "")}
                                                isClearable
                                                isSearchable
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                                placeholder={isBn ? "কর্মচারী নির্ধারণ করুন (ঐচ্ছিক)..." : "Select employee (optional)..."}
                                                classNamePrefix="react-select"
                                                styles={customSelectStyles}
                                            />
                                        </div>
                                    )}

                                    {uiMethod === "bank" && (
                                        <>
                                            <div>
                                                <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                                    {isBn ? "ব্যাংক নির্ধারণ করুন" : "Select Bank"}
                                                </label>
                                                <Select
                                                    options={bankOptions}
                                                    value={
                                                        selectedBank
                                                            ? bankOptions.find((opt) => opt.value === selectedBank) || {
                                                                  value: selectedBank,
                                                                  label: selectedBank,
                                                              }
                                                            : null
                                                    }
                                                    onChange={(opt) => setSelectedBank(opt ? opt.value : "")}
                                                    isClearable
                                                    menuPortalTarget={document.body}
                                                    menuPosition="fixed"
                                                    placeholder={
                                                        isBn
                                                            ? "ব্যাংক নির্ধারণ করুন..."
                                                            : "Select bank..."
                                                    }
                                                    classNamePrefix="react-select"
                                                    styles={customSelectStyles}
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                                    {isBn ? "ট্রান্সফার পদ্ধতি" : "Transfer Method"}
                                                </label>
                                                <Select
                                                    options={transferMethodOptions}
                                                    value={
                                                        selectedTransferMethod
                                                            ? transferMethodOptions.find((opt) => opt.value === selectedTransferMethod) || {
                                                                  value: selectedTransferMethod,
                                                                  label: selectedTransferMethod,
                                                              }
                                                            : null
                                                    }
                                                    onChange={(opt) => setSelectedTransferMethod(opt ? opt.value : "")}
                                                    isClearable
                                                    menuPortalTarget={document.body}
                                                    menuPosition="fixed"
                                                    placeholder={
                                                        isBn
                                                            ? "পদ্ধতি নির্ধারণ করুন..."
                                                            : "Select method..."
                                                    }
                                                    classNamePrefix="react-select"
                                                    styles={customSelectStyles}
                                                />
                                            </div>
                                        </>
                                    )}

                                    {uiMethod === "mobile_bank" && (
                                        <div>
                                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                                {isBn ? "মোবাইল ব্যাংকিং নির্ধারণ করুন" : "Select Mobile Bank"}
                                            </label>
                                            <Select
                                                options={mobileBankOptions}
                                                value={
                                                    selectedMobileBank
                                                        ? mobileBankOptions.find((opt) => opt.value === selectedMobileBank) || {
                                                              value: selectedMobileBank,
                                                              label: selectedMobileBank,
                                                          }
                                                        : null
                                                }
                                                onChange={(opt) => setSelectedMobileBank(opt ? opt.value : "")}
                                                isClearable
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                                placeholder={
                                                    isBn
                                                        ? "মোবাইল ব্যাংক নির্ধারণ করুন..."
                                                        : "Select mobile bank..."
                                                }
                                                classNamePrefix="react-select"
                                                styles={customSelectStyles}
                                            />
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div>
                                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                        {t("payment_method", "Payment Method")}
                                    </label>
                                    <div className="h-10 px-3 rounded border border-[var(--border)] bg-[var(--bg-subtle)] flex items-center text-xs text-[var(--text-secondary)]">
                                        {isBn ? "ম্যানুয়াল সংশোধন (অন্যান্য)" : "Manual Correction (Other)"}
                                    </div>
                                </div>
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
                        placeholder={isBn ? "ঐচ্ছিক রসিদ নম্বর, চেকের তথ্য বা পেমেন্ট নোট..." : "Optional receipt number, cheque details, or payment note..."}
                        className="w-full rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] px-3 py-2.5 text-sm resize-none focus:outline-none focus:border-[var(--primary)] transition"
                    />
                </div>

                {/* FOOTER */}
                <div className="px-3.5 sm:px-4 py-2.5 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? "সরাসরি কাস্টমার লেজারে পোস্ট হবে "
                            : "Posts directly to Customer Ledger "}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="h-10 px-4 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                        >
                            {t("cancel", isBn ? "বাতিল" : "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="h-10 px-5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                        >
                            <Save size={15} />
                            {isSubmitting
                                ? t("processing", "Posting...")
                                : isEditMode
                                    ? t("update_voucher", "Update Voucher")
                                    : isPayment
                                        ? t("post_collection", "Post Collection")
                                        : t("post_adjustment", "Post Adjustment")}
                        </button>
                    </div>
                </div>
            </form>
            <style>{`
                @media (min-width: 1024px) {
                    .neu-customer-collection h1 {
                        font-size: 1.45rem !important;
                    }
                    .neu-customer-collection p {
                        font-size: 0.875rem !important;
                    }
                    .neu-customer-collection label {
                        font-size: 0.86rem !important;
                    }
                    .neu-customer-collection .text-\\[11px\\] {
                        font-size: 0.8rem !important;
                    }
                    .neu-customer-collection .text-xs {
                        font-size: 0.85rem !important;
                    }
                    .neu-customer-collection .text-sm {
                        font-size: 0.96rem !important;
                    }
                    .neu-customer-collection input,
                    .neu-customer-collection select,
                    .neu-customer-collection textarea,
                    .neu-customer-collection .form-control {
                        font-size: 0.94rem !important;
                    }
                    .neu-customer-collection button {
                        font-size: 0.86rem !important;
                    }
                    .neu-customer-collection .react-select__control {
                        font-size: 0.94rem !important;
                    }
                    .neu-customer-collection .tabular-nums {
                        font-size: 0.94rem;
                    }
                }
            `}</style>
        </div>
    );
};

export default CustomerCollection;
