import React, { useState, useEffect } from "react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";
import { useLanguage } from "../../context/LanguageContext";

const CustomerProductPerformance = ({ selectedDepot }) => {
    const { t } = useLanguage();
    const [customers, setCustomers] = useState([]);
    const [products, setProducts] = useState([]);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchCustomers();
        fetchProducts();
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
        const res = await axios.get(`/api/ledgerCustomer${depotParam}`);
        setCustomers(res.data.map(c => ({ value: c.id, label: `${c.organization_name} (${c.owner_name}) | ${c.address}` })));
    };

    const fetchProducts = async () => {
        const depotParam = selectedDepot ? `?depot_id=${selectedDepot}` : "";
        const res = await axios.get(`/api/product-list${depotParam}`);
        setProducts(res.data.map(p => ({ value: p.id, label: `${p.name} - ${p.code}` })));
    };

    const generateReport = () => {
        if (!selectedCustomer || !selectedProduct || !startDate || !endDate) {
            SweetAlert.error("Incomplete", "Please select customer, product and date range.");
            return;
        }
        const depotParam = selectedDepot ? `&depot_id=${selectedDepot}` : "";
        const activeLang = localStorage.getItem('torvexpos_lang') === 'bn' ? 'bn' : 'en';
        const url = `/api/customer-product-performance-report?customer_id=${selectedCustomer.value}&product_id=${selectedProduct.value}&start_date=${startDate}&end_date=${endDate}&lang=${activeLang}${depotParam}`;
        window.open(url, "_blank");
    };

    return (
        <div className="tvx-card overflow-hidden">
            <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-[var(--text-secondary)]">
                    {t("product_wise_customer_perf", "Product Wise Customer Performance Report")}
                </h2>
            </div>

            <div className="p-3 sm:p-3.5 space-y-3">
                <div>
                    <label className="form-label">{t("customer_label", "Customer")}</label>
                    <Select
                        options={customers}
                        onChange={setSelectedCustomer}
                        isSearchable
                        isClearable
                        className="text-body"
                        styles={customSelectStyles}
                    />
                </div>
                <div>
                    <label className="form-label">{t("product_label", "Product")}</label>
                    <Select
                        options={products}
                        onChange={setSelectedProduct}
                        isSearchable
                        isClearable
                        className="text-body"
                        styles={customSelectStyles}
                    />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <Input label={t("start_date", "Start Date")} type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                    </div>
                    <div>
                        <Input label={t("end_date", "End Date")} type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                    </div>
                </div>
            </div>

            <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex justify-end">
                <button
                    type="button"
                    onClick={generateReport}
                    className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                    {t("view_report", "View Report")}
                </button>
            </div>
        </div>
    );
};

export default CustomerProductPerformance;