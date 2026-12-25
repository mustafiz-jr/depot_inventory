import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { Printer, FileText, ArrowLeft, Edit3, Trash2 } from 'lucide-react';
import { BeatLoader } from 'react-spinners';
import Table from '../table/Table';
import SweetAlert from '../form/SweetAlert';
import { useLanguage } from '../../context/LanguageContext';

const EntityInfoSection = ({ type, entityInfo, startDate, endDate, authUserName }) => {
    const { t } = useLanguage();
    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' }).format(amount);
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-GB');
    };

    const renderPhoneEmail = () => {
        if (entityInfo?.phone && entityInfo?.email) {
            return ` ${entityInfo.phone} || ${entityInfo.email}`;
        }
        return entityInfo?.phone || entityInfo?.email || 'N/A';
    };

    const renderLeftContent = () => {
        switch (type) {
            case 'customer':
                return (
                    <>
                        <div className="">
                           <strong> {t('customer_label', 'Customer')}:</strong> {entityInfo?.organization_name || 'N/A'}
                            {entityInfo?.owner_name && ` (${entityInfo.owner_name})`}
                        </div>
                        <div className=""> <strong>Phone/Email:</strong> {renderPhoneEmail()}</div>
                        <div className=""> <strong>{t('address_label', 'Address')}:</strong> {entityInfo?.address || 'N/A'}</div>
                    </>
                );

            case 'supplier':
                return (
                    <>
                        <div className="">
                            <strong> {t('supplier_label', 'Supplier')}:</strong> {entityInfo?.company_name || 'N/A'}
                            {entityInfo?.agent_name && ` (${entityInfo.agent_name})`}
                        </div>
                        <div className=""> <strong>Phone/Email:</strong> {renderPhoneEmail()}</div>
                        <div className=""> <strong>{t('address_label', 'Address')}:</strong> {entityInfo?.address || 'N/A'}</div>
                    </>
                );

            case 'employee':
                return (
                    <>
                        <div className="text-subtitle font-semibold">
                            <strong> Employee:</strong> {entityInfo?.name || 'N/A'}
                            {entityInfo?.designation && ` (${entityInfo.designation})`}
                        </div>
                        <div className="text-sm text-gray-600"> <strong>Phone/Email:</strong> {renderPhoneEmail()}</div>
                        <div className="text-sm text-gray-600">
                         <strong>Join Date/Salary:</strong> {formatDate(entityInfo?.joining_date)}
                            {entityInfo?.salary && `  ||  ${formatCurrency(entityInfo.salary)}`}
                        </div>
                        <div className="text-sm text-gray-600"> <strong>Address:</strong> {entityInfo?.address || 'N/A'}</div>
                    </>
                );

            case 'loan':
                return (
                    <>
                        <div className="text-subtitle font-semibold">
                            <strong> Lender:</strong> {entityInfo?.lender_name || 'N/A'}
                            {entityInfo?.lender_type && ` (${entityInfo.lender_type.replace('_', ' ')})`}
                        </div>
                        <div className=" text-gray-600">
                            <strong>Email/Principal:</strong> {entityInfo?.lender_phone || 'N/A'}
                            {entityInfo?.principal_amount && `  ||  ${formatCurrency(entityInfo.principal_amount)}`}
                        </div>
                        <div className=" text-gray-600">
                     <strong>Rate/Duration:</strong> {entityInfo?.annual_interest_rate ?? 'N/A'}%
                            {entityInfo?.lender_type === 'bank' && entityInfo?.loan_duration_value && (
                                <>  || {entityInfo.loan_duration_value} {entityInfo.loan_duration_unit}</>
                            )}
                        </div>
                        <div className=" text-gray-600">
                          <strong>Start/End Date:</strong> {formatDate(entityInfo?.start_date)}
                            {entityInfo?.end_date && ` || ${formatDate(entityInfo.end_date)}`}
                        </div>
                        {entityInfo?.note && (
                            <div className=" text-gray-600"> <strong>Note:</strong> {entityInfo.note}</div>
                        )}
                    </>
                );

            default:
                return <div className="text-gray-500">No entity selected</div>;
        }
    };

    return (
        <div className="flex justify-between items-end mb-6">
            <div className="space-y-1 max-w-[60%]">
                {renderLeftContent()}
            </div>

            <div className="text-right text-xs space-y-1">
                <div className="">
                <strong>Period:</strong> {startDate || 'Start'} → {endDate || 'End'}
                </div>
                <div className="">
                    <strong>Generated:</strong> {new Date().toLocaleString()}
                </div>
                <div className="">
                    <strong>Generated by:</strong> {authUserName || 'Unknown'}
                </div>
            </div>
        </div>
    );
};

export default EntityInfoSection;