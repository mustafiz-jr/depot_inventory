import React, { memo, useState } from 'react';
import MonthlyYearlyProfit from './MonthlyYearlyProfit';
import DepotSettings from './DepotSettings';
import PricingReport from './PricingReport';
import CustomerProfitReport from './CustomerProfitReport';
import { ChevronDown, ChevronUp } from 'lucide-react';

const Settings = () => {
    const selectedDepot = localStorage.getItem('depot_id') || '';
    const [showReports, setShowReports] = useState(false);

    return (
        <div className="p-4 w-full">
            <DepotSettings />

            {/* Toggle Button */}
            <div className="flex justify-start mt-6 mb-2">
                <button
                    onClick={() => setShowReports(!showReports)}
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