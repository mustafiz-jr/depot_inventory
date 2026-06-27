// Settings.jsx
import React, { memo, useState } from 'react';
import axios from 'axios';
import MonthlyYearlyProfit from './MonthlyYearlyProfit';
import DepotSettings from './DepotSettings';
import PricingReport from './PricingReport';
import CustomerProfitReport from './CustomerProfitReport';
import { ChevronDown, ChevronUp } from 'lucide-react';
import SweetAlert from '../form/SweetAlert';

const Settings = () => {
    const selectedDepot = localStorage.getItem('depot_id') || '';
    const [showReports, setShowReports] = useState(false);

    const handleToggleReports = async () => {
        // If already open, just close it (no password required)
        if (showReports) {
            setShowReports(false);
            return;
        }

        // Otherwise, ask for password
        const password = await SweetAlert.passwordPrompt(
            'Access Reports',
            'Please enter your account password to view pricing & profit reports.'
        );

        // If user cancelled (clicked cancel or closed popup)
        if (password === undefined) {
            return;
        }

        try {
            const response = await axios.post('api/checkPass', { password });
            if (response.data.success) {
                SweetAlert.toast('Access granted!', 'success');
                setShowReports(true);
            } else {
                SweetAlert.toast(response.data.message || 'Password mismatched!', 'error');
                // do NOT open the section
            }
        } catch (error) {
            SweetAlert.toast('An error occurred. Please try again.', 'error');
        }
    };

    return (
        <div className="p-4 w-full">
            <DepotSettings />

            {/* Toggle Button */}
            <div className="flex justify-start mt-6 mb-2">
                <button
                    onClick={handleToggleReports}
                    className="btn btn-secondary flex items-center gap-2"
                >
                    {showReports ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    {showReports ? 'Hide Pricing & Profit Reports' : 'Show Pricing & Profit Reports'}
                </button>
            </div>

            {/* Pricing and Profit Reports Section – conditionally rendered */}
            {showReports && (
                <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mb-6'>
                    <MonthlyYearlyProfit />
                    <PricingReport />
                    <CustomerProfitReport selectedDepot={selectedDepot} />
                </div>
            )}
        </div>
    );
};

export default Settings;