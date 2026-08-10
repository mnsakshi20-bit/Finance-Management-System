export class StorageManager {
    static getTransactions(email) {
        const key = `transactions_${email}`;
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : [];
    }

    static saveTransactions(email, transactions) {
        const key = `transactions_${email}`;
        localStorage.setItem(key, JSON.stringify(transactions));
    }

    static addTransaction(email, transaction) {
        const transactions = this.getTransactions(email);
        transactions.push(transaction);
        this.saveTransactions(email, transactions);
    }

    static getUser(email) {
        const users = JSON.parse(localStorage.getItem('users') || '[]');
        return users.find(u => u.email === email);
    }

    static saveUser(user) {
        const users = JSON.parse(localStorage.getItem('users') || '[]');
        const index = users.findIndex(u => u.email === user.email);
        if (index >= 0) {
            users[index] = user;
        } else {
            users.push(user);
        }
        localStorage.setItem('users', JSON.stringify(users));
    }
}
