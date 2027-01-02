import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
    ArrowLeft,
    ArrowDownLeft,
    ArrowUpRight,
    ArrowLeftRight,
    Banknote,
    Landmark,
    Smartphone,
    Users,
    Truck,
    Wallet,
    Briefcase,
    PiggyBank,
    HandCoins,
    Save,
    Calendar,
    FileText,
    Link2,
    Lock,
    AlertTriangle,
    CheckCircle2,
    Building2,
} from "lucide-react";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";
import { getReportSelectStyles, formatRichOption } from "../report/reportSelectHelpers";
import BalanceBadge from "../BalanceBadge";

const INCOME_CATEGORIES = ["Loan Taking", "Others Collection"];
const EXPENSE_CATEGORIES = [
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

const CATEGORY_BN = {
    "Customer Collection": "কাস্টমার কালেকশন",
    "Loan Taking": "লোন গ্রহণ",
    "Others Collection": "অন্যান্য আয়",
    "Supplier Payment": "সাপ্লায়ার পেমেন্ট",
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
    "Owner Capital": "মালিকের মূলধন জমা",
    "Owner Drawings": "মালিকের উত্তোলন",
};

const CHANNELS_BY_METHOD = {
    cash: [{ value: "hand_cash", label: "Hand Cash", bn: "নগদ ক্যাশ" }],
    bank: [
        { value: "bank_deposit", label: "Bank Deposit", bn: "ব্যাংক জমা" },
        { value: "cheque", label: "Cheque", bn: "চেক" },
        { value: "online_transfer", label: "Online Transfer", bn: "অনলাইন ট্রান্সফার" },
        { value: "npsb", label: "NPSB", bn: "NPSB" },
        { value: "beftn", label: "BEFTN", bn: "BEFTN" },
        { value: "rtgs", label: "RTGS", bn: "RTGS" },
        { value: "card", label: "Card", bn: "কার্ড" },
    ],
    mobile_bank: [
        { value: "bkash", label: "bKash", bn: "বিকাশ" },
        { value: "nagad", label: "Nagad", bn: "নগদ" },
        { value: "rocket", label: "Rocket", bn: "রকেট" },
        { value: "upay", label: "Upay", bn: "উপায়" },
    ],
};

const BANGLADESH_BANKS = [
    "Islami Bank Bangladesh PLC",
    "Dutch-Bangla Bank PLC",
    "BRAC Bank PLC",
    "City Bank PLC",
    "Sonali Bank PLC",
    "Agrani Bank PLC",
    "Janata Bank PLC",
    "Rupali Bank PLC",
    "Pubali Bank PLC",
    "Uttara Bank PLC",
    "Eastern Bank PLC",
    "Prime Bank PLC",
    "Mutual Trust Bank PLC",
    "Jamuna Bank PLC",
    "Mercantile Bank PLC",
    "National Bank PLC",
    "Social Islami Bank PLC",
    "Al-Arafah Islami Bank PLC",
    "First Security Islami Bank PLC",
    "Shahjalal Islami Bank PLC",
    "One Bank PLC",
    "Trust Bank PLC",
    "Bank Asia PLC",
    "Southeast Bank PLC",
    "Standard Bank PLC",
    "EXIM Bank PLC",
    "AB Bank PLC",
    "IFIC Bank PLC",
    "NCC Bank PLC",
    "NRBC Bank PLC",
    "Meghna Bank PLC",
    "Midland Bank PLC",
    "Modhumoti Bank PLC",
    "Standard Chartered Bank",
    "HSBC Bangladesh",
];

const OTHER_BANK_VALUE = "__other__";

const CHEQUE_STATUS_OPTIONS = [
    { value: "cleared", label: "Cleared", bn: "ক্লিয়ার্ড" },
    { value: "pending", label: "Pending (Not in balance)", bn: "পেন্ডিং (ব্যালেন্সে যুক্ত হবে না)" },
    { value: "bounced", label: "Bounced", bn: "বাউন্সড" },
];

const EMP_PAY_TYPES = [
    { value: "salary pay", label: "Salary Pay", bn: "বেতন প্রদান" },
    { value: "advance", label: "Advance", bn: "অগ্রিম" },
    { value: "bonus", label: "Bonus", bn: "বোনাস" },
    { value: "ta da", label: "TA/DA", bn: "টিএ/ডিএ" },
];

const money = (v) =>
    Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const DailyTransactionForm = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const { lang } = useLanguage();
    const isBn = lang === "bn";
    const { hasPermission } = usePermissions();

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === "super-admin" || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem("depot_id") || "";

    const [depots, setDepots] = useState([]);
    const [depotId, setDepotId] = useState(userDepotId);
    const [options, setOptions] = useState({
        employees: [],
        users: [],
        customers: [],
        suppliers: [],
        loans: [],
        balances: { cash: 0, bank: 0, mobile_bank: 0 },
    });
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Edit metadata
    const [isLinkedEdit, setIsLinkedEdit] = useState(false);
    const [isNonCashMemo, setIsNonCashMemo] = useState(false);
    const [editSourceType, setEditSourceType] = useState("");
    const [editRefNo, setEditRefNo] = useState("");

    // Step 1: Kind & entity
    const [kind, setKind] = useState("regular_expense");
    const [category, setCategory] = useState("");
    const [customerId, setCustomerId] = useState("");
    const [supplierId, setSupplierId] = useState("");
    const [employeeId, setEmployeeId] = useState("");
    const [empPayType, setEmpPayType] = useState("salary pay");
    const [loanId, setLoanId] = useState("");
    const [principalPaid, setPrincipalPaid] = useState("");
    const [interestPaid, setInterestPaid] = useState("");
    const [toMethod, setToMethod] = useState("bank");

    // Step 2: Account & channel
    const [paymentMethod, setPaymentMethod] = useState("cash");
    const [paymentChannel, setPaymentChannel] = useState("hand_cash");
    const [bankSelectValue, setBankSelectValue] = useState("");
    const [bankName, setBankName] = useState("");
    const [chequeNo, setChequeNo] = useState("");
    const [chequeDate, setChequeDate] = useState("");
    const [chequeStatus, setChequeStatus] = useState("cleared");
    const [transactionRef, setTransactionRef] = useState("");

    // Step 3: Handler + date/amount/note
    const [handledByEmployeeId, setHandledByEmployeeId] = useState("");
    const [handledByUserId, setHandledByUserId] = useState("");
    const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
    const [amount, setAmount] = useState("");
    const [note, setNote] = useState("");

    // Live entity balance & impact preview
    const [entityBalance, setEntityBalance] = useState(null);
    const [impact, setImpact] = useState(null);
    const [impactLoading, setImpactLoading] = useState(false);
    const previewTimer = useRef(null);

    const canCollect = hasPermission("customer_collection.create");
    const canPaySupplier = hasPermission("supplier_payment.create");
    const canPayEmployee = hasPermission("salary.pay");
    const canPayLoan = hasPermission("loans.payment");

    const customSelectStyles = getReportSelectStyles();

    const kindCards = useMemo(() => {
        const list = [
            {
                key: "regular_income",
                group: "income",
                label: isBn ? "সাধারণ আয়" : "Regular Income",
                sub: isBn ? "অন্যান্য আয়" : "Other cash in",
                icon: ArrowDownLeft,
                color: "#0d9488",
                show: true,
            },
            {
                key: "linked_customer_collection",
                group: "income",
                label: isBn ? "কাস্টমার কালেকশন" : "Customer Collection",
                sub: isBn ? "বাকি আদায় (লিংকড)" : "Receive due (linked)",
                icon: Users,
                color: "#0d9488",
                show: true, // temporarily shown; original: canCollect
            },
            {
                key: "owner_capital",
                group: "income",
                label: isBn ? "মূলধন জমা" : "Owner Capital",
                sub: isBn ? "আয়ে ধরা হবে না" : "Not income (equity)",
                icon: PiggyBank,
                color: "#0f766e",
                show: true,
            },
            {
                key: "regular_expense",
                group: "expense",
                label: isBn ? "সাধারণ খরচ" : "Regular Expense",
                sub: isBn ? "ভাড়া, বিল, অফিস" : "Rent, bills, office",
                icon: ArrowUpRight,
                color: "#dc2626",
                show: true,
            },
            {
                key: "linked_supplier_payment",
                group: "expense",
                label: isBn ? "সাপ্লায়ার পেমেন্ট" : "Supplier Payment",
                sub: isBn ? "বাকি পরিশোধ (লিংকড)" : "Pay vendor (linked)",
                icon: Truck,
                color: "#dc2626",
                show: true, // temporarily shown; original: canPaySupplier
            },
            {
                key: "linked_employee_payment",
                group: "expense",
                label: isBn ? "কর্মচারী পেমেন্ট" : "Employee Payout",
                sub: isBn ? "বেতন/অগ্রিম/বোনাস" : "Salary/adv/bonus",
                icon: Briefcase,
                color: "#dc2626",
                show: true, // temporarily shown; original: canPayEmployee
            },
            {
                key: "linked_loan_payment",
                group: "expense",
                label: isBn ? "লোন পরিশোধ" : "Loan Payment",
                sub: isBn ? "কিস্তি / সুদ" : "Installment / interest",
                icon: HandCoins,
                color: "#dc2626",
                show: true, // temporarily shown; original: canPayLoan
            },
            {
                key: "owner_drawings",
                group: "expense",
                label: isBn ? "মালিকের উত্তোলন" : "Owner Drawings",
                sub: isBn ? "খরচে ধরা হবে না" : "Not expense (equity)",
                icon: Wallet,
                color: "#9a3412",
                show: true,
            },
            {
                key: "contra",
                group: "transfer",
                label: isBn ? "অ্যাকাউন্ট ট্রান্সফার" : "Move Money",
                sub: isBn ? "নিজের অ্যাকাউন্টে (লাভ-ক্ষতিতে প্রভাব নেই)" : "Between own accounts (no P&L impact)",
                icon: ArrowLeftRight,
                color: "var(--primary)",
                show: !isEditMode,
            },
        ];
        return list.filter((c) => c.show || c.key === kind);
    }, [isBn, canCollect, canPaySupplier, canPayEmployee, canPayLoan, isEditMode, kind]);

    // Fetch depots for Super Admin
    useEffect(() => {
        if (!isSuperAdmin) return;
        axios
            .get("/api/depot-list")
            .then((res) => setDepots(Array.isArray(res.data) ? res.data : []))
            .catch(() => setDepots([]));
    }, [isSuperAdmin]);

    // Fetch form options whenever depotId changes
    useEffect(() => {
        const load = async () => {
            if (!depotId) {
                setLoading(false);
                return;
            }
            try {
                const res = await axios.get("/api/daily-transactions/form-options", {
                    params: { depot_id: depotId },
                });
                setOptions({
                    employees: res.data?.employees || [],
                    users: res.data?.users || [],
                    customers: res.data?.customers || [],
                    suppliers: res.data?.suppliers || [],
                    loans: res.data?.loans || [],
                    balances: res.data?.balances || { cash: 0, bank: 0, mobile_bank: 0 },
                });
            } catch (err) {
                console.error("Failed loading form options", err);
            } finally {
                if (!isEditMode) setLoading(false);
            }
        };
        load();
    }, [depotId, isEditMode]);

    // Edit mode prefill
    useEffect(() => {
        if (!isEditMode) return;
        const loadEdit = async () => {
            setLoading(true);
            try {
                const res = await axios.get(`/api/daily-transaction/${id}`);
                const d = res.data;
                setDepotId(String(d.depot_id));
                setDate(d.date || new Date().toISOString().split("T")[0]);
                setAmount(String(d.amount ?? ""));
                setNote(d.note || "");
                setCategory(d.category || "");
                setEditRefNo(d.reference_no || "");
                const pm = d.payment_method === "online" ? "mobile_bank" : d.payment_method || "cash";
                setPaymentMethod(pm);
                setPaymentChannel(d.payment_channel || CHANNELS_BY_METHOD[pm][0].value);
                const loadedBank = d.bank_name || "";
                setBankName(loadedBank);
                if (!loadedBank) {
                    setBankSelectValue("");
                } else if (BANGLADESH_BANKS.includes(loadedBank)) {
                    setBankSelectValue(loadedBank);
                } else {
                    setBankSelectValue(OTHER_BANK_VALUE);
                }
                setChequeNo(d.cheque_no || "");
                setChequeDate(d.cheque_date || "");
                setChequeStatus(d.cheque_status || "cleared");
                setTransactionRef(d.transaction_ref || "");
                setHandledByEmployeeId(d.handled_by_employee_id ? String(d.handled_by_employee_id) : "");
                setHandledByUserId(d.handled_by_user_id ? String(d.handled_by_user_id) : "");

                if (d.flow_kind === "non_cash_memo") {
                    setIsNonCashMemo(true);
                    setKind("regular_expense");
                } else if (d.is_linked && d.source_type) {
                    setIsLinkedEdit(true);
                    setEditSourceType(d.source_type);
                    const mapKind = {
                        customer_payment: "linked_customer_collection",
                        supplier_payment: "linked_supplier_payment",
                        employee_payment: "linked_employee_payment",
                        loan_payment: "linked_loan_payment",
                    };
                    setKind(mapKind[d.source_type] || "regular_expense");
                } else if (d.flow_kind === "owner_capital" || d.system_category_key === "owner_capital") {
                    setKind("owner_capital");
                } else if (d.flow_kind === "owner_drawings" || d.system_category_key === "owner_drawings") {
                    setKind("owner_drawings");
                } else {
                    setKind(d.type === "income" ? "regular_income" : "regular_expense");
                }
            } catch {
                SweetAlert.error(isBn ? "ত্রুটি" : "Error", isBn ? "লেনদেনের তথ্য পাওয়া যায়নি।" : "Could not load entry details.");
                navigate("/daily-transactions");
            } finally {
                setLoading(false);
            }
        };
        loadEdit();
    }, [id, isEditMode, navigate, isBn]);

    // Sync default payment_channel when paymentMethod changes
    const handleMethodChange = (nextMethod) => {
        setPaymentMethod(nextMethod);
        const list = CHANNELS_BY_METHOD[nextMethod] || [];
        if (!list.some((c) => c.value === paymentChannel)) {
            setPaymentChannel(list[0]?.value || "hand_cash");
        }
        if (nextMethod === toMethod) {
            const alt = ["cash", "bank", "mobile_bank"].find((m) => m !== nextMethod);
            if (alt) setToMethod(alt);
        }
    };

    // Fetch selected entity balance for inline Badge
    useEffect(() => {
        let active = true;
        setEntityBalance(null);
        const run = async () => {
            try {
                if (kind === "linked_customer_collection" && customerId) {
                    const res = await axios.get("/api/customer-balance", { params: { customer_id: customerId } });
                    if (active) setEntityBalance({ entity: "customer", value: res.data?.display_balance ?? -Number(res.data?.balance || 0) });
                } else if (kind === "linked_supplier_payment" && supplierId) {
                    const res = await axios.get("/api/supplier-balance", { params: { supplier_id: supplierId } });
                    if (active) setEntityBalance({ entity: "supplier", value: res.data?.display_balance ?? Number(res.data?.balance || 0) });
                } else if (kind === "linked_employee_payment" && employeeId) {
                    const res = await axios.get(`/api/employee-current-balance/${employeeId}`);
                    if (active) setEntityBalance({ entity: "employee", value: res.data?.display_balance ?? -Number(res.data?.balance || 0) });
                } else if (kind === "linked_loan_payment" && loanId) {
                    const found = options.loans.find((l) => String(l.id) === String(loanId));
                    if (found && active) {
                        const bal = typeof found.display_balance === "number" ? found.display_balance : -(Number(found.current_balance_due || 0));
                        setEntityBalance({ entity: "loan", value: bal });
                    }
                }
            } catch {
                // silent preview error
            }
        };
        run();
        return () => { active = false; };
    }, [kind, customerId, supplierId, employeeId, loanId, options.loans]);

    // Debounced live impact preview
    useEffect(() => {
        const amt = parseFloat(amount || "0");
        if (!depotId || isNonCashMemo || kind === "contra" || isNaN(amt) || amt <= 0) {
            setImpact(null);
            return;
        }

        if (previewTimer.current) clearTimeout(previewTimer.current);
        previewTimer.current = setTimeout(async () => {
            setImpactLoading(true);
            try {
                const flowKind =
                    kind === "regular_income" || kind === "regular_expense" ? "standard" : kind;
                const payload = {
                    depot_id: Number(depotId),
                    date,
                    type: kind === "regular_income" ? "income" : "expense",
                    flow_kind: flowKind,
                    payment_method: paymentMethod,
                    payment_channel: paymentChannel,
                    cheque_status: paymentChannel === "cheque" ? chequeStatus : null,
                    amount: amt,
                    customer_id: customerId || null,
                    supplier_id: supplierId || null,
                    employee_id: employeeId || null,
                    loan_id: loanId || null,
                };
                const res = await axios.post("/api/daily-transactions/preview-impact", payload);
                setImpact(res.data);
            } catch {
                setImpact(null);
            } finally {
                setImpactLoading(false);
            }
        }, 350);

        return () => {
            if (previewTimer.current) clearTimeout(previewTimer.current);
        };
    }, [depotId, kind, date, amount, paymentMethod, paymentChannel, chequeStatus, customerId, supplierId, employeeId, loanId, isNonCashMemo]);

    const selectedHandledEmployee = useMemo(
        () => options.employees.find((e) => String(e.id) === String(handledByEmployeeId)) || null,
        [options.employees, handledByEmployeeId]
    );

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isNonCashMemo) return;

        if (!depotId) {
            SweetAlert.error(isBn ? "ডিপো প্রয়োজন" : "Depot Required", isBn ? "একটি ডিপো নির্বাচন করুন।" : "Please select a depot.");
            return;
        }
        const amt = parseFloat(amount || "0");
        if (isNaN(amt) || amt <= 0) {
            SweetAlert.error(isBn ? "সঠিক পরিমাণ দিন" : "Invalid Amount", isBn ? "০ এর বেশি টাকা লিখুন।" : "Please enter an amount greater than 0.");
            return;
        }

        // Advisory low-balance warning confirmation
        if (impact?.low_balance_warning) {
            const proceed = await SweetAlert.confirm(
                isBn ? "ব্যালেন্স কম আছে!" : "Low Balance Warning!",
                isBn
                    ? "নির্বাচিত অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই। তবুও কি সংরক্ষণ করতে চান?"
                    : "Selected account does not have sufficient balance. Save anyway?"
            );
            if (!proceed.isConfirmed) return;
        }

        setSubmitting(true);
        try {
            const commonChannelFields = {
                payment_method: paymentMethod,
                payment_channel: paymentChannel,
                bank_name: paymentMethod === "bank" ? bankName || null : null,
                cheque_no: paymentChannel === "cheque" ? chequeNo || null : null,
                cheque_date: paymentChannel === "cheque" ? chequeDate || null : null,
                cheque_status: paymentChannel === "cheque" ? chequeStatus : null,
                transaction_ref: transactionRef || null,
                handled_by_employee_id: handledByEmployeeId ? Number(handledByEmployeeId) : null,
                handled_by_user_id: handledByUserId ? Number(handledByUserId) : null,
                note: note || null,
            };

            if (isEditMode) {
                await axios.put(`/api/daily-transaction/${id}`, {
                    date,
                    amount: amt,
                    ...(category ? { category } : {}),
                    ...commonChannelFields,
                    ...(kind === "linked_loan_payment" && principalPaid !== ""
                        ? { principal_paid: parseFloat(principalPaid || "0"), interest_paid: parseFloat(interestPaid || "0") }
                        : {}),
                });
                SweetAlert.toast(isBn ? "লেনদেন আপডেট হয়েছে।" : "Transaction updated successfully.", "success");
                navigate("/daily-transactions");
                return;
            }

            if (kind === "contra") {
                await axios.post("/api/daily-transactions/contra-transfer", {
                    depot_id: Number(depotId),
                    date,
                    from_method: paymentMethod,
                    to_method: toMethod,
                    amount: amt,
                    note: note || null,
                });
                SweetAlert.toast(isBn ? "অ্যাকাউন্ট ট্রান্সফার সম্পন্ন হয়েছে।" : "Account transfer completed.", "success");
                navigate("/daily-transactions");
                return;
            }

            if (kind === "regular_income" || kind === "regular_expense") {
                if (!category) {
                    setSubmitting(false);
                    SweetAlert.error(isBn ? "খাত নির্বাচন করুন" : "Category Required", isBn ? "একটি খাত বেছে নিন।" : "Please select a category.");
                    return;
                }
                const endpoint = kind === "regular_income" ? "/api/daily-transaction-income" : "/api/daily-transaction-expense";
                await axios.post(endpoint, {
                    depot_id: Number(depotId),
                    date,
                    type: kind === "regular_income" ? "income" : "expense",
                    category,
                    amount: amt,
                    ...commonChannelFields,
                });
                SweetAlert.toast(isBn ? "লেনদেন সংরক্ষিত হয়েছে।" : "Transaction saved successfully.", "success");
                navigate("/daily-transactions");
                return;
            }

            // Linked vouchers & Owner Capital / Drawings
            const payload = {
                depot_id: Number(depotId),
                flow_kind: kind,
                date,
                amount: amt,
                ...commonChannelFields,
            };
            if (kind === "linked_customer_collection") {
                if (!customerId) {
                    setSubmitting(false);
                    SweetAlert.error(isBn ? "কাস্টমার নির্বাচন করুন" : "Customer Required", isBn ? "একজন কাস্টমার বেছে নিন।" : "Please select a customer.");
                    return;
                }
                payload.customer_id = Number(customerId);
                payload.collected_by_employee_id = commonChannelFields.handled_by_employee_id;
            } else if (kind === "linked_supplier_payment") {
                if (!supplierId) {
                    setSubmitting(false);
                    SweetAlert.error(isBn ? "সাপ্লায়ার নির্বাচন করুন" : "Supplier Required", isBn ? "একজন সাপ্লায়ার বেছে নিন।" : "Please select a supplier.");
                    return;
                }
                payload.supplier_id = Number(supplierId);
            } else if (kind === "linked_employee_payment") {
                if (!employeeId) {
                    setSubmitting(false);
                    SweetAlert.error(isBn ? "কর্মচারী নির্বাচন করুন" : "Employee Required", isBn ? "একজন কর্মচারী বেছে নিন।" : "Please select an employee.");
                    return;
                }
                payload.employee_id = Number(employeeId);
                payload.employee_payment_type = empPayType;
                payload.month = date.slice(0, 7);
            } else if (kind === "linked_loan_payment") {
                if (!loanId) {
                    setSubmitting(false);
                    SweetAlert.error(isBn ? "লোন নির্বাচন করুন" : "Loan Required", isBn ? "একটি লোন বেছে নিন।" : "Please select a loan.");
                    return;
                }
                payload.loan_id = Number(loanId);
                payload.principal_paid = principalPaid !== "" ? parseFloat(principalPaid || "0") : amt;
                payload.interest_paid = interestPaid !== "" ? parseFloat(interestPaid || "0") : 0;
            }

            await axios.post("/api/daily-transactions/linked-voucher", payload);
            SweetAlert.toast(isBn ? "লেনদেন সফলভাবে সংরক্ষিত হয়েছে।" : "Voucher saved successfully.", "success");
            navigate("/daily-transactions");
        } catch (err) {
            SweetAlert.error(
                isBn ? "সংরক্ষণ ব্যর্থ" : "Save Failed",
                err.response?.data?.message || (isBn ? "সমস্যা হয়েছে, আবার চেষ্টা করুন।" : "Something went wrong.")
            );
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                {isBn ? "লোড হচ্ছে..." : "Loading..."}
            </div>
        );
    }

    const inputClass =
        "w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)] transition";
    const labelClass = "text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5";

    const customerOptions = options.customers.map((c) => ({
        value: String(c.id),
        title: c.organization_name,
        meta: [c.owner_name, c.address].filter(Boolean).join(" • "),
        badge: c.phone || null,
        label: `${c.organization_name} ${c.owner_name || ""} ${c.phone || ""} ${c.address || ""}`,
    }));

    const supplierOptions = options.suppliers.map((s) => ({
        value: String(s.id),
        title: s.company_name,
        meta: [s.agent_name, s.address].filter(Boolean).join(" • "),
        badge: s.phone || null,
        label: `${s.company_name} ${s.agent_name || ""} ${s.phone || ""} ${s.address || ""}`,
    }));

    const bankOptions = [
        ...BANGLADESH_BANKS.map((name) => ({ value: name, label: name })),
        {
            value: OTHER_BANK_VALUE,
            label: isBn ? "অন্য ব্যাংক (নিজে লিখুন)" : "Other Bank (Type manually)",
        },
    ];

    const channelOptions = (CHANNELS_BY_METHOD[paymentMethod] || []).map((ch) => ({
        value: ch.value,
        label: isBn ? ch.bn : ch.label,
    }));

    const chequeStatusOptions = CHEQUE_STATUS_OPTIONS.map((st) => ({
        value: st.value,
        label: isBn ? st.bn : st.label,
    }));

    const loanOptions = options.loans.map((l) => ({
        value: String(l.id),
        title: l.lender_name,
        meta: l.lender_type === "bank" ? (isBn ? "ব্যাংক লোন" : "Bank Loan") : (isBn ? "প্রাইভেট ইনভেস্টর" : "Private Investor"),
        badge: l.loan_code_display || l.lender_phone || null,
        label: `${l.lender_name} ${l.lender_phone || ""} ${l.loan_code_display || ""}`,
    }));

    const userOptions = options.users.map((u) => ({
        value: String(u.id),
        title: u.name,
        meta: u.email || null,
        badge: null,
        label: `${u.name} ${u.email || ""}`,
    }));

    const employeeOptions = options.employees.map((e) => ({
        value: String(e.id),
        label: e.name,
        designation: e.designation,
        salary_type: e.salary_type || "fixed",
    }));

    const formatEmployeeOption = (opt) => (
        <div className="flex items-center justify-between gap-2">
            <span className="truncate">{opt.label}</span>
            <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    opt.salary_type === "commission"
                        ? "bg-purple-500/15 text-purple-600 dark:text-purple-300"
                        : "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                }`}
            >
                {opt.salary_type === "commission" ? (isBn ? "কমিশন" : "Commission") : (isBn ? "ফিক্সড" : "Fixed")}
            </span>
        </div>
    );

    return (
        <div className="neu-daily-tx-form w-full p-2.5 sm:p-4 space-y-3.5 max-w-7xl mx-auto">
            <style>{`
                @media (min-width: 1024px) {
                    .neu-daily-tx-form h1 { font-size: 1.5rem; }
                    .neu-daily-tx-form p { font-size: 0.9rem; }
                    .neu-daily-tx-form label { font-size: 0.85rem; }
                    .neu-daily-tx-form input,
                    .neu-daily-tx-form textarea,
                    .neu-daily-tx-form .react-select__control { font-size: 0.92rem; }
                }
            `}</style>

            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Wallet size={18} />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] leading-tight">
                            {isEditMode
                                ? (isBn ? "লেনদেন সম্পাদনা" : "Edit Transaction")
                                : (isBn ? "নতুন দৈনিক লেনদেন" : "New Daily Transaction")}
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                            {isBn
                                ? "সহজ ৩ ধাপে ক্যাশ, ব্যাংক বা মোবাইল ব্যাংকিং লেনদেন এন্ট্রি করুন।"
                                : "Record cash, bank, or mobile banking entries in 3 simple steps."}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/daily-transactions")}
                    className="h-9 px-3.5 rounded-xl neu-btn text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 w-fit cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? "তালিকায় ফিরুন" : "Back to List"}
                </button>
            </div>

            {isNonCashMemo && (
                <div className="neu-card rounded-2xl p-4 border border-amber-500/30 bg-amber-500/5 flex items-start gap-3">
                    <Lock size={18} className="text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-sm text-[var(--text-primary)]">
                        <div className="font-bold">{isBn ? "নন-ক্যাশ মেমো (শুধু দেখার জন্য)" : "Non-Cash Memo (Read-Only)"}</div>
                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                            {isBn
                                ? `এই এন্ট্রিটি (${editRefNo}) একটি বিক্রয় ইনভয়েস (কর্মচারীর অগ্রিম পণ্য বিক্রয়) থেকে স্বয়ংক্রিয়ভাবে তৈরি হয়েছে। এটি ক্যাশ/ব্যাংক ব্যালেন্সে প্রভাব ফেলে না এবং ইনভয়েস থেকে পরিবর্তন করতে হবে।`
                                : `This entry (${editRefNo}) was automatically created from a Sale invoice (employee product-sale advance). It does not change Cash/Bank balances and must be edited from that Sale invoice.`}
                        </p>
                    </div>
                </div>
            )}

            {isLinkedEdit && !isNonCashMemo && (
                <div className="neu-card rounded-2xl px-4 py-2.5 border border-[var(--primary)]/30 flex items-center gap-2 text-xs text-[var(--text-primary)]">
                    <Link2 size={14} className="text-[var(--primary)] shrink-0" />
                    <span>
                        {isBn
                            ? `সংযুক্ত লেনদেন (${editSourceType.replace("_", " ")}): এখানে আপডেট করলে মূল মডিউলের হিসাবও স্বয়ংক্রিয়ভাবে আপডেট হবে।`
                            : `Linked Entry (${editSourceType.replace("_", " ")}): Updating here will automatically update the connected module record too.`}
                    </span>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* SUPER ADMIN DEPOT PICKER */}
                {isSuperAdmin && !isEditMode && (
                    <div className="neu-card rounded-2xl p-3.5">
                        <label className={labelClass}>
                            <Building2 size={13} className="text-[var(--primary)]" /> {isBn ? "ডিপো নির্বাচন করুন" : "Select Depot"}
                        </label>
                        <Select
                            options={depots.map((d) => ({ value: String(d.id), label: d.name }))}
                            value={depots.map((d) => ({ value: String(d.id), label: d.name })).find((d) => d.value === String(depotId)) || null}
                            onChange={(opt) => setDepotId(opt ? opt.value : "")}
                            styles={customSelectStyles}
                            placeholder={isBn ? "ডিপো বেছে নিন..." : "Choose depot..."}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                        />
                    </div>
                )}

                {/* STEP 1 — WHAT KIND OF ENTRY */}
                <div className="neu-card rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-bold text-[var(--text-primary)]">
                            {isBn ? "১. কী ধরনের লেনদেন?" : "1. What kind of entry is this?"}
                        </h2>
                        <span className="neu-chip rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                            {isBn ? "ধাপ ১/৩" : "Step 1/3"}
                        </span>
                    </div>

                    {/* Grouped Entry Types: Income | Expense | Transfer */}
                    <div className="space-y-2.5">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                            {/* INCOME GROUP */}
                            <div className="lg:col-span-5 rounded-2xl p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-300">
                                        <ArrowDownLeft size={14} />
                                        {isBn ? "টাকা আসছে (Income / জমা)" : "Money In (Income / Received)"}
                                    </span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300">
                                        + IN
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-2">
                                    {kindCards.filter((c) => c.group === "income").map((c) => {
                                        const Icon = c.icon;
                                        const active = kind === c.key;
                                        return (
                                            <button
                                                key={c.key}
                                                type="button"
                                                disabled={isEditMode}
                                                onClick={() => {
                                                    setKind(c.key);
                                                    setCategory("");
                                                    setEntityBalance(null);
                                                }}
                                                className={`text-left p-2.5 rounded-xl border transition cursor-pointer disabled:cursor-not-allowed ${
                                                    active
                                                        ? "border-teal-600 bg-teal-500/15 shadow-inner ring-1 ring-teal-500/30"
                                                        : "border-[var(--neu-bevel)] neu-btn"
                                                }`}
                                            >
                                                <div className="flex items-center gap-1.5 font-bold text-xs text-[var(--text-primary)]">
                                                    <Icon size={14} style={{ color: c.color }} className="shrink-0" />
                                                    <span className="truncate">{c.label}</span>
                                                </div>
                                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">{c.sub}</div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* EXPENSE GROUP */}
                            <div className="lg:col-span-7 rounded-2xl p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                                        <ArrowUpRight size={14} />
                                        {isBn ? "টাকা যাচ্ছে (Expense / খরচ ও পরিশোধ)" : "Money Out (Expense / Payments)"}
                                    </span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300">
                                        − OUT
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                    {kindCards.filter((c) => c.group === "expense").map((c) => {
                                        const Icon = c.icon;
                                        const active = kind === c.key;
                                        return (
                                            <button
                                                key={c.key}
                                                type="button"
                                                disabled={isEditMode}
                                                onClick={() => {
                                                    setKind(c.key);
                                                    setCategory("");
                                                    setEntityBalance(null);
                                                }}
                                                className={`text-left p-2.5 rounded-xl border transition cursor-pointer disabled:cursor-not-allowed ${
                                                    active
                                                        ? "border-rose-600 bg-rose-500/15 shadow-inner ring-1 ring-rose-500/30"
                                                        : "border-[var(--neu-bevel)] neu-btn"
                                                }`}
                                            >
                                                <div className="flex items-center gap-1.5 font-bold text-xs text-[var(--text-primary)]">
                                                    <Icon size={14} style={{ color: c.color }} className="shrink-0" />
                                                    <span className="truncate">{c.label}</span>
                                                </div>
                                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">{c.sub}</div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* INTERNAL TRANSFER */}
                        {kindCards.some((c) => c.group === "transfer") && (
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                {kindCards.filter((c) => c.group === "transfer").map((c) => {
                                    const Icon = c.icon;
                                    const active = kind === c.key;
                                    return (
                                        <button
                                            key={c.key}
                                            type="button"
                                            disabled={isEditMode}
                                            onClick={() => {
                                                setKind(c.key);
                                                setCategory("");
                                                setEntityBalance(null);
                                            }}
                                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-left transition cursor-pointer disabled:cursor-not-allowed ${
                                                active
                                                    ? "border-[var(--primary)] bg-[var(--primary)]/12 shadow-inner ring-1 ring-[var(--primary)]/25"
                                                    : "border-[var(--neu-bevel)] neu-btn"
                                            }`}
                                        >
                                            <Icon size={14} style={{ color: c.color }} className="shrink-0" />
                                            <span className="text-xs font-bold text-[var(--text-primary)]">{c.label}</span>
                                            <span className="text-[11px] text-[var(--text-muted)] hidden sm:inline">• {c.sub}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Contextual fields based on Step 1 choice */}
                    {(kind === "regular_income" || kind === "regular_expense") && (
                        <div className="pt-2">
                            <label className={labelClass}>{isBn ? "খাত নির্বাচন করুন" : "Category"} *</label>
                            <Select
                                options={(kind === "regular_income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => ({
                                    value: cat,
                                    label: isBn ? (CATEGORY_BN[cat] || cat) : cat,
                                }))}
                                value={category ? { value: category, label: isBn ? (CATEGORY_BN[category] || category) : category } : null}
                                onChange={(opt) => setCategory(opt ? opt.value : "")}
                                styles={customSelectStyles}
                                isDisabled={isNonCashMemo}
                                placeholder={isBn ? "খাত বেছে নিন..." : "Select category..."}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    )}

                    {kind === "linked_customer_collection" && !isEditMode && (
                        <div className="pt-2 space-y-2">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                                <div className="min-w-0">
                                    <label className={labelClass}>{isBn ? "কাস্টমার (Ledger)" : "Customer (Ledger)"} *</label>
                                    <Select
                                        options={customerOptions}
                                        value={customerOptions.find((o) => o.value === String(customerId)) || null}
                                        onChange={(opt) => setCustomerId(opt ? opt.value : "")}
                                        formatOptionLabel={formatRichOption}
                                        isSearchable
                                        isClearable
                                        classNamePrefix="react-select"
                                        styles={customSelectStyles}
                                        placeholder={isBn ? "কাস্টমার খুঁজুন (নাম, মালিক, ফোন)..." : "Search customer (name, owner, phone)..."}
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                    />
                                </div>
                                <div className="min-w-0">
                                    <label className={labelClass}>{isBn ? "আদায়কারী কর্মচারী (Collector)" : "Collected By Employee"}</label>
                                    <Select
                                        options={employeeOptions}
                                        value={employeeOptions.find((o) => o.value === String(handledByEmployeeId)) || null}
                                        onChange={(opt) => {
                                            setHandledByEmployeeId(opt ? opt.value : "");
                                        }}
                                        formatOptionLabel={formatEmployeeOption}
                                        isSearchable
                                        isClearable
                                        classNamePrefix="react-select"
                                        styles={customSelectStyles}
                                        placeholder={isBn ? "কালেকশনকারী কর্মচারী বেছে নিন..." : "Select collector employee..."}
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                    />
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                {entityBalance?.entity === "customer" && (
                                    <BalanceBadge entity="customer" value={entityBalance.value} isBn={isBn} showAmount />
                                )}
                                <span className="text-[11px] text-[var(--text-muted)]">
                                    {isBn
                                        ? "কাস্টমার লেজার (Credit) + কর্মচারী কালেকশন ও ডেইলি ক্যাশ একসাথে সিঙ্ক হবে।"
                                        : "Syncs Customer Ledger (Credit), Employee Collection & Daily Cash together."}
                                </span>
                            </div>
                            {selectedHandledEmployee?.salary_type === "commission" && (
                                <div className="px-3 py-2 rounded-xl bg-purple-500/10 border border-purple-500/25 text-xs text-purple-700 dark:text-purple-300">
                                    {isBn
                                        ? "এই কালেকশনটি স্বয়ংক্রিয়ভাবে এই কর্মচারীর Commission Efficiency এবং Salary Memo-তে যুক্ত হবে।"
                                        : "This collection will automatically count in this employee's Commission Efficiency & Salary Memo."}
                                </div>
                            )}
                        </div>
                    )}

                    {kind === "linked_supplier_payment" && !isEditMode && (
                        <div className="pt-2 space-y-2">
                            <div className="min-w-0">
                                <label className={labelClass}>{isBn ? "সাপ্লায়ার (Ledger)" : "Supplier (Ledger)"} *</label>
                                <Select
                                    options={supplierOptions}
                                    value={supplierOptions.find((o) => o.value === String(supplierId)) || null}
                                    onChange={(opt) => setSupplierId(opt ? opt.value : "")}
                                    formatOptionLabel={formatRichOption}
                                    isSearchable
                                    isClearable
                                    classNamePrefix="react-select"
                                    styles={customSelectStyles}
                                    placeholder={isBn ? "সাপ্লায়ার খুঁজুন (নাম, প্রতিনিধি, ফোন)..." : "Search supplier (name, agent, phone)..."}
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                {entityBalance?.entity === "supplier" && (
                                    <BalanceBadge entity="supplier" value={entityBalance.value} isBn={isBn} showAmount />
                                )}
                                <span className="text-[11px] text-[var(--text-muted)]">
                                    {isBn
                                        ? "সাপ্লায়ার পেমেন্ট ও লেজার (Debit) এবং ডেইলি খরচ একসাথে সিঙ্ক হবে।"
                                        : "Syncs Supplier Payment, Supplier Ledger (Debit) & Daily Expense together."}
                                </span>
                            </div>
                        </div>
                    )}

                    {kind === "linked_employee_payment" && !isEditMode && (
                        <div className="pt-2 space-y-2">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                                <div>
                                    <label className={labelClass}>{isBn ? "কর্মচারী" : "Employee"} *</label>
                                    <Select
                                        options={employeeOptions}
                                        value={employeeOptions.find((o) => o.value === String(employeeId)) || null}
                                        onChange={(opt) => setEmployeeId(opt ? opt.value : "")}
                                        formatOptionLabel={formatEmployeeOption}
                                        styles={customSelectStyles}
                                        placeholder={isBn ? "কর্মচারী বেছে নিন..." : "Select employee..."}
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "পেমেন্টের ধরন" : "Payout Type"} *</label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {EMP_PAY_TYPES.map((pt) => (
                                            <button
                                                key={pt.value}
                                                type="button"
                                                onClick={() => setEmpPayType(pt.value)}
                                                className={`px-3 h-9 rounded-xl text-xs font-semibold border cursor-pointer ${
                                                    empPayType === pt.value
                                                        ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                                                        : "neu-btn border-[var(--neu-bevel)] text-[var(--text-primary)]"
                                                }`}
                                            >
                                                {isBn ? pt.bn : pt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            {entityBalance?.entity === "employee" && (
                                <BalanceBadge entity="employee" value={entityBalance.value} isBn={isBn} showAmount />
                            )}
                            <p className="text-[11px] text-[var(--text-muted)]">
                                {isBn
                                    ? "নোট: মাসিক ধার্যকৃত বেতন বা কমিশন (Generated Monthly Amount) পেরোল অংশ থেকে তৈরি হয়; এখানে শুধু নগদ পরিশোধ রেকর্ড হয়।"
                                    : "Note: Generated monthly salary/commission stays in Payroll; this screen records cash payouts only."}
                            </p>
                        </div>
                    )}

                    {kind === "linked_loan_payment" && !isEditMode && (
                        <div className="pt-2 space-y-2.5">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div className="md:col-span-1">
                                    <label className={labelClass}>{isBn ? "লোন নির্বাচন করুন" : "Active Loan"} *</label>
                                    <Select
                                        options={loanOptions}
                                        value={loanOptions.find((o) => o.value === String(loanId)) || null}
                                        onChange={(opt) => setLoanId(opt ? opt.value : "")}
                                        formatOptionLabel={formatRichOption}
                                        isSearchable
                                        isClearable
                                        classNamePrefix="react-select"
                                        styles={customSelectStyles}
                                        placeholder={isBn ? "লোন খুঁজুন (কোড বা ঋণদাতা)..." : "Search loan (code or lender)..."}
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "আসল পরিশোধ" : "Principal Paid"}</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={principalPaid}
                                        onChange={(e) => {
                                            const v = e.target.value.replace(/[^0-9.]/g, "");
                                            setPrincipalPaid(v);
                                            const sum = (parseFloat(v) || 0) + (parseFloat(interestPaid) || 0);
                                            if (sum > 0) setAmount(String(Number(sum.toFixed(2))));
                                        }}
                                        placeholder="0.00"
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "সুদ পরিশোধ" : "Interest Paid"}</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={interestPaid}
                                        onChange={(e) => {
                                            const v = e.target.value.replace(/[^0-9.]/g, "");
                                            setInterestPaid(v);
                                            const sum = (parseFloat(principalPaid) || 0) + (parseFloat(v) || 0);
                                            if (sum > 0) setAmount(String(Number(sum.toFixed(2))));
                                        }}
                                        placeholder="0.00"
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)]">
                                {isBn
                                    ? "লোন পেমেন্ট, লোন লেজার (Credit) ও ডেইলি খরচ একসাথে সিঙ্ক হবে। আসল + সুদ লিখলে মোট টাকা অটো বসে যাবে।"
                                    : "Syncs Loan Payment, Loan Ledger (Credit) & Daily Expense together. Total amount auto-fills from Principal + Interest."}
                            </p>
                        </div>
                    )}
                </div>

                {/* STEP 2 — HOW WAS THE MONEY MOVED */}
                {!isNonCashMemo && (
                    <div className="neu-card rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-sm font-bold text-[var(--text-primary)]">
                                {isBn ? "২. কোন মাধ্যমে টাকা হলো?" : "2. How was the money moved?"}
                            </h2>
                            <span className="neu-chip rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                                {isBn ? "ধাপ ২/৩" : "Step 2/3"}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {[
                                { value: "cash", label: isBn ? "নগদ ক্যাশ" : "Hand Cash", icon: Banknote },
                                { value: "bank", label: isBn ? "ব্যাংক" : "Corporate Bank", icon: Landmark },
                                { value: "mobile_bank", label: isBn ? "মোবাইল ব্যাংকিং" : "Mobile Bank", icon: Smartphone },
                            ].map((m) => {
                                const Icon = m.icon;
                                const active = paymentMethod === m.value;
                                return (
                                    <button
                                        key={m.value}
                                        type="button"
                                        onClick={() => handleMethodChange(m.value)}
                                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                                            active
                                                ? "border-[var(--primary)] bg-[var(--primary)]/10"
                                                : "border-[var(--neu-bevel)] neu-btn"
                                        }`}
                                    >
                                        <span className="inline-flex items-center gap-2 font-bold text-xs text-[var(--text-primary)]">
                                            <Icon size={16} className="text-[var(--primary)]" /> {m.label}
                                        </span>
                                        <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                                            ৳{money(options.balances?.[m.value] || 0)}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {kind === "contra" ? (
                            <div className="pt-1">
                                <label className={labelClass}>{isBn ? "কোন অ্যাকাউন্টে জমা হবে?" : "Destination Account"} *</label>
                                <div className="flex flex-wrap gap-2">
                                    {["cash", "bank", "mobile_bank"].filter((m) => m !== paymentMethod).map((m) => (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() => setToMethod(m)}
                                            className={`px-3.5 h-9 rounded-xl text-xs font-semibold border cursor-pointer ${
                                                toMethod === m
                                                    ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                                                    : "neu-btn border-[var(--neu-bevel)] text-[var(--text-primary)]"
                                            }`}
                                        >
                                            {m === "cash" ? (isBn ? "নগদ ক্যাশ" : "Hand Cash") : m === "bank" ? (isBn ? "ব্যাংক" : "Bank") : (isBn ? "মোবাইল ব্যাংকিং" : "Mobile Bank")}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-3 pt-1">
                                {/* Method-specific dropdowns: Bank & Mobile Bank */}
                                {paymentMethod === "bank" && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        <div className="min-w-0">
                                            <label className={labelClass}>
                                                {isBn ? "লেনদেনের ধরন (Online / Cheque)" : "Transaction Type / Channel"}
                                            </label>
                                            <Select
                                                options={channelOptions}
                                                value={channelOptions.find((o) => o.value === paymentChannel) || null}
                                                onChange={(opt) => setPaymentChannel(opt ? opt.value : "bank_deposit")}
                                                isSearchable
                                                classNamePrefix="react-select"
                                                styles={customSelectStyles}
                                                placeholder={isBn ? "ধরন নির্বাচন করুন..." : "Select channel..."}
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                            />
                                        </div>
                                        <div className="min-w-0">
                                            <label className={labelClass}>
                                                {isBn ? "ব্যাংকের নাম (ঐচ্ছিক)" : "Bank Name (Optional)"}
                                            </label>
                                            <Select
                                                options={bankOptions}
                                                value={bankOptions.find((o) => o.value === bankSelectValue) || null}
                                                onChange={(opt) => {
                                                    const val = opt ? opt.value : "";
                                                    setBankSelectValue(val);
                                                    if (val === OTHER_BANK_VALUE) {
                                                        setBankName("");
                                                    } else {
                                                        setBankName(val);
                                                    }
                                                }}
                                                isSearchable
                                                isClearable
                                                classNamePrefix="react-select"
                                                styles={customSelectStyles}
                                                placeholder={isBn ? "ব্যাংক বেছে নিন..." : "Select bank..."}
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                            />
                                        </div>
                                        {paymentChannel !== "cheque" ? (
                                            <div className="min-w-0">
                                                <label className={labelClass}>
                                                    {isBn ? "ট্রানজাকশন আইডি / রেফারেন্স (ঐচ্ছিক)" : "Transaction Ref (Optional)"}
                                                </label>
                                                <input
                                                    type="text"
                                                    value={transactionRef}
                                                    onChange={(e) => setTransactionRef(e.target.value)}
                                                    placeholder="TrxID / Ref"
                                                    className={inputClass}
                                                />
                                            </div>
                                        ) : (
                                            <div className="min-w-0">
                                                <label className={labelClass}>
                                                    {isBn ? "চেকের অবস্থা" : "Cheque Status"}
                                                </label>
                                                <Select
                                                    options={chequeStatusOptions}
                                                    value={chequeStatusOptions.find((o) => o.value === chequeStatus) || chequeStatusOptions[0]}
                                                    onChange={(opt) => setChequeStatus(opt ? opt.value : "cleared")}
                                                    classNamePrefix="react-select"
                                                    styles={customSelectStyles}
                                                    menuPortalTarget={document.body}
                                                    menuPosition="fixed"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}

                                {paymentMethod === "bank" && bankSelectValue === OTHER_BANK_VALUE && (
                                    <div className="max-w-md">
                                        <label className={labelClass}>
                                            {isBn ? "অন্য ব্যাংকের নাম লিখুন" : "Enter Custom Bank Name"}
                                        </label>
                                        <input
                                            type="text"
                                            value={bankName}
                                            onChange={(e) => setBankName(e.target.value)}
                                            placeholder={isBn ? "যেমন: বাংলাদেশ কৃষি ব্যাংক" : "e.g. Bangladesh Krishi Bank"}
                                            className={inputClass}
                                        />
                                    </div>
                                )}

                                {paymentMethod === "bank" && paymentChannel === "cheque" && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className={labelClass}>{isBn ? "চেক নম্বর" : "Cheque No"}</label>
                                            <input type="text" value={chequeNo} onChange={(e) => setChequeNo(e.target.value)} placeholder="CHQ-..." className={inputClass} />
                                        </div>
                                        <div>
                                            <label className={labelClass}>{isBn ? "চেকের তারিখ" : "Cheque Date"}</label>
                                            <input type="date" value={chequeDate} onChange={(e) => setChequeDate(e.target.value)} className={inputClass} />
                                        </div>
                                    </div>
                                )}

                                {paymentMethod === "mobile_bank" && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="min-w-0">
                                            <label className={labelClass}>
                                                {isBn ? "মোবাইল ব্যাংকিং প্রোভাইডার" : "Mobile Bank Provider"}
                                            </label>
                                            <Select
                                                options={channelOptions}
                                                value={channelOptions.find((o) => o.value === paymentChannel) || null}
                                                onChange={(opt) => setPaymentChannel(opt ? opt.value : "bkash")}
                                                classNamePrefix="react-select"
                                                styles={customSelectStyles}
                                                placeholder={isBn ? "প্রোভাইডার বেছে নিন..." : "Select provider..."}
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                            />
                                        </div>
                                        <div className="min-w-0">
                                            <label className={labelClass}>
                                                {isBn ? "ট্রানজাকশন আইডি / TrxID (ঐচ্ছিক)" : "Transaction Ref / TrxID (Optional)"}
                                            </label>
                                            <input
                                                type="text"
                                                value={transactionRef}
                                                onChange={(e) => setTransactionRef(e.target.value)}
                                                placeholder="TrxID / Ref"
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Both Employee & User optional dropdown lists for Cash, Bank & Mobile Bank */}
                                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                                        {paymentMethod === "cash"
                                            ? (isBn ? "নগদ ক্যাশ কার মাধ্যমে লেনদেন হলো (দুটিই ঐচ্ছিক):" : "Hand Cash Handled By (both optional):")
                                            : paymentMethod === "bank"
                                                ? (isBn ? "ব্যাংক লেনদেন কার মাধ্যমে হলো (দুটিই ঐচ্ছিক):" : "Bank Transaction Handled By (both optional):")
                                                : (isBn ? "মোবাইল ব্যাংক লেনদেন কার মাধ্যমে হলো (দুটিই ঐচ্ছিক):" : "Mobile Bank Transaction Handled By (both optional):")}
                                    </div>
                                    <div className={`grid grid-cols-1 ${kind === "linked_customer_collection" ? "sm:grid-cols-1 max-w-md" : "sm:grid-cols-2"} gap-3`}>
                                        {kind !== "linked_customer_collection" && (
                                            <div className="min-w-0">
                                                <label className={labelClass}>
                                                    {isBn ? "কর্মচারী (ঐচ্ছিক)" : "Employee (Optional)"}
                                                </label>
                                                <Select
                                                    options={employeeOptions}
                                                    value={employeeOptions.find((o) => o.value === String(handledByEmployeeId)) || null}
                                                    onChange={(opt) => setHandledByEmployeeId(opt ? opt.value : "")}
                                                    formatOptionLabel={formatEmployeeOption}
                                                    isSearchable
                                                    isClearable
                                                    classNamePrefix="react-select"
                                                    styles={customSelectStyles}
                                                    placeholder={isBn ? "কর্মচারী তালিকা থেকে বেছে নিন..." : "Select employee from list..."}
                                                    menuPortalTarget={document.body}
                                                    menuPosition="fixed"
                                                />
                                            </div>
                                        )}
                                        <div className="min-w-0">
                                            <label className={labelClass}>
                                                {isBn ? "ইউজার (ঐচ্ছিক)" : "User (Optional)"}
                                            </label>
                                            <Select
                                                options={userOptions}
                                                value={userOptions.find((o) => o.value === String(handledByUserId)) || null}
                                                onChange={(opt) => setHandledByUserId(opt ? opt.value : "")}
                                                formatOptionLabel={formatRichOption}
                                                isSearchable
                                                isClearable
                                                classNamePrefix="react-select"
                                                styles={customSelectStyles}
                                                placeholder={isBn ? "ইউজার তালিকা থেকে বেছে নিন..." : "Select user from list..."}
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* STEP 3 — WHO HANDLED + DATE, AMOUNT, NOTE */}
                <div className="neu-card rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-bold text-[var(--text-primary)]">
                            {isBn ? "৩. কার মাধ্যমে, তারিখ ও টাকা" : "3. Handler, Date & Amount"}
                        </h2>
                        <span className="neu-chip rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                            {isBn ? "ধাপ ৩/৩" : "Step 3/3"}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass}><Calendar size={13} className="text-[var(--primary)]" /> {isBn ? "তারিখ" : "Date"} *</label>
                            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={isNonCashMemo} required className={inputClass} />
                        </div>
                        <div>
                            <label className={labelClass}>{isBn ? "টাকার পরিমাণ (BDT)" : "Amount (BDT)"} *</label>
                            <input
                                type="text"
                                inputMode="decimal"
                                value={amount}
                                onChange={(e) => {
                                    let v = e.target.value.replace(/[^0-9.]/g, "");
                                    const dot = v.indexOf(".");
                                    if (dot !== -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, "").slice(0, 2);
                                    setAmount(v);
                                }}
                                disabled={isNonCashMemo}
                                required
                                placeholder="0.00"
                                className={`${inputClass} font-bold text-base tabular-nums`}
                            />
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}><FileText size={13} className="text-[var(--primary)]" /> {isBn ? "মন্তব্য / নোট (ঐচ্ছিক)" : "Note / Remarks (Optional)"}</label>
                        <textarea rows="2" value={note} onChange={(e) => setNote(e.target.value)} disabled={isNonCashMemo} placeholder={isBn ? "সংক্ষিপ্ত বিবরণ লিখুন..." : "Optional short note..."} className="w-full px-3 py-2.5 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--primary)]" />
                    </div>
                </div>

                {/* LIVE IMPACT PREVIEW STRIP */}
                {!isNonCashMemo && impact && (
                    <div className={`neu-card rounded-2xl p-3.5 border ${impact.low_balance_warning ? "border-amber-500/50 bg-amber-500/5" : "border-[var(--primary)]/30"}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                                {impact.low_balance_warning
                                    ? <AlertTriangle size={14} className="text-amber-600" />
                                    : <CheckCircle2 size={14} className="text-[var(--primary)]" />}
                                {isBn ? impact.summary_bn : impact.summary_en}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${impact.affects_profit ? "bg-rose-500/12 text-rose-700 dark:text-rose-300" : "bg-slate-500/12 text-slate-600 dark:text-slate-300"}`}>
                                {impact.affects_profit
                                    ? (isBn ? "লাভ-ক্ষতিতে যুক্ত হবে" : "Affects Profit & Loss")
                                    : (isBn ? "লাভ-ক্ষতিতে প্রভাব নেই" : "No Impact on P&L")}
                            </span>
                        </div>
                        {impact.entity && (
                            <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                                <span>{isBn ? "সংযুক্ত হিসাব:" : "Linked Balance:"}</span>
                                <BalanceBadge entity={impact.entity.type} value={impact.entity.before_balance} isBn={isBn} showAmount compact />
                                <span>→</span>
                                <BalanceBadge entity={impact.entity.type} value={impact.entity.after_balance} isBn={isBn} showAmount compact />
                            </div>
                        )}
                        {impactLoading && (
                            <div className="text-[10px] text-[var(--text-muted)] mt-1">{isBn ? "হিসাব আপডেট হচ্ছে..." : "Updating preview..."}</div>
                        )}
                    </div>
                )}

                {/* FOOTER ACTIONS */}
                {!isNonCashMemo && (
                    <div className="flex items-center justify-end gap-2.5">
                        <button
                            type="button"
                            onClick={() => navigate("/daily-transactions")}
                            className="h-10 px-4 rounded-xl neu-btn text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                        >
                            {isBn ? "বাতিল" : "Cancel"}
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="h-10 px-5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            <Save size={15} />
                            {submitting ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isEditMode ? (isBn ? "আপডেট করুন" : "Update Entry") : (isBn ? "সংরক্ষণ করুন" : "Save Entry"))}
                        </button>
                    </div>
                )}
            </form>
        </div>
    );
};

export default DailyTransactionForm;
