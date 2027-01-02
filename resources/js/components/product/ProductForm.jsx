import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    Package,
    Building2,
    Truck,
    Layers,
    TrendingUp,
    Boxes,
    Lock,
    Save,
    Loader2,
    CheckCircle2,
    AlertTriangle,
} from 'lucide-react';
import Select from 'react-select';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import { useLanguage } from '../../context/LanguageContext';

const ProductForm = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();

    const storedDepotId = localStorage.getItem('depot_id');
    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const roleId = parseInt(localStorage.getItem("role_id"), 10);
    const isSuperAdmin = roleId === 1 || userRole === 'super-admin';

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        depot_id: isSuperAdmin ? '' : (storedDepotId || ''),
        supplier_id: '',
        name: '',
        big_unit_name: 'Ctn',
        small_unit_name: 'Pcs',
        pcs_per_carton: '1',
        stock_in_pcs: '0',
        low_stock_level: '0',
        big_unit_stock: '0',
        buy_price_big_unit: '0',
        buy_price_small_unit: '0',
        sale_price_big_unit: '0',
        sale_price_small_unit: '0',
    });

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

    const fetchSuppliers = useCallback(async (depotId) => {
        if (!depotId) {
            setSuppliers([]);
            return;
        }
        try {
            const res = await axios.get(`/api/supplier-list?depot_id=${depotId}`);
            const options = (res.data || []).map(s => ({
                value: String(s.id),
                label: s.company_name,
            }));
            setSuppliers(options);
        } catch (error) {
            console.error("Error fetching suppliers", error);
        }
    }, []);

    const fetchDepots = useCallback(async () => {
        if (!isSuperAdmin) return;
        try {
            const res = await axios.get('/api/depot-list');
            const options = (res.data || []).map(d => ({
                value: String(d.id),
                label: d.name,
            }));
            setDepots(options);
        } catch (error) {
            console.error("Error fetching depots", error);
        }
    }, [isSuperAdmin]);

    const fetchProduct = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        try {
            const res = await axios.get(`/api/product-show/${id}`);
            const p = res.data;
            const ratio = parseFloat(p.pcs_per_carton) || 1;
            const bigStock = (parseFloat(p.stock_in_pcs) / ratio).toFixed(2);

            setFormData({
                ...p,
                depot_id: String(p.depot_id),
                supplier_id: String(p.supplier_id),
                big_unit_stock: String(bigStock),
                pcs_per_carton: String(p.pcs_per_carton),
                stock_in_pcs: String(p.stock_in_pcs),
                low_stock_level: String(p.low_stock_level),
                buy_price_big_unit: String(p.buy_price_big_unit),
                buy_price_small_unit: String(p.buy_price_small_unit),
                sale_price_big_unit: String(p.sale_price_big_unit),
                sale_price_small_unit: String(p.sale_price_small_unit),
                big_unit_name: p.big_unit_name || 'Ctn',
                small_unit_name: p.small_unit_name || 'Pcs',
            });
            fetchSuppliers(p.depot_id);
        } catch (error) {
            SweetAlert.error('Error!', 'Could not load product information.');
            navigate('/product-inventory');
        } finally {
            setLoading(false);
        }
    }, [id, fetchSuppliers, navigate]);

    useEffect(() => {
        if (isSuperAdmin) fetchDepots();
        if (id) fetchProduct();
        else if (!isSuperAdmin && storedDepotId) fetchSuppliers(storedDepotId);
    }, [id, isSuperAdmin, storedDepotId, fetchProduct, fetchSuppliers, fetchDepots]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => {
            let data = { ...prev, [name]: value };
            const val = parseFloat(value) || 0;
            const ratio = parseFloat(data.pcs_per_carton) || 1;

            if (name === 'big_unit_stock') {
                data.stock_in_pcs = String((val * ratio).toFixed(2));
            }
            if (name === 'stock_in_pcs') {
                data.big_unit_stock = String((val / ratio).toFixed(2));
            }

            if (name === 'buy_price_big_unit') {
                data.buy_price_small_unit = String((val / ratio).toFixed(2));
            }
            if (name === 'buy_price_small_unit') {
                data.buy_price_big_unit = String((val * ratio).toFixed(2));
            }
            if (name === 'sale_price_big_unit') {
                data.sale_price_small_unit = String((val / ratio).toFixed(2));
            }
            if (name === 'sale_price_small_unit') {
                data.sale_price_big_unit = String((val * ratio).toFixed(2));
            }

            if (name === 'pcs_per_carton') {
                const newRatio = parseFloat(value) || 1;
                data.stock_in_pcs = String((parseFloat(data.big_unit_stock) * newRatio).toFixed(2));
                data.buy_price_small_unit = String((parseFloat(data.buy_price_big_unit) / newRatio).toFixed(2));
                data.sale_price_small_unit = String((parseFloat(data.sale_price_big_unit) / newRatio).toFixed(2));
            }
            return data;
        });
    };

    const handleSelectChange = (name, option) => {
        if (name === 'depot_id') {
            const depotId = option?.value || '';
            setFormData(prev => ({ ...prev, depot_id: depotId, supplier_id: '' }));
            if (depotId) fetchSuppliers(depotId);
            else setSuppliers([]);
        } else if (name === 'supplier_id') {
            setFormData(prev => ({ ...prev, supplier_id: option?.value || '' }));
        }
    };

    const verifyPassword = async () => {
        if (!id) return true;
        if (isSuperAdmin) return true;

        const password = await SweetAlert.passwordPrompt(
            'Verify Password',
            'Please enter your password to update this product.'
        );
        if (password === undefined) return false;

        try {
            const response = await axios.post('/api/checkPass', { password });
            if (response.data.success) return true;
            SweetAlert.toast(response.data.message || 'Password mismatched!', 'error');
            return false;
        } catch (error) {
            SweetAlert.toast(error.response?.data?.message || 'An error occurred.', 'error');
            return false;
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSuperAdmin && !formData.depot_id) {
            return SweetAlert.error('Required', 'Please select a depot.');
        }
        if (!formData.supplier_id) {
            return SweetAlert.error('Required', 'Please select a supplier.');
        }
        const stock = parseFloat(formData.stock_in_pcs) || 0;
        if (stock < 0) {
            return SweetAlert.error('Invalid', 'Stock cannot be negative.');
        }

        if (id) {
            const verified = await verifyPassword();
            if (!verified) return;
        } else {
            const result = await SweetAlert.confirm(
                'Save Product?',
                'Are you sure you want to save this new product?'
            );
            if (!result.isConfirmed) return;
        }

        setSubmitting(true);
        try {
            const url = id ? `/api/product-update/${id}` : `/api/product-store`;
            const payload = {
                ...formData,
                depot_id: isSuperAdmin ? formData.depot_id : storedDepotId,
                stock_in_pcs: parseFloat(formData.stock_in_pcs) || 0,
                low_stock_level: parseFloat(formData.low_stock_level) || 0,
                pcs_per_carton: parseFloat(formData.pcs_per_carton) || 1,
                buy_price_big_unit: parseFloat(formData.buy_price_big_unit) || 0,
                buy_price_small_unit: parseFloat(formData.buy_price_small_unit) || 0,
                sale_price_big_unit: parseFloat(formData.sale_price_big_unit) || 0,
                sale_price_small_unit: parseFloat(formData.sale_price_small_unit) || 0,
            };
            delete payload.big_unit_stock;

            await axios.post(url, payload);
            SweetAlert.toast(id ? 'Product updated!' : 'Product created!', 'success');
            navigate('/product-inventory');
        } catch (error) {
            const msg = error.response?.data?.message || 'Operation failed.';
            SweetAlert.error('Failed', msg);
        } finally {
            setSubmitting(false);
        }
    };

    const bigUnit = formData.big_unit_name || 'Ctn';
    const smallUnit = formData.small_unit_name || 'Pcs';
    const buyBig = parseFloat(formData.buy_price_big_unit) || 0;
    const saleBig = parseFloat(formData.sale_price_big_unit) || 0;
    const buySmall = parseFloat(formData.buy_price_small_unit) || 0;
    const saleSmall = parseFloat(formData.sale_price_small_unit) || 0;
    const profitBig = saleBig - buyBig;
    const profitSmall = saleSmall - buySmall;
    const marginPct = buyBig > 0 ? ((profitBig / buyBig) * 100) : 0;
    const stockPcs = parseFloat(formData.stock_in_pcs) || 0;
    const estimatedStockValue = stockPcs * buySmall;
    const stockLocked = isEditMode && !isSuperAdmin;

    const money = (val) =>
        `৳${Number(val || 0).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;

    const inputClass =
        "w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)] transition";
    const labelClass =
        "text-[13px] font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5";

    if (loading) {
        return (
            <div className="p-8 flex items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
                <Loader2 className="animate-spin" size={16} /> {isBn ? 'প্রোডাক্টের তথ্য লোড হচ্ছে...' : 'Loading product details...'}
            </div>
        );
    }

    return (
        <div className="neu-product-form w-full p-2.5 sm:p-3 space-y-3">
            <style>{`
                @media (min-width: 1024px) {
                    .neu-product-form h1 { font-size: 1.5rem; }
                    .neu-product-form p { font-size: 0.9rem; }
                    .neu-product-form label { font-size: 0.875rem; }
                    .neu-product-form input,
                    .neu-product-form .react-select__control { font-size: 0.925rem; }
                    .neu-product-form button { font-size: 0.875rem; }
                }
            `}</style>
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Package size={18} />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t('update_product_details', isBn ? 'প্রোডাক্টের তথ্য আপডেট' : 'Update Product Details') : t('register_new_product', isBn ? 'নতুন প্রোডাক্ট নিবন্ধন' : 'Register New Product')}
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                            {t('product_form_sub', isBn ? 'প্রোডাক্টের নাম, ইউনিট কনভার্সন, ক্রয়/বিক্রয় মূল্য ও শুরুর স্টক নির্ধারণ করুন।' : 'Configure product identity, unit conversions, buy/sale pricing, and opening stock.')}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate('/product-inventory')}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? 'প্রোডাক্ট তালিকা' : 'Product Inventory'}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="neu-card rounded-2xl overflow-hidden">
                {/* SECTION 1: BASIC INFORMATION */}
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Package size={13} className="text-[var(--primary)]" />
                        {t('basic_information', isBn ? '১. মৌলিক তথ্য' : '1. Basic Information')}
                    </span>
                    <span className="neu-chip rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                        {isEditMode ? (isBn ? `প্রোডাক্ট আইডি #${id}` : `Product ID #${id}`) : (isBn ? 'নতুন প্রোডাক্ট' : 'New SKU')}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] space-y-3">
                    {/* Row 1: Depot & Supplier side by side */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {isSuperAdmin && (
                            <div>
                                <label className={labelClass}>
                                    <Building2 size={13} className="text-[var(--primary)]" />
                                    {isBn ? 'নির্ধারিত ডিপো' : 'Depot Assignment'} <span style={{ color: "var(--danger)" }}>*</span>
                                </label>
                                <Select
                                    options={depots}
                                    value={depots.find(d => d.value === formData.depot_id) || null}
                                    onChange={(opt) => handleSelectChange('depot_id', opt)}
                                    styles={customSelectStyles}
                                    placeholder={isBn ? 'ডিপো নির্ধারণ করুন...' : 'Select depot...'}
                                    isSearchable
                                    isClearable
                                    classNamePrefix="react-select"
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>
                        )}

                        <div className={!isSuperAdmin ? "md:col-span-2" : ""}>
                            <label className={labelClass}>
                                <Truck size={13} className="text-[var(--primary)]" />
                                {isBn ? 'সাপ্লায়ার / ভেন্ডর' : 'Supplier / Vendor'} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={suppliers}
                                value={suppliers.find(s => s.value === formData.supplier_id) || null}
                                onChange={(opt) => handleSelectChange('supplier_id', opt)}
                                styles={customSelectStyles}
                                isDisabled={!formData.depot_id && isSuperAdmin}
                                placeholder={
                                    isSuperAdmin && !formData.depot_id
                                        ? (isBn ? 'প্রথমে ডিপো নির্ধারণ করুন...' : 'Select depot first...')
                                        : (isBn ? 'সাপ্লায়ার নির্ধারণ করুন...' : 'Select supplier...')
                                }
                                isSearchable
                                isClearable
                                classNamePrefix="react-select"
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    </div>

                    {/* Row 2: Product Name full row */}
                    <div>
                        <label className={labelClass}>
                            {t('product_name', 'Product Name')} <span style={{ color: "var(--danger)" }}>*</span>
                        </label>
                        <input
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder={isBn ? 'আপনার পণ্যের নাম লিখুন...' : 'write your product name...'}
                            required
                            className={inputClass}
                        />
                    </div>
                </div>

                {/* SECTION 2: UNIT & PACKAGING */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Layers size={13} className="text-[var(--primary)]" />
                        {t('unit_packaging_setup', '2. Unit & Packaging Setup')}
                    </span>
                    <span className="text-xs font-medium px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] tabular-nums">
                        1 {bigUnit} = {formData.pcs_per_carton || 1} {smallUnit}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    {/* All 4 Unit & Packaging fields side by side */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                            <label className={labelClass}>{t('big_unit_label', 'Big Unit (e.g. Ctn)')}</label>
                            <input
                                type="text"
                                name="big_unit_name"
                                value={formData.big_unit_name}
                                onChange={handleChange}
                                placeholder={isBn ? 'Ctn' : 'e.g. Ctn'}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>{t('small_unit_label', 'Small Unit (e.g. Pcs)')}</label>
                            <input
                                type="text"
                                name="small_unit_name"
                                value={formData.small_unit_name}
                                onChange={handleChange}
                                placeholder={isBn ? 'Pcs' : 'e.g. Pcs'}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                {isBn ? `প্রতি ${bigUnit}-এ ${smallUnit}` : `${smallUnit} per ${bigUnit}`} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                name="pcs_per_carton"
                                value={formData.pcs_per_carton}
                                onChange={handleChange}
                                required
                                className={`${inputClass} tabular-nums font-medium`}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <AlertTriangle size={13} style={{ color: "var(--warning)" }} />
                                {isBn ? `কম স্টক অ্যালার্ট (${smallUnit})` : `Low Stock Alert (${smallUnit})`} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                name="low_stock_level"
                                value={formData.low_stock_level}
                                onChange={handleChange}
                                required
                                className={`${inputClass} tabular-nums font-medium`}
                            />
                        </div>
                    </div>
                </div>

                {/* SECTION 3: PRICING & MARGIN */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <TrendingUp size={13} className="text-[var(--primary)]" />
                        {t('pricing_margin', '3. Pricing & Margin')}
                    </span>
                    <span
                        className="text-xs font-semibold px-2 py-0.5 rounded border tabular-nums"
                        style={{
                            backgroundColor: profitBig >= 0 ? "var(--success-bg)" : "var(--danger-bg)",
                            borderColor: profitBig >= 0 ? "var(--success-border)" : "var(--danger-border)",
                            color: profitBig >= 0 ? "var(--success)" : "var(--danger)",
                        }}
                    >
                        {isBn ? 'মার্জিন' : 'Margin'}: {marginPct.toFixed(1)}% ({money(profitBig)}/{bigUnit})
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    {/* Buy Price & Sale Price side by side */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* Purchase Price Group */}
                        <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1.5">
                            <div className="text-xs font-semibold tracking-wide text-[var(--text-secondary)]">
                                {t('buy_price_rate', 'Buy Price (Purchase Rate)')}
                            </div>
                            <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? `প্রতি ${bigUnit}` : `Per ${bigUnit}`}
                                    </label>
                                    <div className="relative flex items-center">
                                        <span className="absolute left-2.5 text-xs font-semibold text-[var(--text-muted)]">৳</span>
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            name="buy_price_big_unit"
                                            value={formData.buy_price_big_unit}
                                            onChange={handleChange}
                                            className={`${inputClass} pl-6 tabular-nums font-medium`}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? `প্রতি ${smallUnit}` : `Per ${smallUnit}`}
                                    </label>
                                    <div className="relative flex items-center">
                                        <span className="absolute left-2.5 text-xs font-semibold text-[var(--text-muted)]">৳</span>
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            name="buy_price_small_unit"
                                            value={formData.buy_price_small_unit}
                                            onChange={handleChange}
                                            className={`${inputClass} pl-6 tabular-nums font-medium`}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Sale Price Group */}
                        <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1.5">
                            <div className="text-xs font-semibold tracking-wide text-[var(--text-secondary)]">
                                {t('sale_price_rate', 'Sale Price (Selling Rate)')}
                            </div>
                            <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? `প্রতি ${bigUnit}` : `Per ${bigUnit}`}
                                    </label>
                                    <div className="relative flex items-center">
                                        <span className="absolute left-2.5 text-xs font-semibold text-[var(--text-muted)]">৳</span>
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            name="sale_price_big_unit"
                                            value={formData.sale_price_big_unit}
                                            onChange={handleChange}
                                            className={`${inputClass} pl-6 tabular-nums font-medium`}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                        {isBn ? `প্রতি ${smallUnit}` : `Per ${smallUnit}`}
                                    </label>
                                    <div className="relative flex items-center">
                                        <span className="absolute left-2.5 text-xs font-semibold text-[var(--text-muted)]">৳</span>
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            name="sale_price_small_unit"
                                            value={formData.sale_price_small_unit}
                                            onChange={handleChange}
                                            className={`${inputClass} pl-6 tabular-nums font-semibold`}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION 4: PROFIT SUMMARY & OPENING STOCK (SIDE BY SIDE) */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Boxes size={13} className="text-[var(--primary)]" />
                        {t('profit_opening_stock', '4. Profit Summary & Opening Stock')}
                    </span>
                    {stockLocked && (
                        <span
                            className="text-xs font-medium inline-flex items-center gap-1 px-2 py-0.5 rounded border"
                            style={{
                                backgroundColor: "var(--warning-bg)",
                                borderColor: "var(--warning-border)",
                                color: "var(--warning)",
                            }}
                        >
                            <Lock size={11} /> {isBn ? 'লকড (শুধু সুপার অ্যাডমিন)' : 'Locked (Super Admin only)'}
                        </span>
                    )}
                </div>

                <div className="p-3 sm:p-3.5">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                        {/* Profit Summary (Live) */}
                        <div className="lg:col-span-5 p-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] flex flex-col justify-between">
                            <div className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] mb-1.5">
                                {isBn ? 'লাভের হিসাব (লাইভ)' : 'Profit Summary (Live)'}
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] tabular-nums">
                                <div className="flex justify-between">
                                    <span className="text-[var(--text-secondary)]">{isBn ? 'লাভ' : 'Profit'} / {bigUnit}</span>
                                    <span
                                        className="font-semibold"
                                        style={{ color: profitBig >= 0 ? "var(--success)" : "var(--danger)" }}
                                    >
                                        {money(profitBig)}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-[var(--text-secondary)]">{isBn ? 'লাভ' : 'Profit'} / {smallUnit}</span>
                                    <span
                                        className="font-semibold"
                                        style={{ color: profitSmall >= 0 ? "var(--success)" : "var(--danger)" }}
                                    >
                                        {money(profitSmall)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Opening Stock */}
                        <div className="lg:col-span-7 p-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)]">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                                <div>
                                    <label className={labelClass}>{isBn ? `শুরুর স্টক (${bigUnit})` : `Opening Stock (${bigUnit})`}</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        name="big_unit_stock"
                                        value={formData.big_unit_stock}
                                        onChange={handleChange}
                                        readOnly={stockLocked}
                                        className={`${inputClass} tabular-nums font-semibold ${stockLocked ? 'opacity-60 cursor-not-allowed' : ''}`}
                                    />
                                </div>

                                <div>
                                    <label className={labelClass}>{isBn ? `শুরুর স্টক (${smallUnit})` : `Opening Stock (${smallUnit})`}</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        name="stock_in_pcs"
                                        value={formData.stock_in_pcs}
                                        onChange={handleChange}
                                        readOnly={stockLocked}
                                        className={`${inputClass} tabular-nums font-semibold ${stockLocked ? 'opacity-60 cursor-not-allowed' : ''}`}
                                    />
                                </div>

                                <div
                                    className="h-[36px] px-2.5 rounded border flex items-center justify-between gap-2"
                                    style={{
                                        backgroundColor: "var(--bg-card)",
                                        borderColor: "var(--border)",
                                    }}
                                >
                                    <span className="text-xs font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                                        {isBn ? 'স্টক মূল্য' : 'Stock Value'}
                                    </span>
                                    <span className="text-sm font-bold tabular-nums text-[var(--primary)] truncate">
                                        {money(estimatedStockValue)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-4 py-3 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? 'ইউনিট অনুপাত অনুযায়ী মূল্য ও স্টক স্বয়ংক্রিয়ভাবে হিসাব হবে।'
                            : 'Unit prices & stock auto-sync based on the conversion ratio.'}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate('/product-inventory')}
                            className="h-9 px-4 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                        >
                            {t('cancel', isBn ? 'বাতিল' : 'Cancel')}
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="h-9 px-5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            {submitting ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
                            {submitting ? t('processing', isBn ? 'প্রসেসিং...' : 'Processing...') : (isEditMode ? t('update_product', isBn ? 'প্রোডাক্ট আপডেট' : 'Update Product') : t('save_product', isBn ? 'প্রোডাক্ট সংরক্ষণ' : 'Save Product'))}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default ProductForm;
