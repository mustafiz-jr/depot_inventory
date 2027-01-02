import React, { useState, useEffect } from "react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import { openPdfInNewTab } from "../../utils/openPdf";
import Input from "../form/Input";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

const SupplierCustomerPerformance = ({ selectedDepot }) => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [suppliers, setSuppliers] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    useEffect(() => {
        setSelectedSupplier(null);
        setSelectedCustomer(null);
        fetchSuppliers();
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

    const fetchSuppliers = async () => {
        const depotParam = selectedDepot ? `?depot_id=${selectedDepot}` : "";
        const res = await axios.get(`/api/supplier-list${depotParam}`);
        setSuppliers((Array.isArray(res.data) ? res.data : []).map((s) => ({ value: s.id, label: `${s.company_name} | (${s.agent_name})` })));
    };

    const fetchCustomers = async () => {
        const depotParam = selectedDepot ? `?depot_id=${selectedDepot}` : "";
        const res = await axios.get(`/api/ledgerCustomer${depotParam}`);
        setCustomers((Array.isArray(res.data) ? res.data : []).map((c) => ({ value: c.id, label: `${c.organization_name} (${c.owner_name})${c.address ? ` | ${c.address}` : ""}` })));
    };

    const generateReport = () => {
        if (!selectedSupplier || !selectedCustomer || !startDate || !endDate) {
            SweetAlert.error(
                isBn ? "তথ্য অসম্পূর্ণ" : "Incomplete",
                isBn ? "সাপ্লায়ার, কাস্টমার এবং তারিখ নির্বাচন করুন।" : "Please select supplier, customer and date range."
            );
            return;
        }
        const depotParam = selectedDepot ? `&depot_id=${selectedDepot}` : "";
        const activeLang = isBn ? "bn" : "en";
        const url = `/api/supplier-customer-performance-report?supplier_id=${selectedSupplier.value}&customer_id=${selectedCustomer.value}&start_date=${startDate}&end_date=${endDate}&lang=${activeLang}${depotParam}`;
        openPdfInNewTab(url, { isBn: activeLang === "bn", title: "supplier-customer-performance" });
    };

    return (
        <div className="tvx-card overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--neu-bevel)] flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-[var(--text-secondary)]">
                    {t("supplier_wise_customer_perf", "Supplier Wise Customer Performance Report")}
                </h2>
            </div>

            <div className="p-3 sm:p-3.5 space-y-3">
                <div>
                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                        {t("supplier_label", "Supplier")}
                    </label>
                    <Select
                        options={suppliers}
                        value={selectedSupplier}
                        onChange={setSelectedSupplier}
                        isSearchable
                        isClearable
                        placeholder={isBn ? "সাপ্লায়ার নির্ধারণ করুন..." : "Select supplier..."}
                        classNamePrefix="react-select"
                        styles={customSelectStyles}
                        menuPortalTarget={document.body}
                        menuPosition="fixed"
                    />
                </div>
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
                    onClick={generateReport}
                    className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                    {t("view_report", "View Report")} <ArrowRight size={14} />
                </button>
            </div>
        </div>
    );
};

export default SupplierCustomerPerformance;
