import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ChevronLeft, Printer } from 'lucide-react';
import Table from '../table/Table';

const StockReport = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [reportData, setReportData] = useState([]);
    const [headerInfo, setHeaderInfo] = useState({
        depot: null,
        supplier: null
    });

    const depotId = searchParams.get('depot');
    const supplierId = searchParams.get('supplier');
    const reportType = searchParams.get('type') || 'stock-summary';

    useEffect(() => {
        const fetchReportData = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem('token');
                const config = { headers: { Authorization: `Bearer ${token}` } };

                const response = await axios.get(`/api/reports/product-stock`, {
                    params: { depotId, supplierId, reportType },
                    ...config
                });

                setReportData(response.data.products || []);
                setHeaderInfo({
                    depot: response.data.depot,
                    supplier: response.data.supplier
                });
            } catch (error) {
                console.error("Report Fetch Error:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchReportData();
    }, [depotId, supplierId, reportType]);

    const getColumns = () => {
        const baseCols = [
            {
                header: 'sl',
                width: '5%',
                align: 'text-center',
                render: (_, index) => index + 1
            },
            {
                header: 'Product (Code)',
                width: reportType === 'stock-price-list' ? '25%' : '55%',
                align: 'text-left',
                render: (row) => (
                    <div className="flex flex-col py-1">
                        <span className="font-bold text-slate-800 leading-tight">{row.name}</span>
                        <span className="text-[10px] tracking-tighter">{row.code}</span>
                    </div>
                )
            }
        ];

        if (reportType === 'stock-price-list') {
            baseCols.push({
                header: 'price',
                width: '20%',
                align: 'text-left',
                render: (row) => (
                    <div className="divide-y divide-slate-100 w-full text-[11px]">
                        <div className="flex px-2 py-1 gap-2">
                            <span className="text-slate-400 italic">buy</span>
                            <span className="font-semibold text-slate-700">
                                ৳{parseFloat(row.buy_price_small_unit).toLocaleString()}/-
                            </span>
                        </div>
                        <div className="flex px-2 py-1 gap-2">
                            <span className="text-slate-400 italic">sale</span>
                            <span className="font-semibold text-slate-700">
                                ৳{parseFloat(row.sale_price_small_unit).toLocaleString()}/-
                            </span>
                        </div>
                    </div>
                )
            });
        }

        baseCols.push(
            {
                header: 'Qty',
                width: '15%',
                align: 'text-left',
                render: (row) => (
                    <div className="flex gap-1 items-center py-1">
                        <span className="font-bold text-xs">{row.stock_in_pcs}</span>
                        <span className="text-[10px] text-slate-500 font-medium uppercase">
                            {row.small_unit_name}
                        </span>
                    </div>
                )
            },
            {
                header: 'Ctn',
                width: '15%',
                align: 'text-left',
                render: (row) => (
                    <div className="flex gap-1 items-center py-1 text-xs">
                        <span className="font-bold text-slate-700">
                            {row.pcs_per_ctn ? (row.stock_in_pcs / row.pcs_per_ctn).toFixed(2) : 0}
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium uppercase">
                            {row.big_unit_name || 'Ctn'}
                        </span>
                    </div>
                )
            }
        );

        if (reportType === 'stock-price-list') {
            baseCols.push({
                header: 'value',
                width: '20%',
                align: 'text-right',
                render: (row) => (
                    <div className="font-bold text-slate-900 pr-2">
                        ৳{(row.buy_price_small_unit * row.small_unit_stock).toLocaleString()}/-
                    </div>
                )
            });
        }

        return baseCols;
    };

    const getReportTitle = () => reportType.split('-').join(' ').toUpperCase();
    const handlePrint = () => window.print();

    return (
        <div className="min-h-screen print:bg-white print-container">
            {/* Control Bar */}
            <div className="mx-auto flex justify-between items-center p-4 print:hidden">
                <button
                    onClick={() => navigate(-1)}
                    className="text-sm text-[#07508f] flex items-center gap-1 hover:underline font-bold"
                >
                    <ChevronLeft size={16} /> BACK
                </button>
                <button
                    onClick={handlePrint}
                    className="flex items-center gap-2 bg-[#07508f] text-white px-4 py-2 rounded-sm text-xs font-bold shadow-md"
                >
                    <Printer size={16} /> PRINT REPORT
                </button>
            </div>

            {/* Report */}
            <div id="report"
                className="bg-white p-4 mx-auto
                print:shadow-none print:border-none print:p-0 print:w-full print:m-0">

                <div className="text-center mb-8">
                    <h1 className='text-2xl mb-2'>{localStorage.getItem('depot_name')}</h1>
                    <h1 className="text-[#07508f] text-xl font-black border-b-4 border-[#07508f] inline-block pb-1 ">
                        {headerInfo.depot?.name || 'PRICE REPORT'}
                    </h1>
                    <p className="text-[14px] font-bold mt-2 tracking-[0.3em] text-slate-600">
                        {getReportTitle()}
                    </p>
                </div>
                <div className="grid grid-cols-2  mb-6 bg-slate-50/30">
                    <div className="p-3 border-r border-slate-300 space-y-1">
                        <p className="text-[10px] text-slate-400 font-bold  tracking-tighter">Supplier name</p>
                        <p className="text-sm font-black text-slate-800">{headerInfo.supplier?.company_name || 'All Suppliers'}</p>
                        <p className="text-[10px] text-slate-400 font-bold  tracking-tighter pt-2">Contact</p>
                        <p className="text-xs font-medium">{headerInfo.supplier?.phone || 'N/A'}</p>
                    </div>
                    <div className="p-3 space-y-1">
                        <p className="text-[10px] text-slate-400 font-bold  tracking-tighter">Report Parameters</p>
                        <p className="text-xs font-medium"><span className="text-slate-400">Type:</span> {getReportTitle()}</p>
                        <p className="text-[10px] text-slate-400 font-bold  tracking-tighter pt-2">Generated On</p>
                        <p className="text-xs font-medium">{new Date().toLocaleString()}</p>
                    </div>
                </div>
                <div className="border border-slate-300 rounded-sm print:overflow-visible">
                    <Table
                        columns={getColumns()}
                        data={reportData}
                        loading={loading}
                        totalItems={reportData.length}
                        itemsPerPage={reportData.length}
                    />
                </div>
            </div>

            {/* PRINT FIXES */}
            <style dangerouslySetInnerHTML={{
                __html: `
                @media print {
                    @page {
                        size: A4;
                        margin: 15mm 10mm;
                    }

                    html, body {
                        height: auto !important;
                        overflow: visible !important;
                        background: white !important;
                    }

                    * {
                        overflow: visible !important;
                    }

                    ::-webkit-scrollbar {
                        display: none !important;
                    }

                    body {
                        scrollbar-width: none;
                    }

                    table {
                        width: 100% !important;
                        page-break-inside: auto;
                    }

                    thead {
                        display: table-header-group;
                    }

                    tr {
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                    }
                }
            `}} />
        </div>
    );
};

export default StockReport;
