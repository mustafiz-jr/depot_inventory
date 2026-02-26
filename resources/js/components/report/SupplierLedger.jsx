import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation } from 'react-router-dom';

import { Printer, FileText } from 'lucide-react';
import { BeatLoader } from 'react-spinners';
import Table from '../table/Table';

const formatCurrency = (value) => {
    const v = Number(value) || 0;
    return v.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
};

const SupplierLedger = () => {
    const location = useLocation();
    const queryParams = new URLSearchParams(location.search);

    const depotName = localStorage.getItem('depot_name');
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
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (supplierId && startDate && endDate) {
            fetchLedgerData();
        }
    }, [supplierId, startDate, endDate, depotId]);

    const rows = ledgerEntries.map(row => ({
        ...row,
        debit: Number(row.debit) || 0,
        credit: Number(row.credit) || 0,
        balance: Number(row.balance) || 0
    }));

    const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
    const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);

    const columns = [
        {
            header: 'Date',
            render: (row) => new Date(row.created_at).toLocaleDateString('en-GB'),
            align: 'text-center'
        },
        {
            header: 'Ref No',
            render: (row) => row.reference_no || row.invoice_no || "N/A",
            align: 'text-center',
        },
        {
            header: 'Particulars',
            render: (row) => (
                <div>
                    {row.payment?.note || 'Ledger Entry'}
                    <span className="text-xs text-slate-500 block">
                        ({row.payment?.payment_method || 'N/A'} / {row.type})
                    </span>
                </div>
            )
        },
        {
            header: 'Debit (Payment)',
            render: (row) => row.debit > 0 ? formatCurrency(row.debit) : '0.00',
            align: 'text-right text-green-600 font-semibold'
        },
        {
            header: 'Credit (Purchase)',
            render: (row) => row.credit > 0 ? formatCurrency(row.credit) : '0.00',
            align: 'text-right text-red-600 font-semibold'
        },
        {
            header: 'Balance',
            render: (row) => formatCurrency(row.balance),
            align: 'text-right font-bold text-[#07508f]'
        }
    ];

    if (loading) {
        return (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-100/60 backdrop-blur-md">
                <BeatLoader color="#07508f" size={15} />
            </div>
        );
    }

    return (
        <div>
            <div id="ledger" className="mx-auto bg-white rounded-sm">
                {/* Header */}
                <div className="justify-center flex flex-col items-center border-b-2 py-3">
                    <h1 className="text-3xl font-bold text-[#07508f]">
                        {depotName}
                    </h1>
                    <p className="font-semibold text-slate-700">
                        Supplier Ledger
                    </p>
                </div>

                {/* Supplier Info */}
                <div className="p-4 border-b flex justify-between items-start bg-white">
                    <div>
                        <h1 className="text-2xl font-black text-[#07508f] flex items-center gap-2">
                            <FileText size={25} />
                            {supplierInfo?.company_name || 'Supplier Ledger'}
                        </h1>
                        <p className="text-xs text-slate-500 mt-1">
                            {supplierInfo?.address || 'No address provided'}
                        </p>
                    </div>

                    <button
                        onClick={() => window.print()}
                        className="flex items-center gap-2 print:hidden bg-[#07508f] text-white px-4 py-2 rounded-sm font-black text-sm"
                    >
                        <Printer size={16} /> Print Ledger
                    </button>
                </div>

                {/* Opening Balance */}
                <div className="p-3 bg-slate-50 font-bold text-right">
                    Opening Balance: {formatCurrency(openingBalance)}
                </div>

                {/* Table Component */}
                <Table
                    columns={columns}
                    data={rows}
                    loading={false}
                    totalItems={rows.length}
                    itemsPerPage={rows.length}
                />

                {/* Footer Total */}
                <div className="p-3 border-t font-bold flex justify-end gap-10 text-sm">
                    <div>Total Debit: {formatCurrency(totalDebit)}</div>
                    <div>Total Credit: {formatCurrency(totalCredit)}</div>
                    <div>
                        Closing Balance:{' '}
                        {formatCurrency(
                            rows.length > 0
                                ? rows[rows.length - 1].balance
                                : openingBalance
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SupplierLedger;