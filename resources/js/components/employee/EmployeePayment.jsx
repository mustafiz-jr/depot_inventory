import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import {
    Calendar,
    FileText,
    User,
    ArrowLeft,
    Building2,
    Wallet,
    Save,
    CheckCircle2,
} from "lucide-react";
import Select from "react-select";
import { useLanguage } from "../../context/LanguageContext";

const ENTRY_TYPES = [
    { value: "salary pay", label: "Salary", bn: "বেতন" },
    { value: "ta da", label: "TA/DA", bn: "টিএ/ডিএ" },
    { value: "advance", label: "Advance", bn: "অগ্রিম" },
    { value: "bonus", label: "Bonus", bn: "বোনাস" },
];

const EmployeePayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const { t: tr, lang } = useLanguage();
    const isBn = lang === "bn";

    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [employees, setEmployees] = useState([]);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentBalance, setCurrentBalance] = useState(null);
    const [isBalanceLoading, setIsBalanceLoading] = useState(false);
    const [monthlySummary, setMonthlySummary] = useState(null);
    const [isSummaryLoading, setIsSummaryLoading] = useState(false);

    const [formData, setFormData] = useState({
        employee_id: "",
        depot_id: "",
        employee_name: "",
        month: new Date().toISOString().slice(0, 7),
        base_salary: "",
        bonus: "0",
        deduction: "0",
        net_salary: "0",
        payment_date: new Date().toISOString().split("T")[0],
        payment_type: "salary pay",
        status: "pending",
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

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const [empRes, depotRes] = await Promise.all([
                    axios.get("/api/employee-list", config),
                    userRole === "super-admin"
                        ? axios.get("/api/depot-list", config)
                        : Promise.resolve({ data: [] }),
                ]);

                setEmployees(empRes.data || []);
                if (userRole === "super-admin") setDepots(depotRes.data || []);

                if (isEditMode) {
                    const editRes = await axios.get(`/api/employee-salary-details/${id}`, config);
                    const data = editRes.data;
                    setFormData({
                        employee_id: data.employee_id,
                        depot_id: data.depot_id,
                        employee_name: data.employee?.name || "",
                        month: data.month || "",
                        base_salary: data.base_salary != null ? data.base_salary.toString() : "",
                        bonus: data.bonus != null ? data.bonus.toString() : "0",
                        deduction: data.deduction != null ? data.deduction.toString() : "0",
                        net_salary: data.net_salary?.toString() || "0",
                        payment_date: data.payment_date || new Date().toISOString().split("T")[0],
                        payment_type: data.payment_type || "salary pay",
                        status: data.status || "pending",
                        note: data.note || "",
                    });
                    setSelectedDepot(data.depot_id);
                    fetchBalance(data.employee_id);
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, userRole, isEditMode]);

    const fetchBalance = async (empId) => {
        if (!empId) return;
        setIsBalanceLoading(true);
        try {
            const response = await axios.get(`/api/employee-current-balance/${empId}`, getAuthConfig());
            setCurrentBalance(parseFloat(response.data.balance || 0));
        } catch (_) {
            setCurrentBalance(0);
        } finally {
            setIsBalanceLoading(false);
        }
    };

    const fetchMonthlySummary = async (empId, month) => {
        if (!empId || !month) {
            setMonthlySummary(null);
            return;
        }
        setIsSummaryLoading(true);
        try {
            const response = await axios.get(
                `/api/employee-monthly-summary?employee_id=${empId}&month=${month}`,
                getAuthConfig()
            );
            setMonthlySummary(response.data?.data || null);
        } catch (_) {
            setMonthlySummary(null);
        } finally {
            setIsSummaryLoading(false);
        }
    };

    useEffect(() => {
        if (formData.employee_id && formData.month) {
            fetchMonthlySummary(formData.employee_id, formData.month);
        } else {
            setMonthlySummary(null);
        }
    }, [formData.employee_id, formData.month]);

    const depotOptions = depots.map((d) => ({ value: d.id, label: d.name }));

    const filteredEmployeeOptions = employees
        .filter((emp) => !selectedDepot || emp.depot_id === parseInt(selectedDepot, 10))
        .map((emp) => ({
            value: emp.id,
            label: `${emp.name} (${emp.designation || emp.phone || "Staff"})`,
            emp_data: emp,
        }));

    const selectedEmpObj =
        filteredEmployeeOptions.find((e) => e.value === formData.employee_id) || null;

    const handleEmployeeChange = (selected) => {
        if (!selected) {
            setFormData((prev) => ({
                ...prev,
                employee_id: "",
                employee_name: "",
                depot_id: "",
                base_salary: "",
                bonus: "0",
                deduction: "0",
                net_salary: "0",
            }));
            setCurrentBalance(null);
            setMonthlySummary(null);
            return;
        }
        const emp = selected.emp_data;
        setFormData((prev) => ({
            ...prev,
            employee_id: emp.id,
            employee_name: emp.name,
            depot_id: emp.depot_id,
            base_salary: "",
            bonus: "0",
            deduction: "0",
            net_salary: "0",
        }));
        fetchBalance(emp.id);
    };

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
        if (["base_salary", "bonus", "deduction"].includes(name)) {
            setFormData((prev) => ({ ...prev, [name]: handleDecimalChange(value) }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    useEffect(() => {
        const base = parseFloat(formData.base_salary) || 0;
        const bonus = parseFloat(formData.bonus) || 0;
        const deduction = parseFloat(formData.deduction) || 0;
        setFormData((prev) => ({ ...prev, net_salary: (base + bonus - deduction).toString() }));
    }, [formData.base_salary, formData.bonus, formData.deduction]);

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

    const netSalary = parseFloat(formData.net_salary) || 0;

    const handleSubmit = async (e) => {
        e.preventDefault();

        const finalDepotId = userRole === "super-admin" ? selectedDepot : userDepotId;
        if (!finalDepotId) return SweetAlert.error("Error", "Please select a depot.");
        if (!formData.employee_id) return SweetAlert.error("Error", "Select an employee.");
        if (netSalary <= 0) return SweetAlert.error("Invalid Amount", "Net payable must be positive.");

        const result = await SweetAlert.confirm(
            isEditMode ? "Update Record?" : "Confirm Payment?",
            `Confirming for ${formData.employee_name} - ৳${formatCurrency(netSalary)}`
        );
        if (!result.isConfirmed) return;

        setIsSubmitting(true);
        const endpoint = isEditMode
            ? `/api/employee-salary-update/${id}`
            : "/api/employee-salary-pay";

        const payload = {
            ...formData,
            depot_id: finalDepotId,
            base_salary: parseFloat(formData.base_salary) || 0,
            bonus: parseFloat(formData.bonus) || 0,
            deduction: parseFloat(formData.deduction) || 0,
            net_salary: netSalary,
        };

        try {
            await axios.post(endpoint, payload, getAuthConfig());
            SweetAlert.toast("Record saved successfully.", "success");
            if (isEditMode) {
                navigate(-1);
            } else {
                const empId = formData.employee_id;
                setFormData((prev) => ({
                    ...prev,
                    base_salary: "",
                    bonus: "0",
                    deduction: "0",
                    net_salary: "0",
                    note: "",
                }));
                fetchBalance(empId);
                fetchMonthlySummary(empId, formData.month);
            }
        } catch (error) {
            SweetAlert.error("Failed", error.response?.data?.message || "Submit failed.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="p-3 sm:p-4 lg:p-5 w-full space-y-2.5">
            {/* Voucher Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-2.5">
                    <span className="w-10 h-10 rounded bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                        <Wallet size={19} />
                    </span>
                    <div>
                        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                            {isEditMode ? tr("edit_salary_voucher", "Edit Salary Voucher") : tr("employee_payment_voucher", "Employee Payment Voucher")}
                        </h1>
                        <p className="text-xs text-[var(--text-secondary)]">
                            {tr("employee_voucher_sub", "Record salary, advance, bonus, TA/DA, or product-purchase deductions.")}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/employee-portal")}
                    className="h-9 px-3.5 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0"
                >
                    <ArrowLeft size={14} /> {isBn ? "কর্মচারী পোর্টাল" : "Employee Portal"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden !rounded-md !shadow-none">
                {/* VOUCHER TYPE BAR */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)]">
                        {isBn ? "১. কর্মচারী ও মাসের বিবরণ" : "1. Employee & Period Details"}
                    </span>
                    <div className="inline-flex flex-wrap p-0.5 rounded border border-[var(--border)] bg-[var(--bg-card)] gap-0.5">
                        {ENTRY_TYPES.map((t) => {
                            const active = formData.payment_type === t.value;
                            return (
                                <button
                                    key={t.value}
                                    type="button"
                                    disabled={isEditMode}
                                    onClick={() => setFormData((prev) => ({ ...prev, payment_type: t.value }))}
                                    className="px-3 py-1.5 rounded-sm text-xs font-semibold transition disabled:opacity-60"
                                    style={{
                                        backgroundColor: active ? "var(--primary)" : "transparent",
                                        color: active ? "#ffffff" : "var(--text-secondary)",
                                    }}
                                >
                                    {isBn ? t.bn : t.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* SECTION 1 */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-end">
                        {userRole === "super-admin" && (
                            <div className="lg:col-span-3">
                                <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                    <Building2 size={13} className="text-[var(--primary)]" /> {isBn ? "ডিপো" : "Depot"}
                                </label>
                                <Select
                                    options={depotOptions}
                                    value={depotOptions.find((opt) => opt.value === parseInt(selectedDepot, 10)) || null}
                                    onChange={(s) => {
                                        setSelectedDepot(s ? s.value : "");
                                        setFormData((p) => ({
                                            ...p,
                                            employee_id: "",
                                            base_salary: "",
                                            bonus: "0",
                                            deduction: "0",
                                            net_salary: "0",
                                        }));
                                        setCurrentBalance(null);
                                        setMonthlySummary(null);
                                    }}
                                    isClearable
                                    placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Select depot..."}
                                    classNamePrefix="react-select"
                                    styles={customSelectStyles}
                                />
                            </div>
                        )}

                        <div className={userRole === "super-admin" ? "lg:col-span-3" : "lg:col-span-4"}>
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <User size={13} className="text-[var(--primary)]" /> {isBn ? "কর্মচারী" : "Employee"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={filteredEmployeeOptions}
                                value={selectedEmpObj}
                                onChange={handleEmployeeChange}
                                isLoading={isLoading}
                                isClearable
                                placeholder={isBn ? "কর্মচারী সার্চ করুন..." : "Search employee..."}
                                classNamePrefix="react-select"
                                styles={customSelectStyles}
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <Calendar size={13} className="text-[var(--primary)]" /> {isBn ? "বেতনের মাস" : "Salary Month"}
                            </label>
                            <input
                                type="month"
                                name="month"
                                value={formData.month}
                                onChange={handleChange}
                                required
                                className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <Calendar size={13} className="text-[var(--primary)]" /> {isBn ? "পরিশোধের তারিখ" : "Payment Date"}
                            </label>
                            <input
                                type="date"
                                name="payment_date"
                                value={formData.payment_date}
                                onChange={handleChange}
                                required
                                className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                            />
                        </div>

                        <div className={userRole === "super-admin" ? "lg:col-span-2" : "lg:col-span-4"}>
                            <div
                                className="h-[36px] px-3 rounded border flex items-center justify-between gap-2"
                                style={{
                                    backgroundColor:
                                        currentBalance === null
                                            ? "var(--bg-subtle)"
                                            : currentBalance < 0
                                                ? "var(--danger-bg)"
                                                : "var(--success-bg)",
                                    borderColor:
                                        currentBalance === null
                                            ? "var(--border)"
                                            : currentBalance < 0
                                                ? "var(--danger-border)"
                                                : "var(--success-border)",
                                }}
                            >
                                <span className="text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
                                    {isBalanceLoading
                                        ? (isBn ? "যাচাই হচ্ছে..." : "Checking...")
                                        : currentBalance === null
                                            ? (isBn ? "ব্যালেন্স" : "Balance")
                                            : currentBalance > 0
                                                ? (isBn ? "প্রদেয়" : "Payable")
                                                : currentBalance < 0
                                                    ? (isBn ? "অগ্রিম" : "Advance")
                                                    : (isBn ? "পরিশোধিত" : "Settled")}
                                </span>
                                <span
                                    className="text-sm font-bold tabular-nums truncate"
                                    style={{
                                        color:
                                            currentBalance === null
                                                ? "var(--text-muted)"
                                                : currentBalance > 0
                                                    ? "var(--danger)"
                                                    : "var(--success)",
                                    }}
                                >
                                    {currentBalance === null ? "৳0.00" : money(currentBalance)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* LIVE MONTHLY CALCULATION SUMMARY PANEL */}
                {formData.employee_id && formData.month && (
                    <div className="px-3 sm:px-3.5 py-2.5 border-b border-[var(--border)] bg-[var(--bg-subtle)]">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <span className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)]">
                                {isBn
                                    ? `মাসিক বেতন ও অগ্রিম হিসাব (${formData.month})`
                                    : `Monthly Salary & Advance Summary (${formData.month})`}
                            </span>
                            {isSummaryLoading ? (
                                <span className="text-[11px] text-[var(--text-muted)]">
                                    {isBn ? "হিসাব লোড হচ্ছে..." : "Loading summary..."}
                                </span>
                            ) : monthlySummary ? (
                                <span
                                    className="text-[10px] font-semibold px-2 py-0.5 rounded border"
                                    style={{
                                        backgroundColor: monthlySummary.is_salary_generated
                                            ? "var(--success-bg)"
                                            : "var(--warning-bg, var(--bg-card))",
                                        borderColor: monthlySummary.is_salary_generated
                                            ? "var(--success-border)"
                                            : "var(--border)",
                                        color: monthlySummary.is_salary_generated
                                            ? "var(--success)"
                                            : "var(--text-secondary)",
                                    }}
                                >
                                    {monthlySummary.is_salary_generated
                                        ? (isBn ? "বেতন জেনারেট হয়েছে" : "Salary Generated")
                                        : (isBn ? "আনুমানিক (এখনো জেনারেট হয়নি)" : "Projected (Not Generated Yet)")}
                                </span>
                            ) : null}
                        </div>

                        {monthlySummary && (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                                <div className="p-2 rounded border border-[var(--border)] bg-[var(--bg-card)]">
                                    <div className="text-[10px] text-[var(--text-muted)]">
                                        {isBn ? "মূল বেতন" : "Basic Salary"}
                                    </div>
                                    <div className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                                        {money(monthlySummary.calculation?.base_salary)}
                                    </div>
                                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                                        {isBn
                                            ? `শুক্রবার: ${monthlySummary.calculation?.worked_fridays ?? 0}/${monthlySummary.calculation?.mandatory_fridays ?? 0}`
                                            : `Fri: ${monthlySummary.calculation?.worked_fridays ?? 0}/${monthlySummary.calculation?.mandatory_fridays ?? 0}`}
                                    </div>
                                </div>

                                <div className="p-2 rounded border border-[var(--border)] bg-[var(--bg-card)]">
                                    <div className="text-[10px] text-[var(--text-muted)]">
                                        {isBn ? "ফ্রাইডে বোনাস (+)" : "Friday Bonus (+)"}
                                    </div>
                                    <div className="text-xs font-bold tabular-nums" style={{ color: "var(--success)" }}>
                                        +{money(monthlySummary.calculation?.friday_bonus)}
                                    </div>
                                </div>

                                <div className="p-2 rounded border border-[var(--border)] bg-[var(--bg-card)]">
                                    <div className="text-[10px] text-[var(--text-muted)]">
                                        {isBn ? "কর্তন (-)" : "Deduction (-)"}
                                    </div>
                                    <div className="text-xs font-bold tabular-nums" style={{ color: "var(--danger)" }}>
                                        -{money(monthlySummary.calculation?.deduction)}
                                    </div>
                                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                                        {isBn
                                            ? `শুক্র: ${monthlySummary.calculation?.friday_deduction ?? 0} | অনু: ${monthlySummary.calculation?.regular_deduction ?? 0}`
                                            : `Fri: ${monthlySummary.calculation?.friday_deduction ?? 0} | Reg: ${monthlySummary.calculation?.regular_deduction ?? 0}`}
                                    </div>
                                </div>

                                <div className="p-2 rounded border border-[var(--border)] bg-[var(--bg-card)]">
                                    <div className="text-[10px] text-[var(--text-muted)]">
                                        {isBn ? "মোট অর্জিত + টিএ/ডিএ" : "Earned + TA/DA"}
                                    </div>
                                    <div className="text-xs font-bold tabular-nums text-[var(--primary)]">
                                        {money(monthlySummary.total_payable_month)}
                                    </div>
                                    {monthlySummary.ta_da_generated > 0 && (
                                        <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                                            {isBn
                                                ? `টিএ/ডিএ: +${monthlySummary.ta_da_generated}`
                                                : `TA/DA: +${monthlySummary.ta_da_generated}`}
                                        </div>
                                    )}
                                </div>

                                <div className="p-2 rounded border border-[var(--border)] bg-[var(--bg-card)]">
                                    <div className="text-[10px] text-[var(--text-muted)]">
                                        {isBn ? "ইতিমধ্যে প্রদান / অগ্রিম" : "Paid / Advance"}
                                    </div>
                                    <div className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                                        -{money(monthlySummary.total_paid_month)}
                                    </div>
                                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                                        {isBn
                                            ? `অগ্রিম: ${monthlySummary.total_advance_paid ?? 0}`
                                            : `Adv: ${monthlySummary.total_advance_paid ?? 0}`}
                                    </div>
                                </div>

                                <div
                                    className="p-2 rounded border"
                                    style={{
                                        backgroundColor:
                                            monthlySummary.month_net_difference > 0
                                                ? "var(--primary-soft)"
                                                : monthlySummary.month_net_difference < 0
                                                    ? "var(--success-bg)"
                                                    : "var(--bg-card)",
                                        borderColor:
                                            monthlySummary.month_net_difference > 0
                                                ? "var(--primary)"
                                                : monthlySummary.month_net_difference < 0
                                                    ? "var(--success-border)"
                                                    : "var(--border)",
                                    }}
                                >
                                    <div className="text-[10px] font-medium text-[var(--text-secondary)]">
                                        {monthlySummary.month_net_difference > 0
                                            ? (isBn ? "অবশিষ্ট প্রদেয়" : "Remaining Payable")
                                            : monthlySummary.month_net_difference < 0
                                                ? (isBn ? "অগ্রিম বাকি" : "Advance Remaining")
                                                : (isBn ? "সমন্বিত" : "Settled")}
                                    </div>
                                    <div
                                        className="text-sm font-bold tabular-nums"
                                        style={{
                                            color:
                                                monthlySummary.month_net_difference > 0
                                                    ? "var(--primary)"
                                                    : monthlySummary.month_net_difference < 0
                                                        ? "var(--success)"
                                                        : "var(--text-primary)",
                                        }}
                                    >
                                        {money(monthlySummary.month_net_difference)}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* SECTION 2: AMOUNTS */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] mb-3">
                        {isBn ? "২. পেমেন্ট হিসাব" : "2. Payment Calculation"}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                        <div>
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {isBn ? "মূল পরিমাণ (টাকা)" : "Base Amount (BDT)"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                name="base_salary"
                                type="text"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={formatCurrency(formData.base_salary)}
                                onChange={handleChange}
                                required
                                className="w-full h-11 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-base font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {isBn ? "বোনাস" : "Bonus"}
                            </label>
                            <input
                                name="bonus"
                                type="text"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={formatCurrency(formData.bonus)}
                                onChange={handleChange}
                                className="w-full h-11 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-base font-semibold tabular-nums text-[var(--text-primary)] focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {isBn ? "অন্যান্য কর্তন (জরিমানা / পণ্য ক্রয়)" : "Other Deduction (Fine / Purchase)"}
                            </label>
                            <input
                                name="deduction"
                                type="text"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={formatCurrency(formData.deduction)}
                                onChange={handleChange}
                                className="w-full h-11 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-base font-semibold tabular-nums text-[var(--text-primary)] focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-medium text-[var(--primary)] block mb-1.5">
                                {isBn ? "নিট প্রদেয়" : "Net Payable"}
                            </label>
                            <div
                                className="w-full h-11 px-3 rounded border flex items-center text-lg font-bold tabular-nums"
                                style={{
                                    backgroundColor: "var(--primary-soft)",
                                    borderColor: "var(--primary)",
                                    color: "var(--primary)",
                                }}
                            >
                                ৳{formatCurrency(netSalary.toFixed(2))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION 3: NARRATION */}
                <div className="p-3 sm:p-3.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                        <FileText size={13} className="text-[var(--primary)]" /> {tr("note_remarks", "Narration / Remarks")}
                    </label>
                    <textarea
                        rows="2"
                        name="note"
                        value={formData.note}
                        onChange={handleChange}
                        placeholder={isBn ? "ঐচ্ছিক মন্তব্য লিখুন..." : "Optional remarks..."}
                        className="w-full rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] px-3 py-2 text-sm resize-none focus:outline-none"
                    />
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? "সরাসরি কর্মচারী লেজারে পোস্ট হবে "
                            : "Posts directly to Employee Ledger"}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="h-10 px-4 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold"
                        >
                            {tr("cancel", "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="h-10 px-5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Save size={15} />
                            {isSubmitting ? tr("processing", "Posting...") : isEditMode ? tr("update_voucher", "Update Voucher") : tr("post_payment", "Post Payment")}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default EmployeePayment;
