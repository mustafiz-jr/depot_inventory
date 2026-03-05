import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Database } from 'lucide-react';
import Select from 'react-select';
import axios from 'axios';
import Swal from 'sweetalert2';
import Input from '../form/Input';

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
            const res = await axios.get(`/api/products/${id}`);
            const p = res.data;
            const ratio = parseFloat(p.pcs_per_carton) || 1;
            const bigStock = (parseFloat(p.stock_in_pcs) / ratio).toFixed(2);

            setFormData({
                ...p,
                depot_id: String(p.depot_id),
                supplier_id: String(p.supplier_id),
                big_unit_stock: String(bigStock),
                pcs_per_carton: String(p.pcs_per_carton),
                stock_in_pcs: String(p.stock_in_pcs)
            });
            fetchSuppliers(p.depot_id);
        } catch (error) {
            Swal.fire({ title: 'Error', text: 'Product data fetch problem', icon: 'error', customClass: { popup: 'swal-card' } });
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
        const result = await Swal.fire({
            title: 'Confirm Save?',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: id ? "Yes, Update" : "Yes, Save it!",
            cancelButtonText: "Cancel",
            customClass: {
                popup: 'swal-card',
                title: 'swal-title',
                confirmButton: 'btn btn-primary',
                cancelButton: 'btn btn-delete'
            }
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const url = id ? `/api/product-update/${id}` : `/api/product-store`;
                await axios.post(url, formData);
                Swal.fire({ title: 'Success', text: 'Inventory updated', icon: 'success', customClass: { popup: 'swal-card' } });
                navigate('/product-inventory');
            } catch (error) {
                Swal.fire({ title: 'Error', text: 'Check required fields.', icon: 'error', customClass: { popup: 'swal-card' } });
            } finally { setLoading(false); }
        }
    };

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: 'white',
            borderColor: state.isFocused ? 'var(--primary)' : 'var(--border)',
            borderRadius: '6px',
            padding: '2px',
            fontSize: '0.85rem',
            boxShadow: 'none',
            '&:hover': { borderColor: 'var(--primary)' }
        }),
        placeholder: (base) => ({ ...base, color: 'var(--text-secondary)', opacity: 0.6 })
    };

    return (
        <div className="p-4 flex justify-center">
            <div className="w-full space-y-2">

                {/* BACK BUTTON */}
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center gap-2 text-[var(--primary)] font-semibold hover:opacity-80 transition-all"
                >
                    <ArrowLeft size={18} /> <span className="text-body">Back to Product List</span>
                </button>

                {/* FORM CARD */}
                <form onSubmit={handleSubmit} className=" space-y-2">
                    <div className="flex items-center gap-3 border-b  pb-4">
                        <div className="p-2 bg-[var(--accent-soft)] rounded-lg text-[var(--primary)]">
                            <Database size={24} />
                        </div>
                        <h3 className="text-heading">{id ? 'Edit Product Details' : 'Add New Product'}</h3>
                    </div>

                    {/* DEPOT & SUPPLIER SECTION */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    </div>

                    {/* PRODUCT BASIC INFO */}
                    <div className="grid grid-cols-1 gap-4">
                        <Input label="Product Name" name="name" type="text" value={formData.name} onChange={handleChange} required className="form-control" />
                    </div>

                    {/* UNIT CONFIGURATION */}
                    <div className="ui-card-soft p-4 rounded-lg grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Input label="Big Unit (e.g. Ctn)" name="big_unit_name" type="text" value={formData.big_unit_name} onChange={handleChange} />
                        <Input label="Small Unit (e.g. Pcs)" name="small_unit_name" type="text" value={formData.small_unit_name} onChange={handleChange} />
                        <Input label={`${formData.small_unit_name} per ${formData.big_unit_name}`} name="pcs_per_carton" type="text" inputMode="decimal" value={formData.pcs_per_carton} onChange={handleChange} required />
                    </div>

                    {/* PRICING SECTION */}
                    <div className="space-y-2 border-t border-[var(--border)] pt-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input label={`Buy Price (${formData.big_unit_name})`} name="buy_price_big_unit" type="text" inputMode="decimal" value={formData.buy_price_big_unit} onChange={handleChange} />
                            <Input label={`Buy Price (${formData.small_unit_name})`} name="buy_price_small_unit" type="text" inputMode="decimal" value={formData.buy_price_small_unit} onChange={handleChange} />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input label={`Sale Price (${formData.big_unit_name})`} name="sale_price_big_unit" type="text" inputMode="decimal" value={formData.sale_price_big_unit} onChange={handleChange} />
                            <Input label={`Sale Price (${formData.small_unit_name})`} name="sale_price_small_unit" type="text" inputMode="decimal" value={formData.sale_price_small_unit} onChange={handleChange} />
                        </div>
                    </div>

                    {/* STOCK SECTION */}
                    <div className="bg-[var(--bg-main)] p-4 border border-[var(--border)] rounded-lg grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    </div>

                    {/* ACTION BUTTONS */}
                    <div className="flex flex-col md:flex-row gap-3 pt-4">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="btn btn-delete border-red-500 border"
                        >
                            Discard
                        </button>
                        <button
                            disabled={loading}
                            className="btn btn-primary flex-1 !py-3 text-sm shadow-md disabled:opacity-50"
                        >
                            {loading ? 'Processing...' : (id ? 'Update Product' : 'Save Product')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ProductForm;