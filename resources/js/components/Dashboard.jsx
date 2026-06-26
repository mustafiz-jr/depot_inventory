import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    LineChart, Line, PieChart, Pie, Cell
} from 'recharts';
import {
    TrendingDown, DollarSign, Calendar, Activity, Layers, Package, Bell, X,
    ShoppingBag, Users, Clock, RefreshCw, CreditCard
} from 'lucide-react';
import Table from './table/Table';

const Dashboard = () => {
    const [stats, setStats] = useState({
        today_income: 0, this_month_income: 0, this_year_income: 0,
        today_expense: 0, this_month_expense: 0, this_year_expense: 0,
        total_stock_value: 0,
    });
    const [chartData, setChartData] = useState([]);
    const [todayIncomeEntries, setTodayIncomeEntries] = useState([]);
    const [todayExpenseEntries, setTodayExpenseEntries] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);


    const [topProducts, setTopProducts] = useState([]);
    const [topCustomers, setTopCustomers] = useState([]);
    const [customerAging, setCustomerAging] = useState({ '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 });
    const [supplierAging, setSupplierAging] = useState({ '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 });
    const [inventoryTurnover, setInventoryTurnover] = useState({ turnover: 0, dio: 0 });
    const [salesVsPurchase, setSalesVsPurchase] = useState([]);
    const [paymentMethods, setPaymentMethods] = useState([]);
    const [forecast, setForecast] = useState([]);

    const [showNotifications, setShowNotifications] = useState(false);
    const intervalRef = useRef(null);
    const notificationRef = useRef(null);

    const [incomePage, setIncomePage] = useState(1);
    const [expensePage, setExpensePage] = useState(1);

    const [selectedDate, setSelectedDate] = useState(() => {
        const today = new Date();
        return today.toISOString().split('T')[0];
    });
    const dateInputRef = useRef(null);

    const fetchAllData = useCallback(async (showLoader = true) => {
        if (showLoader) setLoading(true);
        try {
            const res = await axios.get(`/api/dashboard?date=${selectedDate}`);
            const {
                stats: newStats,
                chartData: newChart,
                todayIncomeEntries: incomeEntries,
                todayExpenseEntries: expenseEntries,
                notifications: newNotifications,
                topProducts: tp,
                topCustomers: tc,
                customerAging: ca,
                supplierAging: sa,
                inventoryTurnover: it,
                salesVsPurchase: svp,
                paymentMethods: pm,
                forecast: fc,
            } = res.data;

            setStats(newStats);
            setChartData(newChart);
            setTodayIncomeEntries(incomeEntries);
            setTodayExpenseEntries(expenseEntries);
            setNotifications(newNotifications || []);
            setTopProducts(tp || []);
            setTopCustomers(tc || []);
            setCustomerAging(ca || {});
            setSupplierAging(sa || {});
            setInventoryTurnover(it || { turnover: 0, dio: 0 });
            setSalesVsPurchase(svp || []);
            setPaymentMethods(pm || []);
            setForecast(fc || []);

            setIncomePage(1);
            setExpensePage(1);
        } catch (err) {
            console.error('Dashboard fetch error:', err);
        } finally {
            if (showLoader) setLoading(false);
        }
    }, [selectedDate]);

    useEffect(() => {
        fetchAllData(true);
        intervalRef.current = setInterval(() => fetchAllData(false), 60000);
        return () => clearInterval(intervalRef.current);
    }, [fetchAllData]);


    useEffect(() => {
        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setShowNotifications(false);
            }
        };
        if (showNotifications) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showNotifications]);

    const formatCurrency = (amount) => Number(amount).toLocaleString('en-IN');

    const formatDisplayDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const handleDateChange = (e) => {
        setSelectedDate(e.target.value);
    };

    const openCalendar = () => {
        if (dateInputRef.current) {
            dateInputRef.current.showPicker();
        }
    };

    const dismissNotification = async (notificationId) => {
        try {
            await axios.post('/api/notifications/mark-read', { notification_id: notificationId });
            setNotifications(prev => prev.filter(n => n.id !== notificationId));
        } catch (err) {
            console.error('Failed to dismiss notification', err);
        }
    };

    const toggleNotifications = () => setShowNotifications(prev => !prev);
    const unreadCount = notifications.length;

    const statsWidgets = [
        { title: "Today's Income", amount: stats.today_income, delta: "Today", icon: DollarSign },
        { title: "This Month Income", amount: stats.this_month_income, delta: "Current month", icon: Calendar },
        { title: "This Year Income", amount: stats.this_year_income, delta: "Year to date", icon: Activity },
        { title: "Today's Expense", amount: stats.today_expense, delta: "Today", icon: TrendingDown },
        { title: "This Month Expense", amount: stats.this_month_expense, delta: "Current month", icon: Calendar },
        { title: "This Year Expense", amount: stats.this_year_expense, delta: "Year to date", icon: Activity },
    ];


    const COLORS = ['#2f4156', '#567c8d', '#8aaec2', '#c4d7e0', '#e8f0f3'];

    return (
        <div className="dashboard-container">
            <nav className="page-header p-4">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Layers size={22} color="var(--primary)" />
                    <div>
                        <h1 className="text-title">Business Dashboard</h1>
                    </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>

                    {/* Date picker */}
                    <input
                        type="date"
                        value={selectedDate}
                        onChange={handleDateChange}
                        style={{
                            background: "var(--card-bg)",
                            border: "1px solid var(--border-color)",
                            borderRadius: "8px",
                            padding: "8px 12px",
                            cursor: "pointer",
                            color: "var(--primary-dark)",
                            fontSize: "14px"
                        }}
                    />

                    {/* Notification Bell - unchanged */}
                    <div style={{ position: "relative" }} ref={notificationRef}>
                        <button
                            onClick={toggleNotifications}
                            style={{
                                background: "#fff",
                                borderRadius: "8px",
                                padding: "8px 12px",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                position: "relative",
                                color: "#2f4156"
                            }}
                        >
                            <Bell size={20} color="#567c8d" />
                            {unreadCount > 0 && (
                                <span style={{
                                    position: "absolute",
                                    top: "-6px",
                                    right: "-6px",
                                    background: "#ef4444",
                                    color: "white",
                                    borderRadius: "50%",
                                    padding: "2px 4px",
                                    fontSize: "10px",
                                    fontWeight: "bold"
                                }}>
                                    {unreadCount}
                                </span>
                            )}
                        </button>
                        {/* Dropdown - unchanged */}
                        {showNotifications && (
                            <div style={{
                                position: "absolute",
                                right: 0,
                                top: "calc(100% + 8px)",
                                width: "320px",
                                maxHeight: "420px",
                                overflowY: "auto",
                                background: "#ffffff",
                                border: "1px solid #567c8d",
                                borderRadius: "8px",
                                zIndex: 1000,
                                padding: "0.25rem"
                            }}>
                                {notifications.length === 0 ? (
                                    <div style={{ padding: "1rem", textAlign: "center", color: "#2f4156" }}>
                                        No new notifications
                                    </div>
                                ) : (
                                    notifications.map((notif) => {
                                        let borderColor = '#567c8d';
                                        if (notif.type === 'danger') borderColor = '#ef4444';
                                        else if (notif.type === 'warning') borderColor = '#f59e0b';
                                        else if (notif.type === 'success') borderColor = '#2f4156';

                                        return (
                                            <div key={notif.id} style={{
                                                display: "flex",
                                                justifyContent: "space-between",
                                                alignItems: "center",
                                                padding: "0.25rem",
                                                borderBottom: "1px solid #e2e8f0",
                                                borderLeft: `4px solid ${borderColor}`,
                                                backgroundColor: "#ffffff",
                                                borderRadius: "4px",
                                                marginBottom: "4px"
                                            }}>
                                                <div style={{ flex: 1 }}>
                                                    <div style={{ fontWeight: "bold", fontSize: "14px", color: "#2f4156" }}>
                                                        {notif.title}
                                                    </div>
                                                    <div style={{ fontSize: "13px", color: "#567c8d" }}>
                                                        {notif.message}
                                                    </div>
                                                    <div style={{ fontSize: "11px", color: "#2f4156", opacity: 0.7 }}>
                                                        {new Date(notif.created_at).toLocaleString()}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => dismissNotification(notif.id)}
                                                    style={{
                                                        background: "transparent",
                                                        border: "none",
                                                        cursor: "pointer",
                                                        color: "#ef4444",
                                                        padding: "4px",
                                                        marginLeft: "2px"
                                                    }}
                                                    title="Dismiss"
                                                >
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>

                </div>
            </nav>

            <main style={{ padding: "1.5rem" }}>
                {/* Stats Grid - unchanged */}
                <section className="dashboard-grid" style={{ marginBottom: "1rem" }}>
                    {statsWidgets.map((stat, i) => {
                        const isExpense = stat.title.toLowerCase().includes("expense");
                        const borderStyle = isExpense
                            ? { borderBottom: "4px solid var(--primary-light)" }
                            : { borderTop: "4px solid var(--primary)" };
                        return (
                            <div key={i} className="widget-card" style={borderStyle}>
                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                    <stat.icon size={20} color="var(--primary)" />
                                    <span className="text-small">Live</span>
                                </div>
                                <p className="text-subtitle" style={{ marginTop: "10px" }}>{stat.title}</p>
                                <h2 className="text-metric">{formatCurrency(stat.amount)}</h2>
                                <p className="text-muted">{stat.delta}</p>
                            </div>
                        );
                    })}
                </section>

                {/* Stock Value Card - unchanged */}
                <section style={{ marginBottom: "2rem" }}>
                    <div className="widget-card" style={{ borderLeft: "4px solid var(--primary)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                <Package size={28} color="var(--primary)" />
                                <div>
                                    <p className="text-subtitle" style={{ margin: 0 }}>Present Stock Price Value</p>
                                    <h2 className="text-metric" style={{ margin: "4px 0 0" }}>{formatCurrency(stats.total_stock_value)}</h2>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Chart Section - unchanged */}
                <section className="chart-card" style={{ marginBottom: "2rem" }}>
                    <h3 className="text-heading">Last 7 Days – <span className='border-b-4 border-[var(--primary-light)]'>Income</span> vs <span className='border-b-4 border-[var(--primary-dark)]'>Expense</span></h3>
                    <p className="text-muted" style={{ marginBottom: "1.5rem" }}>Daily totals </p>
                    <div className="chart-wrapper" style={{ width: '100%', height: 400 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="date" tick={{ fontSize: 12 }} angle={-15} textAnchor="end" height={60} />
                                <YAxis />
                                <Tooltip formatter={(value) => formatCurrency(value)} />
                                <Bar dataKey="income" fill="var(--primary-light)" name="Income" />
                                <Bar dataKey="expense" fill="var(--primary-dark)" name="Expense" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </section>

                {/* Top Products & Top Customers */}
                <section className="grid gap-6 mt-6 grid-cols-1 md:grid-cols-3">
                    <div className="widget-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--primary)", paddingLeft: "5px" }}>
                            <ShoppingBag size={16} style={{ marginRight: "4px" }} /> Top Products by Revenue
                        </h4>
                        {topProducts.length === 0 ? (
                            <p className="text-muted">No data</p>
                        ) : (
                            <div style={{ maxHeight: "250px", overflowY: "auto" }}>
                                {topProducts.map((p, idx) => (
                                    <div key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #e2e8f0" }}>
                                        <span>{p.name}</span>
                                        <span style={{ fontWeight: "bold" }}>{formatCurrency(p.revenue)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="widget-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--primary)", paddingLeft: "5px" }}>
                            <Users size={16} style={{ marginRight: "4px" }} /> Top Customers by Spending
                        </h4>
                        {topCustomers.length === 0 ? (
                            <p className="text-muted">No data</p>
                        ) : (
                            <div style={{ maxHeight: "250px", overflowY: "auto" }}>
                                {topCustomers.map((c, idx) => (
                                    <div key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #e2e8f0" }}>
                                        <span>{c.organization_name}</span>
                                        <span style={{ fontWeight: "bold" }}>{formatCurrency(c.total_spent)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>


                    {/* Aging Reports */}

                    <div className="widget-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--danger)", paddingLeft: "5px" }}>
                            <Clock size={16} style={{ marginRight: "4px" }} /> Customer Aging
                        </h4>
                        {Object.keys(customerAging).length === 0 ? (
                            <p className="text-muted">No data</p>
                        ) : (
                            <div>
                                {Object.entries(customerAging).map(([bucket, amount]) => (
                                    <div key={bucket} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}>
                                        <span>{bucket} days</span>
                                        <span style={{ fontWeight: "bold" }}>{formatCurrency(amount)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="widget-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--danger)", paddingLeft: "5px" }}>
                            <Clock size={16} style={{ marginRight: "4px" }} /> Supplier Aging
                        </h4>
                        {Object.keys(supplierAging).length === 0 ? (
                            <p className="text-muted">No data</p>
                        ) : (
                            <div>
                                {Object.entries(supplierAging).map(([bucket, amount]) => (
                                    <div key={bucket} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}>
                                        <span>{bucket} days</span>
                                        <span style={{ fontWeight: "bold" }}>{formatCurrency(amount)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="widget-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--primary)", paddingLeft: "5px" }}>
                            <RefreshCw size={16} style={{ marginRight: "4px" }} /> Inventory Efficiency
                        </h4>
                        <div style={{ display: "flex", gap: "2rem" }}>
                            <div>
                                <p className="text-muted" style={{ margin: 0 }}>Turnover Ratio</p>
                                <h3 style={{ margin: "4px 0", color: "var(--primary-dark)" }}>{inventoryTurnover.turnover}</h3>
                            </div>
                            <div>
                                <p className="text-muted" style={{ margin: 0 }}>Days of Inventory (DIO)</p>
                                <h3 style={{ margin: "4px 0", color: "var(--primary-dark)" }}>{inventoryTurnover.dio}</h3>
                            </div>
                        </div>
                    </div>
                    <div className="widget-card">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--primary)", paddingLeft: "5px" }}>
                            <CreditCard size={16} style={{ marginRight: "4px" }} /> Payment Method Breakdown
                        </h4>
                        {paymentMethods.length === 0 ? (
                            <p className="text-muted">No data</p>
                        ) : (
                            <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                                <div style={{ flex: 1 }}>
                                    {paymentMethods.map((pm, idx) => (
                                        <div key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}>
                                            <span style={{ textTransform: "capitalize" }}>{pm.method}</span>
                                            <span>{formatCurrency(pm.amount)}</span>
                                        </div>
                                    ))}
                                </div>
                                <div style={{ width: 120, height: 120 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={paymentMethods}
                                                dataKey="amount"
                                                nameKey="method"
                                                cx="50%" cy="50%" innerRadius={25} outerRadius={50}
                                                fill="#8884d8"
                                                label={({ method }) => method.charAt(0).toUpperCase()}
                                            >
                                                {paymentMethods.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                ))}
                                            </Pie>
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        )}
                    </div>
                </section>





                {/* Sales vs Purchase Chart */}
                <section className="chart-card" style={{ marginTop: "2rem" }}>
                    <h3 className="text-heading">Sales vs Purchase (Last 30 Days)</h3>
                    <div className="chart-wrapper" style={{ height: 300 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={salesVsPurchase}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="date" tick={{ fontSize: 12 }} angle={-15} textAnchor="end" height={50} />
                                <YAxis />
                                <Tooltip formatter={(value) => formatCurrency(value)} />
                                <Line type="monotone" dataKey="sales" stroke="#2f4156" strokeWidth={2} name="Sales" />
                                <Line type="monotone" dataKey="purchase" stroke="#567c8d" strokeWidth={2} name="Purchase" />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </section>

                {/* Forecast */}
                <section className="chart-card" style={{ marginTop: "2rem" }}>
                    <h3 className="text-heading">7‑Day Sales Forecast</h3>
                    <div className="chart-wrapper" style={{ height: 250 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={forecast}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="date" tick={{ fontSize: 12 }} angle={-15} textAnchor="end" height={50} />
                                <YAxis />
                                <Tooltip formatter={(value) => formatCurrency(value)} />
                                <Line type="monotone" dataKey="forecast" stroke="#8aaec2" strokeWidth={2} name="Forecast" strokeDasharray="5 5" />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </section>
                {/* Today's Tables - unchanged */}
                <section className="tables-section" style={{ display: "grid", gap: "1.5rem", marginTop: '1rem' }}>
                    <div className="">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--primary)", paddingLeft: "2px" }}>Today's Income Entries</h4>
                        <div className="table-responsive">
                            <Table
                                columns={[
                                    { header: "Type", key: "type" },
                                    { header: "Reference / Details", key: "reference" },
                                    { header: "Amount", key: "amount", align: "right", render: (row) => formatCurrency(row.amount) }
                                ]}
                                data={todayIncomeEntries.slice((incomePage - 1) * 5, incomePage * 5)}
                                totalItems={todayIncomeEntries.length}
                                itemsPerPage={5}
                                currentPage={incomePage}
                                setCurrentPage={setIncomePage}
                            />
                        </div>
                        {todayIncomeEntries.length === 0 && <p className="text-muted">No income recorded today.</p>}
                    </div>

                    <div className="">
                        <h4 className="text-subtitle" style={{ marginBottom: "1rem", borderLeft: "3px solid var(--primary)", paddingLeft: "2px" }}>Today's Expense Entries</h4>
                        <div className="table-responsive">
                            <Table
                                columns={[
                                    { header: "Type", key: "type" },
                                    { header: "Reference / Details", key: "reference" },
                                    { header: "Amount", key: "amount", align: "right", render: (row) => formatCurrency(row.amount) }
                                ]}
                                data={todayExpenseEntries.slice((expensePage - 1) * 5, expensePage * 5)}
                                totalItems={todayExpenseEntries.length}
                                itemsPerPage={5}
                                currentPage={expensePage}
                                setCurrentPage={setExpensePage}
                            />
                        </div>
                        {todayExpenseEntries.length === 0 && <p className="text-muted">No expense recorded today.</p>}
                    </div>
                </section>

            </main>

            {/* Responsive & Theme CSS - unchanged */}
            <style>{`
                :root {
                    --info-light: #e6f3ff;
                    --danger: #EF4444;
                }
                .dashboard-grid {
                    display: grid;
                    gap: 1rem;
                    grid-template-columns: repeat(1, 1fr);
                }
                @media (min-width: 640px) {
                    .dashboard-grid {
                        grid-template-columns: repeat(2, 1fr);
                    }
                }
                @media (min-width: 1024px) {
                    .dashboard-grid {
                        grid-template-columns: repeat(3, 1fr);
                    }
                }
                .chart-wrapper {
                    height: 350px;
                }
                @media (max-width: 640px) {
                    .chart-wrapper {
                        height: 250px;
                    }
                }
                .table-responsive {
                    overflow-x: auto;
                    -webkit-overflow-scrolling: touch;
                }
                .tables-section {
                    display: grid;
                    gap: 1.5rem;
                    grid-template-columns: 1fr;
                }
                @media (min-width: 768px) {
                    .tables-section {
                        grid-template-columns: repeat(2, 1fr);
                    }
                }
                .page-header {
                    display: flex;
                    flex-direction: column;
                    gap: 1rem;
                }
                @media (min-width: 768px) {
                    .page-header {
                        flex-direction: row;
                        justify-content: space-between;
                        align-items: center;
                    }
                }
                @media (max-width: 640px) {
                    main {
                        padding: 1rem !important;
                    }
                    .widget-card {
                        padding: 0.875rem;
                    }
                }
                .text-title {
                    font-size: 1.5rem;
                    font-weight: 700;
                    margin: 0;
                    color: var(--primary-dark);
                }
                .text-subtitle {
                    font-size: 0.875rem;
                    color: var(--text-muted);
                    margin: 0;
                }
                .text-metric {
                    font-size: 1.75rem;
                    font-weight: 700;
                    color: var(--primary-dark);
                    margin: 0.25rem 0;
                }
                .text-muted {
                    font-size: 0.8rem;
                    color: var(--text-muted);
                }
                .text-small {
                    font-size: 0.7rem;
                    color: var(--text-muted);
                }
                .text-heading {
                    font-size: 1.1rem;
                    font-weight: 600;
                    color: var(--primary-dark);
                }
                .widget-card {
                    background: var(--card-bg);
                    padding: 1.25rem;
                    border-radius: 10px;
                }
                .chart-card {
                    background: var(--card-bg);
                    padding: 1.5rem;
                    border-radius: 10px;
                   
                }
                .border-b-4 {
                    border-bottom-width: 4px;
                    border-bottom-style: solid;
                }
                .border-\\[var\\(--primary-light\\)\\] {
                    border-color: var(--primary-light);
                }
                .border-\\[var\\(--primary-dark\\)\\] {
                    border-color: var(--primary-dark);
                }
            `}</style>
        </div>
    );
};

export default Dashboard;