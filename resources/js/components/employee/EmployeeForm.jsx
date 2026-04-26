import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, XCircle } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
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
            axios.get('/api/depot-list')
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

        if (userRole === 'super-admin' && !formData.depot_id) {
            SweetAlert.error('Warning!', 'Please select an assigned depot.');
            return;
        }


        const result = await SweetAlert.confirm(
            id ? 'Update Record?' : 'Save Employee?',
            "Ensure all personnel details are accurate."
        );

        if (result.isConfirmed) {
            submitData();
        }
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

                SweetAlert.success('Success!', id ? 'Record updated.' : 'Employee added.');
                setTimeout(() => navigate('/employee-list'), 1500);
            }
        } catch (error) {
            const errorMsg = error.response?.data?.message || "Something went wrong!";
            SweetAlert.error('Error!', errorMsg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            <div className="space-y-2">

                <div className="flex justify-between items-center mb-4">
                    <button
                        type="button"
                        onClick={() => navigate('/employee-portal')}
                        className="back-btn"
                    >
                        <ArrowLeft size={18} /> Back to Employees
                    </button>
                    <h2 className="page-title">
                        {id ? 'Update Employee Profile' : 'Register New Employee'}
                    </h2>
                </div>

                <div className='space-y-2'>

                    <form onSubmit={handleDirectSubmit} className="space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">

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

                            <Input label="Designation *" name="designation" value={formData.designation} onChange={handleChange} required />
                            <Input label="Contact Number" name="phone" value={formData.phone} onChange={handleChange} />
                            <Input label="Email Address" name="email" type="email" value={formData.email} onChange={handleChange} />
                            <Input label="Basic Salary (BDT) *" name="salary" type="number" value={formData.salary} onChange={handleChange} required />
                            <Input label="Joining Date *" name="joining_date" type="date" value={formData.joining_date} onChange={handleChange} required />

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
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => navigate('/employee-list')}
                                className="btn btn-delete border-red-500 border"

                            >
                                Discard
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary flex-1 flex items-center justify-center gap-2 py-3"
                            >
                                <Save size={18} /> {loading ? 'PROCESSING...' : (id ? 'Update Employee Record' : 'Save Employee')}
                            </button>
                        </div>
                    </form>
                </div>

            </div>
        </div>
    );
};

export default EmployeeForm;