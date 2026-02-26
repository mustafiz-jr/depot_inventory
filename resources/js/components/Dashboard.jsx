import React from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import {
    TrendingDown, DollarSign, Calendar, Activity, Layers
} from 'lucide-react';
import Table from './table/Table';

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
        { title: "Today's income", amount: "4,000", delta: "Daily update", icon: DollarSign },
        { title: "Today's expense", amount: "2,400", delta: "Operational", icon: TrendingDown },
        { title: "Monthly income", amount: "45,000", delta: "Month End Date", icon: Calendar },
        { title: "Yearly projection", amount: "5,40,000", delta: "Annual forecast", icon: Activity },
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
        <div style={{ background: "var(--bg-main)", minHeight: "100vh" }}>

            {/* Header */}
            <nav className="page-header ui-card">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Layers size={22} color="var(--primary)" />
                    <div>
                        <h1 className="text-title">Business Management Core</h1>
                        <p className="text-muted">Enterprise financial monitoring</p>
                    </div>
                </div>

                <div style={{ textAlign: "right" }}>
                    <p className="text-small">System status</p>
                    <p className="text-subtitle">Active and synced</p>
                </div>
            </nav>

            <main style={{ padding: "1.5rem" }}>

                {/* Stats */}
                <section className="dashboard-grid">
                    {stats.map((stat, i) => (
                        <div key={i} className="widget-card">
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <stat.icon size={20} color="var(--primary)" />
                                <span className="text-small">Live</span>
                            </div>

                            <p className="text-subtitle" style={{ marginTop: "10px" }}>
                                {stat.title}
                            </p>

                            <h2 className="text-metric">
                                {stat.amount}
                            </h2>

                            <p className="text-muted">{stat.delta}</p>
                        </div>
                    ))}
                </section>

                {/* Chart Section */}
                <section className="chart-card" style={{ marginTop: "2rem" }}>
                    <h3 className="text-heading">Financial Performance Variance</h3>
                    <p className="text-muted" style={{ marginBottom: "1.5rem" }}>
                        Comparison of total revenue against operational expenses
                    </p>

                    <div style={{ height: "350px" }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={summaryData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="name" />
                                <YAxis />
                                <Tooltip />
                                <Bar dataKey="income" fill="var(--primary)" name="Income" />
                                <Bar dataKey="expense" fill="var(--primary-dark)" name="Expense" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </section>

                <section style={{ marginTop: "2rem", display: "grid", gap: "1.5rem" }}>

                    {/* SALES */}
                    <div className="ui-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem" }}>
                            Sales revenue ledger
                        </h4>

                        <Table
                            columns={[
                                {
                                    header: "Description",
                                    key: "item",
                                    render: (row) => (
                                        <>
                                            {row.item}
                                            <div className="text-small">
                                                ID: #{row.id.toString().padStart(3, "0")}
                                            </div>
                                        </>
                                    )
                                },
                                { header: "Qty", key: "qty" },
                                {
                                    header: "Amount",
                                    key: "amount",
                                    align: "right",
                                    render: (row) => row.amount.toLocaleString()
                                }
                            ]}
                            data={tableData.sales}
                            totalItems={tableData.sales.length}
                            itemsPerPage={5}
                            currentPage={1}
                            setCurrentPage={() => { }}
                        />
                    </div>

                    {/* PURCHASE */}
                    <div className="ui-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem" }}>
                            Asset procurement ledger
                        </h4>

                        <Table
                            columns={[
                                {
                                    header: "Description",
                                    key: "item",
                                    render: (row) => (
                                        <>
                                            {row.item}
                                            <div className="text-small">
                                                ID: #{row.id.toString().padStart(3, "0")}
                                            </div>
                                        </>
                                    )
                                },
                                { header: "Qty", key: "qty" },
                                {
                                    header: "Amount",
                                    key: "amount",
                                    align: "right",
                                    render: (row) => row.amount.toLocaleString()
                                }
                            ]}
                            data={tableData.purchase}
                            totalItems={tableData.purchase.length}
                            itemsPerPage={5}
                            currentPage={1}
                            setCurrentPage={() => { }}
                        />
                    </div>

                    {/* EXPENSE */}
                    <div className="ui-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem" }}>
                            Operational expense ledger
                        </h4>

                        <Table
                            columns={[
                                {
                                    header: "Description",
                                    key: "reason",
                                    render: (row) => (
                                        <>
                                            {row.reason}
                                            <div className="text-small">
                                                ID: #{row.id.toString().padStart(3, "0")}
                                            </div>
                                        </>
                                    )
                                },
                                {
                                    header: "Amount",
                                    key: "amount",
                                    align: "right",
                                    render: (row) => row.amount.toLocaleString()
                                }
                            ]}
                            data={tableData.expense}
                            totalItems={tableData.expense.length}
                            itemsPerPage={5}
                            currentPage={1}
                            setCurrentPage={() => { }}
                        />
                    </div>

                    {/* INCOME */}
                    <div className="ui-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem" }}>
                            Secondary income ledger
                        </h4>

                        <Table
                            columns={[
                                {
                                    header: "Description",
                                    key: "source",
                                    render: (row) => (
                                        <>
                                            {row.source}
                                            <div className="text-small">
                                                ID: #{row.id.toString().padStart(3, "0")}
                                            </div>
                                        </>
                                    )
                                },
                                {
                                    header: "Amount",
                                    key: "amount",
                                    align: "right",
                                    render: (row) => row.amount.toLocaleString()
                                }
                            ]}
                            data={tableData.income}
                            totalItems={tableData.income.length}
                            itemsPerPage={5}
                            currentPage={1}
                            setCurrentPage={() => { }}
                        />
                    </div>

                </section>

            </main>
        </div>
    );
};



export default Dashboard;