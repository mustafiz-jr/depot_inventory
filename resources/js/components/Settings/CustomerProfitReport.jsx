import React, { useState, useEffect } from "react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";
import { ArrowRight, Lock } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

const CustomerProfitReport = ({ selectedDepot, requirePassword = true }) => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [customers, setCustomers] = useState([]);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [verifying, setVerifying] = useState(false);

    useEffect(() => {
        setSelectedCustomer(null);
        fetchCustomers();
    }, [selectedDepot]);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "color-mix(in srgb, var(--primary) 55%, transparent)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.85rem",
            minHeight: "40px",
            height: "40px",
            boxShadow: state.isFocused ? "var(--neu-inset-sm), 0 0 0 3px color-mix(in srgb, var(--primary) 18%, transparent)" : "var(--neu-inset-sm)",
            "&:hover": { borderColor: "color-mix(in srgb, var(--primary) 45%, transparent)" },
        }),
        valueContainer: (base) => ({ ...base, height: "38px", padding: "0 10px" }),
        indicatorsContainer: (base) => ({ ...base, height: "38px" }),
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
            padding: "4px",
            boxShadow: "var(--neu-shadow-lg)",
            overflow: "hidden",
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

    const fetchCustomers = async () => {
        const depotParam = selectedDepot ? `?depot_id=${selectedDepot}` : "";
        try {
            const res = await axios.get(`/api/ledgerCustomer${depotParam}`);
            setCustomers(
                (Array.isArray(res.data) ? res.data : []).map((c) => ({
                    value: c.id,
                    label: `${c.organization_name} (${c.owner_name})${c.address ? ` | ${c.address}` : ""}`,
                }))
            );
        } catch (error) {
            console.error("Failed to fetch customers", error);
        }
    };

    const verifyPassword = async () => {
        const password = await SweetAlert.passwordPrompt(
            isBn ? "পাসওয়ার্ড যাচাই" : "Protected Report",
            isBn
                ? "লাভের হিসাব দেখতে আপনার অ্যাকাউন্ট পাসওয়ার্ড দিন।"
                : "Enter your account password to view this profit report."
        );
        if (password === undefined) return false;
        setVerifying(true);
        try {
            const res = await axios.post("/api/checkPass", { password });
            if (res.data?.success) return true;
            SweetAlert.toast(res.data?.message || (isBn ? "পাসওয়ার্ড মেলেনি!" : "Password mismatched!"), "error");
            return false;
        } catch (error) {
            SweetAlert.toast(error.response?.data?.message || (isBn ? "পাসওয়ার্ড যাচাই ব্যর্থ হয়েছে।" : "Password verification failed."), "error");
            return false;
        } finally {
            setVerifying(false);
        }
    };

    const generateReport = async () => {
        if (!selectedCustomer || !startDate || !endDate) {
            SweetAlert.warning(
                isBn ? "তথ্য অসম্পূর্ণ" : "Incomplete",
                isBn ? "অনুগ্রহ করে কাস্টমার এবং শুরুর ও শেষের তারিখ নির্বাচন করুন।" : "Please select a customer and date range."
            );
            return;
        }
        if (requirePassword) {
            const ok = await verifyPassword();
            if (!ok) return;
        }
        const params = new URLSearchParams({
            customer_id: selectedCustomer.value,
            start_date: startDate,
            end_date: endDate,
            lang: isBn ? "bn" : "en",
            ...(selectedDepot ? { depot_id: selectedDepot } : {}),
        });
        window.open(`/api/customer-profit-report?${params.toString()}`, "_blank", "noopener,noreferrer");
    };

    return (
        <div className="tvx-card overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--neu-bevel)] flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-[var(--text-secondary)]">
                    {t("customer_wise_profit_report", "Customer Wise Profit Report")}
                </h2>
                {requirePassword && (
                    <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                        style={{
                            backgroundColor: "var(--warning-bg)",
                            color: "var(--warning)",
                            boxShadow: "var(--neu-shadow-xs)",
                        }}
                    >
                        <Lock size={11} /> {isBn ? "সুরক্ষিত" : "Protected"}
                    </span>
                )}
            </div>

            <div className="p-3 sm:p-3.5 space-y-3">
                <div>
                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                        {t("customer_label", "Customer")}
                    </label>
                    <Select
                        options={customers}
                        value={selectedCustomer}
                        onChange={setSelectedCustomer}
                        isSearchable
                        isClearable
                        placeholder={isBn ? "কাস্টমার নির্ধারণ করুন..." : "Select customer..."}
                        classNamePrefix="react-select"
                        styles={customSelectStyles}
                        menuPortalTarget={document.body}
                        menuPosition="fixed"
                    />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Input label={t("start_date", "Start Date")} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    <Input label={t("end_date", "End Date")} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </div>
            </div>

            <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)] border-t border-[var(--neu-bevel)] flex justify-end">
                <button
                    type="button"
                    disabled={verifying}
                    onClick={generateReport}
                    className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                    {requirePassword && <Lock size={13} />}
                    {verifying ? (isBn ? "যাচাই হচ্ছে..." : "Verifying...") : t("view_report", "View Report")}
                    {!verifying && <ArrowRight size={14} />}
                </button>
            </div>
        </div>
    );
};

export default CustomerProfitReport;
