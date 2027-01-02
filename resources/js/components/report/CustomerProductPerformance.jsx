import React, { useState, useEffect } from "react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";
import { useLanguage } from "../../context/LanguageContext";
import { getReportSelectStyles, formatRichOption } from "./reportSelectHelpers";

const CustomerProductPerformance = ({ selectedDepot }) => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [customers, setCustomers] = useState([]);
    const [products, setProducts] = useState([]);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [loadingCustomers, setLoadingCustomers] = useState(false);
    const [loadingProducts, setLoadingProducts] = useState(false);

    useEffect(() => {
        setSelectedCustomer(null);
        setSelectedProduct(null);
        fetchCustomers();
        fetchProducts();
    }, [selectedDepot]);

    const customSelectStyles = getReportSelectStyles();

    const fetchCustomers = async () => {
        setLoadingCustomers(true);
        try {
            const depotParam = selectedDepot ? `?depot_id=${selectedDepot}` : "";
            const res = await axios.get(`/api/ledgerCustomer${depotParam}`);
            setCustomers(
                (Array.isArray(res.data) ? res.data : []).map((c) => ({
                    value: c.id,
                    title: c.organization_name,
                    meta: [c.owner_name, c.address].filter(Boolean).join(" • "),
                    badge: c.phone || null,
                    label: `${c.organization_name} ${c.owner_name || ""} ${c.phone || ""} ${c.address || ""}`,
                }))
            );
        } finally {
            setLoadingCustomers(false);
        }
    };

    const fetchProducts = async () => {
        setLoadingProducts(true);
        try {
            const depotParam = selectedDepot ? `?depot_id=${selectedDepot}` : "";
            const res = await axios.get(`/api/product-list${depotParam}`);
            setProducts(
                (Array.isArray(res.data) ? res.data : []).map((p) => ({
                    value: p.id,
                    title: p.name,
                    meta: p.category?.name || p.brand || null,
                    badge: p.code || null,
                    label: `${p.name} ${p.code || ""}`,
                }))
            );
        } finally {
            setLoadingProducts(false);
        }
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                            {t("customer_label", isBn ? "কাস্টমার" : "Customer")}
                        </label>
                        <Select
                            options={customers}
                            value={selectedCustomer}
                            onChange={setSelectedCustomer}
                            isLoading={loadingCustomers}
                            isSearchable
                            isClearable
                            placeholder={isBn ? "কাস্টমার খুঁজুন (নাম, মালিক, ফোন)..." : "Search customer (name, owner, phone)..."}
                            formatOptionLabel={formatRichOption}
                            classNamePrefix="react-select"
                            styles={customSelectStyles}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                        />
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                            {t("product_label", isBn ? "পণ্য" : "Product")}
                        </label>
                        <Select
                            options={products}
                            value={selectedProduct}
                            onChange={setSelectedProduct}
                            isLoading={loadingProducts}
                            isSearchable
                            isClearable
                            placeholder={isBn ? "পণ্য খুঁজুন (নাম বা কোড)..." : "Search product (name or code)..."}
                            formatOptionLabel={formatRichOption}
                            classNamePrefix="react-select"
                            styles={customSelectStyles}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                        />
                    </div>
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