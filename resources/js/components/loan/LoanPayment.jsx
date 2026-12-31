import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
    Calendar,
    FileText,
    ArrowLeft,
    Building2,
    Landmark,
    Save,
    CheckCircle2,
} from "lucide-react";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";
import BalanceBadge from "../BalanceBadge";

const PAYMENT_METHODS = [
    { key: "cash", dbValue: "Cash", label: "Cash Payment", bn: "নগদ পেমেন্ট" },
    { key: "bank", dbValue: "Bank Transfer", label: "Bank Payment", bn: "ব্যাংক পেমেন্ট" },
    { key: "mobile_bank", dbValue: "Others", label: "Mobile Banking", bn: "মোবাইল ব্যাংকিং" },
    { key: "commission", dbValue: "Others", label: "Commission", bn: "কমিশন" },
    { key: "gift", dbValue: "Others", label: "Gift Purpose", bn: "উপহার" },
    { key: "damage", dbValue: "Others", label: "Damage Purpose", bn: "ড্যামেজ" },
    { key: "other", dbValue: "Others", label: "Other", bn: "অন্যান্য" },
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

const LoanPayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const canViewEmployees = hasPermission("employees.view");
    const isBn = lang === "bn";
    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [loans, setLoans] = useState([]);
    const [depots, setDepots] = useState([]);
    const [depotEmployees, setDepotEmployees] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [uiMethod, setUiMethod] = useState("cash");
    const [selectedEmployee, setSelectedEmployee] = useState("");
    const [selectedBank, setSelectedBank] = useState("");
    const [selectedTransferMethod, setSelectedTransferMethod] = useState("");
    const [selectedMobileBank, setSelectedMobileBank] = useState("");
    const [loanBalance, setLoanBalance] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        loan_id: "",
        depot_id: "",
        amount: 0,
        principal_paid: "",
        interest_paid: "",
        paid_at: new Date().toISOString().split("T")[0],
        payment_method: "Cash",
        note: "",
    });

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
            boxShadow: state.isFocused ? "var(--neu-inset-sm), 0 0 0 3px color-mix(in srgb, var(--primary) 18%, transparent)" : "var(--neu-inset-sm)",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        menuPortal: (base) => ({
            ...base,
            zIndex: 9999,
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

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const [loanRes, depotRes] = await Promise.all([
                    axios.get("/api/loan-list", config),
                    userRole === "super-admin"
                        ? axios.get("/api/depot-list", config)
                        : Promise.resolve({ data: [] }),
                ]);

                setLoans(loanRes.data || []);
                if (userRole === "super-admin") setDepots(depotRes.data || []);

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
                    const editRes = await axios.get(`/api/loan-payment-details/${id}`, config);
                    const data = editRes.data;
                    const dbMethod = data.payment_method || "Cash";
                    let parsedNote = data.note || "";
                    let nextUiMethod = "cash";

                    if (dbMethod === "Cash") {
                        nextUiMethod = "cash";
                        const cashMatch = parsedNote.match(/^\[Cash By:\s*([^\]]+)\]\s*/i);
                        if (cashMatch) {
                            setSelectedEmployee(cashMatch[1].trim());
                            parsedNote = parsedNote.slice(cashMatch[0].length);
                        }
                    } else if (dbMethod === "Bank Transfer" || dbMethod === "Cheque") {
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
                        } else if (dbMethod === "Cheque") {
                            setSelectedTransferMethod("Cheque");
                        }
                    } else {
                        const mfsMatch = parsedNote.match(/^\[Mobile Bank(?::\s*([^\]]+))?\]\s*/i);
                        const commMatch = parsedNote.match(/^\[Purpose:\s*Commission\]\s*/i);
                        const giftMatch = parsedNote.match(/^\[Purpose:\s*Gift\]\s*/i);
                        const dmgMatch = parsedNote.match(/^\[Purpose:\s*Damage\]\s*/i);
                        if (mfsMatch) {
                            nextUiMethod = "mobile_bank";
                            if (mfsMatch[1]) setSelectedMobileBank(mfsMatch[1].trim());
                            parsedNote = parsedNote.slice(mfsMatch[0].length);
                        } else if (commMatch) {
                            nextUiMethod = "commission";
                            parsedNote = parsedNote.slice(commMatch[0].length);
                        } else if (giftMatch) {
                            nextUiMethod = "gift";
                            parsedNote = parsedNote.slice(giftMatch[0].length);
                        } else if (dmgMatch) {
                            nextUiMethod = "damage";
                            parsedNote = parsedNote.slice(dmgMatch[0].length);
                        } else {
                            nextUiMethod = "other";
                        }
                    }

                    setUiMethod(nextUiMethod);
                    setFormData({
                        loan_id: data.loan_id,
                        depot_id: data.depot_id,
                        amount: data.amount || 0,
                        principal_paid: data.principal_paid != null ? data.principal_paid.toString() : "",
                        interest_paid: data.interest_paid != null ? data.interest_paid.toString() : "",
                        paid_at: data.paid_at || new Date().toISOString().split("T")[0],
                        payment_method: dbMethod,
                        note: parsedNote,
                    });
                    setLoanBalance(parseFloat(data.loan?.current_balance_due || 0));
                    setSelectedDepot(data.depot_id);
                }
            } catch (error) {
                console.error("Fetch Error:", error);
                SweetAlert.error(
                    isBn ? "ত্রুটি" : "Error",
                    isBn ? "তথ্য লোড করতে ব্যর্থ হয়েছে।" : "Failed to load data"
                );
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, isEditMode, userRole, canViewEmployees, isBn]);

    useEffect(() => {
        const principal = parseFloat(formData.principal_paid) || 0;
        const interest = parseFloat(formData.interest_paid) || 0;
        setFormData((prev) => ({ ...prev, amount: principal + interest }));
    }, [formData.principal_paid, formData.interest_paid]);

    const handleDecimalChange = (value) => {
        let cleaned = value.replace(/[^0-9.]/g, "");
        const firstDotIndex = cleaned.indexOf(".");
        if (firstDotIndex !== -1) {
            cleaned =
                cleaned.slice(0, firstDotIndex + 1) +
                cleaned.slice(firstDotIndex + 1).replace(/\./g, "");
        }
        if (cleaned.includes(".")) {
            const parts = cleaned.split(".");
            if (parts[1] && parts[1].length > 2) cleaned = `${parts[0]}.${parts[1].slice(0, 2)}`;
        }
        return cleaned;
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "principal_paid" || name === "interest_paid") {
            setFormData((prev) => ({ ...prev, [name]: handleDecimalChange(value) }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    const handleUiMethodSelect = (methodKey) => {
        const methodObj = PAYMENT_METHODS.find((m) => m.key === methodKey);
        setUiMethod(methodKey);
        setFormData((prev) => ({
            ...prev,
            payment_method: methodObj ? methodObj.dbValue : "Others",
        }));
        if (methodKey !== "cash") setSelectedEmployee("");
        if (methodKey !== "bank") {
            setSelectedBank("");
            setSelectedTransferMethod("");
        }
        if (methodKey !== "mobile_bank") setSelectedMobileBank("");
    };

    const handleLoanChange = (selected) => {
        if (selected) {
            setFormData((prev) => ({
                ...prev,
                loan_id: selected.value,
                depot_id: selected.depot_id,
            }));
            setLoanBalance(parseFloat(selected.balance || 0));
        } else {
            setFormData((prev) => ({ ...prev, loan_id: "", depot_id: "" }));
            setSelectedEmployee("");
            setLoanBalance(0);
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

    const money = (v) =>
        `৳${Math.abs(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;

    const depotOptions = depots.map((d) => ({ value: d.id, label: d.name }));

    const filteredLoanOptions = loans
        .filter((l) => !selectedDepot || l.depot_id === parseInt(selectedDepot, 10))
        .map((l) => ({
            value: l.id,
            label: `${l.lender_name} (${l.lender_type})`,
            balance: l.current_balance_due,
            depot_id: l.depot_id,
        }));

    const activeDepotId =
        userRole === "super-admin"
            ? formData.depot_id || selectedDepot
            : userDepotId;

    const employeeOptions = depotEmployees
        .filter(
            (emp) =>
                (!activeDepotId || String(emp.depot_id) === String(activeDepotId)) &&
                (!emp.status || String(emp.status).toLowerCase() === "active")
        )
        .map((emp) => ({
            value: emp.name,
            label: emp.designation ? `${emp.name} (${emp.designation})` : emp.name,
        }));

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

    const selectedLoanObj =
        filteredLoanOptions.find((l) => l.value === parseInt(formData.loan_id, 10)) || null;

    const totalPayment = parseFloat(formData.amount) || 0;
    const projectedBalance = Math.max(0, loanBalance - totalPayment);

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.loan_id) {
            return SweetAlert.error(
                isBn ? "সতর্কবার্তা" : "Warning",
                isBn ? "অনুগ্রহ করে একটি লোন অ্যাকাউন্ট নির্ধারণ করুন।" : "Please select a loan"
            );
        }

        const principal = parseFloat(formData.principal_paid) || 0;
        const interest = parseFloat(formData.interest_paid) || 0;
        const total = principal + interest;

        if (total <= 0) {
            return SweetAlert.error(
                isBn ? "সঠিক পরিমাণ লিখুন" : "Invalid Amount",
                isBn ? "মোট পরিশোধ অবশ্যই শূন্যের বেশি হতে হবে।" : "Total payment must be greater than 0"
            );
        }

        const finalDepotId = userRole === "super-admin" ? selectedDepot : userDepotId;
        if (!finalDepotId) {
            return SweetAlert.error(
                isBn ? "ত্রুটি" : "Error",
                isBn ? "ডিপো আইডি শনাক্ত করা যায়নি।" : "Depot ID could not be identified"
            );
        }

        const activeMethodObj = PAYMENT_METHODS.find((m) => m.key === uiMethod);
        const methodDisplay = activeMethodObj ? (isBn ? activeMethodObj.bn : activeMethodObj.label) : "";

        const confirm = await SweetAlert.confirm(
            isEditMode
                ? isBn ? "পেমেন্ট আপডেট করবেন?" : "Update Payment"
                : isBn ? "পেমেন্ট নিশ্চিত করবেন?" : "Confirm Payment",
            isBn
                ? `${methodDisplay} মাধ্যমে মোট পরিমাণ: ৳${total.toLocaleString()}। নিশ্চিত করবেন?`
                : `Total amount (${methodDisplay}): ৳${total.toLocaleString()}. Proceed?`,
            isBn ? "হ্যাঁ, নিশ্চিত করুন" : "Yes, Confirm"
        );
        if (!confirm.isConfirmed) return;

        const rawNote = (formData.note || "").trim();
        let metaTag = "";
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
        } else if (uiMethod === "commission") {
            metaTag = "[Purpose: Commission]";
        } else if (uiMethod === "gift") {
            metaTag = "[Purpose: Gift]";
        } else if (uiMethod === "damage") {
            metaTag = "[Purpose: Damage]";
        }
        const finalNote = metaTag ? (rawNote ? `${metaTag} ${rawNote}` : metaTag) : rawNote;

        setIsSubmitting(true);
        try {
            const url = isEditMode ? `/api/loan-payment-update/${id}` : "/api/loan-payment-store";
            const { data } = await axios.post(
                url,
                {
                    ...formData,
                    depot_id: finalDepotId,
                    payment_method: activeMethodObj?.dbValue || "Cash",
                    principal_paid: principal,
                    interest_paid: interest,
                    amount: total,
                    note: finalNote,
                },
                getAuthConfig()
            );

            if (data.status === "success") {
                SweetAlert.toast(data.message || (isBn ? "সফলভাবে সংরক্ষিত হয়েছে।" : "Saved successfully."), "success");
                if (isEditMode) {
                    navigate(-1);
                } else {
                    setLoanBalance((prev) => Math.max(0, prev - total));
                    setFormData((prev) => ({
                        ...prev,
                        principal_paid: "",
                        interest_paid: "",
                        amount: 0,
                        note: "",
                    }));
                    setSelectedEmployee("");
                    setSelectedBank("");
                    setSelectedTransferMethod("");
                    setSelectedMobileBank("");
                }
            }
        } catch (error) {
            SweetAlert.error(
                isBn ? "ব্যর্থ হয়েছে" : "Failed",
                error.response?.data?.message || (isBn ? "সার্ভার ত্রুটি।" : "Server Error")
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="neu-loan-payment p-3 sm:p-4 lg:p-5 w-full space-y-2.5">
            {/* Voucher Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-2.5">
                    <span className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Landmark size={19} />
                    </span>
                    <div>
                        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                            {isEditMode ? t("edit_loan_payment_voucher", "Edit Loan Payment Voucher") : t("loan_payment_voucher", "Loan Payment Voucher")}
                        </h1>
                        <p className="text-xs text-[var(--text-secondary)]">
                            {t("loan_voucher_sub", "Record principal & interest installments against a bank or investor loan.")}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/loan-list")}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0"
                >
                    <ArrowLeft size={14} /> {isBn ? "লোন তালিকা" : "Loan List"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden">
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)]">
                        {isBn ? "১. লোন অ্যাকাউন্টের বিবরণ" : "1. Loan Account Details"}
                    </span>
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
                                        setSelectedDepot(selected?.value || "");
                                        setFormData((prev) => ({ ...prev, loan_id: "" }));
                                        setLoanBalance(0);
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
                                <Landmark size={13} className="text-[var(--primary)]" /> {isBn ? "লোন অ্যাকাউন্ট" : "Loan Account"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={filteredLoanOptions}
                                value={selectedLoanObj}
                                onChange={handleLoanChange}
                                isLoading={isLoading}
                                isClearable
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                                placeholder={isBn ? "লোন নির্ধারণ করুন..." : "Select loan..."}
                                classNamePrefix="react-select"
                                styles={customSelectStyles}
                            />
                        </div>

                        <div className={userRole === "super-admin" ? "lg:col-span-2" : "lg:col-span-3"}>
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <Calendar size={13} className="text-[var(--primary)]" /> {isBn ? "পরিশোধের তারিখ" : "Payment Date"}
                            </label>
                            <input
                                type="date"
                                name="paid_at"
                                value={formData.paid_at}
                                onChange={handleChange}
                                required
                                className="w-full h-[36px] px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                            />
                        </div>

                        <div className="lg:col-span-4">
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {t("live_balance_projection", "Live Balance Projection")}
                            </label>
                            <div className="neu-well-inline p-3 rounded-2xl border border-[var(--neu-bevel)] space-y-1.5 text-xs lg:text-[13px] tabular-nums">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[var(--text-muted)] font-medium">{isBn ? "বর্তমান ব্যালেন্স" : "Current Balance"}</span>
                                    <BalanceBadge
                                        entity="loan"
                                        value={-loanBalance}
                                        isBn={isBn}
                                        showAmount
                                        compact
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[var(--text-muted)] font-medium">{isBn ? "মোট পরিশোধ" : "Total Payment"}</span>
                                    <span className="font-bold text-[var(--primary)] whitespace-nowrap">+{money(totalPayment)}</span>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)] font-bold">
                                    <span className="text-[var(--text-primary)]">{isBn ? "পেমেন্টের পর ব্যালেন্স" : "Projected Balance"}</span>
                                    <BalanceBadge
                                        entity="loan"
                                        value={-projectedBalance}
                                        isBn={isBn}
                                        showAmount
                                        compact
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION 2: INSTALLMENT & SUPPORTING OPTIONS */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] mb-3">
                        {isBn ? "২. কিস্তি ও পেমেন্ট মাধ্যম" : "2. Installment & Payment Method"}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-start">
                        <div className="lg:col-span-2">
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {isBn ? "আসল পরিশোধ" : "Principal Paid"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                name="principal_paid"
                                type="text"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={formatCurrency(formData.principal_paid)}
                                onChange={handleChange}
                                required
                                className="w-full h-10 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-base font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {isBn ? "সুদ পরিশোধ" : "Interest Paid"}
                            </label>
                            <input
                                name="interest_paid"
                                type="text"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={formatCurrency(formData.interest_paid)}
                                onChange={handleChange}
                                className="w-full h-10 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-base font-semibold tabular-nums text-[var(--text-primary)] focus:outline-none"
                            />
                        </div>

                        <div className="lg:col-span-8">
                            <div
                                className={`grid grid-cols-1 gap-2 ${
                                    uiMethod === "bank" ? "sm:grid-cols-3" : "sm:grid-cols-2"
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

                                {uiMethod === "cash" && canViewEmployees && (
                                    <div>
                                        <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                            {isBn ? "ক্যাশ প্রদানকারী কর্মচারী" : "Cash Paid By (Employee)"}
                                        </label>
                                        <Select
                                            options={employeeOptions}
                                            value={
                                                selectedEmployee
                                                    ? employeeOptions.find((opt) => opt.value === selectedEmployee) || {
                                                          value: selectedEmployee,
                                                          label: selectedEmployee,
                                                      }
                                                    : null
                                            }
                                            onChange={(opt) => setSelectedEmployee(opt ? opt.value : "")}
                                            isClearable
                                            menuPortalTarget={document.body}
                                            menuPosition="fixed"
                                            placeholder={isBn ? "কর্মচারী নির্ধারণ করুন..." : "Select employee..."}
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
                                                placeholder={isBn ? "ব্যাংক নির্ধারণ করুন..." : "Select bank..."}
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
                                                placeholder={isBn ? "পদ্ধতি নির্ধারণ করুন..." : "Select method..."}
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
                                            placeholder={isBn ? "মোবাইল ব্যাংক নির্ধারণ করুন..." : "Select mobile bank..."}
                                            classNamePrefix="react-select"
                                            styles={customSelectStyles}
                                        />
                                    </div>
                                )}
                            </div>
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
                        placeholder={isBn ? "পেমেন্টের বিবরণ বা মন্তব্য লিখুন..." : "Enter payment details or reference notes..."}
                        className="w-full rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] px-3 py-2 text-sm resize-none focus:outline-none"
                    />
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? "সরাসরি লোন লেজারে পোস্ট হবে।"
                            : "Posts directly to Loan Ledger."}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="h-10 px-4 rounded neu-btn text-[var(--text-primary)] text-xs font-semibold"
                        >
                            {t("cancel", "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="h-10 px-5 rounded neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Save size={15} />
                            {isSubmitting ? t("processing", "Posting...") : isEditMode ? t("update_payment", "Update Payment") : t("post_payment", "Post Payment")}
                        </button>
                    </div>
                </div>
            </form>
            <style>{`
                @media (min-width: 1024px) {
                    .neu-loan-payment h1 {
                        font-size: 1.45rem !important;
                    }
                    .neu-loan-payment p {
                        font-size: 0.875rem !important;
                    }
                    .neu-loan-payment label {
                        font-size: 0.86rem !important;
                    }
                    .neu-loan-payment .text-\\[11px\\] {
                        font-size: 0.8rem !important;
                    }
                    .neu-loan-payment .text-xs {
                        font-size: 0.85rem !important;
                    }
                    .neu-loan-payment .text-sm {
                        font-size: 0.96rem !important;
                    }
                    .neu-loan-payment input,
                    .neu-loan-payment select,
                    .neu-loan-payment textarea,
                    .neu-loan-payment .form-control {
                        font-size: 0.94rem !important;
                    }
                    .neu-loan-payment button {
                        font-size: 0.86rem !important;
                    }
                    .neu-loan-payment .react-select__control {
                        font-size: 0.94rem !important;
                    }
                    .neu-loan-payment .tabular-nums {
                        font-size: 0.94rem;
                    }
                }
            `}</style>
        </div>
    );
};

export default LoanPayment;
