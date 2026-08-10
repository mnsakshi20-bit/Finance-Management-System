import { StorageManager } from './utils/storage.js';
import { UIManager } from './utils/ui.js';

export class ReportsManager {
    constructor(app) {
        this.app = app;
    }

    async render() {
        const user = this.app.getCurrentUser();
        if (!user) return '<div>Please log in to view reports</div>';

        const transactions = StorageManager.getTransactions(user.email);
        const monthlyReport = this.generateMonthlyReport(transactions, user);

        return `
            <div class="reports-page">
                <div class="page-header mb-4">
                    <h1><i class="fas fa-chart-bar"></i> Financial Reports & Analysis</h1>
                    <p class="text-secondary">Analyze your financial data and trends</p>
                </div>

                <!-- Monthly Report -->
                <div class="monthly-report mb-4">
                    ${UIManager.createCard({
                        title: 'Monthly Financial Report',
                        icon: 'fas fa-calendar-alt',
                        content: `
                            <div class="report-summary">
                                <div class="report-stats grid grid-3">
                                    <div class="stat-item">
                                        <div class="stat-value income">${UIManager.formatCurrency(monthlyReport.totalIncome, user.currency)}</div>
                                        <div class="stat-label">Total Income</div>
                                    </div>
                                    <div class="stat-item">
                                        <div class="stat-value expense">${UIManager.formatCurrency(monthlyReport.totalExpenses, user.currency)}</div>
                                        <div class="stat-label">Total Expenses</div>
                                    </div>
                                    <div class="stat-item">
                                        <div class="stat-value ${monthlyReport.netSavings >= 0 ? 'positive' : 'negative'}">${UIManager.formatCurrency(monthlyReport.netSavings, user.currency)}</div>
                                        <div class="stat-label">Net Savings</div>
                                    </div>
                                </div>
                                
                                <div class="suggestions mt-3">
                                    <h4>💡 Financial Suggestions</h4>
                                    <ul>
                                        ${this.generateSuggestions(monthlyReport).map(suggestion => `<li>${suggestion}</li>`).join('')}
                                    </ul>
                                </div>
                            </div>
                        `
                    })}
                </div>

                <!-- Charts Section -->
                <div class="grid grid-2 mb-4">
                    <div>
                        ${UIManager.createCard({
                            title: 'Income vs Expenses Trend',
                            icon: 'fas fa-chart-line',
                            content: '<canvas id="trendChart" class="chart-container"></canvas>'
                        })}
                    </div>
                    <div>
                        ${UIManager.createCard({
                            title: 'Expense Categories',
                            icon: 'fas fa-chart-pie',
                            content: '<canvas id="categoryChart" class="chart-container"></canvas>'
                        })}
                    </div>
                </div>

                <!-- Yearly Bar Chart Section -->
                <div class="mb-4">
                    ${UIManager.createCard({
                        title: 'Yearly Income vs Expenses',
                        icon: 'fas fa-chart-bar',
                        content: '<canvas id="yearlyChart" class="chart-container"></canvas>'
                    })}
                </div>

                <!-- Monthly Savings Line Chart -->
                <div class="mb-4">
                    ${UIManager.createCard({
                        title: 'Monthly Savings Trend',
                        icon: 'fas fa-chart-line',
                        content: '<canvas id="savingsChart" class="chart-container"></canvas>'
                    })}
                </div>

                <!-- Transaction History -->
                <div>
                    ${UIManager.createCard({
                        title: 'Recent Transactions',
                        icon: 'fas fa-history',
                        content: this.createTransactionTable(transactions.slice(0, 10), user.currency)
                    })}
                </div>
            </div>
        `;
    }

    init() {
        this.loadCharts();
    }

    generateMonthlyReport(transactions, user) {
        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();
        
        const monthlyTransactions = transactions.filter(t => {
            const date = new Date(t.date);
            return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
        });

        const totalIncome = monthlyTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + parseFloat(t.amount), 0);

        const totalExpenses = monthlyTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + parseFloat(t.amount), 0);

        const netSavings = totalIncome - totalExpenses;

        return {
            totalIncome,
            totalExpenses,
            netSavings,
            transactionCount: monthlyTransactions.length
        };
    }

    generateSuggestions(report) {
        const suggestions = [];
        
        if (report.netSavings < 0) {
            suggestions.push("Your expenses exceed income this month. Consider reducing discretionary spending.");
        } else if (report.netSavings > 0) {
            suggestions.push("Great job! You're saving money this month. Consider investing your surplus.");
        }

        if (report.totalExpenses > report.totalIncome * 0.8) {
            suggestions.push("Your expenses are high relative to income. Try the 50/30/20 budgeting rule.");
        }

        if (suggestions.length === 0) {
            suggestions.push("Keep tracking your expenses to maintain good financial habits!");
        }

        return suggestions;
    }

    createTransactionTable(transactions, currency) {
        if (transactions.length === 0) {
            return `
                <div class="empty-state">
                    <i class="fas fa-receipt"></i>
                    <p>No transactions found</p>
                </div>
            `;
        }

        const headers = ['Date', 'Type', 'Category', 'Description', 'Amount'];
        const rows = transactions.map(transaction => [
            UIManager.formatDate(transaction.date),
            `<span class="type-badge ${transaction.type}">${transaction.type}</span>`,
            transaction.category || transaction.source || 'Other',
            transaction.description || (transaction.type === 'income' ? transaction.source : '—') || '—',
            `<span class="amount ${transaction.type}">${transaction.type === 'income' ? '+' : '-'}${UIManager.formatCurrency(transaction.amount, currency)}</span>`
        ]);

        return UIManager.createTable({ headers, rows });
    }

    async loadCharts() {
        try {
            let ChartModule = null;
            try {
                ChartModule = await import('chart.js');
            } catch (e) {
                // Browser may have Chart as a global UMD build (loaded via CDN). Use it as fallback.
                if (typeof window !== 'undefined' && window.Chart) {
                    ChartModule = { Chart: window.Chart, registerables: window.Chart.registerables || [] };
                } else {
                    throw e;
                }
            }

            const { Chart, registerables } = ChartModule;
            if (registerables && registerables.length && Chart && typeof Chart.register === 'function') {
                try { Chart.register(...registerables); } catch (e) { /* ignore if already registered */ }
            }

            const user = this.app.getCurrentUser();
            const transactions = StorageManager.getTransactions(user.email);

            this.loadTrendChart(Chart, transactions);
            this.loadCategoryChart(Chart, transactions);
            this.loadYearlyChart(Chart, transactions);
            this.loadSavingsChart(Chart, transactions);
        } catch (error) {
            console.error('Error loading charts:', error);
        }
    }

    loadTrendChart(Chart, transactions) {
        const ctx = document.getElementById('trendChart');
        if (!ctx) return;
        try { const existing = Chart.getChart && Chart.getChart(ctx); if (existing) existing.destroy(); } catch(e) { /* ignore */ }
        // Group by month for the current year (Jan - Dec)
        const monthlyData = {};
        const months = [];
        const now = new Date();
        const year = now.getFullYear();

        for (let m = 0; m < 12; m++) {
            const monthKey = `${year}-${String(m + 1).padStart(2, '0')}`;
            months.push(monthKey);
            monthlyData[monthKey] = { income: 0, expenses: 0 };
        }

        transactions.forEach(transaction => {
            const date = new Date(transaction.date);
            if (date.getFullYear() !== year) return; // only current year
            const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

            if (monthlyData[monthKey]) {
                if (transaction.type === 'income') {
                    monthlyData[monthKey].income += parseFloat(transaction.amount);
                } else {
                    monthlyData[monthKey].expenses += parseFloat(transaction.amount);
                }
            }
        });

        const labels = months.map(month => {
            const [y, m] = month.split('-');
            return new Date(y, parseInt(m, 10) - 1).toLocaleString('en-US', { month: 'short' });
        });

        // Small plugin to draw numeric labels above each point
        const valueLabelPlugin = {
            id: 'valueLabelPlugin',
            afterDatasetsDraw(chart) {
                const { ctx, data } = chart;
                ctx.save();
                data.datasets.forEach((dataset, dsIndex) => {
                    const meta = chart.getDatasetMeta(dsIndex);
                    meta.data.forEach((point, index) => {
                        const value = dataset.data[index];
                        if (value === null || value === undefined) return;
                        const x = point.x;
                        const y = point.y - 8;
                        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-color') || '#111827';
                        ctx.font = '12px Arial';
                        ctx.textAlign = 'center';
                        ctx.fillText(Number(value).toLocaleString(), x, y);
                    });
                });
                ctx.restore();
            }
        };

        new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Income',
                        data: months.map(month => monthlyData[month].income),
                        borderColor: getComputedStyle(document.documentElement).getPropertyValue('--success-color') || '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.12)',
                        tension: 0.3,
                        fill: true,
                        pointRadius: 5,
                        pointHoverRadius: 7
                    },
                    {
                        label: 'Expenses',
                        data: months.map(month => monthlyData[month].expenses),
                        borderColor: getComputedStyle(document.documentElement).getPropertyValue('--danger-color') || '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        tension: 0.3,
                        fill: true,
                        pointRadius: 5,
                        pointHoverRadius: 7
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top'
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false
                    }
                },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            },
            plugins: [valueLabelPlugin]
        });
    }

    loadCategoryChart(Chart, transactions) {
        const ctx = document.getElementById('categoryChart');
        if (!ctx) return;
        try { const existing = Chart.getChart && Chart.getChart(ctx); if (existing) existing.destroy(); } catch(e) { }

        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        const expenseTransactions = transactions.filter(t => {
            if (t.type !== 'expense') return false;
            const date = new Date(t.date);
            return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
        });

        const categoryData = {};
        expenseTransactions.forEach(transaction => {
            const category = transaction.category || 'Other';
            categoryData[category] = (categoryData[category] || 0) + parseFloat(transaction.amount);
        });

        const sortedCategories = Object.entries(categoryData)
            .sort((a, b) => b[1] - a[1]);

        const labels = sortedCategories.map(([category]) => category);
        const data = sortedCategories.map(([, amount]) => amount);
        const colors = [
            '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16'
        ];

        new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels.length ? labels : ['No expenses yet'],
                datasets: [{
                    data: labels.length ? data : [1],
                    backgroundColor: colors.slice(0, Math.max(labels.length, 1)),
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    },
                    tooltip: {
                        callbacks: {
                            label(context) {
                                const value = context.parsed;
                                return `${context.label}: ${UIManager.formatCurrency(value, 'INR')}`;
                            }
                        }
                    }
                }
            }
        });
    }

    loadYearlyChart(Chart, transactions) {
        const ctx = document.getElementById('yearlyChart');
        if (!ctx) return;
        try { const existing = Chart.getChart && Chart.getChart(ctx); if (existing) existing.destroy(); } catch(e) { }

        // Aggregate by year starting from 2023
        const yearlyData = {};
        const minYear = 2023;
        const currentYear = new Date().getFullYear();
        const years = [];

        for (let year = minYear; year <= currentYear; year++) {
            years.push(year.toString());
            yearlyData[year.toString()] = { income: 0, expenses: 0 };
        }

        transactions.forEach(transaction => {
            const date = new Date(transaction.date);
            const year = date.getFullYear().toString();

            if (yearlyData[year]) {
                if (transaction.type === 'income') {
                    yearlyData[year].income += parseFloat(transaction.amount);
                } else {
                    yearlyData[year].expenses += parseFloat(transaction.amount);
                }
            }
        });

        const incomeData = years.map(year => yearlyData[year].income);
        const expenseData = years.map(year => yearlyData[year].expenses);

        new Chart(ctx, {
            type: 'bar',
            data: {
                labels: years,
                datasets: [
                    {
                        label: 'Income',
                        data: incomeData,
                        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--success-color') || '#10b981',
                        borderColor: getComputedStyle(document.documentElement).getPropertyValue('--success-color') || '#10b981',
                        borderWidth: 1
                    },
                    {
                        label: 'Expenses',
                        data: expenseData,
                        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--danger-color') || '#ef4444',
                        borderColor: getComputedStyle(document.documentElement).getPropertyValue('--danger-color') || '#ef4444',
                        borderWidth: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top'
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false
                    }
                },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                },
                scales: {
                    y: {
                        beginAtZero: true
                    },
                    x: {
                        title: {
                            display: true,
                            text: 'Years'
                        }
                    }
                }
            }
        });
    }

    loadSavingsChart(Chart, transactions) {
        const ctx = document.getElementById('savingsChart');
        if (!ctx) return;
        try { const existing = Chart.getChart && Chart.getChart(ctx); if (existing) existing.destroy(); } catch(e) { }

        // Group by month for the current year (Jan - Dec)
        const monthlyData = {};
        const months = [];
        const now = new Date();
        const year = now.getFullYear();

        for (let m = 0; m < 12; m++) {
            const monthKey = `${year}-${String(m + 1).padStart(2, '0')}`;
            months.push(monthKey);
            monthlyData[monthKey] = { income: 0, expenses: 0 };
        }

        transactions.forEach(transaction => {
            const date = new Date(transaction.date);
            if (date.getFullYear() !== year) return; // only current year
            const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

            if (monthlyData[monthKey]) {
                if (transaction.type === 'income') {
                    monthlyData[monthKey].income += parseFloat(transaction.amount);
                } else {
                    monthlyData[monthKey].expenses += parseFloat(transaction.amount);
                }
            }
        });

        const labels = months.map(month => {
            const [y, m] = month.split('-');
            return new Date(y, parseInt(m, 10) - 1).toLocaleString('en-US', { month: 'short' });
        });

        // Calculate savings (income - expenses) for each month
        const savingsData = months.map(month => monthlyData[month].income - monthlyData[month].expenses);

        // Plugin to draw numeric labels above each point
        const valueLabelPlugin = {
            id: 'savingsValueLabelPlugin',
            afterDatasetsDraw(chart) {
                const { ctx, data } = chart;
                ctx.save();
                data.datasets.forEach((dataset, dsIndex) => {
                    const meta = chart.getDatasetMeta(dsIndex);
                    meta.data.forEach((point, index) => {
                        const value = dataset.data[index];
                        if (value === null || value === undefined) return;
                        const x = point.x;
                        const y = point.y - 12;
                        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-color') || '#111827';
                        ctx.font = 'bold 12px Arial';
                        ctx.textAlign = 'center';
                        ctx.fillText(Number(value).toLocaleString(), x, y);
                    });
                });
                ctx.restore();
            }
        };

        new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Savings',
                        data: savingsData,
                        borderColor: getComputedStyle(document.documentElement).getPropertyValue('--primary-color') || '#3b82f6',
                        backgroundColor: 'rgba(59, 130, 246, 0.12)',
                        tension: 0.4,
                        fill: true,
                        pointRadius: 6,
                        pointHoverRadius: 8,
                        pointBackgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--primary-color') || '#3b82f6'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top'
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        callbacks: {
                            label: function(context) {
                                const value = context.parsed.y;
                                const sign = value >= 0 ? '+' : '';
                                return `Savings: ${sign}${Number(value).toLocaleString()}`;
                            }
                        }
                    }
                },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Savings Amount'
                        }
                    }
                }
            },
            plugins: [valueLabelPlugin]
        });
    }
}

