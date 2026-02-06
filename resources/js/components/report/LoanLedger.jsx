import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate, useParams } from 'react-router-dom'; // useParams যোগ করা হয়েছে
import { Trash, EditIcon, Printer, Landmark, ReceiptText } from 'lucide-react';
import Swal from 'sweetalert2';
import { BeatLoader } from 'react-spinners';

const formatCurrency = (value) => {
    const v = Number(value) || 0;
    return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const LoanLedger = () => {
    const { id } = useParams(); // URL থেকে সরাসরি ID নেওয়ার জন্য (যেমন: /loan-ledger/16)
    const location = useLocation();
    const navigate = useNavigate();
    const queryParams = new URLSearchParams(location.search);

    const depotName = localStorage.getItem('depot_name');
    const userRole = localStorage.getItem('user_role');

    // কুয়েরি প্যারামিটার থেকে ফিল্টারগুলো নেওয়া
    const startDate = queryParams.get('start_date');
    const endDate = queryParams.get('end_date');
    const depotId = queryParams.get('depot_id');

    const [ledgerEntries, setLedgerEntries] = useState([]);
    const [openingBalance, setOpeningBalance] = useState(0);
    const [loanInfo, setLoanInfo] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchLedgerData = async () => {
        if (!id) return;
        setLoading(true);
        try {
            // সংশোধিত এপিআই পাথ আপনার api.php অনুযায়ী
            const response = await axios.get(`/api/loan-ledger/${id}`, {
                params: {
                    start_date: startDate,
                    end_date: endDate,
                    depot_id: depotId
                }
            });

            if (response.data.status === 'success') {
                setLedgerEntries(response.data.data);
                setOpeningBalance(response.data.opening_balance);
                setLoanInfo(response.data.loan);
            }
        } catch (err) {
            console.error("Fetch error", err);
            Swal.fire('Error', 'Failed to fetch loan ledger data', 'error');
        } finally {
            setLoading(false);
        }
    };

    const computeRowsWithBalance = () => {
        let running = Number(openingBalance) || 0;
        return ledgerEntries.map((row) => {
            const debit = Number(row.debit) || 0;
            const credit = Number(row.credit) || 0;
            // Loan Logic: Debit বাড়লে ঋণ বাড়ে, Credit বাড়লে ঋণ কমে
            running = running + debit - credit;
            return { ...row, debit, credit, balance: running };
        });
    };

    useEffect(() => {
        if (id && startDate && endDate) {
            fetchLedgerData();
        }
    }, [id, startDate, endDate, depotId]);

    const handleDelete = async (paymentId) => {
        Swal.fire({
            title: 'Are you sure?',
            text: "This will delete the payment and update the loan balance!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/loan-payment-delete/${paymentId}`);
                    Swal.fire('Deleted!', 'Payment record removed.', 'success');
                    fetchLedgerData();
                } catch (err) {
                    Swal.fire('Error!', 'Failed to delete payment.', 'error');
                }
            }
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
        <div>
            <style dangerouslySetInnerHTML={{
                __html: `
                @media print {
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    body * { visibility: hidden; }
                    #loanLedger, #loanLedger * { visibility: visible; }
                    #loanLedger { position: absolute; left: 0; top: 0; width: 100%; }
                    .print-hidden { display: none !important; }
                }`
            }} />

            <div id='loanLedger' className="mx-auto bg-white">
                <div className='justify-center gap-1 flex flex-col items-center border-b-2 py-6'>
                    <h1 className='text-3xl font-bold text-[#07508f]'>{depotName}</h1>
                    <p className='font-semibold text-slate-700 uppercase tracking-widest'>Loan Statement</p>
                </div>

                <div className="p-4 border-b border-slate-100 flex justify-between items-start bg-white">
                    <div>
                        <h1 className="text-2xl font-black text-[#07508f] flex items-center gap-2">
                            <Landmark size={25} className="print:text-[#07508f]" />
                            {loanInfo?.lender_name || 'Lender Statement'}
                        </h1>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 text-sm mt-1">
                            <span className="font-bold text-slate-800">Ref: {loanInfo?.loan_reference_no}</span>
                            <span className="text-slate-300">|</span>
                            <span>Principal: {formatCurrency(loanInfo?.principal_amount)} TK</span>
                        </div>
                        <p className="text-slate-500 text-xs mt-1">
                            Period: {startDate} to {endDate}
                        </p>
                    </div>

                    <div className="flex flex-col gap-1 print:hidden text-right">
                        <button
                            onClick={() => window.print()}
                            className="flex items-center justify-center gap-1 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-1.5 rounded-sm font-black text-sm transition-all"
                        >
                            <Printer size={16} /> Print Statement
                        </button>
                    </div>
                </div>

                <div className="p-0 overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="bg-[#07508f] text-sm text-white">
                                <th className="py-2 border border-white/20">Date</th>
                                <th className="py-2 border border-white/20">Description</th>
                                <th className="py-2 border border-white/20">Debit (Loan)</th>
                                <th className="py-2 border border-white/20">Credit (Paid)</th>
                                <th className="py-2 border border-white/20">Balance</th>
                                {userRole === 'super-admin' && <th className="py-2 border border-white/20 print:hidden">Action</th>}
                            </tr>
                        </thead>

                        <tbody>
                            <tr className="bg-slate-50 font-bold">
                                <td colSpan="2" className="border px-2 py-2 text-right">Opening Balance</td>
                                <td className="border"></td>
                                <td className="border"></td>
                                <td className="border px-2 text-right">{formatCurrency(openingBalance)}</td>
                                {userRole === 'super-admin' && <td className="border print:hidden"></td>}
                            </tr>

                            {rows.map((r, i) => (
                                <tr key={i} className="hover:bg-blue-50 transition border-b">
                                    <td className="px-2 py-2 border text-center">
                                        {new Date(r.date).toLocaleDateString('en-GB')}
                                    </td>
                                    <td className="px-2 border text-slate-700">
                                        <div className="flex items-center justify-between">
                                            <span>{r.note || r.type}</span>
                                        </div>
                                    </td>
                                    <td className="px-2 border text-right text-red-600 font-semibold">
                                        {r.debit > 0 ? formatCurrency(r.debit) : '—'}
                                    </td>
                                    <td className="px-2 border text-right text-green-600 font-semibold">
                                        {r.credit > 0 ? formatCurrency(r.credit) : '—'}
                                    </td>
                                    <td className="px-2 border text-right font-bold text-[#07508f]">
                                        {formatCurrency(r.balance)}
                                    </td>
                                    {userRole === 'super-admin' && (
                                        <td className="px-2 border text-center print:hidden">
                                            {r.payment_id && (
                                                <div className="flex justify-center gap-2">
                                                    <button onClick={() => navigate(`/loan-payment-edit/${r.payment_id}`)} className="text-blue-500"><EditIcon size={14} /></button>
                                                    <button onClick={() => handleDelete(r.payment_id)} className="text-red-500"><Trash size={14} /></button>
                                                </div>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>

                        <tfoot className="font-bold bg-slate-50">
                            <tr>
                                <td colSpan="2" className="px-2 py-2 border text-right">TOTAL</td>
                                <td className="px-2 border text-right text-red-600">{formatCurrency(totalDebit)}</td>
                                <td className="px-2 border text-right text-green-600">{formatCurrency(totalCredit)}</td>
                                <td className="px-2 border text-right text-[#07508f]">
                                    {formatCurrency(rows.length > 0 ? rows[rows.length - 1].balance : openingBalance)}
                                </td>
                                {userRole === 'super-admin' && <td className="border print:hidden"></td>}
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default LoanLedger;