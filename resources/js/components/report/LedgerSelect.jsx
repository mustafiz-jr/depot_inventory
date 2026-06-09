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
                <div className="">
                    <CustomerLedgerSelect selectedDepot={selectedDepot} />
                </div>
                <div className="">
                    <SupplierLedgerSelect selectedDepot={selectedDepot} />
                </div>
                <div className="">
                    <EmployeeLedgerSelect selectedDepot={selectedDepot} />
                </div>
                <div className="">
                    <LoanLedgerSelect selectedDepot={selectedDepot} />
                </div>
            </div>
            <div className='p-2 border-b border-[var(--border)] mb-2'>
                <h1 className="text-title">Due Reports</h1>
            </div>
            <div className='mb-6'>
                <DueReportButtons />
            </div>
        </div>
    );
};

export default LedgerSelect;