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
            console.error("Error fetching employee:", err);
            Swal.fire('Error', 'Failed to load employee data', 'error');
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
            text: id ? "Do you want to update this record?" : "Do you want to save this new employee?",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: id ? 'Yes, Update it!' : 'Yes, Save it!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                submitData();
            }
        });
    };

    const submitData = async () => {
        setLoading(true);
        let finalData = { ...formData };
        if (userRole !== 'super-admin') {
            finalData.depot_id = userDepotId;
        }

        try {
            let response;
            if (id) {
                response = await axios.put(`/api/employee-update/${id}`, finalData);
            } else {
                response = await axios.post('/api/employee-store', finalData);
            }

            if (response.status === 200 || response.status === 201) {
                Swal.fire({
                    title: 'Success!',
                    text: id ? 'Employee record updated.' : 'Employee added successfully.',
                    icon: 'success',
                    timer: 1500,
                    showConfirmButton: false
                });

                setTimeout(() => {
                    navigate('/employee-list');
                }, 1500);
            }
        } catch (error) {
            console.error("Submission error:", error.response?.data);
            const errorMsg = error.response?.data?.errors
                ? Object.values(error.response.data.errors).flat().join(", ")
                : (error.response?.data?.message || "Something went wrong!");
            Swal.fire('Error', errorMsg, 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4 text-slate-800">
            <div className="mx-auto space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                        onClick={() => navigate('/employee-portal')}
                        type="button"
                        className="text-sm text-[#07508f] font-bold mb-6 flex items-center gap-1 hover:underline"
                    >
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Back to Employee List
                    </button>
                    <h2 className="text-2xl text-slate-900 font-bold">
                        {id ? 'Modify Personnel Record' : 'Staff Onboarding Protocol'}
                    </h2>
                </div>

                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <form onSubmit={handleDirectSubmit} className="p-8 lg:p-10 space-y-10">
                        <section className="space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-3">
                                {userRole === 'super-admin' && (
                                    <div className="flex flex-col gap-1">
                                        <label className="block text-sm font-black text-slate-500 mb-2">Assigned Depot *</label>
                                        <select
                                            name="depot_id"
                                            value={formData.depot_id}
                                            onChange={handleChange}
                                            required
                                            className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] text-sm appearance-none cursor-pointer"
                                        >
                                            <option value="">Select Depot</option>
                                            {depots.map(depot => (
                                                <option key={depot.id} value={depot.id.toString()}>{depot.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div className={userRole !== 'super-admin' ? 'md:col-span-2' : ''}>
                                    <Input label="Full Name *" name="name" value={formData.name} onChange={handleChange} required />
                                </div>
                                <Input label="Designation *" name="designation" value={formData.designation} onChange={handleChange} required />
                                <Input label="Contact Number" name="phone" value={formData.phone} onChange={handleChange} />
                                <Input label="Email Address" name="email" type="email" value={formData.email} onChange={handleChange} />
                                <Input label="Basic Salary (BDT) *" name="salary" type="number" value={formData.salary} onChange={handleChange} required />
                                <Input label="Joining Date *" name="joining_date" type="date" value={formData.joining_date} onChange={handleChange} required />

                                <div className="flex flex-col gap-1">
                                    <label className="block text-sm font-black text-slate-500 mb-2">Status</label>
                                    <select name="status" value={formData.status} onChange={handleChange} className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm text-sm">
                                        <option value="active">Active</option>
                                        <option value="inactive">Inactive</option>
                                    </select>
                                </div>

                                <div className="md:col-span-2 flex flex-col gap-1">
                                    <label className="block text-sm font-black text-slate-500 mb-2">Address</label>
                                    <textarea name="address" rows="3" value={formData.address} onChange={handleChange} className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm text-sm resize-none"></textarea>
                                </div>
                            </div>
                        </section>

                        <div className="flex flex-col sm:flex-row gap-4 pt-10 border-t">
                            <button
                                type="button"
                                onClick={() => navigate('/employee-portal')}
                                className="flex-1 flex items-center justify-center gap-2 p-3 border border-red-200 text-red-600 rounded-sm hover:bg-red-600 hover:text-white transition-all font-black text-sm tracking-[0.2em]"
                            >
                                <XCircle size={16} /> Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className={`flex-1 flex items-center justify-center gap-2 p-3 ${loading ? 'bg-gray-400' : 'bg-[#07508f] hover:bg-[#015c7d]'} text-white rounded-sm transition-all font-black text-sm tracking-[0.2em] shadow-md`}
                            >
                                <Save size={16} /> {loading ? 'Processing...' : (id ? 'Update Record' : 'Confirm Job')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default EmployeeForm;