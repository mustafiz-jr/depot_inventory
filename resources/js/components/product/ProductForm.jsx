import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Database } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import Input from '../form/Input';

const ProductForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    // LocalStorage theke user details nichhi
    const storedDepotId = localStorage.getItem('depot_id');
    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);

    // Initial State Setting
    const [formData, setFormData] = useState({
        depot_id: isSuperAdmin ? '' : (storedDepotId || ''),
        supplier_id: '',
        name: '',
        code: '',
        big_unit_name: 'Carton',
        small_unit_name: 'Pcs',
        big_unit_quantity: '1',
        small_unit_quantity: '1',
        big_unit_stock: '0',
        small_unit_stock: '0',
        buy_price_big_unit: '0',
        buy_price_small_unit: '0',
        sale_price_big_unit: '0',
        sale_price_small_unit: '0',
    });

    // Supplier fetch logic based on Depot ID
    const fetchSuppliers = useCallback(async (depotId) => {
        if (!depotId) {
            setSuppliers([]);
            return;
        }
        try {
            const res = await axios.get(`/api/supplier-list?depot_id=${depotId}`);
            setSuppliers(res.data || []);
        } catch (error) {
            console.error("Error fetching suppliers", error);
        }
    }, []);

    const fetchDepots = async () => {
        try {
            const res = await axios.get('/api/depots');
            setDepots(res.data || []);
        } catch (error) { console.error("Error fetching depots", error); }
    };

    const fetchProduct = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        try {
            const res = await axios.get(`/api/products/${id}`);
            const product = res.data;

            const stringifiedData = Object.keys(product).reduce((acc, key) => {
                acc[key] = product[key] !== null ? String(product[key]) : '';
                return acc;
            }, {});

            setFormData(stringifiedData);
            fetchSuppliers(product.depot_id);
        } catch (error) {
            console.error("Error fetching product", error);
            Swal.fire('Error', 'Product data fetch problem', 'error');
        } finally {
            setLoading(false);
        }
    }, [id, fetchSuppliers]);

    // Initial Loading Logic
    useEffect(() => {
        const initForm = async () => {
            if (isSuperAdmin) {
                await fetchDepots();
            }

            if (id) {
                await fetchProduct();
            } else {
                if (!isSuperAdmin && storedDepotId) {
                    fetchSuppliers(storedDepotId);
                }
            }
        };
        initForm();
    }, [id, isSuperAdmin, storedDepotId, fetchProduct, fetchSuppliers]);

    const handleDepotChange = (e) => {
        const depotId = e.target.value;
        setFormData(prev => ({ ...prev, depot_id: depotId, supplier_id: '' }));
        fetchSuppliers(depotId);
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => {
            let data = { ...prev, [name]: value };
            const currentVal = parseFloat(value) || 0;
            const pcsPerCarton = parseFloat(data.small_unit_quantity) || 1;

            // Unit conversions logic
            if (name === 'big_unit_stock') data.small_unit_stock = String((currentVal * pcsPerCarton).toFixed(2));
            if (name === 'small_unit_stock') data.big_unit_stock = String((currentVal / pcsPerCarton).toFixed(2));
            if (name === 'buy_price_big_unit') data.buy_price_small_unit = String((currentVal / pcsPerCarton).toFixed(2));
            if (name === 'buy_price_small_unit') data.buy_price_big_unit = String((currentVal * pcsPerCarton).toFixed(2));
            if (name === 'sale_price_big_unit') data.sale_price_small_unit = String((currentVal / pcsPerCarton).toFixed(2));
            if (name === 'sale_price_small_unit') data.sale_price_big_unit = String((currentVal * pcsPerCarton).toFixed(2));

            if (name === 'small_unit_quantity') {
                data.small_unit_stock = String((parseFloat(data.big_unit_stock || 0) * currentVal).toFixed(2));
                data.buy_price_small_unit = String((parseFloat(data.buy_price_big_unit || 0) / currentVal).toFixed(2));
                data.sale_price_small_unit = String((parseFloat(data.sale_price_big_unit || 0) / currentVal).toFixed(2));
            }
            return data;
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const result = await Swal.fire({
            title: 'Confirm Save?',
            text: id ? "Update this product information?" : "Add this new product to inventory?",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Proceed'
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const url = id ? `/api/product-update/${id}` : `/api/product-store`;
                await axios.post(url, formData);
                Swal.fire('Success', 'Inventory updated successfully', 'success');
                navigate('/product-inventory');
            } catch (error) {
                Swal.fire('Error', 'Failed to save product. Check required fields.', 'error');
            } finally {
                setLoading(false);
            }
        }
    };

    const isStockReadOnly = id && !isSuperAdmin;

    return (
        <div className="p-3  min-h-screen flex justify-center">
            <div className="w-full">
                <button onClick={() => navigate(-1)} className="text-sm text-[#07508f] font-bold mb-6 flex items-center gap-1 hover:underline">
                    <ArrowLeft size={16} /> Back to Product List
                </button>

                <form onSubmit={handleSubmit} className="bg-white p-4 border border-slate-200 space-y-3">
                    <h3 className="text-xl font-bold text-slate-800 border-b pb-4 flex items-center gap-2">
                        <Database size={20} className="text-slate-600" /> {id ? 'Edit Product' : 'Add New Product'}
                    </h3>

                    {/* Selection Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

                        {/* Depot Selection */}
                        <div className={`flex flex-col ${isSuperAdmin ? 'block' : 'hidden'}`}>
                            <label className="mb-2 text-xs font-black   text-slate-500">Depot Assignment</label>
                            {isSuperAdmin ? (
                                <select
                                    name="depot_id"
                                    value={formData.depot_id}
                                    onChange={handleDepotChange}
                                    className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                    required
                                >
                                    <option value="">Select Depot</option>
                                    {depots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            ) : (
                                <div className="w-full px-4 py-3 bg-gray-100 border border-[#E9ECEF] rounded-sm text-sm font-bold text-slate-600">
                                    {/* Yekhetu User Admin na, tai depot fixed */}
                                    {localStorage.getItem('depot_name') || 'Your Assigned Depot'}
                                    <input type="hidden" name="depot_id" value={formData.depot_id} />
                                </div>
                            )}
                        </div>

                        {/* Supplier Selection */}
                        <div className={`flex flex-col ${isSuperAdmin ? '' : 'md:col-span-2'}`}>
                            <label className="mb-2 text-xs font-black text-slate-500">Supplier / Vendor</label>
                            <select
                                name="supplier_id"
                                value={formData.supplier_id}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm"
                                required
                                disabled={!formData.depot_id}
                            >
                                <option value="">{formData.depot_id ? 'Select Supplier' : 'First Select Depot'}</option>
                                {suppliers.map(s => <option key={s.id} value={s.id}>{s.company_name}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* Basic Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Input label="Product Name" name="name" type="text" value={formData.name} onChange={handleChange} required />
                        <Input label="Product Code" name="code" type="text" value={formData.code} onChange={handleChange} placeholder="Unique Code" />
                    </div>

                    {/* Unit Names */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-sm">
                        <Input label="Big Unit (e.g. Carton/Bag)" name="big_unit_name" type="text" value={formData.big_unit_name} onChange={handleChange} />
                        <Input label="Small Unit (e.g. Pcs/Kg)" name="small_unit_name" type="text" value={formData.small_unit_name} onChange={handleChange} />
                    </div>

                    {/* Quantity Logic */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Input
                            label={`Default (${formData.big_unit_name})`}
                            name="big_unit_quantity"
                            type="text"
                            value="1"
                            readOnly
                            className="bg-gray-100 cursor-not-allowed"
                        />
                        <Input
                            label={`${formData.small_unit_name} Per ${formData.big_unit_name}`}
                            name="small_unit_quantity"
                            type="number"
                            value={formData.small_unit_quantity}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    {/* Pricing */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 border-t pt-6">
                        <Input label={`Buy Price (${formData.big_unit_name})`} name="buy_price_big_unit" type="number" value={formData.buy_price_big_unit} onChange={handleChange} />
                        <Input label={`Buy Price (${formData.small_unit_name})`} name="buy_price_small_unit" type="number" value={formData.buy_price_small_unit} onChange={handleChange} />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Input label={`Sale Price (${formData.big_unit_name})`} name="sale_price_big_unit" type="number" value={formData.sale_price_big_unit} onChange={handleChange} />
                        <Input label={`Sale Price (${formData.small_unit_name})`} name="sale_price_small_unit" type="number" value={formData.sale_price_small_unit} onChange={handleChange} />
                    </div>

                    {/* Stock Management */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-blue-50/30 p-4 border border-blue-100 rounded-sm">
                        <Input
                            label={`Stock (${formData.big_unit_name})`}
                            name="big_unit_stock"
                            type="number"
                            value={formData.big_unit_stock}
                            onChange={handleChange}
                            readOnly={isStockReadOnly}
                            className={isStockReadOnly ? "bg-gray-100 cursor-not-allowed" : "bg-white"}
                        />
                        <Input
                            label={`Stock (${formData.small_unit_name})`}
                            name="small_unit_stock"
                            type="number"
                            value={formData.small_unit_stock}
                            onChange={handleChange}
                            readOnly={isStockReadOnly}
                            className={isStockReadOnly ? "bg-gray-100 cursor-not-allowed" : "bg-white"}
                        />
                    </div>

                    <button
                        disabled={loading}
                        className="w-full bg-[#07508f] hover:bg-[#064073] text-white py-4 text-sm font-black   rounded-sm transition-all shadow-md disabled:bg-slate-400"
                    >
                        {loading ? 'Processing...' : (id ? 'Update Product Details' : 'Save New Product')}
                    </button>
                </form>
            </div >
        </div >
    );
};

export default ProductForm;