import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { Printer, FileText, ArrowLeft, Edit3, Trash2 } from 'lucide-react';
import { BeatLoader } from 'react-spinners';
import Table from '../table/Table';
import SweetAlert from '../form/SweetAlert';
import { useLanguage } from '../../context/LanguageContext';

const EntityInfoSection = ({ type, entityInfo, startDate, endDate, authUserName }) => {
    const { t, lang } = useLanguage();
    const isBn = lang === 'bn';
    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' }).format(amount);
    };

    const formatDate = (dateString) => {
        if (!dateString) return isBn ? 'প্রযোজ্য নয়' : 'N/A';
        return new Date(dateString).toLocaleDateString('en-GB');
    };

    const renderPhoneEmail = () => {
        if (entityInfo?.phone && entityInfo?.email) {
            return ` ${entityInfo.phone} || ${entityInfo.email}`;
        }
        return entityInfo?.phone || entityInfo?.email || (isBn ? 'প্রযোজ্য নয়' : 'N/A');
    };

    const renderLeftContent = () => {
        switch (type) {
            case 'customer':
                return (
                    <>
                        <div className="text-[var(--text-primary)]">
                            <strong>{t('customer_label', isBn ? 'কাস্টমার' : 'Customer')}:</strong> {entityInfo?.organization_name || 'N/A'}
                            {entityInfo?.owner_name && ` (${entityInfo.owner_name})`}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]"><strong>{isBn ? 'ফোন/ইমেইল:' : 'Phone/Email:'}</strong> {renderPhoneEmail()}</div>
                        <div className="text-sm text-[var(--text-secondary)]"><strong>{t('address_label', isBn ? 'ঠিকানা' : 'Address')}:</strong> {entityInfo?.address || 'N/A'}</div>
                    </>
                );

            case 'supplier':
                return (
                    <>
                        <div className="text-[var(--text-primary)]">
                            <strong>{t('supplier_label', isBn ? 'সাপ্লায়ার' : 'Supplier')}:</strong> {entityInfo?.company_name || 'N/A'}
                            {entityInfo?.agent_name && ` (${entityInfo.agent_name})`}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]"><strong>{isBn ? 'ফোন/ইমেইল:' : 'Phone/Email:'}</strong> {renderPhoneEmail()}</div>
                        <div className="text-sm text-[var(--text-secondary)]"><strong>{t('address_label', isBn ? 'ঠিকানা' : 'Address')}:</strong> {entityInfo?.address || 'N/A'}</div>
                    </>
                );

            case 'employee':
                return (
                    <>
                        <div className="text-subtitle font-semibold text-[var(--text-primary)]">
                            <strong>{isBn ? 'কর্মচারী:' : 'Employee:'}</strong> {entityInfo?.name || 'N/A'}
                            {entityInfo?.designation && ` (${entityInfo.designation})`}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]"><strong>{isBn ? 'ফোন/ইমেইল:' : 'Phone/Email:'}</strong> {renderPhoneEmail()}</div>
                        <div className="text-sm text-[var(--text-secondary)]">
                            <strong>{isBn ? 'যোগদান/বেতন:' : 'Join Date/Salary:'}</strong> {formatDate(entityInfo?.joining_date)}
                            {entityInfo?.salary && `  ||  ${formatCurrency(entityInfo.salary)}`}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]"><strong>{isBn ? 'ঠিকানা:' : 'Address:'}</strong> {entityInfo?.address || 'N/A'}</div>
                    </>
                );

            case 'loan':
                return (
                    <>
                        <div className="text-subtitle font-semibold text-[var(--text-primary)]">
                            <strong>{isBn ? 'ঋণদাতা:' : 'Lender:'}</strong> {entityInfo?.lender_name || 'N/A'}
                            {entityInfo?.lender_type && ` (${entityInfo.lender_type.replace('_', ' ')})`}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]">
                            <strong>{isBn ? 'ফোন/আসল টাকা:' : 'Phone/Principal:'}</strong> {entityInfo?.lender_phone || 'N/A'}
                            {entityInfo?.principal_amount && `  ||  ${formatCurrency(entityInfo.principal_amount)}`}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]">
                            <strong>{isBn ? 'সুদের হার/মেয়াদ:' : 'Rate/Duration:'}</strong> {entityInfo?.annual_interest_rate ?? 'N/A'}%
                            {entityInfo?.lender_type === 'bank' && entityInfo?.loan_duration_value && (
                                <>  || {entityInfo.loan_duration_value} {entityInfo.loan_duration_unit}</>
                            )}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]">
                            <strong>{isBn ? 'শুরু/শেষ তারিখ:' : 'Start/End Date:'}</strong> {formatDate(entityInfo?.start_date)}
                            {entityInfo?.end_date && ` || ${formatDate(entityInfo.end_date)}`}
                        </div>
                        {entityInfo?.note && (
                            <div className="text-sm text-[var(--text-secondary)]"><strong>{isBn ? 'নোট:' : 'Note:'}</strong> {entityInfo.note}</div>
                        )}
                    </>
                );

            default:
                return <div className="text-[var(--text-muted)]">{isBn ? 'কোনো তথ্য নির্বাচন করা হয়নি' : 'No entity selected'}</div>;
        }
    };

    return (
        <div className="neu-well rounded-2xl p-4 flex flex-col sm:flex-row sm:justify-between sm:items-end gap-3 mb-6">
            <div className="space-y-1 w-full sm:max-w-[60%]">
                {renderLeftContent()}
            </div>

            <div className="text-left sm:text-right text-xs space-y-1 text-[var(--text-secondary)]">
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