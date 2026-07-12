import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Save, Building2, User, Phone, MapPin, AtSign } from 'lucide-react';
import SweetAlert from '../form/SweetAlert';
import Input from '../form/Input';

const DepotSettings = () => {
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        username: '',
        owner_name: '',
        phone: '',
        address: '',
    });

    useEffect(() => {
        fetchDepotProfile();
    }, []);

    const fetchDepotProfile = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/depot/profile');
            console.log('Depot Profile Response:', response); 

            let depotData = response.data;
            if (response.data && response.data.data) {
                depotData = response.data.data;
            }

            setFormData({
                name: depotData.name || '',
                username: depotData.username || '',
                owner_name: depotData.owner_name || '',
                phone: depotData.phone || '',
                address: depotData.address || '',
            });
        } catch (error) {
            console.error('Error fetching depot profile:', error); 
            const message = error.response?.data?.message || 'Failed to load depot information.';
            SweetAlert.error('Error', message);
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === 'name') {
            const generatedUsername = value
                .toLowerCase()
                .replace(/\s+/g, '_')
                .replace(/[^a-z0-9_]/g, '');
            setFormData({
                ...formData,
                name: value,
                username: generatedUsername
            });
        } else {
            setFormData({ ...formData, [name]: value });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const result = await SweetAlert.confirm(
            'Update Depot Info',
            'Are you sure you want to update your depot information?'
        );

        if (!result.isConfirmed) return;

        const password = await SweetAlert.passwordPrompt(
            'Verify Password',
            'Please enter your account password to confirm the update.'
        );

        if (password === undefined) return;

        try {
            const verifyResponse = await axios.post('/api/checkPass', { password });
            if (!verifyResponse.data.success) {
                SweetAlert.toast(verifyResponse.data.message || 'Password mismatched!', 'error');
                return;
            }
        } catch (error) {
            const msg = error.response?.data?.message || 'An error occurred. Please try again.';
            SweetAlert.toast(msg, 'error');
            return;
        }

        setLoading(true);
        try {
            const response = await axios.put('/api/depot/profile/update', formData);
            SweetAlert.toast(response.data.message, 'success');
            await fetchDepotProfile(); // refresh data
        } catch (error) {
            const message = error.response?.data?.message || 'Update failed. Please try again.';
            SweetAlert.error('Error', message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="ui-card p-4 rounded border border-[var(--border)] mb-6">
            <h2 className="text-subtitle flex items-center gap-2 mb-4">
                <Building2 size={18} className="text-[var(--primary)]" />
                Depot Settings
            </h2>
            <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                        label="Depot Name"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        required
                        icon={Building2}
                    />
                    <Input
                        label="Username"
                        name="username"
                        value={formData.username}
                        onChange={handleChange}
                        icon={AtSign}
                    />
                    <Input
                        label="Owner Name"
                        name="owner_name"
                        value={formData.owner_name}
                        onChange={handleChange}
                        icon={User}
                    />
                    <Input
                        label="Phone Number"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        icon={Phone}
                    />
                    <div className="md:col-span-2">
                        <label className="text-label flex items-center gap-1 mb-1">
                            <MapPin size={14} /> Address
                        </label>
                        <textarea
                            name="address"
                            rows="3"
                            value={formData.address}
                            onChange={handleChange}
                            className="form-control resize-none w-full border border-[var(--border)] rounded px-3 py-2"
                            placeholder="Complete address"
                        />
                    </div>
                </div>
                <div className="mt-6 flex justify-end">
                    <button
                        type="submit"
                        disabled={loading}
                        className="btn btn-primary flex items-center gap-2"
                    >
                        <Save size={18} />
                        {loading ? 'Updating...' : 'Update Depot Info'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default DepotSettings;