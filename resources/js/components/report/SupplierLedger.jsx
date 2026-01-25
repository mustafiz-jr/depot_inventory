import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, Link } from 'react-router-dom';
import { Trash, EditIcon, Printer, FileText } from 'lucide-react';
import Swal from 'sweetalert2';
import { BeatLoader } from 'react-spinners';

const formatCurrency = (value) => {
    const v = Number(value) || 0;
    return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const SupplierLedger = () => {
    const location = useLocation();
    const queryParams = new URLSearchParams(location.search);
    const depotName = localStorage.getItem('depot_name');
    const userRole = localStorage.getItem('user_role');

    // Updated to use supplier_id
    const supplierId = queryParams.get('supplier_id');
    const startDate = queryParams.get('start_date');
    const endDate = queryParams.get('end_date');
    const depotId = queryParams.get('depot_id');

    const [ledgerEntries, setLedgerEntries] = useState([]);
    const [openingBalance, setOpeningBalance] = useState(0);
    const [supplierInfo, setSupplierInfo] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchLedgerData = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/supplier-ledger', {
                params: {
                    supplier_id: supplierId,
                    from_date: startDate,
                    to_date: endDate,
                    depot_id: depotId
                }
            });

            if (response.data.status === 'success') {

                setLedgerEntries(response.data.data || []);
                setSupplierInfo(response.data.supplier);
                setOpeningBalance(response.data.opening_balance || 0);
            }
        } catch (err) {
            console.error("Fetch error", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (supplierId && startDate && endDate) fetchLedgerData();
    }, [supplierId, startDate, endDate, depotId]);

    const handleDelete = async (id) => {
        Swal.fire({
            title: 'Are you sure?',
            text: "This will delete the supplier transaction and update the ledger!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!',
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/supplier-ledger-delete/${id}`);
                    Swal.fire('Deleted!', 'Transaction removed.', 'success');
                    fetchLedgerData();
                } catch (err) {
                    Swal.fire('Error!', 'Failed to delete.', 'error');
                }
            }
        });
    };

    const computeRowsWithBalance = () => {
        let running = Number(openingBalance) || 0;
        return ledgerEntries.map((row) => {
            const debit = Number(row.debit) || 0;
            const credit = Number(row.credit) || 0;
            running = running + credit - debit;
            return { ...row, debit, credit, balance: running };
        });
    };

    const rows = computeRowsWithBalance();
    const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
    const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);

    if (loading) {
        return (
            <div className="absolute inset-0 z-[9999] flex items-center justify-center bg-slate-100/60 backdrop-blur-md min-h-[400px]">
                <BeatLoader color="#07508f" size={15} margin={2} />
            </div>
        );
    }

    return (
        <div className="">
            <style dangerouslySetInnerHTML={{
                __html: `
                @media print {
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    body * { visibility: hidden; }
                    #ledger, #ledger * { visibility: visible; }
                    #ledger { position: absolute; left: 0; top: 0; width: 100%; }
                    .print-hidden { display: none !important; }
                }`
            }} />

            <div id='ledger' className="mx-auto bg-white rounded-sm print:border-0">
                <div className='justify-center gap-2 flex flex-col items-center border-b-2 py-3'>
                    <h1 className='text-3xl font-bold text-[#07508f]'>{depotName}</h1>
                    <p className='font-semibold text-slate-700'>Supplier Ledger</p>
                </div>

                {/* Header */}
                <div className="p-4 border-b border-slate-100 flex justify-between items-start bg-white">
                    <div>
                        <h1 className="text-2xl font-black text-[#07508f] flex items-center gap-2">
                            <FileText size={25} className="print:text-[#07508f]" />
                            {supplierInfo?.company_name || 'Supplier Ledger'}
                        </h1>
                        <div className="flex items-center gap-2 text-slate-600 text-sm mt-1">
                            <span className="font-bold">{supplierInfo?.company_name}</span>
                            <span className="text-slate-300">|</span>
                            <span>{supplierInfo?.phone || 'N/A'}</span>
                            <span className="text-slate-300">|</span>
                            <span>{supplierInfo?.email || 'N/A'}</span>
                        </div>
                        <p className="text-slate-500 text-xs mt-1 italic">
                            {supplierInfo?.address || 'No address provided'}
                        </p>
                    </div>

                    <div className="flex flex-col gap-2 print:hidden">
                        <button
                            onClick={() => window.print()}
                            className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm transition-all shadow-sm"
                        >
                            <Printer size={16} /> Print Statement
                        </button>
                        <p className="text-[#07508f] text-[11px] font-bold mt-2 tracking-wider">
                            Statement Period: {startDate} to {endDate}
                        </p>
                    </div>
                </div>

                <br />
                {/* Ledger Table */}
                <div className="p-0 overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="bg-[#07508f] text-sm print:border print:bg-slate-200 print:text-black text-white">
                                <th className="py-2 text-center w-[5%]">Date</th>
                                <th className="py-2 text-center w-[8%]">Ref No</th>
                                <th className="py-2 text-center">Particulars</th>
                                <th className="py-2 text-center w-[10%]">Debit (Payment)</th>
                                <th className="py-2 text-center w-[10%]">Credit (Purchase)</th>
                                <th className="py-2 text-center w-[10%]">Balance</th>
                                {userRole === 'super-admin' && <th className="py-2 text-center w-[5%] print:hidden">Action</th>}
                            </tr>
                        </thead>

                        <tbody>
                            <tr className="bg-slate-50 font-bold">
                                <td colSpan="3" className="border text-right p-1">Opening Balance</td>
                                <td className="border"></td>
                                <td className="border"></td>
                                <td className="border text-right py-1 px-1">{formatCurrency(openingBalance)}</td>
                                {userRole === 'super-admin' && <td className="border print:hidden"></td>}
                            </tr>

                            {rows.map((r, i) => (
                                <tr key={i} className="hover:bg-blue-50 transition">
                                    <td className="p-1 border text-center">
                                        {new Date(r.created_at).toLocaleDateString('en-GB')}
                                    </td>
                                    <td className="p-1 border font-semibold text-slate-700 text-center">
                                        {r.payment?.reference_no || '—'}
                                    </td>
                                    <td className="p-1 border text-slate-700">
                                        <div className="font-medium text-sm">
                                            {r.payment?.note || 'Ledger Entry'}
                                            <span className='text-xs text-slate-500'> ({r.payment?.payment_method || 'N/A'} / {r.type})</span>
                                        </div>
                                    </td>
                                    <td className="p-1 border text-right text-red-600 font-semibold">
                                        {r.debit > 0 ? formatCurrency(r.debit) : '0'}
                                    </td>
                                    <td className="p-1 border text-right text-green-600 font-semibold">
                                        {r.credit > 0 ? formatCurrency(r.credit) : '0'}
                                    </td>
                                    <td className="p-1 border text-right font-bold text-[#07508f]">
                                        {formatCurrency(r.balance)}
                                    </td>
                                    {userRole === 'super-admin' && (
                                        <td className="p-1 border text-center print:hidden">
                                            <div className="flex justify-center gap-2">
                                                <Link to={`/edit-supplier-payment/${r.payment_id}`} className="text-blue-500 hover:scale-110">
                                                    <EditIcon size={18} />
                                                </Link>
                                                <button onClick={() => handleDelete(r.id)} className="text-red-500 hover:scale-110">
                                                    <Trash size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="border-t-2 font-bold">
                            <tr>
                                <td colSpan="3" className="p-2 border text-right uppercase text-[10px]">Total Period</td>
                                <td className="p-2 border text-right text-red-600">{formatCurrency(totalDebit)}</td>
                                <td className="p-2 border text-right text-green-600">{formatCurrency(totalCredit)}</td>
                                <td className="p-2 border text-right text-[#07508f]">
                                    {formatCurrency(rows.length > 0 ? rows[rows.length - 1].balance : openingBalance)}
                                </td>
                                {userRole === 'super-admin' && <td className="print:hidden border"></td>}
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default SupplierLedger;