import React, { useState, useEffect } from "react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

const CustomerProfitReport = ({ selectedDepot }) => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [customers, setCustomers] = useState([]);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        setSelectedCustomer(null);
        fetchCustomers();
    }, [selectedDepot]);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.8125rem",
            minHeight: "36px",
            height: "36px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        valueContainer: (base) => ({ ...base, height: "34px", padding: "0 8px" }),
        indicatorsContainer: (base) => ({ ...base, height: "34px" }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)", margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.8125rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const fetchCustomers = async () => {
        const depotParam = selectedDepot ? `?depot_id=${selectedDepot}` : "";
        try {
            const res = await axios.get(`/api/ledgerCustomer${depotParam}`);
            setCustomers(res.data.map(c => ({ value: c.id, label: `${c.organization_name} (${c.owner_name}) | ${c.address}` })));
        } catch (error) {
            console.error("Failed to fetch customers", error);
        }
    };

    const generateReport = () => {
        if (!selectedCustomer || !startDate || !endDate) {
            SweetAlert.warning(
                isBn ? "তথ্য অসম্পূর্ণ" : "Incomplete",
                isBn ? "অনুগ্রহ করে কাস্টমার এবং শুরুর ও শেষের তারিখ নির্বাচন করুন।" : "Please select a customer and date range."
            );
            return;
        }
        const params = new URLSearchParams({
            customer_id: selectedCustomer.value,
            start_date: startDate,
            end_date: endDate,
            lang: isBn ? "bn" : "en",
            ...(selectedDepot ? { depot_id: selectedDepot } : {}),
        });
        window.open(`/api/customer-profit-report?${params.toString()}`, "_blank");
    };

    return (
        <div className="p-1 space-y-3">
            <div className="flex justify-between items-center">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {t("customer_wise_profit_report", "Customer Wise Profit Report")}
                </h2>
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
                <Input label={t("start_date", "Start Date")} type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                <Input label={t("end_date", "End Date")} type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
            </div>
            <button
                onClick={generateReport}
                className="w-full h-9 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-none"
            >
                {t("view_report", "View Report")}
                <ArrowRight size={15} />
            </button>
        </div>
    );
};

export default CustomerProfitReport;