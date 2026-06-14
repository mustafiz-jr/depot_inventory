import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';   // ✅ fixed typo
import Select from 'react-select';
import CustomerLedgerSelect from '../customer/CustomerLedgerSelect';
import SupplierLedgerSelect from '../supplier/SupplierLedgerSelect';
import SweetAlert from '../form/SweetAlert';
import EmployeeLedgerSelect from '../employee/EmployeeLedgerSelect';
import LoanLedgerSelect from '../loan/LoanLedgerSelect';
import DueReportButtons from './DueReportButtons';
import { DollarSignIcon } from 'lucide-react';
import Input from '../form/Input';

const LedgerSelect = () => {
    const navigate = useNavigate();   // ✅ fixed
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

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            fontSize: "0.875rem",
            minHeight: "38px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        menu: (base) => ({ ...base, zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "#f1f5f9"
                    : "white",
            color: state.isSelected ? "white" : "black",
            cursor: "pointer",
        }),
    };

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
                            styles={customSelectStyles}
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
        </div>
    );
};

export default LedgerSelect;