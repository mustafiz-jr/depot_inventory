import React, { useRef, useState } from 'react';
import axios from 'axios';
import { FaFileExport, FaFileImport } from 'react-icons/fa';
import { ThreeDots } from 'react-loader-spinner';
import SweetAlert from './form/SweetAlert';

const ListImportExport = ({ listType, onImportSuccess, className = '' }) => {
    const fileInputRef = useRef(null);
    const [isExporting, setIsExporting] = useState(false);
    const [isImporting, setIsImporting] = useState(false);

    const handleExport = async () => {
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

            SweetAlert.success('Success!', 'Excel file downloaded successfully.', 'success');
        } catch (error) {
            SweetAlert.error('Error!', 'An error occurred while exporting.', 'error');
        } finally {
            setIsExporting(false);
        }
    };

    const handleFileChange = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const confirm = await SweetAlert.confirm({
            title: 'Are you sure?',
            text: `Importing "${file.name}" will merge/update the existing data.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Import',
        });

        if (!confirm.isConfirmed) {
            event.target.value = '';
            return;
        }

        setIsImporting(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await axios.post(`/api/import/${listType}`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            SweetAlert.success('Complete!', response.data.message || 'Successfully imported.', 'success');
            if (onImportSuccess) onImportSuccess();

        } catch (error) {
            const message = error.response?.data?.message || error.response?.data?.errors?.file?.[0] || 'Import failed!';
            SweetAlert.error('Failed!', message, 'error');
        } finally {
            setIsImporting(false);
            event.target.value = '';
        }
    };

    const triggerFileInput = () => fileInputRef.current.click();

    return (
        <div className={`flex items-center gap-2 ${className}`}>
            <button
                onClick={handleExport}
                disabled={isExporting || isImporting}
                className="btn btn-primary flex items-center gap-2 disabled:opacity-50"
            >
                {isExporting ? <ThreeDots height="20" width="30" color="#fff" /> : <FaFileExport />}
                Export
            </button>
            <button
                onClick={triggerFileInput}
                disabled={isImporting || isExporting}
                className="btn btn-primary flex items-center gap-2 disabled:opacity-50"
            >
                {isImporting ? <ThreeDots height="20" width="30" color="#fff" /> : <FaFileImport />}
                Import
            </button>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".xlsx,.xls"
                className="hidden"
            />
        </div>
    );
};

export default ListImportExport;