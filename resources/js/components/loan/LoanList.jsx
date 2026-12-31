import React, { useState, useEffect, useMemo, useRef } from "react";
import {
    Search, Building2, Plus, Phone, CreditCard, TrendingUp,
    Clock, Hash, Activity, RefreshCw, List, BarChart3, PieChart as PieIcon,
    MoreVertical, Wallet, FileText, AlertTriangle, CheckCircle2, Info,
    Edit2, Trash2, Percent, Layers, ArrowUpCircle, ShieldCheck, FileDown,
} from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Select from "react-select";
import {
    ResponsiveContainer, PieChart, Pie, Cell, Tooltip,
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
} from "recharts";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";
import LedgerSelect from "../report/LedgerSelect";
import BalanceBadge from "../BalanceBadge";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";
import LoanQuickPayDrawer from "./LoanQuickPayDrawer";
import LoanLifecycleModal from "./LoanLifecycleModal";
import LoanSurvivalSection from "./LoanSurvivalSection";
import {
    formatTk,
    getDaysUntil,
    getLoanCodeDisplay,
    getLoanSelectStyles,
    getNextDueSchedule,
    isLegacyLoan,
} from "./loanUiHelpers";

const LoanList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const isBn = lang === "bn";

    const canLoanReports = hasPermission("loans.view");
    const canOverview = hasPermission("loans.performance");
    const canPay = hasPermission("loans.payment");
    const canInterest = hasPermission("loans.interest_generate");
    const canSettleRenew = hasPermission("loans.settle_renew");
    const canEdit = hasPermission("loans.edit");
    const canDelete = hasPermission("loans.delete");
    const canCreate = hasPermission("loans.create");
    const canDueReport = hasPermission("reports.due_loan_employee");
    const canSchedulePdf = canLoanReports || canOverview;
    const canCertPdf = canLoanReports || canSettleRenew;

    const [activeTab, setActiveTab] = useState("list");
    const [loans, setLoans] = useState([]);
    const [depots, setDepots] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [loading, setLoading] = useState(true);

    const [payLoan, setPayLoan] = useState(null);
    const [modalState, setModalState] = useState({ loan: null, action: null });
    const [openMenuId, setOpenMenuId] = useState(null);
    const menuRef = useRef(null);

    // Task 12 Reports tab PDF filters & selectors
    const [dueLenderType, setDueLenderType] = useState("all");
    const [dueStatusFilter, setDueStatusFilter] = useState("active");
    const [dueModeFilter, setDueModeFilter] = useState("all");
    const [scheduleLoanId, setScheduleLoanId] = useState("");
    const [certLoanId, setCertLoanId] = useState("");
    const [survivalMonth, setSurvivalMonth] = useState(new Date().toISOString().slice(0, 7));

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin =
        userRole === "super-admin" || localStorage.getItem("role_id") === "1";
    const customSelectStyles = useMemo(() => getLoanSelectStyles(), []);

    const statusOptions = [
        { value: "all", label: isBn ? "সকল অবস্থা" : "All Status" },
        { value: "active", label: isBn ? "চালু" : "Active" },
        { value: "inactive", label: isBn ? "বন্ধ" : "Inactive" },
        { value: "completed", label: isBn ? "সম্পন্ন" : "Completed" },
    ];

    useEffect(() => {
        fetchLoans();
        if (isSuperAdmin) fetchDepots();
    }, [isSuperAdmin]);

    useEffect(() => {
        const handleOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setOpenMenuId(null);
            }
        };
        document.addEventListener("mousedown", handleOutside);
        return () => document.removeEventListener("mousedown", handleOutside);
    }, []);

    const fetchLoans = async () => {
        setLoading(true);
        try {
            const loanRes = await axios.get("/api/loan-list");
            setLoans(Array.isArray(loanRes.data) ? loanRes.data : []);
        } catch (error) {
            console.error("Fetch error:", error);
            SweetAlert.error(isBn ? "ত্রুটি" : "Error", isBn ? "লোনের তথ্য লোড হয়নি।" : "Failed to load loan data.");
            setLoans([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchDepots = async () => {
        try {
            const res = await axios.get("/api/depot-list");
            setDepots((res.data || []).map((d) => ({ value: String(d.id), label: d.name })));
        } catch (error) {
            console.error("Depot fetch error:", error);
        }
    };

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            isBn ? "লোন মুছে ফেলবেন?" : "Delete Loan?",
            isBn ? "এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না।" : "This action cannot be undone. Are you sure you want to proceed?"
        );
        if (!result.isConfirmed) return;
        try {
            await axios.delete(`/api/loan-delete/${id}`);
            setLoans((prev) => prev.filter((loan) => loan.id !== id));
            SweetAlert.toast(isBn ? "লোনটি মুছে ফেলা হয়েছে।" : "The loan record has been deleted.", "success");
        } catch (error) {
            SweetAlert.error(isBn ? "ত্রুটি!" : "Error!", error.response?.data?.message || (isBn ? "মুছে ফেলা যায়নি।" : "Failed to delete."));
        }
    };

    const handleLegacyInterest = async (id) => {
        const result = await SweetAlert.confirm(
            isBn ? "মাসিক সুদ তৈরি করবেন?" : "Generate Interest?",
            isBn ? "চলতি মাসের সুদ লেজারে যুক্ত হবে।" : "This will calculate monthly interest and add it to the ledger. Continue?"
        );
        if (!result.isConfirmed) return;
        setLoading(true);
        try {
            const response = await axios.post(`/api/private-loan-interest/${id}`);
            await fetchLoans();
            SweetAlert.toast(
                `${isBn ? "সুদ যুক্ত হয়েছে:" : "Interest added:"} ${formatTk(response.data.interest_amount)}`,
                "success"
            );
        } catch (error) {
            SweetAlert.error(isBn ? "ত্রুটি!" : "Error!", error.response?.data?.message || "Failed to generate interest.");
        } finally {
            setLoading(false);
        }
    };

    const handleGenerateAllInterest = async () => {
        const depotLabel = selectedDepot === "all" ? (isBn ? "সকল ডিপোর" : "all depots") : (isBn ? "নির্বাচিত ডিপোর" : "the selected depot");
        const result = await SweetAlert.confirm(
            isBn ? "সকল প্রাইভেট সুদ তৈরি করবেন?" : "Generate All Monthly Interest?",
            isBn ? `${depotLabel} চালু প্রাইভেট ইনভেস্টর লোনের মাসিক সুদ যোগ হবে।` : `Generate monthly interest for active private investor loans in ${depotLabel}?`
        );
        if (!result.isConfirmed) return;
        setLoading(true);
        try {
            const response = await axios.post("/api/all-private-loan-interest", { depot_id: selectedDepot });
            await fetchLoans();
            SweetAlert.toast(
                `${isBn ? "মোট সুদ যুক্ত:" : "Total interest added:"} ${formatTk(response.data.total_interest_added)}`,
                "success"
            );
        } catch (error) {
            SweetAlert.error(isBn ? "ত্রুটি!" : "Error!", error.response?.data?.message || "Failed to generate interest.");
        } finally {
            setLoading(false);
        }
    };

    const handleConfirmAccrueNow = async (loan) => {
        const ym = new Date().toISOString().slice(0, 7);
        try {
            await axios.post(`/api/loan-accrue/${loan.id}`, {
                year_month: ym,
                date: new Date().toISOString().split("T")[0],
            });
            SweetAlert.toast(isBn ? `${ym} মাসের সুদ যুক্ত হয়েছে!` : `Interest for ${ym} accrued!`, "success");
            fetchLoans();
        } catch (err) {
            SweetAlert.error(isBn ? "ব্যর্থ" : "Failed", err.response?.data?.message || "Could not accrue interest.");
        }
    };

    const filteredLoans = useMemo(() => {
        const q = searchTerm.toLowerCase().trim();
        return loans.filter((loan) => {
            const code = getLoanCodeDisplay(loan).toLowerCase();
            const matchesSearch =
                !q ||
                loan.lender_name?.toLowerCase().includes(q) ||
                loan.lender_phone?.toLowerCase().includes(q) ||
                code.includes(q);
            const matchesDepot = selectedDepot === "all" || String(loan.depot_id) === String(selectedDepot);
            const matchesStatus = selectedStatus === "all" || loan.status === selectedStatus;
            return matchesSearch && matchesDepot && matchesStatus;
        });
    }, [loans, searchTerm, selectedDepot, selectedStatus]);

    const depotScopedActiveLoans = useMemo(
        () =>
            loans.filter(
                (l) => l.status === "active" && (selectedDepot === "all" || String(l.depot_id) === String(selectedDepot))
            ),
        [loans, selectedDepot]
    );

    const overviewStats = useMemo(() => {
        let totalRemPrincipal = 0;
        let totalUnpaidIntCharge = 0;
        let totalDisplayPayable = 0;
        let dueSoonCount = 0;
        let dueSoonAmt = 0;
        const upcoming = [];
        const reviewQueue = [];
        const currentYM = new Date().toISOString().slice(0, 7);

        let bankP = 0;
        let privateP = 0;

        depotScopedActiveLoans.forEach((loan) => {
            const remP = Math.max(0, Number(loan.remaining_principal ?? loan.principal_amount ?? 0));
            const uInt = Math.max(0, Number(loan.unpaid_interest ?? 0));
            const uChg = Math.max(0, Number(loan.unpaid_charges ?? 0));
            const disp = typeof loan.display_balance === "number" ? loan.display_balance : -(Number(loan.current_balance_due) || 0);

            totalRemPrincipal += remP;
            totalUnpaidIntCharge += uInt + uChg;
            if (disp < 0) totalDisplayPayable += Math.abs(disp);

            if (loan.lender_type === "bank") bankP += remP;
            else privateP += remP;

            const nextDue = getNextDueSchedule(loan);
            if (nextDue) {
                const days = getDaysUntil(nextDue.due_date);
                const remInst = Math.max(0, Number(nextDue.expected_total) - Number(nextDue.paid_total || 0));
                if (days !== null && days <= 7) {
                    dueSoonCount++;
                    dueSoonAmt += remInst;
                    upcoming.push({ loan, nextDue, days, remInst });
                }
            }

            if (loan.accrual_mode === "principal_only" && loan.accrual_trigger === "manual_review" && remP > 0.01) {
                const hasThisMonth = (loan.ledgers || []).some(
                    (lg) => lg.entry_type === "interest_increase" && lg.accrual_month === currentYM
                );
                if (!hasThisMonth) {
                    const rate = Number(loan.annual_interest_rate) || 0;
                    const monthlyRate = loan.rate_period === "monthly" ? rate / 100 : (rate / 100) / 12;
                    reviewQueue.push({ loan, estInterest: Math.round(remP * monthlyRate * 100) / 100 });
                }
            }
        });

        upcoming.sort((a, b) => a.days - b.days);

        const pieData = [
            { name: isBn ? "ব্যাংক" : "Bank", value: Math.round(bankP) },
            { name: isBn ? "প্রাইভেট" : "Private", value: Math.round(privateP) },
        ].filter((d) => d.value > 0);

        const barData = depotScopedActiveLoans.slice(0, 6).map((l) => ({
            name: (l.lender_name || "Loan").slice(0, 12),
            [isBn ? "বাকি আসল" : "Rem. Principal"]: Math.round(Math.max(0, Number(l.remaining_principal ?? l.principal_amount ?? 0))),
            [isBn ? "সুদ+চার্জ" : "Int.+Charges"]: Math.round(Math.max(0, Number(l.unpaid_interest ?? 0) + Number(l.unpaid_charges ?? 0))),
        }));

        return { totalRemPrincipal, totalUnpaidIntCharge, totalDisplayPayable, dueSoonCount, dueSoonAmt, upcoming, reviewQueue, pieData, barData };
    }, [depotScopedActiveLoans, isBn]);

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredLoans.length, 1) : itemsPerPage;
    const currentItems = filteredLoans.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedDepot, selectedStatus]);

    const renderNextDuePill = (row) => {
        const nextDue = getNextDueSchedule(row);
        if (!nextDue) {
            return (
                <span className="text-[11px] text-[var(--text-muted)]">
                    {row.status === "completed" ? (isBn ? "পরিশোধিত" : "Settled") : (isBn ? "—" : "—")}
                </span>
            );
        }
        const days = getDaysUntil(nextDue.due_date);
        const rem = Math.max(0, Number(nextDue.expected_total) - Number(nextDue.paid_total || 0));
        let label = nextDue.due_date;
        let color = "var(--text-secondary)";
        let bg = "var(--bg-subtle)";
        if (days !== null && days < 0) {
            label = isBn ? `${Math.abs(days)} দিন বকেয়া` : `${Math.abs(days)}d overdue`;
            color = "var(--danger)";
            bg = "var(--danger-bg)";
        } else if (days === 0) {
            label = isBn ? "আজ পরিশোধ" : "Due Today";
            color = "var(--warning)";
            bg = "var(--warning-bg)";
        } else if (days !== null && days <= 7) {
            label = isBn ? `${days} দিন বাকি` : `In ${days}d`;
            color = "var(--info)";
            bg = "var(--info-bg)";
        }
        return (
            <div className="space-y-0.5">
                <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums"
                    style={{ color, backgroundColor: bg }}
                >
                    <Clock size={10} /> {label}
                </span>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">{formatTk(rem, 0)}</div>
            </div>
        );
    };

    const renderRowActions = (row) => {
        const legacy = isLegacyLoan(row);
        const isActive = row.status === "active";
        const isMenuOpen = openMenuId === row.id;

        return (
            <div className="flex items-center justify-end gap-1.5 relative" ref={isMenuOpen ? menuRef : null}>
                {canPay && isActive && (
                    <button
                        type="button"
                        onClick={() => setPayLoan(row)}
                        className="h-8 px-2.5 rounded-lg neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        title={isBn ? "দ্রুত পেমেন্ট" : "Quick Pay"}
                    >
                        <Wallet size={12} /> {isBn ? "পে" : "Pay"}
                    </button>
                )}
                {(canLoanReports || canOverview) && (
                    <button
                        type="button"
                        onClick={() => navigate(`/loan-analysis/${row.id}`)}
                        className="h-8 w-8 rounded-lg neu-btn text-[var(--primary)] inline-flex items-center justify-center cursor-pointer"
                        title={isBn ? "বিস্তারিত বিশ্লেষণ" : "Loan Analysis"}
                    >
                        <BarChart3 size={14} />
                    </button>
                )}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setOpenMenuId(isMenuOpen ? null : row.id)}
                        className="h-8 w-8 rounded-lg neu-btn text-[var(--text-secondary)] inline-flex items-center justify-center cursor-pointer"
                        title={isBn ? "ব্যবস্থাপনা" : "Manage"}
                    >
                        <MoreVertical size={14} />
                    </button>
                    {isMenuOpen && (
                        <div className="absolute right-0 mt-1.5 w-52 neu-card rounded-xl p-1.5 z-50 border border-[var(--neu-bevel)] space-y-0.5 text-left">
                            {canInterest && isActive && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setOpenMenuId(null);
                                        if (legacy) handleLegacyInterest(row.id);
                                        else setModalState({ loan: row, action: "accrue" });
                                    }}
                                    className="w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                                >
                                    <TrendingUp size={13} style={{ color: "var(--warning)" }} />
                                    {isBn ? "মাসিক সুদ কনফার্ম / যোগ" : "Add Month Interest"}
                                </button>
                            )}
                            {canSettleRenew && isActive && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => { setOpenMenuId(null); setModalState({ loan: row, action: "charge" }); }}
                                        className="w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                                    >
                                        <Layers size={13} style={{ color: "var(--danger)" }} />
                                        {isBn ? "ব্যাংক চার্জ / ভ্যাট যোগ" : "Add Bank Charge"}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={legacy}
                                        title={legacy ? (isBn ? "পুরোনো লোনের জন্য রিনিউ ব্যবহার করুন" : "Use Renew to upgrade an Old Mode loan") : ""}
                                        onClick={() => { setOpenMenuId(null); setModalState({ loan: row, action: "topup" }); }}
                                        className="w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-[var(--bg-hover)] text-[var(--text-primary)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        <ArrowUpCircle size={13} style={{ color: "var(--info)" }} />
                                        {isBn ? "টপ-আপ (অতিরিক্ত ঋণ)" : "Top-Up (Add Money)"}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={legacy}
                                        title={legacy ? (isBn ? "পুরোনো লোনের জন্য রিনিউ ব্যবহার করুন" : "Use Renew to upgrade an Old Mode loan") : ""}
                                        onClick={() => { setOpenMenuId(null); setModalState({ loan: row, action: "rate" }); }}
                                        className="w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-[var(--bg-hover)] text-[var(--text-primary)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        <Percent size={13} style={{ color: "var(--primary)" }} />
                                        {isBn ? "সুদের হার পরিবর্তন" : "Change Interest Rate"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setOpenMenuId(null); setModalState({ loan: row, action: "renew" }); }}
                                        className="w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                                    >
                                        <RefreshCw size={13} style={{ color: "var(--primary)" }} />
                                        {isBn ? "রিনিউ / রিফাইন্যান্স" : "Renew / Refinance"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setOpenMenuId(null); setModalState({ loan: row, action: "settle" }); }}
                                        className="w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                                    >
                                        <ShieldCheck size={13} style={{ color: "var(--success)" }} />
                                        {isBn ? "আগাম নিষ্পত্তি" : "Early Settle & Close"}
                                    </button>
                                </>
                            )}
                            <div className="my-1 border-t border-[var(--border-subtle)]" />
                            {canEdit && (
                                <button
                                    type="button"
                                    onClick={() => { setOpenMenuId(null); navigate(`/loan-update/${row.id}`); }}
                                    className="w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                                >
                                    <Edit2 size={13} /> {isBn ? "এডিট" : "Edit"}
                                </button>
                            )}
                            {canDelete && (
                                <button
                                    type="button"
                                    onClick={() => { setOpenMenuId(null); handleDelete(row.id); }}
                                    className="w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-[var(--danger-bg)] cursor-pointer"
                                    style={{ color: "var(--danger)" }}
                                >
                                    <Trash2 size={13} /> {isBn ? "মুছে ফেলুন" : "Delete"}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const columns = [
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={13} className="text-[var(--primary)]" />
                    <span>{isBn ? "ক্রমিক" : "SL"}</span>
                </div>
            ),
            width: "4%",
            align: "text-center",
            render: (_, idx) => <span className="text-[var(--text-muted)] tabular-nums">{(currentPage - 1) * effectiveItemsPerPage + idx + 1}</span>,
        },
        {
            header: <span>{isBn ? "লোন ও ঋণদাতা" : "Loan & Lender"}</span>,
            width: "22%",
            render: (row) => {
                const isBank = row.lender_type === "bank";
                const legacy = isLegacyLoan(row);
                return (
                    <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="neu-well-inline px-1.5 py-0.5 rounded text-[10px] font-bold text-[var(--primary)] tabular-nums">
                                {getLoanCodeDisplay(row)}
                            </span>
                            <span
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                                style={{
                                    backgroundColor: isBank ? "var(--info-bg)" : "var(--warning-bg)",
                                    color: isBank ? "var(--info)" : "var(--warning)",
                                }}
                            >
                                {isBank ? (isBn ? "ব্যাংক" : "Bank") : (isBn ? "প্রাইভেট" : "Private")}
                            </span>
                            {legacy && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                                    {isBn ? "পুরোনো" : "Old Mode"}
                                </span>
                            )}
                        </div>
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">{row.lender_name}</div>
                        <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 tabular-nums">
                            <Phone size={10} /> {row.lender_phone || "N/A"}
                        </div>
                    </div>
                );
            },
        },
        {
            header: <span>{isBn ? "বাকি আসল / সুদ+চার্জ" : "Principal / Int.+Chg"}</span>,
            width: "18%",
            render: (row) => {
                const remP = Number(row.remaining_principal ?? row.principal_amount ?? 0);
                const uIC = Number(row.unpaid_interest ?? 0) + Number(row.unpaid_charges ?? 0);
                return (
                    <div className="text-xs space-y-1 tabular-nums">
                        <div>
                            <span className="text-[var(--text-muted)]">{isBn ? "বাকি আসল: " : "Rem. P: "}</span>
                            <b className="text-[var(--text-primary)]">{formatTk(remP, 0)}</b>
                        </div>
                        <div>
                            <span className="text-[var(--text-muted)]">{isBn ? "সুদ+চার্জ: " : "Int+Chg: "}</span>
                            <b style={{ color: uIC > 0 ? "var(--warning)" : "var(--text-muted)" }}>{formatTk(uIC, 0)}</b>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                            {row.annual_interest_rate}% / {row.rate_period === "monthly" ? (isBn ? "মাস" : "mo") : (isBn ? "বছর" : "yr")}
                        </div>
                    </div>
                );
            },
        },
        {
            header: <span>{isBn ? "ব্যালেন্স" : "Balance"}</span>,
            width: "16%",
            render: (row) => {
                const displayBal = typeof row.display_balance === "number"
                    ? row.display_balance
                    : -(Number(row.current_balance_due) || 0);
                return (
                    <div className="space-y-1">
                        <BalanceBadge entity="loan" value={displayBal} isBn={isBn} showAmount compact />
                        <div className="text-[11px] tabular-nums" style={{ color: "var(--success)" }}>
                            {isBn ? "পরিশোধ" : "Paid"}: {formatTk(row.total_paid_amount || 0, 0)}
                        </div>
                    </div>
                );
            },
        },
        {
            header: <span>{isBn ? "পরবর্তী কিস্তি" : "Next Due"}</span>,
            width: "13%",
            render: (row) => renderNextDuePill(row),
        },
        {
            header: <span>{isBn ? "অবস্থা" : "Status"}</span>,
            width: "11%",
            align: "text-center",
            render: (row) => (
                <div className="flex flex-col items-center gap-1">
                    {isSuperAdmin && (
                        <span className="neu-well-inline text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ color: "var(--primary)" }}>
                            {row.depot?.name || "N/A"}
                        </span>
                    )}
                    <span
                        className={
                            row.status === "active"
                                ? "active-badge"
                                : row.status === "completed"
                                    ? "success-badge"
                                    : "inactive-badge"
                        }
                    >
                        <Activity size={10} />
                        {row.status === "active"
                            ? (isBn ? "চালু" : "active")
                            : row.status === "completed"
                                ? (isBn ? "সম্পন্ন" : "completed")
                                : (isBn ? "বন্ধ" : "inactive")}
                    </span>
                </div>
            ),
        },
        {
            header: <span className="block text-right">{isBn ? "অ্যাকশন" : "Actions"}</span>,
            width: "16%",
            align: "text-right",
            render: (row) => renderRowActions(row),
        },
    ];

    const handleOpenDuePdf = () => {
        const params = new URLSearchParams();
        if (dueLenderType !== "all") params.set("lender_type", dueLenderType);
        if (dueStatusFilter !== "all") params.set("status", dueStatusFilter);
        if (dueModeFilter !== "all") params.set("accrual_mode", dueModeFilter);
        if (selectedDepot !== "all") params.set("depot_id", selectedDepot);
        window.open(`/api/due-report/loan?${params.toString()}`, "_blank");
    };

    const scheduleLoanOptions = useMemo(
        () =>
            loans.map((l) => ({
                value: String(l.id),
                label: `${getLoanCodeDisplay(l)} — ${l.lender_name}`,
            })),
        [loans]
    );

    const closedLoanOptions = useMemo(
        () =>
            loans
                .filter((l) => l.status === "completed")
                .map((l) => ({
                    value: String(l.id),
                    label: `${getLoanCodeDisplay(l)} — ${l.lender_name}`,
                })),
        [loans]
    );

    const PIE_COLORS = ["var(--primary)", "var(--warning)"];

    return (
        <div className="neu-loan-list w-full p-3 sm:p-4 space-y-3.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="neu-well-inline w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ color: "var(--primary)" }}>
                        <CreditCard size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t("loan_registry", isBn ? "লোন ব্যবস্থাপনা" : "Loan Registry")}
                            </h1>
                            <span className="neu-well-inline px-2.5 py-0.5 rounded-full text-[var(--text-secondary)] text-xs font-semibold tabular-nums">
                                {filteredLoans.length}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                            {isBn
                                ? "ব্যাংক ও প্রাইভেট লোন, কিস্তি, সুদ এবং বকেয়া ব্যালেন্স এক জায়গায়।"
                                : "Track bank & private investor loans, schedules, interest, and unified due balances."}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <ListImportExport listType="loans" onImportSuccess={fetchLoans} />
                    {canCreate && (
                        <button
                            type="button"
                            onClick={() => navigate("/loan-create")}
                            className="h-9 lg:h-10 px-4 rounded-xl neu-btn-primary text-white text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <Plus size={15} /> {t("add_loan", isBn ? "নতুন লোন" : "Add Loan")}
                        </button>
                    )}
                </div>
            </div>

            {/* 3-TAB BAR */}
            <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                <button
                    type="button"
                    onClick={() => setActiveTab("list")}
                    className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${activeTab === "list" ? "neu-tab-btn--active" : ""}`}
                >
                    <List size={15} /> {isBn ? "তালিকা" : "List"}
                </button>
                {canOverview && (
                    <button
                        type="button"
                        onClick={() => setActiveTab("overview")}
                        className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${activeTab === "overview" ? "neu-tab-btn--active" : ""}`}
                    >
                        <PieIcon size={15} /> {isBn ? "ওভারভিউ" : "Overview"}
                    </button>
                )}
                {canLoanReports && (
                    <button
                        type="button"
                        onClick={() => setActiveTab("reports")}
                        className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${activeTab === "reports" ? "neu-tab-btn--active" : ""}`}
                    >
                        <BarChart3 size={15} /> {isBn ? "রিপোর্ট" : "Reports"}
                    </button>
                )}
            </div>

            {/* TAB 2: OVERVIEW */}
            {activeTab === "overview" && canOverview ? (
                <div className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                        <div className="neu-card p-3.5 rounded-2xl">
                            <div className="text-xs text-[var(--text-muted)]">{isBn ? "মোট লোন প্রদেয় (-)" : "Total Loan Payable (-)"}</div>
                            <div className="text-xl font-bold mt-1 tabular-nums" style={{ color: "var(--danger)" }}>
                                -{formatTk(overviewStats.totalDisplayPayable, 0)}
                            </div>
                        </div>
                        <div className="neu-card p-3.5 rounded-2xl">
                            <div className="text-xs text-[var(--text-muted)]">{isBn ? "বাকি আসল" : "Remaining Principal"}</div>
                            <div className="text-xl font-bold mt-1 tabular-nums text-[var(--text-primary)]">
                                {formatTk(overviewStats.totalRemPrincipal, 0)}
                            </div>
                        </div>
                        <div className="neu-card p-3.5 rounded-2xl">
                            <div className="text-xs text-[var(--text-muted)]">{isBn ? "বাকি সুদ ও চার্জ" : "Unpaid Interest & Charges"}</div>
                            <div className="text-xl font-bold mt-1 tabular-nums" style={{ color: "var(--warning)" }}>
                                {formatTk(overviewStats.totalUnpaidIntCharge, 0)}
                            </div>
                        </div>
                        <div className="neu-card p-3.5 rounded-2xl">
                            <div className="text-xs text-[var(--text-muted)]">{isBn ? "৭ দিনে / মেয়াদোত্তীর্ণ" : "Due in 7d / Overdue"}</div>
                            <div className="text-xl font-bold mt-1 tabular-nums" style={{ color: overviewStats.dueSoonCount > 0 ? "var(--danger)" : "var(--success)" }}>
                                {overviewStats.dueSoonCount} ({formatTk(overviewStats.dueSoonAmt, 0)})
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        {/* Upcoming Dues & Overdue */}
                        <div className="neu-card p-3.5 rounded-2xl space-y-2.5">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                    <AlertTriangle size={15} style={{ color: "var(--warning)" }} />
                                    {isBn ? "আসন্ন ও মেয়াদোত্তীর্ণ কিস্তি" : "Upcoming Dues & Overdue"}
                                </h3>
                                <span className="neu-chip px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums">
                                    {overviewStats.upcoming.length}
                                </span>
                            </div>
                            {overviewStats.upcoming.length === 0 ? (
                                <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                                    {isBn ? "আগামী ৭ দিনে কোনো বকেয়া কিস্তি নেই।" : "No overdue or upcoming installments in the next 7 days."}
                                </p>
                            ) : (
                                <div className="space-y-2 max-h-64 overflow-y-auto">
                                    {overviewStats.upcoming.map(({ loan, nextDue, days, remInst }) => (
                                        <div key={`${loan.id}-${nextDue.id}`} className="neu-well-inline p-2.5 rounded-xl flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                                    {loan.lender_name} · {getLoanCodeDisplay(loan)}
                                                </div>
                                                <div className="text-[11px] tabular-nums" style={{ color: days < 0 ? "var(--danger)" : "var(--warning)" }}>
                                                    {nextDue.due_date} · {formatTk(remInst, 0)} ({days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? "Today" : `in ${days}d`})
                                                </div>
                                            </div>
                                            {canPay && (
                                                <button
                                                    type="button"
                                                    onClick={() => setPayLoan(loan)}
                                                    className="h-7 px-2.5 rounded-lg neu-btn-primary text-white text-[11px] font-semibold cursor-pointer shrink-0"
                                                >
                                                    {isBn ? "পে" : "Pay"}
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Manual Interest Review Queue */}
                        <div className="neu-card p-3.5 rounded-2xl space-y-2.5">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                    <CheckCircle2 size={15} style={{ color: "var(--primary)" }} />
                                    {isBn ? "সুদ কনফার্মেশন কিউ (Manual Review)" : "Manual Interest Review Queue"}
                                </h3>
                                <span className="neu-chip px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums">
                                    {overviewStats.reviewQueue.length}
                                </span>
                            </div>
                            {overviewStats.reviewQueue.length === 0 ? (
                                <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                                    {isBn ? "চলতি মাসে সব ম্যানুয়াল লোনের সুদ কনফার্ম করা আছে।" : "All manual-review loans are accrued for this month."}
                                </p>
                            ) : (
                                <div className="space-y-2 max-h-64 overflow-y-auto">
                                    {overviewStats.reviewQueue.map(({ loan, estInterest }) => (
                                        <div key={loan.id} className="neu-well-inline p-2.5 rounded-xl flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                                    {loan.lender_name} · {getLoanCodeDisplay(loan)}
                                                </div>
                                                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                                    {isBn ? "আনুমানিক সুদ:" : "Est. Interest:"} <b style={{ color: "var(--warning)" }}>{formatTk(estInterest)}</b>
                                                </div>
                                            </div>
                                            {canInterest && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleConfirmAccrueNow(loan)}
                                                    className="h-7 px-2.5 rounded-lg neu-btn text-[11px] font-semibold text-[var(--primary)] cursor-pointer shrink-0"
                                                >
                                                    {isBn ? "কনফার্ম" : "Confirm"}
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Charts */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                        <div className="lg:col-span-5 neu-card p-3.5 rounded-2xl">
                            <h3 className="text-sm font-bold text-[var(--text-primary)] mb-2">
                                {isBn ? "ব্যাংক বনাম প্রাইভেট আসল" : "Bank vs Private Principal"}
                            </h3>
                            <div className="h-56">
                                {overviewStats.pieData.length === 0 ? (
                                    <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">{isBn ? "তথ্য নেই" : "No active loan data"}</div>
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie data={overviewStats.pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={78} paddingAngle={4}>
                                                {overviewStats.pieData.map((_, i) => (
                                                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip formatter={(val) => formatTk(val, 0)} />
                                            <Legend />
                                        </PieChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-7 neu-card p-3.5 rounded-2xl">
                            <h3 className="text-sm font-bold text-[var(--text-primary)] mb-2">
                                {isBn ? "লোনভিত্তিক আসল ও সুদ" : "Loan-Wise Principal vs Interest"}
                            </h3>
                            <div className="h-56">
                                {overviewStats.barData.length === 0 ? (
                                    <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">{isBn ? "তথ্য নেই" : "No active loan data"}</div>
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={overviewStats.barData}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                                            <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                                            <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                                            <Tooltip formatter={(val) => formatTk(val, 0)} />
                                            <Legend />
                                            <Bar dataKey={isBn ? "বাকি আসল" : "Rem. Principal"} fill="var(--primary)" radius={[6, 6, 0, 0]} />
                                            <Bar dataKey={isBn ? "সুদ+চার্জ" : "Int.+Charges"} fill="var(--warning)" radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Business Survival & DSCR Analysis */}
                    <div className="pt-2 border-t border-[var(--border-subtle)]">
                        <LoanSurvivalSection
                            depotId={selectedDepot === "all" ? null : selectedDepot}
                            showControls
                        />
                    </div>
                </div>
            ) : activeTab === "reports" && canLoanReports ? (
                /* TAB 3: REPORTS */
                <div className="space-y-3.5">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        {/* Universal Loan Ledger */}
                        <button
                            type="button"
                            onClick={() => navigate("/ledger")}
                            className="neu-card p-3.5 rounded-2xl text-left hover:scale-[1.005] transition cursor-pointer space-y-1 flex flex-col justify-center"
                        >
                            <FileText size={18} className="text-[var(--primary)]" />
                            <div className="text-sm font-bold text-[var(--text-primary)]">{isBn ? "ইউনিভার্সাল লোন লেজার" : "Universal Loan Ledger"}</div>
                            <div className="text-xs text-[var(--text-muted)]">{isBn ? "তারিখভিত্তিক ১০-কলাম ল্যান্ডস্কেপ লেজার PDF দেখুন" : "View date-range 10-column landscape ledger PDF"}</div>
                        </button>

                        {/* 12-Col Loan Due Report with Filters */}
                        {canDueReport && (
                            <div className="neu-card p-3.5 rounded-2xl space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <BarChart3 size={18} style={{ color: "var(--warning)" }} />
                                        <div>
                                            <div className="text-sm font-bold text-[var(--text-primary)]">{isBn ? "লোন বকেয়া রিপোর্ট (১২-কলাম PDF)" : "Loan Due Report (12-Col PDF)"}</div>
                                            <div className="text-[11px] text-[var(--text-muted)]">{isBn ? "ব্যাংক ও প্রাইভেট ইনভেস্টর বিভাজনসহ" : "Includes Bank vs Private split summary"}</div>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleOpenDuePdf}
                                        className="h-8 px-3 rounded-lg neu-btn-primary text-white text-xs font-semibold cursor-pointer shrink-0"
                                    >
                                        {isBn ? "PDF খুলুন" : "Open PDF"}
                                    </button>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                    <select
                                        value={dueLenderType}
                                        onChange={(e) => setDueLenderType(e.target.value)}
                                        className="h-8 px-2 rounded-lg neu-well-inline border border-[var(--neu-bevel)] text-xs text-[var(--text-primary)] bg-transparent"
                                    >
                                        <option value="all">{isBn ? "সব ধরন" : "All Types"}</option>
                                        <option value="bank">{isBn ? "ব্যাংক" : "Bank"}</option>
                                        <option value="private_investor">{isBn ? "প্রাইভেট" : "Private"}</option>
                                    </select>
                                    <select
                                        value={dueStatusFilter}
                                        onChange={(e) => setDueStatusFilter(e.target.value)}
                                        className="h-8 px-2 rounded-lg neu-well-inline border border-[var(--neu-bevel)] text-xs text-[var(--text-primary)] bg-transparent"
                                    >
                                        <option value="active">{isBn ? "চালু" : "Active"}</option>
                                        <option value="completed">{isBn ? "বন্ধ" : "Closed"}</option>
                                        <option value="all">{isBn ? "সব অবস্থা" : "All Status"}</option>
                                    </select>
                                    <select
                                        value={dueModeFilter}
                                        onChange={(e) => setDueModeFilter(e.target.value)}
                                        className="h-8 px-2 rounded-lg neu-well-inline border border-[var(--neu-bevel)] text-xs text-[var(--text-primary)] bg-transparent"
                                    >
                                        <option value="all">{isBn ? "সব মোড" : "All Modes"}</option>
                                        <option value="principal_only">{isBn ? "নতুন মোড" : "New Mode"}</option>
                                        <option value="legacy_total">{isBn ? "পুরোনো মোড" : "Old Mode"}</option>
                                    </select>
                                </div>
                            </div>
                        )}

                        {/* EMI / Payment Schedule PDF */}
                        {canSchedulePdf && (
                            <div className="neu-card p-3.5 rounded-2xl space-y-2.5">
                                <div className="flex items-center gap-2">
                                    <FileDown size={18} className="text-[var(--primary)]" />
                                    <div>
                                        <div className="text-sm font-bold text-[var(--text-primary)]">{isBn ? "EMI / কিস্তি শিডিউল PDF" : "EMI / Payment Schedule PDF"}</div>
                                        <div className="text-[11px] text-[var(--text-muted)]">{isBn ? "একটি লোন বেছে কিস্তির তালিকা PDF খুলুন" : "Select a loan to open its schedule PDF"}</div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="flex-1 min-w-0">
                                        <Select
                                            options={scheduleLoanOptions}
                                            value={scheduleLoanOptions.find((o) => o.value === scheduleLoanId) || null}
                                            onChange={(opt) => setScheduleLoanId(opt?.value || "")}
                                            styles={customSelectStyles}
                                            placeholder={isBn ? "লোন নির্বাচন করুন..." : "Select a loan..."}
                                            isSearchable
                                            isClearable
                                            menuPortalTarget={document.body}
                                            menuPosition="fixed"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        disabled={!scheduleLoanId}
                                        onClick={() => window.open(`/api/loan-schedule-pdf/${scheduleLoanId}`, "_blank")}
                                        className="h-10 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-45 shrink-0"
                                    >
                                        {isBn ? "শিডিউল PDF" : "Open Schedule"}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Closure Certificate PDF */}
                        {canCertPdf && (
                            <div className="neu-card p-3.5 rounded-2xl space-y-2.5">
                                <div className="flex items-center gap-2">
                                    <ShieldCheck size={18} style={{ color: "var(--success)" }} />
                                    <div>
                                        <div className="text-sm font-bold text-[var(--text-primary)]">{isBn ? "লোন ক্লোজার সার্টিফিকেট PDF" : "Loan Closure Certificate PDF"}</div>
                                        <div className="text-[11px] text-[var(--text-muted)]">{isBn ? "সম্পন্ন বা রিনিউ হওয়া লোনের প্রত্যয়নপত্র" : "Only available for completed/closed loans"}</div>
                                    </div>
                                </div>
                                {closedLoanOptions.length === 0 ? (
                                    <p className="text-xs text-[var(--text-muted)] neu-well-inline px-3 py-2 rounded-xl">
                                        {isBn ? "এখনো কোনো বন্ধ/সম্পন্ন লোন নেই।" : "No closed loans available yet."}
                                    </p>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <div className="flex-1 min-w-0">
                                            <Select
                                                options={closedLoanOptions}
                                                value={closedLoanOptions.find((o) => o.value === certLoanId) || null}
                                                onChange={(opt) => setCertLoanId(opt?.value || "")}
                                                styles={customSelectStyles}
                                                placeholder={isBn ? "বন্ধ লোন নির্বাচন করুন..." : "Select closed loan..."}
                                                isSearchable
                                                isClearable
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            disabled={!certLoanId}
                                            onClick={() => window.open(`/api/loan-closure-certificate-pdf/${certLoanId}`, "_blank")}
                                            className="h-10 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-45 shrink-0"
                                        >
                                            {isBn ? "সনদ PDF" : "Open Certificate"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Monthly Loan Obligation & Survival PDF */}
                        {canOverview && (
                            <div className="neu-card p-3.5 rounded-2xl space-y-2.5 lg:col-span-2">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-2">
                                        <ShieldCheck size={18} style={{ color: "var(--primary)" }} />
                                        <div>
                                            <div className="text-sm font-bold text-[var(--text-primary)]">
                                                {isBn ? "মাসিক লোন দায় ও ব্যবসার টিকে থাকা (Survival & DSCR) PDF" : "Monthly Loan Obligation & Survival (DSCR) PDF"}
                                            </div>
                                            <div className="text-[11px] text-[var(--text-muted)]">
                                                {isBn ? "লাভ বনাম লোনের কিস্তি, আসল, মালিকের উত্তোলন ও DSCR রিপোর্ট" : "Profit vs debt service, principal, owner drawings & dual-basis DSCR report"}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <input
                                            type="month"
                                            value={survivalMonth}
                                            onChange={(e) => setSurvivalMonth(e.target.value)}
                                            className="h-9 px-2.5 rounded-xl neu-well-inline border border-[var(--neu-bevel)] text-xs text-[var(--text-primary)] bg-transparent"
                                        />
                                        <button
                                            type="button"
                                            disabled={isSuperAdmin && selectedDepot === "all"}
                                            title={isSuperAdmin && selectedDepot === "all" ? (isBn ? "প্রথমে একটি ডিপো নির্বাচন করুন" : "Select a depot first") : ""}
                                            onClick={() => {
                                                const params = new URLSearchParams({ month: survivalMonth });
                                                if (selectedDepot !== "all") params.set("depot_id", selectedDepot);
                                                window.open(`/api/loan-survival-pdf?${params.toString()}`, "_blank");
                                            }}
                                            className="h-9 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                        >
                                            {isBn ? "Survival PDF খুলুন" : "Open Survival PDF"}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <LedgerSelect
                        lockedType="loan"
                        externalDepot={selectedDepot === "all" ? "" : selectedDepot}
                    />
                </div>
            ) : (
                /* TAB 1: LIST */
                <>
                    <div className="neu-card p-2.5 sm:p-3">
                        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                            <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl w-full md:flex-1 min-w-0 border border-[var(--neu-bevel)]">
                                <Search className="text-[var(--text-muted)] shrink-0" size={16} />
                                <input
                                    type="text"
                                    placeholder={isBn ? "কোড, ঋণদাতার নাম বা ফোন দিয়ে খুঁজুন..." : "Search loan code, lender, or phone..."}
                                    className="w-full h-full !bg-transparent !border-0 !shadow-none !p-0 outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                            {isSuperAdmin && (
                                <div className="w-full md:w-48 shrink-0">
                                    <Select
                                        options={[{ value: "all", label: isBn ? "সকল ডিপো" : "All Depots" }, ...depots]}
                                        value={[{ value: "all", label: isBn ? "সকল ডিপো" : "All Depots" }, ...depots].find((d) => d.value === selectedDepot) || null}
                                        onChange={(opt) => setSelectedDepot(opt ? opt.value : "all")}
                                        styles={customSelectStyles}
                                        placeholder={isBn ? "ডিপো..." : "Depot..."}
                                        isSearchable
                                        isClearable
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                    />
                                </div>
                            )}
                            <div className="w-full md:w-40 shrink-0">
                                <Select
                                    options={statusOptions}
                                    value={statusOptions.find((opt) => opt.value === selectedStatus) || statusOptions[0]}
                                    onChange={(opt) => setSelectedStatus(opt ? opt.value : "all")}
                                    styles={customSelectStyles}
                                    isSearchable={false}
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>
                            {canInterest && (
                                <button
                                    type="button"
                                    onClick={handleGenerateAllInterest}
                                    disabled={loading}
                                    className="h-10 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer"
                                >
                                    {loading ? <RefreshCw size={14} className="animate-spin" /> : <TrendingUp size={14} />}
                                    {isBn ? "সকল প্রাইভেট সুদ" : "All Interests/Mo"}
                                </button>
                            )}
                        </div>
                    </div>

                    <Table
                        columns={columns}
                        data={currentItems}
                        rowAnimation="dr-row-slide-left"
                        loading={loading}
                        totalItems={filteredLoans.length}
                        itemsPerPage={effectiveItemsPerPage}
                        itemsPerPageValue={itemsPerPage}
                        onItemsPerPageChange={setItemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                    />
                </>
            )}

            {/* QUICK PAY DRAWER */}
            <LoanQuickPayDrawer
                loan={payLoan}
                isOpen={Boolean(payLoan)}
                onClose={() => setPayLoan(null)}
                onSuccess={fetchLoans}
                isBn={isBn}
                canSettle={canSettleRenew}
            />

            {/* LIFECYCLE MODALS */}
            <LoanLifecycleModal
                loan={modalState.loan}
                action={modalState.action}
                onClose={() => setModalState({ loan: null, action: null })}
                onSuccess={fetchLoans}
                isBn={isBn}
            />
        </div>
    );
};

export default LoanList;
