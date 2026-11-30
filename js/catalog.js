document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('jade_token');
    if (!token) return;

    const tbody = document.getElementById('expenses-tbody');
    const emptyMsg = document.getElementById('empty-msg');
    const sortSelect = document.getElementById('sort-select');

    const TRASH_SVG = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 6.5 L20 6.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M9 6.5 L9 3.5 L15 3.5 L15 6.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 6.5 L7 20.5 L17 20.5 L18 6.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 10.5 L10 17.5 M14 10.5 L14 17.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/></svg>`;

    let expenses = [];

    async function loadExpenses() {
        try {
            const res = await fetch('https://thejadeeye.onrender.com/api/expenses', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.status === 401) { logout(); return; }
            expenses = await res.json();
            renderTable();
        } catch (err) {
            console.error(err);
        }
    }

    function renderTable() {
        const sortType = sortSelect.value;
        const sortedExpenses = [...expenses];

        if (sortType === 'date-desc') sortedExpenses.sort((a, b) => new Date(b.date) - new Date(a.date));
        else if (sortType === 'amount-desc') sortedExpenses.sort((a, b) => b.amount - a.amount);
        else if (sortType === 'amount-asc') sortedExpenses.sort((a, b) => a.amount - b.amount);

        tbody.innerHTML = '';

        if (sortedExpenses.length === 0) {
            emptyMsg.classList.remove('hidden');
            return;
        } else { emptyMsg.classList.add('hidden'); }

        sortedExpenses.forEach(exp => {
            const dateFormatted = new Date(exp.date).toLocaleDateString('ru-RU');
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${dateFormatted}</td>
                <td class="table-category">${exp.category_name}</td>
                <td class="table-comment">${exp.comment || '—'}</td>
                <td class="table-amount">${exp.amount.toLocaleString('ru-RU')} ₽</td>
                <td>
                    <button class="btn-icon btn-delete" onclick="deleteExp(${exp.id})" title="Удалить">${TRASH_SVG}</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    window.deleteExp = async function(id) {
        if (!confirm('Удалить этот расход?')) return;
        try {
            const res = await fetch(`https://thejadeeye.onrender.com/api/expenses/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) loadExpenses();
        } catch (err) { alert('Ошибка удаления'); }
    };

    sortSelect.addEventListener('change', renderTable);
    await loadExpenses();
});