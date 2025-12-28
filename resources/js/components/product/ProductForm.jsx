import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Database } from 'lucide-react';
import axios from 'axios';

const ProductForm = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const storedDepotId = localStorage.getItem('depot_id');
    const userRole = localStorage.getItem('user_role');

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedDepot, setSelectedDepot] = useState(storedDepotId || '');

    const [formData, setFormData] = useState({
        depot_id: storedDepotId || '',
        supplier_id: '',
        name: '',
        code: '',
        big_unit_name: 'Carton',
        small_unit_name: 'Pcs',
        big_unit_quantity: 1,
        small_unit_quantity: 1,
        big_unit_stock: 0,
        small_unit_stock: 0,
        buy_price_big_unit: 0,
        buy_price_small_unit: 0,
        sale_price_big_unit: 0,
        sale_price_small_unit: 0,
    });

    useEffect(() => {
        if (userRole === 'super-admin') fetchDepots();
        else fetchSuppliers(storedDepotId);
        if (id) fetchProduct();
    }, [id]);

    const fetchDepots = async () => {
        const res = await axios.get('/api/depots');
        setDepots(res.data);
    };

    const fetchSuppliers = async (depotId) => {
        const res = await axios.get(`/api/suppliers-list?depot_id=${depotId}`);
        setSuppliers(res.data);
    };

    const fetchProduct = async () => {
        const res = await axios.get(`/api/products/${id}`);
        setFormData(res.data);
        setSelectedDepot(res.data.depot_id);
        fetchSuppliers(res.data.depot_id);
    };

    const handleDepotChange = (e) => {
        const depotId = e.target.value;
        setSelectedDepot(depotId);
        setFormData(prev => ({ ...prev, depot_id: depotId, supplier_id: '' }));
        fetchSuppliers(depotId);
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        const val = parseFloat(value) || 0;

        setFormData(prev => {
            let data = { ...prev, [name]: value };
            const pcsPerCarton = parseFloat(data.small_unit_quantity) || 1;

            if (name === 'big_unit_stock') data.small_unit_stock = (val * pcsPerCarton).toFixed(2);
            if (name === 'small_unit_stock') data.big_unit_stock = (val / pcsPerCarton).toFixed(2);

            if (name === 'buy_price_big_unit') data.buy_price_small_unit = (val / pcsPerCarton).toFixed(2);
            if (name === 'buy_price_small_unit') data.buy_price_big_unit = (val * pcsPerCarton).toFixed(2);

            if (name === 'sale_price_big_unit') data.sale_price_small_unit = (val / pcsPerCarton).toFixed(2);
            if (name === 'sale_price_small_unit') data.sale_price_big_unit = (val * pcsPerCarton).toFixed(2);

            return data;
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const url = id ? `/api/product-update/${id}` : `/api/product-store`;
            await axios.post(url, formData);
            navigate('/product-inventory');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6 bg-gray-50 min-h-screen flex justify-center">
            <div className="w-full ">
                <button onClick={() => navigate(-1)} className="text-sm text-blue-700 mb-6 flex items-center gap-1">
                    <ArrowLeft size={16} /> Back to Product List
                </button>

                <form onSubmit={handleSubmit} className="bg-white p-6 border rounded-md shadow space-y-6">
                    <h3 className="text-lg font-semibold text-gray-700 border-b pb-2 flex items-center gap-2">
                        <Database size={20} /> Product Information
                    </h3>

                    {/* ---------------- DEPOT & SUPPLIER ---------------- */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {userRole === 'super-admin' && (
                            <div className="flex flex-col">
                                <label htmlFor="depot" className="mb-1 text-sm text-gray-600">Select Depot</label>
                                <select
                                    id="depot"
                                    value={selectedDepot}
                                    onChange={handleDepotChange}
                                    className="input focus:ring-1 focus:ring-blue-400 border-gray-300 rounded-md p-2"
                                >
                                    <option value="">Select Depot</option>
                                    {depots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            </div>
                        )}

                        <div className="flex flex-col">
                            <label htmlFor="supplier" className="mb-1 text-sm text-gray-600">Supplier</label>
                            <select
                                id="supplier"
                                name="supplier_id"
                                value={formData.supplier_id}
                                onChange={handleChange}
                                className="input focus:ring-1 focus:ring-blue-400 border-gray-300 rounded-md p-2"
                            >
                                <option value="">Select Supplier</option>
                                {suppliers.map(s => <option key={s.id} value={s.id}>{s.company_name}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* ---------------- PRODUCT NAME & CODE ---------------- */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Product Name</label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Product Code</label>
                            <input
                                type="text"
                                name="code"
                                value={formData.code}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                    </div>

                    {/* ---------------- UNIT NAMES ---------------- */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Big Unit Name</label>
                            <input
                                name="big_unit_name"
                                value={formData.big_unit_name}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Small Unit Name</label>
                            <input
                                name="small_unit_name"
                                value={formData.small_unit_name}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                    </div>

                    {/* ---------------- QUANTITIES ---------------- */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Big Unit Quantity</label>
                            <input type="number" value={formData.big_unit_quantity} readOnly className="input bg-gray-100 border-gray-300 rounded-md p-2" />
                        </div>
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Small Unit Quantity</label>
                            <input
                                type="number"
                                name="small_unit_quantity"
                                value={formData.small_unit_quantity}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                    </div>

                    {/* ---------------- PRICES ---------------- */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Buy Price ({formData.big_unit_name})</label>
                            <input
                                type="number"
                                name="buy_price_big_unit"
                                value={formData.buy_price_big_unit}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Buy Price ({formData.small_unit_name})</label>
                            <input
                                type="number"
                                name="buy_price_small_unit"
                                value={formData.buy_price_small_unit}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Sale Price ({formData.big_unit_name})</label>
                            <input
                                type="number"
                                name="sale_price_big_unit"
                                value={formData.sale_price_big_unit}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Sale Price ({formData.small_unit_name})</label>
                            <input
                                type="number"
                                name="sale_price_small_unit"
                                value={formData.sale_price_small_unit}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                    </div>

                    {/* ---------------- STOCK ---------------- */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Stock (Big Unit)</label>
                            <input
                                type="number"
                                name="big_unit_stock"
                                value={formData.big_unit_stock}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                        <div className="flex flex-col">
                            <label className="mb-1 text-sm text-gray-600">Stock (Small Unit)</label>
                            <input
                                type="number"
                                name="small_unit_stock"
                                value={formData.small_unit_stock}
                                onChange={handleChange}
                                className="input border-gray-300 rounded-md p-2 focus:ring-1 focus:ring-blue-400"
                            />
                        </div>
                    </div>

                    <button
                        disabled={loading}
                        className="w-full bg-blue-700 hover:bg-blue-800 text-white py-3 text-sm font-semibold rounded"
                    >
                        {loading ? 'Processing...' : 'Save Product'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ProductForm;
