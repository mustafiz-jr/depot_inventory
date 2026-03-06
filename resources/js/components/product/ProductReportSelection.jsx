import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
    TrendingUp, UserCircle, FileText,
    ArrowRight, Package, Tag
} from 'lucide-react';

const ProductReportSelection = () => {

    const userRole = localStorage.getItem('user_role');

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);

    const [selectedDepot, setSelectedDepot] = useState('');
    const [selectedSupplier, setSelectedSupplier] = useState('');

    const [selectedStockReport, setSelectedStockReport] = useState('');
    const [selectedPriceReport, setSelectedPriceReport] = useState('');

    const getAuthConfig = () => {
        const token = localStorage.getItem('token');

        return {
            headers: {
                Authorization: `Bearer ${token}`
            }
        };
    };

    useEffect(() => {

        const fetchData = async () => {

            setIsLoading(true);

            try {

                const config = getAuthConfig();

                if (userRole === 'super-admin' && depots.length === 0) {

                    const depotRes = await axios.get('/api/depot-list', config);
                    setDepots(depotRes.data);

                }

                const supplierRes = await axios.get(`/api/supplier-list?depot_id=${selectedDepot}`, config);
                setSuppliers(supplierRes.data);

            } catch (error) {

                console.error("Fetch Error:", error);

            } finally {

                setIsLoading(false);

            }

        };

        fetchData();

    }, [userRole, selectedDepot]);



    const handleViewReport = (reportType) => {

        if (!reportType) {

            alert("Please select a report type!");
            return;

        }

        const token = localStorage.getItem("token");

        const query = new URLSearchParams({

            depot: selectedDepot,
            supplier: selectedSupplier,
            type: reportType,
            token: token   // 🔥 important for auth

        }).toString();

        const url = `/api/reports/product-pdf?${query}`;

        window.open(url, "_blank");

    };



    return (

        <div className="mx-auto space-y-4 p-4 animate-in fade-in duration-500 bg-[#F4F7F9] min-h-screen">

            {/* HEADER */}
            <div className="bg-white p-6 rounded-lg border border-[#D1DBE5] shadow-sm space-y-4">

                <div className='flex items-center gap-2 border-b border-[#D1DBE5] pb-3'>

                    <TrendingUp className="text-[#567C8D]" strokeWidth={3} size={22} />

                    <h1 className='text-[#2F4156] text-xl font-black uppercase'>
                        Product Report Control Panel
                    </h1>

                </div>


                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                    {userRole === 'super-admin' && (

                        <div className="flex flex-col space-y-1.5">

                            <label className="text-[11px] font-black text-[#567C8D] uppercase">
                                Select Depot
                            </label>

                            <select
                                className="border border-[#D1DBE5] p-3 text-sm rounded-md bg-[#F4F7F9] font-bold"
                                value={selectedDepot}
                                onChange={(e) => setSelectedDepot(e.target.value)}
                            >

                                <option value="">All Depots</option>

                                {depots.map(d => (

                                    <option key={d.id} value={d.id}>
                                        {d.name}
                                    </option>

                                ))}

                            </select>

                        </div>

                    )}



                    <div className="flex flex-col space-y-1.5">

                        <label className="text-[11px] font-black text-[#567C8D] uppercase flex items-center gap-2">
                            <UserCircle size={14} />
                            Select Supplier
                        </label>

                        <select
                            className="border border-[#D1DBE5] p-3 text-sm rounded-md bg-[#F4F7F9] font-bold"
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



            {/* REPORT SECTION */}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                {/* STOCK REPORT */}

                <div className="bg-white p-6 rounded-lg border border-[#D1DBE5] shadow-sm flex flex-col justify-between">

                    <div>

                        <div className="flex items-center gap-2 mb-4 border-l-4 border-[#567C8D] pl-3">

                            <Package className="text-[#567C8D]" size={20} />

                            <h2 className='text-lg font-bold text-[#2F4156]'>
                                Product Stock Reports
                            </h2>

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
                        className="mt-6 w-full py-3 rounded-md font-black flex justify-center items-center gap-2 bg-[#567C8D] text-white hover:bg-[#2F4156]"
                    >

                        VIEW STOCK REPORT

                        <ArrowRight size={16} />

                    </button>

                </div>



                {/* PRICE REPORT */}

                <div className="bg-white p-6 rounded-lg border border-[#D1DBE5] shadow-sm flex flex-col justify-between">

                    <div>

                        <div className="flex items-center gap-2 mb-4 border-l-4 border-[#7A9FB0] pl-3">

                            <Tag className="text-[#7A9FB0]" size={20} />

                            <h2 className='text-lg font-bold text-[#2F4156]'>
                                Product Price Reports
                            </h2>

                        </div>


                        <select
                            className="w-full p-3 bg-[#F4F7F9] border border-[#D1DBE5] text-sm font-bold rounded-md"
                            value={selectedPriceReport}
                            onChange={(e) => setSelectedPriceReport(e.target.value)}
                        >

                            <option value="">--- Choose Price Report ---</option>
                            <option value="buy-price">Purchase Price List</option>
                            <option value="sale-price">Selling Price List</option>
                            <option value="combined-price">Master Price List</option>

                        </select>

                    </div>


                    <button
                        onClick={() => handleViewReport(selectedPriceReport)}
                        disabled={!selectedPriceReport}
                        className="mt-6 w-full py-3 rounded-md font-black flex justify-center items-center gap-2 bg-[#7A9FB0] text-white hover:bg-[#567C8D]"
                    >

                        VIEW PRICE REPORT

                        <ArrowRight size={16} />

                    </button>

                </div>

            </div>

        </div>

    );

};

export default ProductReportSelection;