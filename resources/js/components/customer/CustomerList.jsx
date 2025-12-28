import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Plus, Search, Building2, Trash2 } from 'lucide-react';
import CustomerForm from "./CustomerForm";


const CustomerList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const userName = localStorage.getItem("user_name");
    const userRole = localStorage.getItem("user_role");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');
    const [customers, setCustomers] = useState([
        { id: 1, organization_name: "ABC Tech Ltd", owner_name: "Rahim Uddin", phone: "01711000001", email: "info@abctech.com", address: "Green Road, Dhaka" },
        { id: 2, organization_name: "Global Solutions", owner_name: "Anisur Rahman", phone: "01812345678", email: "anis@global.com", address: "Gulshan 2, Dhaka" },
        { id: 3, organization_name: "Nexus Industries", owner_name: "Sajid Hasan", phone: "01999888777", email: "nexus@corp.com", address: "Agrabad, Chattogram" },
        { id: 4, organization_name: "Creative Soft", owner_name: "Farhana Ahmed", phone: "01555444333", email: "hello@creative.soft", address: "Banani, Dhaka" },
        { id: 5, organization_name: "Blue Ocean Trading", owner_name: "Kamal Pasha", phone: "01333222111", email: "kamal@blueocean.com", address: "Narayanganj" },
        { id: 6, organization_name: "Delta Dynamics", owner_name: "Zubair Khan", phone: "01611223344", email: "contact@delta.io", address: "Uttara Sector 4, Dhaka" },
        { id: 7, organization_name: "Visionary Group", owner_name: "Nasrin Akter", phone: "01755667788", email: "nasrin@visionary.com", address: "Sylhet Sadar" },
        { id: 8, organization_name: "E-Com Express", owner_name: "Tanvir Islam", phone: "01822334455", email: "ops@ecom.com", address: "Mirpur 10, Dhaka" },
        { id: 9, organization_name: "Pioneer Logistics", owner_name: "Mehedi Hasan", phone: "01911445566", email: "mehedi@pioneer.log", address: "Khulna City" },
        { id: 10, organization_name: "Smart Systems BD", owner_name: "Ariful Hoque", phone: "01700998877", email: "ceo@smartbd.com", address: "Rajshahi Town" }
    ]);

    const handleEdit = (id) => {
        navigate(`/edit-customer/${id}`);
    };

    const handleDelete = (id) => {
        if (window.confirm("PROTOCOL ALERT: Confirm permanent deletion?")) {
            setCustomers(customers.filter(c => c.id !== id));
        }
    };

    return (
        <div className="space-y-3">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-3 shadow-sm">
                <div>
                    <h2 className="text-2xl font- text-slate-900 tracking-tight ">Customer Registry</h2>
                    <p className="text-sm mt-1 text-slate-500 ">Total Records: {customers.length}</p>
                </div>
                <button
                    onClick={() => navigate('/add-customer')}
                    className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#015c7d] text-white px-3 py-2.5 rounded-sm font-black text-sm tracking-widest transition-all"
                >
                    <Plus size={18} strokeWidth={3} /> Add New Customer
                </button>
            </div>

            {/* Search Bar */}
            <div className="bg-white p-1 flex items-center gap-3 shadow-sm border border-slate-100">
                <div className="p-3 text-[#07508f]">
                    <Search size={18} />
                </div>
                <input
                    type="text"
                    placeholder="SEARCH BY ORGANIZATION OR OWNER..."
                    className="w-full outline-none text-xs  bg-transparent tracking-wider"
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            {/* Table */}
            <div className="bg-white overflow-hidden shadow-sm border border-slate-100">
                <table className="w-full text-left">
                    <thead className="bg-[#F9FAFB] border-b border-slate-100">
                        <tr>
                            <th className="p-2 text-sm font-black tracking-widest text-slate-500 ">Entity & Stakeholder</th>
                            <th className="p-2 text-sm font-black tracking-widest text-slate-500 ">Contact</th>
                            <th className="p-2 text-sm font-black tracking-widest text-slate-500  text-right">Operations</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {customers
                            .filter(c =>
                                c.organization_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                c.owner_name.toLowerCase().includes(searchTerm.toLowerCase())
                            )
                            .map((customer) => (
                                <tr key={customer.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-2">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-slate-100 text-[#07508f]"><Building2 size={16} /></div>
                                            <div>
                                                <div className="font-black text-xs text-slate-800  tracking-tight">{customer.organization_name}</div>
                                                <div className="text-sm  text-slate-500 ">{customer.owner_name}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-2 text-sm  text-slate-600">
                                        <div>{customer.phone}</div>
                                        <div className="font-medium text-slate-400 lowercase">{customer.email}</div>
                                    </td>
                                    <td className="p-2 text-right">
                                        <div className="flex justify-end gap-3 items-center">
                                            <button
                                                onClick={() => handleEdit(customer.id)}
                                                className="text-[#07508f] hover:text-blue-800 text-sm font-black tracking-widest border border-[#07508f]/20 px-3 py-1 rounded-sm hover:bg-blue-50"
                                            >
                                                EDIT
                                            </button>
                                            <button
                                                onClick={() => handleDelete(customer.id)}
                                                className="text-red-400 hover:text-red-600 p-1.5 hover:bg-red-50 rounded-full"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default CustomerList;