import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, Link } from 'react-router-dom';
import { Trash, EditIcon, Printer, Users, ReceiptText } from 'lucide-react';
import Swal from 'sweetalert2';
import { BeatLoader } from 'react-spinners';
import { useNavigate } from 'react-router-dom';


const formatCurrency = (value) => {
    const v = Number(value) || 0;
    return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const EmployeeLedger = () => {
    const location = useLocation();
    const queryParams = new URLSearchParams(location.search);
    const depotName = localStorage.getItem('depot_name');
    const userRole = localStorage.getItem('user_role');

    const employeeId = queryParams.get('employee_id');
    const startDate = queryParams.get('start_date');
    const endDate = queryParams.get('end_date');
    const depotId = queryParams.get('depot_id');

    const [ledgerEntries, setLedgerEntries] = useState([]);
    const [openingBalance, setOpeningBalance] = useState(0);
    const [employeeInfo, setEmployeeInfo] = useState(null);
    const [loading, setLoading] = useState(true);

    const navigate = useNavigate();

    const fetchLedgerData = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/employee-ledger', {
                params: {
                    employee_id: employeeId,
                    start_date: startDate,
                    end_date: endDate,
                    depot_id: depotId
                }
            });

            if (response.data.status === 'success') {
                setLedgerEntries(response.data.data);
                setOpeningBalance(response.data.opening_balance);
                setEmployeeInfo(response.data.employee);
            }
        } catch (err) {
            console.error("Fetch error", err);
            Swal.fire('Error', 'Failed to fetch ledger data', 'error');
        } finally {
            setLoading(false);
        }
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

    useEffect(() => {
        if (employeeId && startDate && endDate) fetchLedgerData();
    }, [employeeId, startDate, endDate, depotId]);

    const handleDelete = async (id) => {
        Swal.fire({
            title: 'Are you sure?',
            text: "This will delete the transaction and update the employee ledger!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/employee-ledger-delete/${id}`);
                    Swal.fire('Deleted!', 'Transaction removed.', 'success');
                    fetchLedgerData();
                } catch (err) {
                    Swal.fire('Error!', 'Failed to delete entry.', 'error');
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
                <div className='justify-center gap-1 flex flex-col items-center border-b-2 py-3'>
                    <h1 className='text-3xl font-bold text-[#07508f]'>{depotName}</h1>
                    <p className='font-semibold text-slate-700'>Employee Ledger</p>
                </div>

                {/* Header Section */}
                <div className="p-4 border-b border-slate-100 flex justify-between items-start bg-white">
                    <div>
                        <h1 className="text-2xl font-black text-[#07508f] flex items-center gap-1">
                            <Users size={25} className="print:text-[#07508f]" />
                            {employeeInfo?.name || 'Employee Ledger'}
                        </h1>
                        <div className="flex items-center gap-1 text-slate-600 text-sm mt-1">
                            <span className="font-bold">{employeeInfo?.designation}</span>
                            <span className="text-slate-300">|</span>
                            <span> {employeeInfo?.phone || 'N/A'}</span>
                            <span className="text-slate-300">|</span>
                            <span> {employeeInfo?.email || 'N/A'}</span>
                        </div>
                        <p className="text-slate-500 text-xs mt-1 italic">
                            {employeeInfo?.address || 'No address provided'}
                        </p>
                    </div>

                    <div className="flex flex-col gap-1 print:hidden text-right">
                        <button
                            onClick={() => window.print()}
                            className="flex items-center justify-center gap-1 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-1.5 rounded-sm font-black text-sm transition-all shadow-sm"
                        >
                            <Printer size={16} /> Print Statement
                        </button>
                        <p className="text-[#07508f] text-[11px] font-bold mt-2 tracking-wider">
                            Statement Period: {startDate} to {endDate}
                        </p>
                    </div>
                </div>

                <div className="p-0 overflow-x-auto mt-4">
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="bg-[#07508f] text-sm print:border print:bg-slate-200 print:text-black text-white">
                                <th className="py-1 text-center w-[10%]">Date</th>
                                <th className="py-1 text-center w-[12%]">Ref No</th>
                                <th className="py-1 text-center">Description / Particulars</th>
                                <th className="py-1 text-center w-[15%]">Payment Salary (Bonus)</th>
                                <th className="py-1 text-center w-[15%]">Generated Salary (Deduction)</th>
                                <th className="py-1 text-center w-[12%]">Balance</th>
                                {userRole === 'super-admin' && <th className="py-1 text-center w-[8%] print:hidden">Action</th>}
                            </tr>
                        </thead>

                        <tbody>
                            <tr className="bg-slate-50 font-bold">
                                <td colSpan="3" className="border px-1 text-right">Opening Balance</td>
                                <td className="border text-right"></td>
                                <td className="border text-right"></td>
                                <td className="border px-1 text-right">{formatCurrency(openingBalance)}</td>
                                {userRole === 'super-admin' && <td className="border print:hidden"></td>}
                            </tr>

                            {rows.map((r, i) => (
                                <tr key={i} className="hover:bg-blue-50 transition border-b">
                                    <td className="px-1 border text-center">
                                        {new Date(r.date).toLocaleDateString('en-GB')}
                                    </td>
                                    <td className="px-1 border font-semibold text-center text-slate-700">
                                        {r.salary?.reference_no || '—'}
                                    </td>
                                    <td className="px-1 border text-slate-700">
                                        <div className="font-medium text-sm flex gap-1 justify-between">
                                            <div>
                                                {r.salary.note} - ({r.salary?.payment_type})
                                                {r.salary?.month && <span className='text-xs ml-1'>[{r.salary.month}]</span>}
                                            </div>
                                            {r.salary?.payment_type !== 'salary generated' && (
                                                <button
                                                    onClick={() => navigate(`/employee-salary-invoice/${r.salary_id}`)}
                                                    className='print:hidden flex hover:text-[#07508f] p-1'
                                                >
                                                    <ReceiptText size={20} className="transition-transform duration-100 hover:scale-[1.1]" />
                                                </button>
                                            )}
                                        </div>
                                    </td>

                                    <td className="px-1 border text-right">
                                        <div className="text-green-600 font-semibold">
                                            {Number(r.debit) > 0 ? formatCurrency(r.debit) : '—'}
                                        </div>
                                        {Number(r.salary?.bonus) > 0 && (
                                            <div className="text-[10px] text-teal-600 font-bold">
                                                ({formatCurrency(r.salary.bonus)})
                                            </div>
                                        )}
                                    </td>

                                    <td className="px-1 border text-right">
                                        <div className="text-red-600 font-semibold">
                                            {Number(r.credit) > 0 ? formatCurrency(r.credit) : '—'}
                                        </div>
                                        {Number(r.salary?.deduction) > 0 && (
                                            <div className="text-[10px] text-red-600 font-bold">
                                                ({formatCurrency(r.salary.deduction)})
                                            </div>
                                        )}
                                    </td>

                                    <td className="px-1 border text-right font-bold text-[#07508f]">
                                        {formatCurrency(r.balance)}
                                    </td>

                                    {userRole === 'super-admin' && (
                                        <td className="px-1 border text-center print:hidden">
                                            <div className="flex justify-center gap-1">
                                                <Link to={`/employee-salary-edit/${r.salary_id}`} className="text-blue-500 hover:scale-110">
                                                    <EditIcon size={16} />
                                                </Link>
                                                <button onClick={() => handleDelete(r.id)} className="text-red-500 hover:scale-110">
                                                    <Trash size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}

                        </tbody>

                        <tfoot className="border-t-2 font-bold bg-slate-50">
                            <tr>
                                <td colSpan="3" className="px-1 border text-right uppercase text-[10px] tracking-wider">
                                    Total for this period
                                </td>
                                <td className="px-1 border text-right text-green-600">
                                    {formatCurrency(totalDebit)}
                                </td>
                                <td className="px-1 border text-right text-red-600">
                                    {formatCurrency(totalCredit)}
                                </td>
                                <td className="px-1 border text-right text-[#07508f]">
                                    {formatCurrency(rows.length > 0 ? rows[rows.length - 1].balance : openingBalance)}
                                </td>
                                {userRole === 'super-admin' && <td className="border print:hidden"></td>}
                            </tr>
                            <tr>
                                <td colSpan="5" className="px-1 text-right text-sm">Closing Balance (Net Due)</td>
                                <td className="px-1 border text-right bg-blue-100 text-[#07508f]">
                                    {formatCurrency(rows.length > 0 ? rows[rows.length - 1].balance : openingBalance)}
                                </td>
                                {userRole === 'super-admin' && <td className="print:hidden"></td>}
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default EmployeeLedger;