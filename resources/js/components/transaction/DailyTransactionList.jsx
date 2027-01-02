import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
    Plus,
    Search,
    DollarSign,
    Printer,
    Banknote,
    Landmark,
    Smartphone,
    Save,
    Settings2,
    ArrowLeftRight,
} from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import { openPdfInNewTab } from "../../utils/openPdf";
import Table from "../table/Table";
import Select from "react-select";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const EMPTY_SUMMARY = {
    cash_base_opening: 0,
    cash_opening_balance: 0,
    cash_inflow: 0,
    cash_outflow: 0,
    cash_closing_balance: 0,
    cash_in_hand: 0,
    bank_base_opening: 0,
    bank_opening_balance: 0,
    bank_inflow: 0,
    bank_outflow: 0,
    bank_closing_balance: 0,
    bank_balance: 0,
    mobile_bank_base_opening: 0,
    mobile_bank_opening_balance: 0,
    mobile_bank_inflow: 0,
    mobile_bank_outflow: 0,
    mobile_bank_closing_balance: 0,
    total_bank_closing: 0,
    total_liquid_balance: 0,
    operational_income: 0,
    operational_expense: 0,
};

const DailyTransactionList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const { hasPermission, refreshPermissions } = usePermissions();
    const canManageOpening = hasPermission("daily_transaction.opening_bank_balance");
    const today = new Date().toISOString().split("T")[0];

    const [transactions, setTransactions] = useState([]);
    const [summary, setSummary] = useState(EMPTY_SUMMARY);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDate, setSelectedDate] = useState(today);
    const [typeFilter, setTypeFilter] = useState("");
    const [methodFilter, setMethodFilter] = useState("");
    const [flowFilter, setFlowFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const userDepotId = localStorage.getItem("depot_id");
    const isSuperAdmin = userRole === "super-admin" || localStorage.getItem("role_id") === "1";
    const [depotOptions, setDepotOptions] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("all");

    // Opening Balances Setup State
    const [openingCashInput, setOpeningCashInput] = useState("0");
    const [openingBankInput, setOpeningBankInput] = useState("0");
    const [openingMobileInput, setOpeningMobileInput] = useState("0");
    const [savingOpening, setSavingOpening] = useState(false);

    // Physical Cash Reconciliation Gap State (mobile-friendly quick check)
    const [physicalCashInput, setPhysicalCashInput] = useState("");

    const activeOpeningDepotId = isSuperAdmin
        ? (selectedDepot && selectedDepot !== "all" ? selectedDepot : "")
        : (userDepotId || "");

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "var(--primary)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.875rem",
            minHeight: "40px",
            boxShadow: state.isFocused
                ? "0 0 0 2px color-mix(in srgb, var(--primary) 22%, transparent), var(--neu-inset-sm)"
                : "var(--neu-inset-sm)",
            transition: "all 150ms ease",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 60,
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

    const formatAmount = (val) =>
        Number(val || 0).toLocaleString(isBn ? "bn-BD" : "en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    const currencySuffix = isBn ? "টাকা" : "TK";

    useEffect(() => {
        if (!isSuperAdmin) return;
        axios
            .get("/api/depot-list")
            .then((response) => {
                const options = [
                    { value: "all", label: isBn ? "সকল ডিপো" : "ALL DEPOTS" },
                    ...(response.data || []).map((d) => ({
                        value: String(d.id),
                        label: d.name.toUpperCase(),
                    })),
                ];
                setDepotOptions(options);
            })
            .catch((error) => {
                console.error("Error fetching depots:", error);
            });
    }, [isSuperAdmin, isBn]);

    const fetchOpeningBalances = useCallback(async () => {
        if (!canManageOpening || !activeOpeningDepotId) return;
        try {
            const res = await axios.get("/api/daily-transaction-opening-balances", {
                params: { depot_id: activeOpeningDepotId },
            });
            setOpeningCashInput(String(res.data?.opening_cash_balance ?? 0));
            setOpeningBankInput(String(res.data?.opening_bank_balance ?? 0));
            setOpeningMobileInput(String(res.data?.opening_mobile_bank_balance ?? 0));
        } catch (err) {
            console.error("Failed to fetch opening balances:", err);
        }
    }, [canManageOpening, activeOpeningDepotId]);

    useEffect(() => {
        fetchOpeningBalances();
    }, [fetchOpeningBalances]);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (searchTerm.trim()) params.search = searchTerm.trim();
            if (selectedDate) params.date = selectedDate;
            if (typeFilter) params.type = typeFilter;
            if (methodFilter) params.payment_method = methodFilter;
            if (flowFilter && flowFilter !== "all") params.flow_filter = flowFilter;
            if (isSuperAdmin && selectedDepot && selectedDepot !== "all") {
                params.depot_id = selectedDepot;
            }

            const response = await axios.get("/api/daily-transactions", { params });
            const payload = response.data;

            if (Array.isArray(payload)) {
                setTransactions(payload);
                setSummary(EMPTY_SUMMARY);
            } else {
                setTransactions(payload?.data || []);
                setSummary({ ...EMPTY_SUMMARY, ...(payload?.summary || {}) });
            }
        } catch (error) {
            SweetAlert.error(
                isBn ? "ত্রুটি" : "Error",
                isBn ? "লেনদেনের তথ্য লোড করা যায়নি।" : "Failed to load transactions."
            );
        } finally {
            setLoading(false);
        }
    }, [searchTerm, selectedDate, typeFilter, methodFilter, flowFilter, selectedDepot, isSuperAdmin, isBn]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchData();
        }, 200);
        return () => clearTimeout(timer);
    }, [fetchData]);

    const handleSaveOpeningBalances = async (e) => {
        e.preventDefault();
        if (!activeOpeningDepotId) {
            SweetAlert.warning(
                isBn ? "ডিপো নির্বাচন করুন" : "Select Depot",
                isBn ? "ওপেনিং ব্যালেন্স সেট করতে একটি নির্দিষ্ট ডিপো নির্বাচন করুন।" : "Please select a specific depot to set opening balances."
            );
            return;
        }

        const cashVal = parseFloat(openingCashInput || "0");
        const bankVal = parseFloat(openingBankInput);
        const mobileVal = parseFloat(openingMobileInput);
        if (
            isNaN(cashVal) || cashVal < 0 ||
            isNaN(bankVal) || bankVal < 0 ||
            isNaN(mobileVal) || mobileVal < 0
        ) {
            SweetAlert.error(
                isBn ? "ভুল মান" : "Invalid Amount",
                isBn ? "অনুগ্রহ করে ০ বা তার বেশি সঠিক সংখ্যা লিখুন।" : "Please enter valid non-negative numbers."
            );
            return;
        }

        setSavingOpening(true);
        try {
            const res = await axios.put("/api/daily-transaction-opening-balances", {
                depot_id: Number(activeOpeningDepotId),
                opening_cash_balance: cashVal,
                opening_bank_balance: bankVal,
                opening_mobile_bank_balance: mobileVal,
            });
            if (res.data?.permission_revoked) {
                SweetAlert.toast(
                    isBn
                        ? "ওপেনিং ব্যালেন্স সংরক্ষণ হয়েছে। নিরাপত্তার জন্য এডিট পারমিশন স্বয়ংক্রিয়ভাবে বন্ধ করা হয়েছে।"
                        : "Opening balances saved. Edit permission has been automatically unchecked.",
                    "success"
                );
                await refreshPermissions();
                await fetchData();
            } else {
                SweetAlert.toast(
                    isBn ? "ওপেনিং ব্যালেন্স আপডেট হয়েছে।" : "Opening balances updated.",
                    "success"
                );
                await Promise.all([fetchOpeningBalances(), fetchData()]);
            }
        } catch (error) {
            SweetAlert.error(
                isBn ? "ত্রুটি" : "Error",
                error.response?.data?.message || (isBn ? "ওপেনিং ব্যালেন্স সংরক্ষণ ব্যর্থ।" : "Failed to save opening balances.")
            );
        } finally {
            setSavingOpening(false);
        }
    };

    const handleContraTransfer = async () => {
        if (!activeOpeningDepotId) {
            SweetAlert.warning(
                isBn ? "ডিপো নির্বাচন করুন" : "Select Depot",
                isBn ? "কন্ট্রা ট্রান্সফার করার আগে একটি নির্দিষ্ট ডিপো নির্বাচন করুন।" : "Please select a specific depot before creating a contra transfer."
            );
            return;
        }

        const methodOpts = [
            { value: "cash", label: isBn ? "হ্যান্ড ক্যাশ" : "Hand Cash" },
            { value: "bank", label: isBn ? "কর্পোরেট ব্যাংক" : "Corporate Bank" },
            { value: "mobile_bank", label: isBn ? "মোবাইল ব্যাংকিং" : "Mobile Banking" },
        ];
        const buildOptions = (selectedVal) =>
            methodOpts
                .map((m) => `<option value="${m.value}" ${m.value === selectedVal ? "selected" : ""}>${m.label}</option>`)
                .join("");

        const { value: formVal } = await SweetAlert.fire({
            title: isBn ? "কন্ট্রা ট্রান্সফার" : "Contra Transfer",
            width: "min(440px, 95vw)",
            html: `
                <p style="font-size:12px; color:var(--text-secondary); margin-bottom:10px;">
                    ${isBn
                        ? "এক এন্ট্রিতেই উৎস থেকে খরচ এবং গন্তব্যে জমা স্বয়ংক্রিয়ভাবে রেকর্ড হবে।"
                        : "Single entry automatically deducts from source and credits destination."}
                </p>
                <div style="text-align:left; display:grid; gap:8px;">
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                        <div>
                            <label class="form-label" style="font-size:11px;">${isBn ? "কোথা থেকে (From)" : "From"}</label>
                            <select id="ct-from" class="form-control" style="height:36px; font-size:12px;">
                                ${buildOptions("cash")}
                            </select>
                        </div>
                        <div>
                            <label class="form-label" style="font-size:11px;">${isBn ? "কোথায় (To)" : "To"}</label>
                            <select id="ct-to" class="form-control" style="height:36px; font-size:12px;">
                                ${buildOptions("bank")}
                            </select>
                        </div>
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                        <div>
                            <label class="form-label" style="font-size:11px;">${isBn ? "পরিমাণ (৳)" : "Amount (TK)"}</label>
                            <input
                                type="text"
                                inputMode="decimal"
                                id="ct-amount"
                                class="form-control"
                                placeholder="0.00"
                                oninput="let v=this.value.replace(/[^0-9.]/g,''); const i=v.indexOf('.'); if(i!==-1){v=v.slice(0,i+1)+v.slice(i+1).replace(/\\./g,'');} const p=v.split('.'); if(p[1]&&p[1].length>2){v=p[0]+'.'+p[1].slice(0,2);} this.value=v;"
                                style="height:36px; font-size:13px; font-weight:600; text-align:right;"
                            />
                        </div>
                        <div>
                            <label class="form-label" style="font-size:11px;">${isBn ? "তারিখ" : "Date"}</label>
                            <input type="date" id="ct-date" class="form-control" value="${selectedDate || today}" style="height:36px; font-size:12px;" />
                        </div>
                    </div>
                    <div>
                        <label class="form-label" style="font-size:11px;">${isBn ? "মন্তব্য (ঐচ্ছিক)" : "Note (Optional)"}</label>
                        <input type="text" id="ct-note" class="form-control" placeholder="${isBn ? "যেমন: ব্যাংক ডিপোজিট / বিকাশ ক্যাশ-ইন" : "e.g. Bank deposit / bKash cash-in"}" style="height:36px; font-size:12px;" />
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: isBn ? "ট্রান্সফার করুন" : "Transfer",
            cancelButtonText: isBn ? "বাতিল" : "Cancel",
            preConfirm: () => {
                const from_method = document.getElementById("ct-from")?.value;
                const to_method = document.getElementById("ct-to")?.value;
                const amount = parseFloat(document.getElementById("ct-amount")?.value || "0");
                const date = document.getElementById("ct-date")?.value;
                const note = (document.getElementById("ct-note")?.value || "").trim();

                if (!from_method || !to_method || from_method === to_method) {
                    SweetAlert.toast(
                        isBn ? "উৎস ও গন্তব্য আলাদা হতে হবে।" : "Source and destination must be different.",
                        "error"
                    );
                    return false;
                }
                if (!Number.isFinite(amount) || amount <= 0) {
                    SweetAlert.toast(
                        isBn ? "সঠিক পরিমাণ লিখুন।" : "Please enter a valid positive amount.",
                        "error"
                    );
                    return false;
                }
                if (!date) {
                    SweetAlert.toast(
                        isBn ? "তারিখ নির্বাচন করুন।" : "Please select a date.",
                        "error"
                    );
                    return false;
                }
                return { from_method, to_method, amount, date, note };
            },
        });

        if (!formVal) return;

        try {
            const res = await axios.post("/api/daily-transactions/contra-transfer", {
                depot_id: Number(activeOpeningDepotId),
                ...formVal,
            });
            SweetAlert.toast(
                res.data?.message || (isBn ? "কন্ট্রা ট্রান্সফার সম্পন্ন হয়েছে।" : "Contra transfer completed."),
                "success"
            );
            await fetchData();
        } catch (error) {
            SweetAlert.error(
                isBn ? "ত্রুটি" : "Error",
                error.response?.data?.message || (isBn ? "কন্ট্রা ট্রান্সফার ব্যর্থ হয়েছে।" : "Contra transfer failed.")
            );
        }
    };

    const handleDelete = async (id) => {
        const target = transactions.find((r) => r.id === id);
        if (target?.flow_kind === "non_cash_memo") {
            SweetAlert.warning(
                isBn ? "মুছে ফেলা যাবে না" : "Cannot Delete Directly",
                isBn
                    ? "এটি বিক্রয় ইনভয়েস থেকে তৈরি নন-ক্যাশ মেমো। সংশ্লিষ্ট ইনভয়েস থেকে পরিবর্তন করুন।"
                    : "This is a non-cash memo linked to a Sale invoice. Edit or delete it from the Sale invoice."
            );
            return;
        }

        const isLinked = Boolean(target?.is_linked);
        const result = await SweetAlert.confirm(
            isBn ? "এন্ট্রি মুছে ফেলবেন?" : "Delete Entry?",
            isLinked
                ? (isBn
                    ? "সতর্কতা: এটি মুছলে সংযুক্ত মডিউলের (কাস্টমার/সাপ্লায়ার/কর্মচারী/লোন) পেমেন্টও মুছে যাবে!"
                    : "Warning: Deleting this will also reverse/delete the linked module entry!")
                : (isBn ? "এটি আর ফিরিয়ে আনা যাবে না।" : "This action cannot be undone.")
        );
        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/daily-transaction/${id}`);
                SweetAlert.toast(
                    isBn ? "এন্ট্রি সফলভাবে মুছে ফেলা হয়েছে।" : "Entry deleted successfully.",
                    "success"
                );
                fetchData();
            } catch (error) {
                SweetAlert.error(
                    isBn ? "ত্রুটি" : "Error",
                    error.response?.data?.message || (isBn ? "এন্ট্রি মুছে ফেলা ব্যর্থ।" : "Failed to delete entry.")
                );
            }
        }
    };

    const handlePrintSummary = (scope = "all") => {
        if (!selectedDate) {
            SweetAlert.warning(
                isBn ? "তারিখ নির্বাচন করুন" : "Select Date",
                isBn ? "রিপোর্ট তৈরি করতে একটি তারিখ নির্বাচন করুন।" : "Please select a date to generate the report."
            );
            return;
        }
        if (isSuperAdmin && (!selectedDepot || selectedDepot === "all")) {
            SweetAlert.warning(
                isBn ? "ডিপো নির্বাচন করুন" : "Select Depot",
                isBn ? "রিপোর্ট তৈরি করতে একটি নির্দিষ্ট ডিপো নির্বাচন করুন।" : "Please select a specific depot to generate the report."
            );
            return;
        }

        const params = new URLSearchParams({
            date: selectedDate,
            lang: isBn ? "bn" : "en",
            scope,
        });
        if (isSuperAdmin && selectedDepot && selectedDepot !== "all") {
            params.append("depot_id", selectedDepot);
        }
        openPdfInNewTab(`/api/daily-transaction-report?${params.toString()}`, {
            isBn,
            title: "daily-transaction-report",
        });
    };

    const methodLabel = (method) => {
        if (method === "bank") return isBn ? "কর্পোরেট ব্যাংক" : "Corporate Bank";
        if (method === "mobile_bank" || method === "online") return isBn ? "মোবাইল ব্যাংকিং" : "Mobile Banking";
        return isBn ? "হ্যান্ড ক্যাশ" : "Hand Cash";
    };

    const filteredData = transactions;
    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredData.length, 1) : itemsPerPage;
    const paginatedData = filteredData.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    const columns = [
        {
            header: isBn ? "তারিখ" : "Date",
            width: "10%",
            render: (row) => <span className="text-xs sm:text-sm font-medium tabular-nums whitespace-nowrap">{row.date}</span>,
        },
        {
            header: isBn ? "মাধ্যম ও চ্যানেল" : "Method / Channel",
            width: "14%",
            render: (row) => {
                const method = row.payment_method || "cash";
                const channel = row.payment_channel
                    ? String(row.payment_channel).replace(/_/g, " ").toUpperCase()
                    : null;
                const chqStatus = row.cheque_status;
                return (
                    <div className="flex flex-col gap-1 items-start">
                        <span className="neu-well-inline text-[11px] font-semibold px-2.5 py-0.5 rounded-full text-[var(--text-primary)] whitespace-nowrap">
                            {methodLabel(method)}
                        </span>
                        <div className="flex flex-wrap gap-1">
                            {channel && channel !== "HAND CASH" && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-500/10 text-[var(--text-secondary)] whitespace-nowrap">
                                    {channel}{row.cheque_no ? ` #${row.cheque_no}` : ""}
                                </span>
                            )}
                            {chqStatus === "pending" && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                    {isBn ? "পেন্ডিং" : "Pending"}
                                </span>
                            )}
                            {chqStatus === "bounced" && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/15 text-red-700 dark:text-red-300">
                                    {isBn ? "বাউন্সড" : "Bounced"}
                                </span>
                            )}
                        </div>
                    </div>
                );
            },
        },
        {
            header: isBn ? "ধরন" : "Type",
            width: "13%",
            render: (row) => {
                const isContra = Boolean(row.transfer_group_id) || row.flow_kind === "contra";
                if (isContra) {
                    return (
                        <span className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap" style={{ backgroundColor: "var(--primary-soft)", borderColor: "var(--primary)", color: "var(--primary)" }}>
                            {row.type === "income" ? (isBn ? "ট্রান্সফার ইন" : "Transfer In") : (isBn ? "ট্রান্সফার আউট" : "Transfer Out")}
                        </span>
                    );
                }
                if (row.flow_kind === "non_cash_memo") {
                    return (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 whitespace-nowrap">
                            🔒 {isBn ? "নন-ক্যাশ মেমো" : "Non-Cash Memo"}
                        </span>
                    );
                }
                if (row.flow_kind === "owner_capital" || row.system_category_key === "owner_capital") {
                    return (
                        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 whitespace-nowrap">
                            {isBn ? "মূলধন জমা" : "Owner Capital"}
                        </span>
                    );
                }
                if (row.flow_kind === "owner_drawings" || row.system_category_key === "owner_drawings") {
                    return (
                        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300 whitespace-nowrap">
                            {isBn ? "মালিকের উত্তোলন" : "Owner Drawings"}
                        </span>
                    );
                }
                const isIncome = row.type === "income";
                return (
                    <div className="flex flex-col gap-1 items-start">
                        <span
                            className="inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap"
                            style={{
                                backgroundColor: isIncome ? "var(--success-bg)" : "var(--danger-bg)",
                                borderColor: isIncome ? "var(--success-border)" : "var(--danger-border)",
                                color: isIncome ? "var(--success)" : "var(--danger)",
                            }}
                        >
                            {isIncome ? (isBn ? "আয়" : "Income") : (isBn ? "ব্যয়" : "Expense")}
                        </span>
                        {row.is_linked && (
                            <span
                                title={row.source_type || "Linked"}
                                className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--primary)]/12 text-[var(--primary)] whitespace-nowrap"
                            >
                                🔗 {isBn ? "লিংকড" : "Linked"}
                            </span>
                        )}
                    </div>
                );
            },
        },
        {
            header: isBn ? "পরিমাণ" : "Amount",
            width: "14%",
            align: "text-right",
            render: (row) => (
                <span className={`text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap ${row.type === "income" ? "text-green-600" : "text-red-600"}`}>
                    {row.type === "income" ? "+" : "-"} {formatAmount(row.amount)} {currencySuffix}
                </span>
            ),
        },
        {
            header: isBn ? "ক্যাটাগরি" : "Category",
            width: "17%",
            render: (row) => <span className="text-xs sm:text-sm font-medium text-[var(--text-primary)]">{row.category || "—"}</span>,
        },
        {
            header: isBn ? "রেফারেন্স" : "Reference",
            width: "12%",
            render: (row) => row.reference_no ? (
                <span className="neu-well-inline px-2 py-0.5 rounded-lg text-xs font-mono font-semibold text-[var(--primary)] whitespace-nowrap">
                    {row.reference_no}
                </span>
            ) : (
                <span className="text-xs text-[var(--text-muted)]">—</span>
            ),
        },
        {
            header: isBn ? "নোট ও মাধ্যম ব্যক্তি" : "Note / Handler",
            width: "",
            render: (row) => (
                <div className="space-y-1">
                    <span className="text-xs text-[var(--text-muted)] break-words whitespace-normal leading-snug block">
                        {row.note || "—"}
                    </span>
                    {row.handled_by_employee && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-500/10 text-[var(--text-secondary)]">
                            {row.handled_by_employee.name}
                            <span className={`px-1 rounded ${row.handled_by_employee.salary_type === "commission" ? "bg-purple-500/20 text-purple-600 dark:text-purple-300" : "bg-slate-500/20"}`}>
                                {row.handled_by_employee.salary_type === "commission" ? (isBn ? "কমিশন" : "Comm") : (isBn ? "ফিক্সড" : "Fixed")}
                            </span>
                        </span>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className="p-3 sm:p-4 space-y-3.5">
            {/* HEADER */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div
                        className="neu-well-inline w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ color: "var(--primary)" }}
                    >
                        <DollarSign size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                {isBn ? "দৈনিক লেনদেন (ক্যাশ ও ব্যাংক)" : "Daily Transactions (Cash & Bank)"}
                            </h2>
                            <span className="neu-well-inline px-2.5 py-0.5 rounded-full text-[var(--text-secondary)] text-xs lg:text-[13px] font-semibold tabular-nums">
                                {filteredData.length}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm mt-0.5 text-[var(--text-muted)]">
                            {selectedDate
                                ? (isBn ? `তারিখ: ${selectedDate}` : `Date: ${selectedDate}`)
                                : (isBn ? "সকল তারিখ" : "All Dates")}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="neu-well-inline px-3.5 py-1.5 rounded-xl border border-[var(--neu-bevel)] text-xs sm:text-sm">
                        <span className="text-[var(--text-muted)]">
                            {isBn ? "মোট লিকুইড ব্যালেন্স:" : "Total Liquid Balance:"}
                        </span>{" "}
                        <span className="font-bold text-[var(--primary)] tabular-nums">
                            {formatAmount(summary.total_liquid_balance ?? ((summary.cash_closing_balance || 0) + (summary.total_bank_closing || 0)))} {currencySuffix}
                        </span>
                    </div>
                    {hasPermission("daily_transaction.create") && (
                        <>
                            <button
                                type="button"
                                onClick={handleContraTransfer}
                                className="h-9 lg:h-10 px-4 rounded-xl neu-btn text-[var(--primary)] text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                            >
                                <ArrowLeftRight size={15} /> {isBn ? "কন্ট্রা ট্রান্সফার" : "Contra Transfer"}
                            </button>
                            <button
                                type="button"
                                onClick={() => navigate("/daily-transaction/create")}
                                className="h-9 lg:h-10 px-4 rounded-xl neu-btn-primary text-white text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                            >
                                <Plus size={15} /> {isBn ? "নতুন লেনদেন" : "New Transaction"}
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* 3-WAY RECONCILIATION SUMMARY CARDS (Fluid Auto-Wrap Grid) */}
            <div
                className="grid gap-3"
                style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))" }}
            >
                {/* 1. HAND CASH (Cumulative Auto-Opening + Physical Gap Check) */}
                <div className="neu-card rounded-2xl p-3 sm:p-3.5 min-w-0 flex flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm lg:text-[15px] font-bold text-[var(--primary)] mb-2 pb-1.5 border-b border-[var(--border-subtle)]">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                            <Banknote size={16} className="shrink-0" /> {isBn ? "হ্যান্ড ক্যাশ" : "Hand Cash"}
                        </span>
                        <span className="neu-well-inline text-[11px] font-semibold px-2.5 py-0.5 rounded-full text-[var(--text-muted)] shrink-0">
                            {isBn ? "ক্রমবর্ধমান" : "Cumulative"}
                        </span>
                    </div>
                    <div
                        className="grid gap-2"
                        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 118px), 1fr))" }}
                    >
                        <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl p-2.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] text-[var(--text-muted)] font-medium truncate">{isBn ? "ওপেনিং" : "Opening"}</div>
                            <div
                                className="font-bold text-[var(--text-primary)] tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.cash_opening_balance)}
                            </div>
                        </div>
                        <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl p-2.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] text-[var(--text-muted)] font-medium truncate">{isBn ? "ক্যাশ আয়" : "Cash In"}</div>
                            <div
                                className="font-bold text-green-600 tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.cash_inflow)}
                            </div>
                        </div>
                        <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl p-2.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] text-[var(--text-muted)] font-medium truncate">{isBn ? "ক্যাশ খরচ" : "Cash Out"}</div>
                            <div
                                className="font-bold text-red-600 tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.cash_outflow)}
                            </div>
                        </div>
                        <div className="border border-[var(--primary)]/40 rounded-xl p-2.5 min-w-0 overflow-hidden" style={{ backgroundColor: "var(--primary-soft)" }}>
                            <div className="text-[11px] text-[var(--primary)] font-semibold truncate">{isBn ? "ক্লোজিং" : "Closing"}</div>
                            <div
                                className="font-bold text-[var(--primary)] tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.cash_closing_balance ?? summary.cash_in_hand)}
                            </div>
                        </div>
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[160px]">
                            <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">
                                {isBn ? "হাতে থাকা ক্যাশ:" : "Physical Cash:"}
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                value={physicalCashInput}
                                onChange={(e) => {
                                    let v = e.target.value.replace(/[^0-9.]/g, "");
                                    const dot = v.indexOf(".");
                                    if (dot !== -1) {
                                        v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, "").slice(0, 2);
                                    }
                                    setPhysicalCashInput(v);
                                }}
                                placeholder="0.00"
                                className="neu-well-inline h-8 px-2.5 w-28 sm:w-32 rounded-xl border border-[var(--neu-bevel)] text-[var(--text-primary)] text-xs sm:text-[13px] font-semibold text-right tabular-nums focus:outline-none focus:border-[var(--primary)]"
                            />
                        </div>
                        {physicalCashInput !== "" && (() => {
                            const phys = parseFloat(physicalCashInput) || 0;
                            const sysClose = Number(summary.cash_closing_balance ?? summary.cash_in_hand ?? 0);
                            const gap = Math.round((phys - sysClose) * 100) / 100;
                            const isMatch = Math.abs(gap) < 0.01;
                            const isShort = gap < 0;
                            return (
                                <span
                                    className="text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded border tabular-nums"
                                    style={{
                                        backgroundColor: isMatch ? "var(--success-bg)" : isShort ? "var(--danger-bg)" : "var(--warning-bg, var(--bg-subtle))",
                                        borderColor: isMatch ? "var(--success-border)" : isShort ? "var(--danger-border)" : "var(--border)",
                                        color: isMatch ? "var(--success)" : isShort ? "var(--danger)" : "var(--primary)",
                                    }}
                                >
                                    {isMatch
                                        ? (isBn ? "মিলেছে (0.00)" : "Matched (0.00)")
                                        : isShort
                                            ? (isBn ? `ঘাটতি: -${formatAmount(Math.abs(gap))}` : `Shortage: -${formatAmount(Math.abs(gap))}`)
                                            : (isBn ? `বেশি: +${formatAmount(gap)}` : `Surplus: +${formatAmount(gap)}`)}
                                </span>
                            );
                        })()}
                    </div>
                </div>

                {/* 2. CORPORATE BANK (Cumulative) */}
                <div className="neu-card rounded-2xl p-3 sm:p-3.5 min-w-0 flex flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm lg:text-[15px] font-bold text-[var(--primary)] mb-2 pb-1.5 border-b border-[var(--border-subtle)]">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                            <Landmark size={16} className="shrink-0" /> {isBn ? "কর্পোরেট ব্যাংক" : "Corporate Bank"}
                        </span>
                        <span className="neu-well-inline text-[11px] font-semibold px-2.5 py-0.5 rounded-full text-[var(--text-muted)] shrink-0">
                            {isBn ? "ক্রমবর্ধমান" : "Cumulative"}
                        </span>
                    </div>
                    <div
                        className="grid gap-2"
                        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 118px), 1fr))" }}
                    >
                        <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl p-2.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] text-[var(--text-muted)] font-medium truncate">{isBn ? "ওপেনিং" : "Opening"}</div>
                            <div
                                className="font-bold text-[var(--text-primary)] tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.bank_opening_balance)}
                            </div>
                        </div>
                        <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl p-2.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] text-[var(--text-muted)] font-medium truncate">{isBn ? "ইনফ্লো" : "Inflow"}</div>
                            <div
                                className="font-bold text-green-600 tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.bank_inflow)}
                            </div>
                        </div>
                        <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl p-2.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] text-[var(--text-muted)] font-medium truncate">{isBn ? "আউটফ্লো" : "Outflow"}</div>
                            <div
                                className="font-bold text-red-600 tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.bank_outflow)}
                            </div>
                        </div>
                        <div className="border border-[var(--primary)]/40 rounded-xl p-2.5 min-w-0 overflow-hidden" style={{ backgroundColor: "var(--primary-soft)" }}>
                            <div className="text-[11px] text-[var(--primary)] font-semibold truncate">{isBn ? "ক্লোজিং" : "Closing"}</div>
                            <div
                                className="font-bold text-[var(--primary)] tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.bank_closing_balance)}
                            </div>
                        </div>
                    </div>
                </div>

                {/* 3. MOBILE BANKING (Cumulative) */}
                <div className="neu-card rounded-2xl p-3 sm:p-3.5 min-w-0 flex flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm lg:text-[15px] font-bold text-[var(--primary)] mb-2 pb-1.5 border-b border-[var(--border-subtle)]">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                            <Smartphone size={16} className="shrink-0" /> {isBn ? "মোবাইল ব্যাংকিং" : "Mobile Banking"}
                        </span>
                        <span className="neu-well-inline text-[11px] font-semibold px-2.5 py-0.5 rounded-full text-[var(--text-muted)] shrink-0">
                            {isBn ? "ক্রমবর্ধমান" : "Cumulative"}
                        </span>
                    </div>
                    <div
                        className="grid gap-2"
                        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 118px), 1fr))" }}
                    >
                        <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl p-2.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] text-[var(--text-muted)] font-medium truncate">{isBn ? "ওপেনিং" : "Opening"}</div>
                            <div
                                className="font-bold text-[var(--text-primary)] tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.mobile_bank_opening_balance)}
                            </div>
                        </div>
                        <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl p-2.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] text-[var(--text-muted)] font-medium truncate">{isBn ? "ইনফ্লো" : "Inflow"}</div>
                            <div
                                className="font-bold text-green-600 tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.mobile_bank_inflow)}
                            </div>
                        </div>
                        <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl p-2.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] text-[var(--text-muted)] font-medium truncate">{isBn ? "আউটফ্লো" : "Outflow"}</div>
                            <div
                                className="font-bold text-red-600 tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.mobile_bank_outflow)}
                            </div>
                        </div>
                        <div className="border border-[var(--primary)]/40 rounded-xl p-2.5 min-w-0 overflow-hidden" style={{ backgroundColor: "var(--primary-soft)" }}>
                            <div className="text-[11px] text-[var(--primary)] font-semibold truncate">{isBn ? "ক্লোজিং" : "Closing"}</div>
                            <div
                                className="font-bold text-[var(--primary)] tabular-nums mt-0.5 leading-snug [overflow-wrap:anywhere]"
                                style={{ fontSize: "clamp(0.88rem, 0.78rem + 0.38vw, 1.12rem)" }}
                            >
                                {formatAmount(summary.mobile_bank_closing_balance)}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* OPENING BANK BALANCES SETUP (Role Permission Controlled) */}
            {canManageOpening && (
                <form
                    onSubmit={handleSaveOpeningBalances}
                    className="neu-card rounded-2xl p-3.5 sm:p-4"
                >
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
                        <div className="space-y-1">
                            <div className="text-xs sm:text-sm font-bold text-[var(--primary)] inline-flex items-center gap-1.5">
                                <Settings2 size={15} />
                                {isBn ? "ওপেনিং ব্যালেন্স সেটআপ (ক্যাশ, ব্যাংক ও মোবাইল ব্যাংকিং)" : "Opening Balance Setup (Cash, Bank & Mobile Banking)"}
                            </div>
                            <p className="text-[11px] sm:text-xs text-[var(--text-muted)]">
                                {activeOpeningDepotId
                                    ? (isBn
                                        ? "সিস্টেম ব্যবহারের শুরুর প্রারম্ভিক ব্যালেন্স সেট করুন; পরবর্তী সব দিনের ক্লোজিং এখান থেকে ক্রমবর্ধমানভাবে হিসাব হবে।"
                                        : "Set the starting base balances; all future closing balances accumulate automatically from these values.")
                                    : (isBn
                                        ? "ওপেনিং ব্যালেন্স সম্পাদনা করতে নিচের ফিল্টার থেকে একটি নির্দিষ্ট ডিপো নির্বাচন করুন।"
                                        : "Select a specific depot from the filter below to configure its opening balances.")}
                            </p>
                        </div>
                        {activeOpeningDepotId && (
                            <div className="flex flex-wrap items-end gap-2">
                                <div className="flex flex-col w-full sm:w-40">
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] mb-1">
                                        {isBn ? "হ্যান্ড ক্যাশ ওপেনিং" : "Hand Cash Opening"}
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={openingCashInput}
                                        onChange={(e) => {
                                            let v = e.target.value.replace(/[^0-9.]/g, "");
                                            const dot = v.indexOf(".");
                                            if (dot !== -1) {
                                                v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, "").slice(0, 2);
                                            }
                                            setOpeningCashInput(v);
                                        }}
                                        placeholder="0.00"
                                        className="h-9 px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm font-semibold tabular-nums focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                                <div className="flex flex-col w-full sm:w-44">
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] mb-1">
                                        {isBn ? "কর্পোরেট ব্যাংক ওপেনিং" : "Corporate Bank Opening"}
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={openingBankInput}
                                        onChange={(e) => {
                                            let v = e.target.value.replace(/[^0-9.]/g, "");
                                            const dot = v.indexOf(".");
                                            if (dot !== -1) {
                                                v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, "").slice(0, 2);
                                            }
                                            setOpeningBankInput(v);
                                        }}
                                        placeholder="0.00"
                                        className="h-9 px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm font-semibold tabular-nums focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                                <div className="flex flex-col w-full sm:w-44">
                                    <label className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)] mb-1">
                                        {isBn ? "মোবাইল ব্যাংকিং ওপেনিং" : "Mobile Banking Opening"}
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={openingMobileInput}
                                        onChange={(e) => {
                                            let v = e.target.value.replace(/[^0-9.]/g, "");
                                            const dot = v.indexOf(".");
                                            if (dot !== -1) {
                                                v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, "").slice(0, 2);
                                            }
                                            setOpeningMobileInput(v);
                                        }}
                                        placeholder="0.00"
                                        className="h-9 px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs sm:text-sm font-semibold tabular-nums focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={savingOpening}
                                    className="h-9 px-4 rounded neu-btn-primary text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                                >
                                    <Save size={14} />
                                    {savingOpening
                                        ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...")
                                        : (isBn ? "সংরক্ষণ করুন" : "Save Opening")}
                                </button>
                            </div>
                        )}
                    </div>
                </form>
            )}

            {/* FLOW FILTER CHIPS + OPERATIONAL TOTALS */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                    {[
                        { value: "all", label: isBn ? "সব" : "All" },
                        { value: "cash", label: isBn ? "নগদ ক্যাশ" : "Cash" },
                        { value: "bank", label: isBn ? "ব্যাংক" : "Bank" },
                        { value: "mobile_bank", label: isBn ? "মোবাইল ব্যাংক" : "Mobile Bank" },
                        { value: "linked", label: isBn ? "লিংকড" : "Linked" },
                        { value: "owner_equity", label: isBn ? "মূলধন/উত্তোলন" : "Owner Equity" },
                        { value: "non_cash_memo", label: isBn ? "নন-ক্যাশ মেমো" : "Non-Cash Memo" },
                    ].map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => {
                                setFlowFilter(tab.value);
                                setMethodFilter(
                                    ["cash", "bank", "mobile_bank"].includes(tab.value) ? tab.value : ""
                                );
                                setCurrentPage(1);
                            }}
                            className={`neu-tab-btn px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold cursor-pointer transition ${
                                flowFilter === tab.value ? "neu-tab-btn--active" : ""
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="neu-well-inline px-3 py-1.5 rounded-xl border border-[var(--neu-bevel)] tabular-nums">
                        <span className="text-[var(--text-muted)]">{isBn ? "দৈনন্দিন আয়:" : "Op. Income:"}</span>{" "}
                        <b className="text-teal-700 dark:text-teal-300">{formatAmount(summary.operational_income)}</b>
                    </span>
                    <span className="neu-well-inline px-3 py-1.5 rounded-xl border border-[var(--neu-bevel)] tabular-nums">
                        <span className="text-[var(--text-muted)]">{isBn ? "দৈনন্দিন খরচ:" : "Op. Expense:"}</span>{" "}
                        <b className="text-red-800 dark:text-red-400">{formatAmount(summary.operational_expense)}</b>
                    </span>
                </div>
            </div>

            {/* FILTERS */}
            <div className="neu-card rounded-2xl p-2.5 sm:p-3 flex flex-wrap items-end gap-2.5">
                <div className="neu-well-inline flex items-center gap-2 w-full sm:w-64 px-3 h-10 rounded-xl border border-[var(--neu-bevel)] transition">
                    <Search size={16} className="text-[var(--text-muted)] shrink-0" />
                    <input
                        type="text"
                        placeholder={isBn ? "ক্যাটাগরি, রেফারেন্স বা নোট খুঁজুন..." : "Search category, reference, note..."}
                        className="w-full h-full !bg-transparent !border-0 !shadow-none !p-0 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs focus:outline-0"
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setCurrentPage(1);
                        }}
                    />
                </div>

                {isSuperAdmin && (
                    <div className="w-full sm:w-auto sm:min-w-[190px]">
                        <Select
                            options={depotOptions}
                            value={depotOptions.find((opt) => opt.value === selectedDepot) || null}
                            onChange={(opt) => {
                                setSelectedDepot(opt ? opt.value : "all");
                                setCurrentPage(1);
                            }}
                            styles={customSelectStyles}
                            isSearchable={true}
                            isClearable={true}
                            placeholder={isBn ? "ডিপো ফিল্টার" : "Filter by Depot"}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                        />
                    </div>
                )}

                <div className="flex flex-col">
                    <label className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                        {isBn ? "ধরন" : "Type"}
                    </label>
                    <select
                        className="neu-well-inline h-10 border border-[var(--neu-bevel)] rounded-xl px-3 text-xs font-medium text-[var(--text-primary)] focus:outline-none w-full sm:w-auto sm:min-w-[125px]"
                        value={typeFilter}
                        onChange={(e) => {
                            setTypeFilter(e.target.value);
                            setCurrentPage(1);
                        }}
                    >
                        <option value="">{isBn ? "সব ধরন" : "All Types"}</option>
                        <option value="income">{isBn ? "আয়" : "Income"}</option>
                        <option value="expense">{isBn ? "ব্যয়" : "Expense"}</option>
                    </select>
                </div>

                <div className="flex flex-col">
                    <label className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                        {isBn ? "তারিখ" : "Date"}
                    </label>
                    <input
                        type="date"
                        className="neu-well-inline h-10 border border-[var(--neu-bevel)] rounded-xl px-3 text-xs text-[var(--text-primary)] focus:outline-none"
                        value={selectedDate}
                        onChange={(e) => {
                            setSelectedDate(e.target.value);
                            setCurrentPage(1);
                        }}
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {selectedDate && (
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedDate("");
                                setCurrentPage(1);
                            }}
                            className="text-xs font-semibold text-red-500 hover:text-red-700 underline cursor-pointer"
                        >
                            {isBn ? "তারিখ মুছুন" : "Clear Date"}
                        </button>
                    )}

                    {hasPermission("daily_transaction.report") && (
                        <button
                            type="button"
                            onClick={() => handlePrintSummary(methodFilter || "all")}
                            className="h-10 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                        >
                            <Printer size={15} />
                            {isBn ? "PDF রিপোর্ট প্রিন্ট" : "Print Report (PDF)"}
                        </button>
                    )}
                </div>
            </div>

            <Table
                columns={columns}
                data={paginatedData}
                rowAnimation="dr-row-slide-right"
                onEdit={hasPermission("daily_transaction.edit") ? (row) => navigate(`/daily-transaction/${row.id}`) : null}
                onDelete={hasPermission("daily_transaction.delete") ? handleDelete : null}
                currentPage={currentPage}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredData.length}
                loading={loading}
            />
        </div>
    );
};

export default DailyTransactionList;
