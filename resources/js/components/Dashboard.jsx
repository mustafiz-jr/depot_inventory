import React from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import {
    TrendingDown, DollarSign, Calendar, Activity, ShieldCheck, ArrowRight, Layers
} from 'lucide-react';
const userName = localStorage.getItem("user_name");
const userRole = localStorage.getItem("user_role");
const userEmail = localStorage.getItem('user_email');
const userRoleId = localStorage.getItem('role_id');
const depotName = localStorage.getItem('depot_name');
const Dashboard = () => {
    const summaryData = [
        { name: 'Daily', income: 4000, expense: 2400 },
        { name: 'Monthly', income: 45000, expense: 32000 },
        { name: 'Annual', income: 540000, expense: 410000 },
    ];

    const stats = [
        { title: "Today's income", amount: "৳ 4,000", delta: "Daily update", color: "text-[#07508f]", bg: "bg-[#07508f]/5", icon: DollarSign },
        { title: "Today's expense", amount: "৳ 2,400", delta: "Operational", color: "text-[#1A2E40]", bg: "bg-[#1A2E40]/5", icon: TrendingDown },
        { title: "Monthly income", amount: "৳ 45,000", delta: "Month to date", color: "text-[#07508f]", bg: "bg-[#07508f]/5", icon: Calendar },
        { title: "Yearly projection", amount: "৳ 5,40,000", delta: "Annual forecast", color: "", bg: "bg-slate-100", icon: Activity },
    ];

    const tableData = {
        sales: [
            { id: 1, item: "Industrial server rack", qty: 1, amount: 45000 },
            { id: 2, item: "Peripheral interface", qty: 5, amount: 2500 },
        ],
        purchase: [
            { id: 1, item: "Hardware components", qty: 10, amount: 8000 },
        ],
        expense: [
            { id: 1, reason: "Electricity and utility", amount: 1200 },
            { id: 2, reason: "Office headquarters rent", amount: 15000 },
        ],
        income: [
            { id: 1, source: "Software service charge", amount: 500 },
            { id: 2, source: "Capital investment", amount: 10000 },
        ]
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen  text-slate-800">
            <nav className="bg-white border-b border-[#E9ECEF] px-4 md:px-4 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-3 md:gap-4 text-center md:text-left">
                    <div className="text-[#07508f]">
                        <Layers size={24} strokeWidth={2.5} className="w-5 h-5 md:w-6 md:h-6" />
                    </div>
                    <div>
                        <h1 className="text-sm sm:text-base md:text-lg  tracking-tight text-slate-900 leading-tight">
                            Business management core
                        </h1>
                        <p className="text-sm sm:text-xs  font-medium">
                            Enterprise financial monitoring
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-4 md:gap-3 w-full md:w-auto justify-between md:justify-end">
                    <div className="text-left md:text-right">
                        <p className="text-sm sm:text-sm md:text-sm   tracking-wider ">
                            System status
                        </p>
                        <p className="text-sm sm:text-xs  text-[#07508f]">
                            Active and synced
                        </p>
                    </div>

                    <div className="bg-slate-50 border border-[#F2EBD5] px-3 md:px-4 py-1.5 md:py-2 rounded-sm">
                        <span className="text-sm sm:text-xs   whitespace-nowrap">
                            {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                    </div>
                </div>
            </nav>

            <main className="p-4 space-y-4 mx-auto">

                <section className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4 lg:gap-3">
                    {stats.map((stat, i) => (
                        <div key={i} className="p-4 md:p-3 bg-white border border-[#E9ECEF] rounded-sm hover:border-[#07508f]/30 transition-all shadow-sm group">
                            <div className="flex justify-between items-start mb-3 md:mb-4">
                                <div className={`p-1.5 md:p-2 rounded-sm ${stat.bg} ${stat.color} transition-transform group-hover:scale-110`}>
                                    <stat.icon size={18} className="md:w-5 md:h-5" />
                                </div>
                                <span className="text-sm md:text-sm font-black   tracking-[0.2em]">Live</span>
                            </div>

                            <p className=" text-xs md:text-sm   tracking-wide mb-1">
                                {stat.title}
                            </p>

                            <h2 className="text-xl sm:text-2xl md:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight leading-none">
                                {stat.amount}
                            </h2>

                            <p className="text-sm md:text-sm   mt-2 flex items-center gap-1">
                                {stat.delta}
                            </p>
                        </div>
                    ))}
                </section>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-3 lg:gap-4">
                    <section className="col-span-1 xl:col-span-3 bg-white border border-[#E9ECEF] p-4 sm:p-3 md:p-4 rounded-sm shadow-sm transition-all">

                        <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-6 md:mb-10">
                            <div>
                                <h3 className="text-sm sm:text-base md:text-lg font-black text-slate-900  tracking-tight">
                                    Financial performance variance
                                </h3>
                                <p className="text-sm sm:text-xs md:text-sm  mt-1 font-medium">
                                    Comparison of total revenue against operational expenses
                                </p>
                            </div>

                            <div className="flex gap-4 self-end md:self-start">
                                <div className="flex items-center gap-2 text-sm md:text-xs    tracking-wider">
                                    <div className="w-2.5 h-2.5 bg-[#07508f] rounded-full"></div> Revenue
                                </div>
                                <div className="flex items-center gap-2 text-sm md:text-xs    tracking-wider">
                                    <div className="w-2.5 h-2.5 bg-[#1A2E40] rounded-full"></div> Expense
                                </div>
                            </div>
                        </div>

                        <div className="h-[250px] sm:h-[300px] md:h-[350px] lg:h-[400px] w-full overflow-hidden">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={summaryData}
                                    barGap={window.innerWidth < 640 ? 4 : 8}
                                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F3F5" />
                                    <XAxis
                                        dataKey="name"
                                        axisLine={{ stroke: '#E9ECEF' }}
                                        tickLine={false}
                                        tick={{ fill: '#64748B', fontSize: window.innerWidth < 640 ? 10 : 12, fontWeight: 700 }}
                                        dy={10}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#94A3B8', fontSize: window.innerWidth < 640 ? 10 : 12 }}
                                    />
                                    <Tooltip
                                        cursor={{ fill: '#F8F9FA' }}
                                        contentStyle={{
                                            border: '1px solid #E9ECEF',
                                            borderRadius: '2px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            textTransform: ''
                                        }}
                                    />
                                    <Bar
                                        dataKey="income"
                                        fill="#07508f"
                                        radius={[2, 2, 0, 0]}
                                        name="Income"
                                        barSize={window.innerWidth < 640 ? 20 : 40}
                                    />
                                    <Bar
                                        dataKey="expense"
                                        fill="#1A2E40"
                                        radius={[2, 2, 0, 0]}
                                        name="Expense"
                                        barSize={window.innerWidth < 640 ? 20 : 40}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </section>
                </div>

                {/* Data Ledgers */}
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-3 lg:gap-4 pb-12">
                    <TableCard
                        title="Sales revenue ledger"
                        data={tableData.sales}
                        type="sales"
                        color="teal"
                    />
                    <TableCard
                        title="Asset procurement ledger"
                        data={tableData.purchase}
                        type="purchase"
                        color="teal"
                    />
                    <TableCard
                        title="Operational expense ledger"
                        data={tableData.expense}
                        type="expense"
                        color="maroon"
                    />
                    <TableCard
                        title="Secondary income ledger"
                        data={tableData.income}
                        type="income"
                        color="teal"
                    />
                </section>
            </main>
        </div>
    );
};

const TableCard = ({ title, data, type, color }) => {
    const isMaroon = color === 'maroon';

    return (
        <div className="bg-white border border-[#E9ECEF] rounded-sm overflow-hidden shadow-sm transition-all h-full flex flex-col">
            <div className={`px-4 sm:px-5 md:p-2 md:py-4 border-b border-[#E9ECEF] flex justify-between items-center bg-[#FBFBFB]/50`}>
                <h4 className={`font-black text-sm sm:text-sm lg:text-xs xl:text-sm  tracking-[0.15em] md:tracking-widest ${isMaroon ? 'text-[#1A2E40]' : 'text-[#07508f]'} truncate pr-2`}>
                    {title}
                </h4>
                <div className={`shrink-0 w-1.5 h-1.5 md:w-2 md:h-2 rounded-full animate-pulse ${isMaroon ? 'bg-[#1A2E40]' : 'bg-[#07508f]'}`}></div>
            </div>

            <div className="overflow-x-auto scrollbar-hide flex-grow">
                <table className="w-full text-left border-collapse min-w-[280px]">
                    <thead className="bg-[#FBFBFB] border-b border-[#E9ECEF] ">
                        <tr>
                            <th className="px-4 sm:px-5 md:p-2 text-sm md:text-sm lg:text-xs font-black  tracking-widest">
                                Description
                            </th>

                            {(type === 'sales' || type === 'purchase') && (
                                <th className="px-3 md:px-4 py-3 text-sm md:text-sm lg:text-xs font-black  tracking-widest text-center">
                                    Qty
                                </th>
                            )}

                            <th className="px-4 sm:px-5 md:p-2 text-sm md:text-sm lg:text-xs font-black  tracking-widest text-right">
                                Amount
                            </th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-50">
                        {data.map((row) => (
                            <tr key={row.id} className="hover:bg-slate-50/50 transition-colors group">
                                <td className="px-4 sm:px-5 md:p-2 md:py-4">
                                    <div className="text-sm sm:text-sm md:text-xs lg:text-md    leading-snug group-hover:text-black">
                                        {row.item || row.reason || row.source}
                                    </div>
                                    <div className="text-sm md:text-sm   mt-0.5 tracking-tighter md:tracking-normal ">
                                        ID: #{row.id.toString().padStart(3, '0')}
                                    </div>
                                </td>

                                {(type === 'sales' || type === 'purchase') && (
                                    <td className="px-3 md:px-4 py-3 md:py-4  text-center text-sm sm:text-sm md:text-xs font-black tabular-nums">
                                        {row.qty}
                                    </td>
                                )}

                                <td className="px-4 sm:px-5 md:p-2 md:py-4 text-right">
                                    <span className="text-sm sm:text-xs md:text-sm lg:text-base font-black text-slate-900 tracking-tighter tabular-nums leading-none">
                                        ৳{row.amount.toLocaleString()}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default Dashboard;