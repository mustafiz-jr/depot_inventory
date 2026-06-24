import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Database } from 'lucide-react';
import Select from 'react-select';
import axios from 'axios';

import Input from '../form/Input';
import SweetAlert from '../form/SweetAlert';
const ProductForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const storedDepotId = localStorage.getItem('depot_id');
    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);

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

    const fetchSuppliers = useCallback(async (depotId) => {
        if (!depotId) {
            setSuppliers([]);
            return;
        }
        try {
            const res = await axios.get(`/api/supplier-list?depot_id=${depotId}`);
            const options = (res.data || []).map(s => ({ value: String(s.id), label: s.company_name }));
            setSuppliers(options);
        } catch (error) {
            console.error("Error fetching suppliers", error);
        }
    }, []);

    const fetchDepots = async () => {
        try {
            const res = await axios.get('/api/depot-list');
            const options = (res.data || []).map(d => ({ value: String(d.id), label: d.name }));
            setDepots(options);
        } catch (error) { console.error("Error fetching depots", error); }
    };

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
                low_stock_level: String(p.low_stock_level)
            });
            fetchSuppliers(p.depot_id);
        } catch (error) {
            SweetAlert.error('Error!', 'Could not load product information.');
            navigate('/product-inventory');
        } finally {
            setLoading(false);
        }
    }, [id, fetchSuppliers]);

    useEffect(() => {
        if (isSuperAdmin) fetchDepots();
        if (id) fetchProduct();
        else if (!isSuperAdmin && storedDepotId) fetchSuppliers(storedDepotId);
    }, [id, isSuperAdmin, storedDepotId, fetchProduct, fetchSuppliers]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => {
            let data = { ...prev, [name]: value };
            const val = parseFloat(value) || 0;
            const ratio = parseFloat(data.pcs_per_carton) || 1;

            if (name === 'big_unit_stock') data.stock_in_pcs = String((val * ratio).toFixed(2));
            if (name === 'stock_in_pcs') data.big_unit_stock = String((val / ratio).toFixed(2));
            if (name === 'buy_price_big_unit') data.buy_price_small_unit = String((val / ratio).toFixed(2));
            if (name === 'buy_price_small_unit') data.buy_price_big_unit = String((val * ratio).toFixed(2));
            if (name === 'sale_price_big_unit') data.sale_price_small_unit = String((val / ratio).toFixed(2));
            if (name === 'sale_price_small_unit') data.sale_price_big_unit = String((val * ratio).toFixed(2));

            if (name === 'pcs_per_carton') {
                const newRatio = parseFloat(value) || 1;
                data.stock_in_pcs = String((parseFloat(data.big_unit_stock) * newRatio).toFixed(2));
                data.buy_price_small_unit = String((parseFloat(data.buy_price_big_unit) / newRatio).toFixed(2));
                data.sale_price_small_unit = String((parseFloat(data.sale_price_big_unit) / newRatio).toFixed(2));
            }
            return data;
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const result = await SweetAlert.confirm(
            'Confirm Save?',
            id ? "Are you sure you want to update this product details?" : "Are you sure you want to save this new product into inventory?"
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const url = id ? `/api/product-update/${id}` : `/api/product-store`;
                await axios.post(url, formData);
                SweetAlert.success('Success!', 'Inventory record saved successfully.');
                navigate('/product-inventory');
            } catch (error) {
                const errorMsg = error.response?.data?.message || 'Failed to save product. Please check required fields.';
                SweetAlert.error('Error!', errorMsg);
            } finally {
                setLoading(false);
            }
        }
    };

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            fontSize: "0.875rem",
            minHeight: "38px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        menu: (base) => ({ ...base, zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "#f1f5f9"
                    : "white",
            color: state.isSelected ? "white" : "black",
            cursor: "pointer",
        }),
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="space-y-2">

                <div className="flex justify-between items-center mb-4">
                    <button
                        type="button"
                        onClick={() => navigate('/product-inventory')}
                        className="back-btn"
                    >
                        <ArrowLeft size={18} /> Back to Products
                    </button>
                    <h2 className="page-title">
                        {id ? 'Update Product Details' : 'Register New Product'}
                    </h2>
                </div>

                {/* FORM CARD */}
                <div className="space-y-2">
                    <form onSubmit={handleSubmit} className=" space-y-2">

                        {/* DEPOT & SUPPLIER SECTION */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {isSuperAdmin && (
                                <div className="form-group">
                                    <label className="text-label mb-1.5 block">Depot Assignment</label>
                                    <Select
                                        options={depots}
                                        value={depots.find(d => d.value === formData.depot_id)}
                                        onChange={(opt) => {
                                            setFormData(prev => ({ ...prev, depot_id: opt.value, supplier_id: '' }));
                                            fetchSuppliers(opt.value);
                                        }}
                                        styles={customSelectStyles}
                                        placeholder="Select Depot"
                                    />
                                </div>
                            )}

                            <div className={`form-group ${!isSuperAdmin ? 'md:col-span-2' : ''}`}>
                                <label className="text-label mb-1.5 block">Supplier / Vendor</label>
                                <Select
                                    options={suppliers}
                                    value={suppliers.find(s => s.value === formData.supplier_id)}
                                    onChange={(opt) => setFormData(prev => ({ ...prev, supplier_id: opt.value }))}
                                    styles={customSelectStyles}
                                    isDisabled={!formData.depot_id}
                                    placeholder="Select Supplier"
                                />
                            </div>


                            <Input
                                label="Product Name"
                                name="name"
                                type="text"
                                value={formData.name}
                                onChange={handleChange}
                                required
                                className="form-control" />

                            <Input
                                label="Big Unit (e.g. Ctn)"
                                name="big_unit_name"
                                type="text"
                                value={formData.big_unit_name}
                                onChange={handleChange} />

                            <Input
                                label="Small Unit (e.g. Pcs)"
                                name="small_unit_name"
                                type="text"
                                value={formData.small_unit_name}
                                onChange={handleChange} />

                            <Input
                                label={`${formData.small_unit_name} / ${formData.big_unit_name}`}
                                name="pcs_per_carton"
                                type="text"
                                inputMode="decimal"
                                value={formData.pcs_per_carton}
                                onChange={handleChange}
                                required />
                            <Input
                                label="Low Stock Level (in pcs)"
                                name="low_stock_level"
                                type="text"
                                inputMode="decimal"
                                value={formData.low_stock_level}
                                onChange={handleChange}
                                required />

                            <Input
                                label={`Buy Price (${formData.big_unit_name})`}
                                name="buy_price_big_unit"
                                type="text"
                                inputMode="decimal"
                                value={formData.buy_price_big_unit}
                                onChange={handleChange} />

                            <Input
                                label={`Buy Price (${formData.small_unit_name})`}
                                name="buy_price_small_unit"
                                type="text"
                                inputMode="decimal"
                                value={formData.buy_price_small_unit}
                                onChange={handleChange} />

                            <Input
                                label={`Sale Price (${formData.big_unit_name})`}
                                name="sale_price_big_unit"
                                type="text"
                                inputMode="decimal"
                                value={formData.sale_price_big_unit}
                                onChange={handleChange} />

                            <Input
                                label={`Sale Price (${formData.small_unit_name})`}
                                name="sale_price_small_unit"
                                type="text"
                                inputMode="decimal"
                                value={formData.sale_price_small_unit}
                                onChange={handleChange} />

                            {/* STOCK SECTION */}
                            <Input
                                label={`Opening Stock (${formData.big_unit_name})`}
                                name="big_unit_stock"
                                type="text"
                                inputMode="decimal"
                                value={formData.big_unit_stock}
                                onChange={handleChange}
                                readOnly={id && !isSuperAdmin}
                                className={id && !isSuperAdmin ? "bg-gray-100 opacity-70" : ""}
                            />
                            <Input
                                label={`Opening Stock (${formData.small_unit_name})`}
                                name="stock_in_pcs"
                                type="text"
                                inputMode="decimal"
                                value={formData.stock_in_pcs}
                                onChange={handleChange}
                                readOnly={id && !isSuperAdmin}
                                className={id && !isSuperAdmin ? "bg-gray-100 opacity-70" : ""}
                            />


                            {/* ACTION BUTTONS */}
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => navigate(-1)}
                                className="btn btn-delete border-red-500 border"
                            >
                                Discard
                            </button>
                            <button
                                disabled={loading}
                                className="btn btn-primary flex-1 flex items-center justify-center gap-2 py-3"
                            >
                                {loading ? 'Processing...' : (id ? 'Update Product' : 'Save Product')}
                            </button>
                        </div>

                    </form>
                </div>
            </div >
        </div >
    );
};

export default ProductForm;