import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Database, Lock, Loader2 } from 'lucide-react';
import Select from 'react-select';
import axios from 'axios';
import Input from '../form/Input';
import SweetAlert from '../form/SweetAlert';

const ProductForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const storedDepotId = localStorage.getItem('depot_id');
    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const roleId = parseInt(localStorage.getItem("role_id"));
    const isSuperAdmin = roleId === 1 || userRole === 'super-admin';
    const isAdmin = roleId === 2 || userRole === 'admin';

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
        if (!isSuperAdmin) return;
        try {
            const res = await axios.get('/api/depot-list');
            const options = (res.data || []).map(d => ({ value: String(d.id), label: d.name }));
            setDepots(options);
        } catch (error) {
            console.error("Error fetching depots", error);
        }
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
    }, [id, isSuperAdmin, storedDepotId, fetchProduct, fetchSuppliers]);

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
            const method = 'post';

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

            await axios[method](url, payload);
            SweetAlert.toast(id ? 'Product updated!' : 'Product created!', 'success');
            navigate('/product-inventory');
        } catch (error) {
            const msg = error.response?.data?.message || 'Operation failed.';
            SweetAlert.error('Failed', msg);
        } finally {
            setSubmitting(false);
        }
    };

   
    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="space-y-2">
                <div className="flex justify-between items-center mb-4">
                    <button type="button" onClick={() => navigate('/product-inventory')} className="back-btn">
                        <ArrowLeft size={18} /> Back to Products
                    </button>
                    <h2 className="page-title">
                        {id ? 'Update Product Details' : 'Register New Product'}
                    </h2>
                </div>

                <form onSubmit={handleSubmit} className="space-y-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {isSuperAdmin && (
                            <div className="form-group">
                                <label className="form-label">Depot Assignment *</label>
                                <Select
                                    options={depots}
                                    value={depots.find(d => d.value === formData.depot_id)}
                                    onChange={(opt) => handleSelectChange('depot_id', opt)}
                                    styles={customSelectStyles}
                                    placeholder="Select Depot"
                                    isSearchable
                                    isClearable
                                    required
                                />
                            </div>
                        )}

                        <div className={`form-group ${!isSuperAdmin ? 'md:col-span-2' : ''}`}>
                            <label className="form-label">Supplier / Vendor *</label>
                            <Select
                                options={suppliers}
                                value={suppliers.find(s => s.value === formData.supplier_id)}
                                onChange={(opt) => handleSelectChange('supplier_id', opt)}
                                styles={customSelectStyles}
                                isDisabled={!formData.depot_id && isSuperAdmin}
                                placeholder={isSuperAdmin && !formData.depot_id ? "Select Depot First" : "Select Supplier"}
                                isSearchable
                                isClearable
                                required
                            />
                        </div>

                        <div className="md:col-span-2">
                            <Input
                                label="Product Name"
                                name="name"
                                type="text"
                                value={formData.name}
                                onChange={handleChange}
                                required

                            />
                        </div>

                        <Input
                            label="Big Unit (e.g. Ctn)"
                            name="big_unit_name"
                            type="text"
                            value={formData.big_unit_name}
                            onChange={handleChange}
                        />

                        <Input
                            label="Small Unit (e.g. Pcs)"
                            name="small_unit_name"
                            type="text"
                            value={formData.small_unit_name}
                            onChange={handleChange}
                        />

                        <Input
                            label={`${formData.small_unit_name} / ${formData.big_unit_name}`}
                            name="pcs_per_carton"
                            type="text"
                            inputMode="decimal"
                            value={formData.pcs_per_carton}
                            onChange={handleChange}
                            required
                        />

                        <Input
                            label="Low Stock Level (in pcs)"
                            name="low_stock_level"
                            type="text"
                            inputMode="decimal"
                            value={formData.low_stock_level}
                            onChange={handleChange}
                            required
                        />

                        <Input
                            label={`Buy Price (${formData.big_unit_name})`}
                            name="buy_price_big_unit"
                            type="text"
                            inputMode="decimal"
                            value={formData.buy_price_big_unit}
                            onChange={handleChange}
                        />

                        <Input
                            label={`Buy Price (${formData.small_unit_name})`}
                            name="buy_price_small_unit"
                            type="text"
                            inputMode="decimal"
                            value={formData.buy_price_small_unit}
                            onChange={handleChange}
                        />

                        <Input
                            label={`Sale Price (${formData.big_unit_name})`}
                            name="sale_price_big_unit"
                            type="text"
                            inputMode="decimal"
                            value={formData.sale_price_big_unit}
                            onChange={handleChange}
                        />

                        <Input
                            label={`Sale Price (${formData.small_unit_name})`}
                            name="sale_price_small_unit"
                            type="text"
                            inputMode="decimal"
                            value={formData.sale_price_small_unit}
                            onChange={handleChange}
                        />

                        <div className='grid grid-cols-1 md:grid-cols-2 gap-2 md:col-span-2 p-2 bg-[var(--accent-soft)] rounded border border-[var(--border)]'>
                            <label className='form-label'>Stock Entries</label>
                            <div className='grid grid-cols-1 md:grid-cols-2 gap-2 md:col-span-2'>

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
                        </div>

                    </div>

                    <div className="flex gap-3">
                        <button type="button" onClick={() => navigate(-1)} className="btn btn-delete border-red-500 border">
                            Discard
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="btn btn-primary flex-1 flex items-center justify-center gap-2 py-3"
                        >
                            {submitting && <Loader2 className="animate-spin w-4 h-4" />}
                            {submitting ? 'Processing...' : (id ? 'Update Product' : 'Save Product')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ProductForm;