export class UIManager {
    static formatCurrency(amount, currency = 'INR') {
        // Use Indian locale for INR formatting
        const locale = currency === 'INR' ? 'en-IN' : 'en-US';
        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: currency
        }).format(amount);
    }

    static formatDate(date) {
        return new Date(date).toLocaleDateString('en-US');
    }

    static createCard({ title, icon, content }) {
        return `
            <div class="card">
                <div class="card-header">
                    <h3><i class="${icon}"></i> ${title}</h3>
                </div>
                <div class="card-body">
                    ${content}
                </div>
            </div>
        `;
    }

    static createTable({ headers, rows }) {
        const headerRow = headers.map(h => `<th>${h}</th>`).join('');
        const bodyRows = rows.map(row => {
            const cells = row.map(cell => `<td>${cell}</td>`).join('');
            return `<tr>${cells}</tr>`;
        }).join('');

        return `
            <table class="table">
                <thead>
                    <tr>${headerRow}</tr>
                </thead>
                <tbody>
                    ${bodyRows}
                </tbody>
            </table>
        `;
    }
}
