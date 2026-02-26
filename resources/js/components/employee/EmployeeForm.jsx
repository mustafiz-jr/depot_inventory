import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, XCircle } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import Input from '../form/Input';

const EmployeeForm = ({ initialData }) => {
    const navigate = useNavigate();
    const { id } = useParams();
    const [depots, setDepots] = useState([]);
    const [loading, setLoading] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        designation: '',
        phone: '',
        email: '',
        address: '',
        joining_date: '',
        salary: '',
        status: 'active',
        depot_id: ''
    });

    const userDepotId = localStorage.getItem('depot_id');
    const userRole = localStorage.getItem('user_role');

    useEffect(() => {
        if (userRole === 'super-admin') {
            axios.get('/api/depots')
                .then(res => setDepots(res.data))
                .catch(err => console.error("Depot fetch error:", err));
        }

        if (id) {
            fetchEmployeeData(id);
        } else if (initialData) {
            setFormData({
                ...initialData,
                depot_id: initialData.depot_id ? initialData.depot_id.toString() : ''
            });
        }
    }, [id, initialData, userRole]);

    const fetchEmployeeData = async (empId) => {
        try {
            const res = await axios.get(`/api/employee-show/${empId}`);
            if (res.data) {
                setFormData({
                    ...res.data,
                    depot_id: res.data.depot_id ? res.data.depot_id.toString() : ''
                });
            }
        } catch (err) {
            Swal.fire({ title: 'Error', text: 'Failed to load data', icon: 'error', customClass: { popup: 'swal-card' } });
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleDirectSubmit = async (e) => {
        e.preventDefault();
        Swal.fire({
            title: 'Are you sure?',
            text: id ? "Update this record?" : "Save this new employee?",
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: id ? 'Yes, Update' : 'Yes, Save',
            customClass: {
                popup: 'swal-card',
                title: 'swal-title',
                confirmButton: 'btn btn-primary',
                cancelButton: 'btn btn-edit'
            }
        }).then((result) => {
            if (result.isConfirmed) submitData();
        });
    };

    const submitData = async () => {
        setLoading(true);
        let finalData = { ...formData };
        if (userRole !== 'super-admin') finalData.depot_id = userDepotId;

        try {
            const response = id
                ? await axios.put(`/api/employee-update/${id}`, finalData)
                : await axios.post('/api/employee-store', finalData);

            if (response.status === 200 || response.status === 201) {
                Swal.fire({
                    title: 'Success!',
                    text: id ? 'Record updated.' : 'Employee added.',
                    icon: 'success',
                    timer: 1500,
                    showConfirmButton: false,
                    customClass: { popup: 'swal-card' }
                });
                setTimeout(() => navigate('/employee-list'), 1500);
            }
        } catch (error) {
            const errorMsg = error.response?.data?.message || "Something went wrong!";
            Swal.fire({ title: 'Error', text: errorMsg, icon: 'error', customClass: { popup: 'swal-card' } });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-[var(--bg-main)] min-h-screen p-6">
            <div className="mx-auto space-y-6">

                {/* BREADCRUMB / BACK */}
                <div className="flex justify-between items-center">
                    <button
                        onClick={() => navigate('/employee-list')}
                        className="flex items-center gap-2 text-[var(--primary)] hover:text-[var(--primary-dark)] transition-colors font-semibold text-sm"
                    >
                        <ArrowLeft size={18} /> Back to Registry
                    </button>
                </div>

                {/* FORM CARD */}
                <div className="">
                    <div className="border-b border-[var(--border)] pb-4 mb-6">
                        <h2 className="text-title">
                            {id ? 'Modify Personnel Record' : 'Staff Onboarding Protocol'}
                        </h2>
                        <p className="text-small">Please ensure all mandatory fields (*) are accurately filled.</p>
                    </div>

                    <form onSubmit={handleDirectSubmit} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                            {/* Depot Selection (Super Admin Only) */}
                            {userRole === 'super-admin' && (
                                <div className="form-group">
                                    <label className="form-label">Assigned Depot *</label>
                                    <select
                                        name="depot_id"
                                        value={formData.depot_id}
                                        onChange={handleChange}
                                        required
                                        className="form-control"
                                    >
                                        <option value="">Select Depot</option>
                                        {depots.map(depot => (
                                            <option key={depot.id} value={depot.id.toString()}>{depot.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className={userRole !== 'super-admin' ? 'md:col-span-2' : ''}>
                                <Input label="Full Name *" name="name" value={formData.name} onChange={handleChange} required className="form-control" />
                            </div>

                            <div className="form-group">
                                <Input label="Designation *" name="designation" value={formData.designation} onChange={handleChange} required />
                            </div>

                            <div className="form-group">
                                <Input label="Contact Number" name="phone" value={formData.phone} onChange={handleChange} />
                            </div>

                            <div className="form-group">
                                <Input label="Email Address" name="email" type="email" value={formData.email} onChange={handleChange} />
                            </div>

                            <div className="form-group">
                                <Input label="Basic Salary (BDT) *" name="salary" type="number" value={formData.salary} onChange={handleChange} required />
                            </div>

                            <div className="form-group">
                                <Input label="Joining Date *" name="joining_date" type="date" value={formData.joining_date} onChange={handleChange} required />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Status</label>
                                <select name="status" value={formData.status} onChange={handleChange} className="form-control">
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive</option>
                                </select>
                            </div>

                            <div className="md:col-span-2 form-group">
                                <label className="form-label">Residential Address</label>
                                <textarea
                                    name="address"
                                    rows="3"
                                    value={formData.address}
                                    onChange={handleChange}
                                    className="form-control resize-none"
                                    placeholder="Enter full address..."
                                ></textarea>
                            </div>
                        </div>

                        {/* ACTION BUTTONS */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-[var(--border)]">
                            <button
                                type="button"
                                onClick={() => navigate('/employee-list')}
                                className="btn btn-edit flex-1 flex items-center justify-center gap-2 py-3"
                            >
                                <XCircle size={18} /> CANCEL
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className={`btn btn-primary flex-1 flex items-center justify-center gap-2 py-3 shadow-md ${loading ? 'opacity-50' : ''}`}
                            >
                                <Save size={18} /> {loading ? 'PROCESSING...' : (id ? 'UPDATE RECORD' : 'CONFIRM ONBOARDING')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default EmployeeForm;