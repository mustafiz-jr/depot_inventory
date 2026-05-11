import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from "react-router-dom";
import {
    TrendingUp, UserCircle, ArrowRight, Package, Tag, ArrowLeft
} from 'lucide-react';
import Select from 'react-select';

const ProductReportSelection = () => {
    const navigate = useNavigate();

    // LocalStorage থেকে ডাটা সংগ্রহ
    const roleId = parseInt(localStorage.getItem('role_id')); // 1 = Super Admin, 2 = Admin
    const authDepotId = localStorage.getItem('depot_id');

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);

    // State management
    const [selectedDepotOption, setSelectedDepotOption] = useState(null);
    // যদি Admin হয় তবে ডিফল্টভাবে তার depot_id সেট হবে
    const [selectedDepot, setSelectedDepot] = useState(roleId === 2 ? authDepotId : '');

    const [selectedSupplierOption, setSelectedSupplierOption] = useState(null);
    const [selectedSupplier, setSelectedSupplier] = useState('');

    const [selectedStockReport, setSelectedStockReport] = useState('');
    const [selectedPriceReport, setSelectedPriceReport] = useState('');

    const getAuthConfig = () => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                const config = getAuthConfig();

                if (roleId === 1 && depots.length === 0) {
                    const depotRes = await axios.get('/api/depot-list', config);
                    setDepots(depotRes.data.map(d => ({ value: d.id, label: d.name })));
                }

                if (selectedDepot) {
                    const supplierRes = await axios.get(`/api/supplier-list?depot_id=${selectedDepot}`, config);
                    setSuppliers(supplierRes.data.map(s => ({
                        value: s.id,
                        label: s.company_name || s.name
                    })));
                } else {
                    setSuppliers([]);
                    setSelectedSupplierOption(null);
                    setSelectedSupplier('');
                }

            } catch (error) {
                console.error("Fetch Error:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [roleId, selectedDepot]);

    const handleViewReport = (reportType) => {
        if (!selectedDepot) {
            alert("Please select a Depot first!");
            return;
        }

        if (!reportType) {
            alert("Please select a report type!");
            return;
        }

        const token = localStorage.getItem("token");
        const query = new URLSearchParams({
            depot: selectedDepot,
            supplier: selectedSupplier, // optional
            type: reportType,
            token: token
        }).toString();

        const url = `/api/reports/product-pdf?${query}`;
        window.open(url, "_blank");
    };

    return (
        <div className="mx-auto space-y-2 p-4 animate-in fade-in duration-500">
            <div className="page-header mb-2">
                <button onClick={() => navigate(-1)} className="back-btn">
                    <ArrowLeft size={14} /> Back
                </button>
                <div className='flex items-center mb-3 gap-2'>
                    <TrendingUp className="text-[#567C8D]" strokeWidth={3} size={22} />
                    <h1 className='text-[#2F4156] text-xl font-black '>
                        Product Report Control Panel
                    </h1>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {roleId === 1 && (
                    <div className="flex flex-col space-y-1.5">
                        <label className="text-xs font-black text-[#567C8D]">Select Depot</label>
                        <Select
                            options={depots}
                            value={selectedDepotOption}
                            onChange={(option) => {
                                setSelectedDepotOption(option);
                                setSelectedDepot(option ? option.value : '');
                            }}
                            isLoading={isLoading}
                            placeholder="Select a Depot..."
                            isClearable
                            className="text-sm font-bold"
                            theme={(theme) => ({ ...theme, colors: { ...theme.colors, primary: '#567C8D' } })}
                        />
                    </div>
                )}

                <div className="flex flex-col space-y-1.5">
                    <label className="text-[11px] font-black text-[#567C8D] flex items-center gap-2">
                        <UserCircle size={14} /> Select Supplier (Optional)
                    </label>
                    <Select
                        options={suppliers}
                        value={selectedSupplierOption}
                        onChange={(option) => {
                            setSelectedSupplierOption(option);
                            setSelectedSupplier(option ? option.value : '');
                        }}
                        isLoading={isLoading}
                        placeholder={selectedDepot ? "Search Supplier..." : "Select Depot First"}
                        isClearable
                        isDisabled={!selectedDepot}
                        className="text-sm font-bold"
                        theme={(theme) => ({ ...theme, colors: { ...theme.colors, primary: '#567C8D' } })}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div className="p-6 ui-card flex flex-col justify-between">
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-[#567C8D] pl-3">
                            <Package className="text-[#567C8D]" size={20} />
                            <h2 className='text-lg font-bold text-[#2F4156]'>Product Stock Reports</h2>
                        </div>
                        <select
                            className="w-full p-3 bg-[#F4F7F9] border border-[#D1DBE5] text-sm font-bold rounded-md"
                            value={selectedStockReport}
                            onChange={(e) => setSelectedStockReport(e.target.value)}
                        >
                            <option value="">--- Choose Stock Report ---</option>
                            <option value="stock-summary">Current Stock Summary</option>
                            <option value="low-stock">Low Stock Alert</option>
                            <option value="non-moving">Non Moving Items</option>
                            <option value="stock-price-list">Stock With Price</option>
                            <option value="out-of-stock">Out Of Stock</option>
                        </select>
                    </div>
                    <button
                        onClick={() => handleViewReport(selectedStockReport)}
                        disabled={!selectedStockReport}
                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        View Stock Report <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>

                <div className="p-6 ui-card flex flex-col justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 mb-4 border-l-4 border-[#7A9FB0] pl-3">
                            <Tag className="text-[#7A9FB0]" size={20} />
                            <h2 className='text-lg font-bold text-[#2F4156]'>Product Price Reports</h2>
                        </div>
                        <select
                            className="w-full p-3 bg-[#F4F7F9] border border-[#D1DBE5] text-sm font-bold rounded-md"
                            value={selectedPriceReport}
                            onChange={(e) => setSelectedPriceReport(e.target.value)}
                        >
                            <option value="">--- Choose Price Report ---</option>
                            <option value="buy-price">Purchase Price List</option>
                            <option value="sale-price">Selling Price List</option>
                            <option value="master-price-list">Master Price List</option>
                        </select>
                    </div>
                    <button
                        onClick={() => handleViewReport(selectedPriceReport)}
                        disabled={!selectedPriceReport}
                        className="btn btn-primary flex items-center justify-center mt-4"
                    >
                        View Price Report <ArrowRight className="ml-2" size={16} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ProductReportSelection;