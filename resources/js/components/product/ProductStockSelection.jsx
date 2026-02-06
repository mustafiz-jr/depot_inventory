import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    TrendingUp, Building2, UserCircle, FileText,
    ArrowRight, Package, Search, LayoutDashboard
} from 'lucide-react';

const ProductStockSelection = () => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');
    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);

    // Form States
    const [selectedDepot, setSelectedDepot] = useState('');
    const [selectedSupplier, setSelectedSupplier] = useState('');
    const [selectedReport, setSelectedReport] = useState('');

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                const config = getAuthConfig();
                if (userRole === 'super-admin') {
                    const depotRes = await axios.get('/api/depots', config);
                    setDepots(depotRes.data);
                }
                // Fetch Suppliers
                const supplierRes = await axios.get('/api/supplier-list', config);
                setSuppliers(supplierRes.data);
            } catch (error) {
                console.error("Error fetching initial data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [userRole]);

    const handleViewReport = () => {
        if (!selectedReport) return alert("Please select a report type!");
        const query = new URLSearchParams({
            depot: selectedDepot,
            supplier: selectedSupplier,
            type: selectedReport
        }).toString();
        navigate(`/product-reports-view?${query}`);
    };

    return (
        <div className="mx-auto p-4 animate-in fade-in duration-500">
            {/* Header Section */}
            <div className='flex flex-col md:flex-row justify-between items-center bg-white p-5 rounded-sm  gap-4'>
                <h1 className='text-[#07508f] text-xl font-black flex items-center gap-2 '>
                    <TrendingUp strokeWidth={3} size={20} /> Product Reports
                </h1>

                {/* Top Right Depot Selection (Only for Super Admin) */}
                {userRole === 'super-admin' && (
                    <div className="flex items-center gap-2">
                        <label className='text-[10px] font-black text-slate-400 '>Active Depot:</label>
                        <select
                            className="p-2 bg-slate-100 border-none text-xs font-black rounded-sm outline-none focus:ring-1 focus:ring-[#07508f]"
                            value={selectedDepot}
                            onChange={(e) => setSelectedDepot(e.target.value)}
                        >
                            <option value="">All Depots</option>
                            {depots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                    </div>
                )}
            </div>

            {/* Selection Controls Section */}
            <div className="bg-white p-6 rounded-sm border">
                {/* View Report Button - Top Right Aligned in Layout */}
                <div className="w-full md:w-auto flex justify-between">
                    <h1 className='text-sm md:text-lg text-[#07508f]'>Product Stock list</h1>
                    <button
                        onClick={handleViewReport}
                        disabled={!selectedReport}
                        className={`px-3 py-1 text-[11px] md:px-8 md:py-3 md:text-sm md:w-auto rounded-sm font-black flex justify-center items-center gap-2 transition-all ${selectedReport
                            ? 'bg-[#07508f] text-white hover:bg-[#053a69] shadow-md active:scale-95'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                            }`}
                    >
                        VIEW REPORT <ArrowRight size={14} strokeWidth={3} />
                    </button>
                </div>
                <div className="flex flex-col md:flex-row items-end justify-between gap-6">

                    {/* Two Dropdowns Group */}
                    <div className="flex flex-col gap-4 flex-1 w-full">

                        {/* Supplier Dropdown */}
                        <div className="flex-1 space-y-1.5">
                            <label className="text-[11px] font-black text-slate-500 flex items-center gap-2  tracking-wider">
                                <UserCircle size={14} className="text-[#07508f]" /> Select Supplier
                            </label>
                            <select
                                className="w-full p-3 bg-slate-50 border border-slate-200 text-xs font-bold rounded-sm outline-none focus:border-[#07508f] transition-all"
                                value={selectedSupplier}
                                onChange={(e) => setSelectedSupplier(e.target.value)}
                            >
                                <option value="">All Suppliers</option>
                                {suppliers.map(s => <option key={s.id} value={s.id}>{s.company_name} ({s.agent_name})-{s.phone}</option>)}
                            </select>
                        </div>

                        {/* Report Options Dropdown */}
                        <div className="flex-1 space-y-1.5">
                            <label className="text-[11px] font-black text-slate-500 flex items-center gap-2  tracking-wider">
                                <FileText size={14} className="text-[#07508f]" /> Report Type
                            </label>
                            <select
                                className="w-full p-3 bg-slate-50 border border-slate-200 text-xs font-bold rounded-sm outline-none focus:border-[#07508f] transition-all"
                                value={selectedReport}
                                onChange={(e) => setSelectedReport(e.target.value)}
                            >
                                <option value="">--- Select Report ---</option>
                                <option value="stock-summary">Current Stock Summary</option>
                                <option value="low-stock">Low Stock Alert</option>
                                <option value="non-moving">Non-Moving Items</option>
                                <option value="price-list">Standard Price List</option>
                                <option value="out-of-stock">Out of Stock List</option>
                            </select>
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
};

export default ProductStockSelection;