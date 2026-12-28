import React, { useRef, useState, useEffect } from 'react';
import axios from 'axios';
import { FaFileExport, FaFileImport } from 'react-icons/fa';
import { ThreeDots } from 'react-loader-spinner';
import SweetAlert from './form/SweetAlert';
import { useLanguage } from '../context/LanguageContext';
import { usePermissions } from './permission/PermissionContext';

const ListImportExport = ({ listType, onImportSuccess, className = '' }) => {
    const { t } = useLanguage();
    const { hasPermission } = usePermissions();
    const canExport = hasPermission('data.export');
    const canImport = hasPermission('data.import');
    const fileInputRef = useRef(null);
    const [isExporting, setIsExporting] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [depotOptions, setDepotOptions] = useState([]);
    const [loadingDepots, setLoadingDepots] = useState(false);

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const roleId = localStorage.getItem('role_id');
    const userDepotId = localStorage.getItem('depot_id');

    const isSuperAdmin = roleId === '1' || userRole === 'super-admin';
    const isAdmin = roleId === '2' || userRole === 'admin';
    const isAllowed = isSuperAdmin || isAdmin;

    useEffect(() => {
        if (isSuperAdmin) {
            fetchDepots();
        }
    }, [isSuperAdmin]);

    const fetchDepots = async () => {
        setLoadingDepots(true);
        try {
            const response = await axios.get('/api/depot-list');
            const options = (response.data || []).map(d => ({
                value: d.id,
                label: d.name,
            }));
            setDepotOptions(options);
        } catch (error) {
            console.error('Failed to fetch depots:', error);
        } finally {
            setLoadingDepots(false);
        }
    };

    const verifyPassword = async () => {
        const password = await SweetAlert.passwordPrompt(
            'Verify Password',
            'Please enter your account password to proceed.'
        );
        if (password === undefined) return false;

        try {
            const response = await axios.post('/api/checkPass', { password });
            if (response.data.success) {
                return true;
            } else {
                SweetAlert.toast(response.data.message || 'Password mismatched!', 'error');
                return false;
            }
        } catch (error) {
            const msg = error.response?.data?.message || 'An error occurred.';
            SweetAlert.toast(msg, 'error');
            return false;
        }
    };

    const handleExport = async () => {
        if (!isAllowed) {
            SweetAlert.error('Access Denied', 'You do not have permission to export data.');
            return;
        }

        const verified = await verifyPassword();
        if (!verified) return;

        setIsExporting(true);
        try {
            const response = await axios.get(`/api/export/${listType}`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;

            let filename = `${listType}_backup.xlsx`;
            const contentDisposition = response.headers['content-disposition'];
            if (contentDisposition) {
                const match = contentDisposition.match(/filename="(.+)"/);
                if (match) filename = match[1];
            }

            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);

            SweetAlert.toast('Excel file downloaded successfully.', 'success');
        } catch (error) {
            const msg = error.response?.data?.message || 'Export failed.';
            SweetAlert.error('Export Failed', msg);
        } finally {
            setIsExporting(false);
        }
    };

    const handleImportClick = async () => {
        if (!isAllowed) {
            SweetAlert.error('Access Denied', 'You do not have permission to import data.');
            return;
        }

        if (isSuperAdmin) {
            const { value: formValues } = await SweetAlert.fire({
                title: 'Import Data',
                html: `
                    <div class="text-left">
                        <p style="font-size:13px; color:var(--text-secondary); margin-bottom:10px;">Select the depot you want to import data for and enter your password.</p>
                        <div class="mb-3">
                            <label class="form-label">Select Depot</label>
                            <select id="depot-select" class="form-control">
                                <option value="">-- Select Depot --</option>
                                ${depotOptions.map(opt => `<option value="${opt.value}">${opt.label}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="form-label">Password</label>
                            <input type="password" id="password-input" class="form-control" placeholder="Enter your password" />
                        </div>
                    </div>
                `,
                showCancelButton: true,
                confirmButtonText: 'Import',
                cancelButtonText: 'Cancel',
                preConfirm: () => {
                    const depotId = document.getElementById('depot-select').value;
                    const password = document.getElementById('password-input').value;
                    if (!depotId) {
                        SweetAlert.toast('Please select a depot.', 'error');
                        return false;
                    }
                    if (!password) {
                        SweetAlert.toast('Please enter your password.', 'error');
                        return false;
                    }
                    return { depotId, password };
                }
            });

            if (!formValues) return;

            const { depotId, password } = formValues;

            try {
                const verifyResponse = await axios.post('/api/checkPass', { password });
                if (!verifyResponse.data.success) {
                    SweetAlert.toast(verifyResponse.data.message || 'Password mismatched!', 'error');
                    return;
                }
            } catch (error) {
                const msg = error.response?.data?.message || 'An error occurred.';
                SweetAlert.toast(msg, 'error');
                return;
            }

            window.__importDepotId = depotId;
            fileInputRef.current.click();
            return;
        }

        if (isAdmin) {
            const password = await SweetAlert.passwordPrompt(
                'Verify Password',
                'Please enter your password to import data for your depot.'
            );
            if (password === undefined) return;

            try {
                const verifyResponse = await axios.post('/api/checkPass', { password });
                if (!verifyResponse.data.success) {
                    SweetAlert.toast(verifyResponse.data.message || 'Password mismatched!', 'error');
                    return;
                }
            } catch (error) {
                const msg = error.response?.data?.message || 'An error occurred.';
                SweetAlert.toast(msg, 'error');
                return;
            }

            window.__importDepotId = userDepotId;
            fileInputRef.current.click();
        }
    };

    const handleFileChange = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const depotId = window.__importDepotId;
        if (!depotId) {
            SweetAlert.error('Error', 'Depot not selected. Please try again.');
            event.target.value = '';
            return;
        }

        const confirm = await SweetAlert.confirm(
            'Are you sure?',
            `Importing "${file.name}" will merge/update the existing data for this depot.`
        );

        if (!confirm.isConfirmed) {
            event.target.value = '';
            return;
        }

        setIsImporting(true);
        const formData = new FormData();
        formData.append('file', file);
        formData.append('depot_id', depotId);

        try {
            const response = await axios.post(`/api/import/${listType}`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            SweetAlert.toast(response.data.message || 'Successfully imported.', 'success');
            if (onImportSuccess) onImportSuccess();

        } catch (error) {
            const message = error.response?.data?.message || error.response?.data?.errors?.file?.[0] || 'Import failed!';
            SweetAlert.error('Failed!', message);
        } finally {
            setIsImporting(false);
            event.target.value = '';
            delete window.__importDepotId;
        }
    };

    if (!canExport && !canImport) {
        return null;
    }

    if (!isAllowed) {
        return (
            <div className={`flex items-center gap-1.5 ${className}`}>
                <button
                    disabled
                    className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)] text-xs font-semibold inline-flex items-center gap-1.5 opacity-50 cursor-not-allowed"
                >
                    <FaFileExport size={12} /> {t('export_btn', 'Export')}
                </button>
                <button
                    disabled
                    className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)] text-xs font-semibold inline-flex items-center gap-1.5 opacity-50 cursor-not-allowed"
                >
                    <FaFileImport size={12} /> {t('import_btn', 'Import')}
                </button>
            </div>
        );
    }

    return (
        <div className={`flex items-center gap-1.5 ${className}`}>
            {canExport && (
            <button
                type="button"
                onClick={handleExport}
                disabled={isExporting || isImporting}
                className="h-8 px-3 rounded border text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 transition cursor-pointer shadow-none"
                style={{
                    backgroundColor: 'var(--success-bg)',
                    borderColor: 'var(--success-border)',
                    color: 'var(--success)',
                }}
                onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--success)';
                    e.currentTarget.style.color = '#ffffff';
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--success-bg)';
                    e.currentTarget.style.color = 'var(--success)';
                }}
            >
                {isExporting ? <ThreeDots height="14" width="24" color="currentColor" /> : <FaFileExport size={12} />}
                {t('export_btn', 'Export')}
            </button>
            )}
            {canImport && (
            <>
            <button
                type="button"
                onClick={handleImportClick}
                disabled={isImporting || isExporting || (isSuperAdmin && loadingDepots)}
                className="h-8 px-3 rounded border text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 transition cursor-pointer shadow-none"
                style={{
                    backgroundColor: 'var(--info-bg)',
                    borderColor: 'var(--info-border)',
                    color: 'var(--info)',
                }}
                onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--info)';
                    e.currentTarget.style.color = '#ffffff';
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--info-bg)';
                    e.currentTarget.style.color = 'var(--info)';
                }}
            >
                {isImporting ? <ThreeDots height="14" width="24" color="currentColor" /> : <FaFileImport size={12} />}
                {t('import_btn', 'Import')}
            </button>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".xlsx,.xls"
                className="hidden"
            />
            </>
            )}
        </div>
    );
};

export default ListImportExport;