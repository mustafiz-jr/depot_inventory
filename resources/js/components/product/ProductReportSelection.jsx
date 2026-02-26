import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    TrendingUp, UserCircle, FileText,
    ArrowRight, Package, Tag
} from 'lucide-react';

const ProductReportSelection = () => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');
    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);

    // Global Filters
    const [selectedDepot, setSelectedDepot] = useState('');
    const [selectedSupplier, setSelectedSupplier] = useState('');

    // Separated Report Type States
    const [selectedStockReport, setSelectedStockReport] = useState('');
    const [selectedPriceReport, setSelectedPriceReport] = useState('');

    const getAuthConfig = () => {
        const token = localStorage.getItem('token');
        return {
            headers: { Authorization: `Bearer ${token}` }
        };
    };

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                const config = getAuthConfig();
                if (userRole === 'super-admin' && depots.length === 0) {
                    const depotRes = await axios.get('/api/depots', config);
                    setDepots(depotRes.data);
                }
                const supplierRes = await axios.get(`/api/supplier-list?depot_id=${selectedDepot}`, config);
                setSuppliers(supplierRes.data);
            } catch (error) {
                console.error("Fetch Error:", error.response?.status);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [userRole, selectedDepot]);

    const handleViewReport = (reportType, isPriceList = false) => {
        if (!reportType) return alert("Please select a report type!");

        const query = new URLSearchParams({
            depot: selectedDepot,
            supplier: selectedSupplier,
            type: reportType
        }).toString();

        const targetRoute = isPriceList ? '/product-price-report-view' : '/product-reports-view';
        navigate(`${targetRoute}?${query}`);
    };

    return (
        <div className="mx-auto space-y-4 p-4 animate-in fade-in duration-500">

            {/* Header & Global Selection Section */}
            <div className="bg-white p-6 rounded-sm shadow-sm space-y-4">
                <div className='flex items-center gap-2 border-b pb-3'>
                    <TrendingUp className="text-[#07508f]" strokeWidth={3} size={22} />
                    <h1 className='text-[#07508f] text-xl font-black'>Product Report Control Panel</h1>
                </div>

                <div className="flex md:flex-col gap-3">
                    {/* Depot Selection (Super Admin Only) */}
                    {userRole === 'super-admin' && (
                        <div className="flex flex-col space-y-1.5">
                            <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Select Depot *</label>
                            <select
                                className="border border-gray-300 p-3 text-sm focus:ring-2 focus:ring-blue-500 rounded-sm outline-none bg-slate-50 font-semibold"
                                value={selectedDepot}
                                onChange={(e) => setSelectedDepot(e.target.value)}
                            >
                                <option value="">All Depots</option>
                                {depots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                            </select>
                        </div>
                    )}

                    {/* Common Supplier Selection */}
                    <div className="flex flex-col space-y-1.5">
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-2">
                            <UserCircle size={14} className="text-[#07508f]" /> Select Supplier
                        </label>
                        <select
                            className="border border-gray-300 p-3 text-sm focus:ring-2 focus:ring-blue-500 rounded-sm outline-none bg-slate-50 font-semibold"
                            value={selectedSupplier}
                            onChange={(e) => setSelectedSupplier(e.target.value)}
                        >
                            <option value="">All Suppliers</option>
                            {suppliers.map(s => (
                                <option key={s.id} value={s.id}>
                                    {s.company_name} ({s.agent_name})
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Reports Grid: Stock (Left) and Price (Right) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                {/* Left Side: Product Stock List */}
                <div className="bg-white p-6 rounded-sm border shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-[#07508f] pl-3">
                            <Package className="text-[#07508f]" size={20} />
                            <h2 className='text-lg font-bold text-slate-800'>Product Stock Reports</h2>
                        </div>

                        <div className="space-y-1.5 mb-6">
                            <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 tracking-wider">
                                <FileText size={14} className="text-[#07508f]" /> SELECT STOCK REPORT TYPE
                            </label>
                            <select
                                className="w-full p-3 bg-slate-50 border border-slate-200 text-sm font-bold rounded-sm outline-none focus:border-[#07508f] transition-all"
                                value={selectedStockReport}
                                onChange={(e) => setSelectedStockReport(e.target.value)}
                            >
                                <option value="">--- Choose Stock Report ---</option>
                                <option value="stock-summary">Current Stock Summary</option>
                                <option value="low-stock">Low Stock Alert</option>
                                <option value="non-moving">Non-Moving Items</option>
                                <option value="stock-price-list">Stock with Price List</option>
                                <option value="out-of-stock">Out of Stock List</option>
                            </select>
                        </div>
                    </div>

                    <button
                        onClick={() => handleViewReport(selectedStockReport, false)}
                        disabled={!selectedStockReport}
                        className={`w-full py-3 rounded-sm font-black flex justify-center items-center gap-2 transition-all ${selectedStockReport
                            ? 'bg-[#07508f] text-white hover:bg-[#053a69] shadow-md active:scale-95'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                            }`}
                    >
                        VIEW STOCK REPORT <ArrowRight size={16} strokeWidth={3} />
                    </button>
                </div>

                {/* Right Side: Product Price List */}
                <div className="bg-white p-6 rounded-sm border shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-emerald-600 pl-3">
                            <Tag className="text-emerald-600" size={20} />
                            <h2 className='text-lg font-bold text-slate-800'>Product Price Reports</h2>
                        </div>

                        <div className="space-y-1.5 mb-6">
                            <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 tracking-wider">
                                <FileText size={14} className="text-emerald-600" /> SELECT PRICE REPORT TYPE
                            </label>
                            <select
                                className="w-full p-3 bg-slate-50 border border-slate-200 text-sm font-bold rounded-sm outline-none focus:border-emerald-600 transition-all"
                                value={selectedPriceReport}
                                onChange={(e) => setSelectedPriceReport(e.target.value)}
                            >
                                <option value="">--- Choose Price Report ---</option>
                                <option value="buy-price">Purchase (Buy) Price List</option>
                                <option value="sale-price">Selling Price List</option>
                                <option value="combined-price">Master Price List (Buy & Sale)</option>
                            </select>
                        </div>
                    </div>

                    <button
                        onClick={() => handleViewReport(selectedPriceReport, true)}
                        disabled={!selectedPriceReport}
                        className={`w-full py-3 rounded-sm font-black flex justify-center items-center gap-2 transition-all ${selectedPriceReport
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-md active:scale-95'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                            }`}
                    >
                        VIEW PRICE REPORT <ArrowRight size={16} strokeWidth={3} />
                    </button>
                </div>

            </div>
        </div>
    );
};

export default ProductReportSelection;