import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Select from 'react-select';
import CustomerLedgerSelect from '../customer/CustomerLedgerSelect';
import SupplierLedgerSelect from '../supplier/SupplierLedgerSelect';
import SweetAlert from '../form/SweetAlert';
import EmployeeLedgerSelect from '../employee/EmployeeLedgerSelect';
import LoanLedgerSelect from '../loan/LoanLedgerSelect';
import DueReportButtons from './DueReportButtons';
import { DollarSignIcon, Users } from 'lucide-react';
import Input from '../form/Input';

const LedgerSelect = () => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState('');

    useEffect(() => {
        if (userRole === 'super-admin') {
            axios.get('/api/depot-list')
                .then(res => setDepots(res.data))
                .catch(err => {
                    console.error("Error fetching depots:", err);
                    SweetAlert.error('Oops...', 'Failed to load depots. Please try again later.');
                });
        }
    }, [userRole]);

    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const handleGenerateReport = (e) => {
        e.preventDefault();
        if (!startDate || !endDate) {
            SweetAlert.error('Error', 'Please select both start and end dates.');
            return;
        }
        const params = new URLSearchParams({
            start_date: startDate,
            end_date: endDate
        });
        window.open(`api/monthly-yearly-profit-report?${params.toString()}`, '_blank');
    };
    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    return (
        <div className="p-4">
            <div className="flex justify-between items-center mb-6 p-2 border-b border-[var(--border)]">
                <h1 className="text-title">Ledger Reports</h1>
                {userRole === 'super-admin' && (
                    <div className="flex flex-col min-w-[250px]">
                        <label className="form-label">Select Depot *</label>
                        <Select
                            options={depotOptions}
                            value={depotOptions.find(opt => opt.value === parseInt(selectedDepot))}
                            onChange={(selected) => setSelectedDepot(selected ? selected.value : '')}
                            isClearable
                            placeholder="Search & Select Depot..."
                            classNamePrefix="react-select"
                        />
                    </div>
                )}
            </div>

            <div className='grid grid-cols-1 md:grid-cols-2 gap-6 mb-6'>
                <div><CustomerLedgerSelect selectedDepot={selectedDepot} /></div>
                <div><SupplierLedgerSelect selectedDepot={selectedDepot} /></div>
                <div><EmployeeLedgerSelect selectedDepot={selectedDepot} /></div>
                <div><LoanLedgerSelect selectedDepot={selectedDepot} /></div>
            </div>

            <div className='p-2 border-b border-[var(--border)] mb-2'>
                <h1 className="text-title">Due Reports</h1>
            </div>
            <div className='mb-6'><DueReportButtons /></div>

            <div className="grid grid-cols-1 md:grid-cols-2">
                <div className="ui-card p-6 rounded border border-[var(--border)]">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-subtitle flex items-center gap-2">
                            <DollarSignIcon size={18} className="text-[var(--primary)]" />
                            Monthly/Yearly Profit
                        </h2>
                    </div>
                    <form onSubmit={handleGenerateReport}>
                        <div className="mb-3">
                            <label className="block text-sm font-medium mb-1">Start Date</label>
                            <Input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                required
                            />
                        </div>
                        <div className="mb-3">
                            <label className="block text-sm font-medium mb-1">End Date</label>
                            <Input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                required
                            />
                        </div>
                        <button type="submit" className="btn btn-primary w-full">View Report</button>
                    </form>
                    <p className="text-xs text-gray-500 mt-2">
                        * Leave month empty & choose year for yearly report.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default LedgerSelect;