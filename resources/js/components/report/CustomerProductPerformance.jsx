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
        <div className="ui-card p-6 rounded border border-[var(--border)]">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-subtitle">{t("product_wise_customer_perf", "Product Wise Customer Performance Report")}</h2>
                <button onClick={generateReport} className="btn btn-primary">{t("view_report", "View Report")}</button>

            </div>
                <div>
                    <label className="form-label">{t("customer_label", "Customer")}</label>
                    <Select
                        options={customers}
                        onChange={setSelectedCustomer}
                        issearchable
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
                        issearchable
                        isClearable
                        className="text-body"
                        styles={customSelectStyles}
                    />
                </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <div>

                    <Input label={t("start_date", "Start Date")} type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                </div>
                <div>
                    <Input label={t("end_date", "End Date")} type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                </div>
            </div>
        </div>
    );
};

export default CustomerProductPerformance;