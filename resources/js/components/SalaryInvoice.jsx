import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { Printer, Building2 } from "lucide-react";
import { BeatLoader } from "react-spinners";

const SalaryInvoice = () => {
    const { id } = useParams();
    const [invoiceData, setInvoiceData] = useState(null);
    const [loading, setLoading] = useState(true);
    const depotName = localStorage.getItem('depot_name');
    const userEmail = localStorage.getItem('user_email');
    const depotId = localStorage.getItem('depot_id');

    const colorPalette = {
        "1": "#07508f",  // Deep Royal Blue
        "2": "#007e5c",  // Forest Green
        "3": "#7c2d12",  // Deep Terracotta
        "4": "#4c1d95",  // Deep Purple
        "5": "#831843",  // Deep Rose
        "6": "#1e293b",  // Slate Gray
        "7": "#451a03",  // Dark Chocolate
        "8": "#164e63",  // Deep Cyan
        "9": "#3f6212",  // Olive Drab
        "10": "#701a75", // Deep Fuchsia
        "11": "#1e1b4b", // Midnight Blue
        "12": "#312e81", // Indigo
        "13": "#581c87", // Deep Violet
        "14": "#881337", // Crimson Red
        "15": "#0f172a", // Navy Black
        "16": "#115e59", // Deep Teal
        "17": "#713f12", // Deep Gold/Brown
        "18": "#022c22", // Pine Green
        "19": "#5b21b6", // Royal Violet
        "20": "#991b1b"  // Dark Red
    };

    // লজিক: আইডি থাকলে ম্যাপ থেকে নিবে, না থাকলে ডিফল্ট কালার
    let color = colorPalette[depotId] || '#07508f';
    useEffect(() => {
        const fetchInvoice = async () => {
            try {
                const response = await axios.get(`/api/employee-salary-invoice/${id}`);
                setInvoiceData(response.data);
            } catch (error) {
                console.error("Invoice fetch error", error);
            } finally {
                setLoading(false);
            }
        };
        fetchInvoice();
    }, [id]);

    if (loading) return <div className="flex justify-center items-center h-screen"><BeatLoader color="#1e293b" /></div>;
    if (!invoiceData) return <div className="text-center p-10 font-medium text-slate-500">Invoice Not Found!</div>;

    const { salary, employee } = invoiceData;

    return (
        <div className="min-h-screen flex flex-col items-center p-0 sm:p-10">
            <style dangerouslySetInnerHTML={{
                __html: `
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
                
                body { font-family: 'Inter', sans-serif; color: #1a2e44; }

                @media print {
                    @page {
                        size: A4;
                        margin: 0;
                    }
                    body { 
                        background: white !important; 
                        -webkit-print-color-adjust: exact !important; 
                        print-color-adjust: exact !important; 
                        overflow: hidden !important;
                    }
                    .no-print { display: none !important; }
                    #print-area { 
                        border: none !important; 
                        box-shadow: none !important; 
                        width: 210mm !important; 
                        height: 297mm !important;
                        max-height: 297mm !important;
                        margin: 0 !important; 
                        overflow: hidden !important;
                        position: relative !important;
                    }
                    /* Remove scrollbars for print */
                    ::-webkit-scrollbar { display: none; }
                }
                `
            }} />

            {/* Print Action Button */}
            <div className="w-full max-w-[210mm] flex justify-end mb-2 no-print px-4">
                <button
                    onClick={() => window.print()}
                    className="flex items-center gap-2 bg-[#1a2e44] text-white px-6 py-2 rounded shadow-md hover:bg-[#2a3e54] transition"
                >
                    <Printer size={18} /> Print Invoice
                </button>
            </div>

            <div
                id="print-area"
                className="w-full max-w-[210mm] bg-white shadow-2xl relative overflow-hidden"
                style={{ height: '297mm', minHeight: '297mm' }}
            >
                {/* 1. Top Logo/URL Bar */}
                <div className="bg-[#eeeff1] px-16 py-5 flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        <div>
                            <h2 className="text-2xl font-extrabold tracking-widest text-[#1a2e44] uppercase leading-tight">
                                {depotName}
                            </h2>
                        </div>
                    </div>
                    <div className="text-[#1a2e44] font-medium text-sm">
                        {userEmail}
                    </div>
                </div>

                {/* 2. Invoice Header Information */}
                <div className="px-16 pt-10 pb-12 flex justify-between items-start">
                    <div className="space-y-1">
                        <h3 className="text-lg font-black text-[#1a2e44] uppercase mb-4 tracking-tight">
                            {employee.name}
                        </h3>
                        <p className="text-sm text-slate-600 font-medium">{employee.phone}</p>
                        <p className="text-sm text-slate-600 font-medium">{employee.designation}</p>
                    </div>

                    <div className="text-right">
                        <h1 className="text-4xl font-extrabold uppercase tracking-tighter mb-2" style={{ color: color }}>Invoice</h1>
                        <div className="space-y-1">
                            <p className="text-sm font-bold text-[#1a2e44]">Invoice #{salary.reference_no}</p>
                            <p className="text-sm text-slate-600 font-medium">{new Date(salary.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                        </div>
                    </div>
                </div>

                {/* 3. Salary Table */}
                <div className="px-16">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-t-[1.5px] border-b-[1.5px] border-[#1a2e44]">
                                <th className="py-3 text-[12px] font-black text-[#1a2e44] uppercase tracking-wider w-[50%]">Description</th>
                                <th className="py-3 text-center text-[12px] font-black text-[#1a2e44] uppercase tracking-wider">Salary Month</th>
                                <th className="py-3 text-right text-[12px] font-black text-[#1a2e44] uppercase tracking-wider">Total</th>
                            </tr>
                        </thead>
                        <tbody className="text-[#1a2e44]">
                            <Row label="Base Remuneration" middle={salary.month} value={salary.base_salary} />
                            <Row label="Performance Bonus" middle="-" value={salary.bonus} />
                            <Row label="Deductions" middle="-" value={salary.deduction} isNegative />
                        </tbody>
                    </table>
                </div>

                {/* 4. Totals Section */}
                <div className="px-16 py-4 flex flex-col items-end">
                    <div className="w-64 space-y-2 border-b-[2px] border-[#1a2e44] pb-4">
                        <div className="flex justify-between text-sm font-medium text-slate-500">
                            <span>Subtotal:</span>
                            <span>৳ {Number(salary.base_salary + salary.bonus).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm font-medium text-slate-500">
                            <span>Deduction:</span>
                            <span>- ৳ {Number(salary.deduction).toLocaleString()}</span>
                        </div>
                    </div>
                    <div className="w-64 pt-2 flex justify-between items-center">
                        <span className="text-lg font-black text-[#1a2e44] uppercase tracking-widest">Total:</span>
                        <span className="text-xl font-black text-[#1a2e44]">৳ {Number(salary.net_salary).toLocaleString()}</span>
                    </div>
                </div>

                {/* 5. Payment Info & Footer (Pinned to bottom of the A4 page) */}
                <div className="absolute bottom-24 left-0 w-full px-16 flex justify-between items-end">
                    {/* Orange Sidebar Accent */}
                    <div className="absolute left-0 bottom-[-12px] w-4 h-48" style={{ background: color }}></div>

                    <div className="pl-6 space-y-4">
                        <h4 className="text-sm font-black text-[#1a2e44] uppercase tracking-widest">Payment Info</h4>
                        <div className="text-xs space-y-1 font-medium text-slate-600">
                            <p className="text-[#1a2e44] font-bold">Method: {salary.payment_type}</p>
                            <p>Status: {salary.status.toUpperCase()}</p>
                            <p className="italic max-w-xs">{salary.note || "Standard monthly disbursement."}</p>
                        </div>
                    </div>
                    <div className="text-right space-y-1">
                        <p className="text-xs font-bold text-[#1a2e44] pt-3 border border-t-2 border-black border-0">Authorized By</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

const Row = ({ label, middle, value, isNegative }) => (
    <tr className="border-b border-slate-100">
        <td className="py-6 text-xs font-medium text-slate-700">{label}</td>
        <td className="py-6 text-center text-xs font-medium text-slate-700">{middle}</td>
        <td className="py-6 text-right text-xs font-bold">
            {isNegative ? `- ৳ ${Number(value).toLocaleString()}` : `৳ ${Number(value).toLocaleString()}`}
        </td>
    </tr>
);

export default SalaryInvoice;