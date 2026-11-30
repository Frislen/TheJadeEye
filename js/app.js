document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('jade_token');
    if (!token) return;

    let categories = [];
    let expenses = [];
    let chartInstance = null;

    const catForm = document.getElementById('category-form');
    const expForm = document.getElementById('expense-form');
    const catSelect = document.getElementById('exp-category');
    const amountInput = document.getElementById('exp-amount');
    const categoriesList = document.getElementById('categories-list');
    const sortSelect = document.getElementById('sort-select');
    const ctx = document.getElementById('expenseChart');
    const chartEmpty = document.getElementById('chart-empty');

    const PENCIL_SVG = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M15.5 4.5 L19.5 8.5 L8 20 L4 20 L4.5 16 Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M13.5 6.5 L17.5 10.5" stroke="currentColor" stroke-width="1.5"/></svg>`;
    const TRASH_SVG = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M4 6.5 L20 6.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M9 6.5 L9 3.5 L15 3.5 L15 6.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 6.5 L7 20.5 L17 20.5 L18 6.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 10.5 L10 17.5 M14 10.5 L14 17.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/></svg>`;

    window.updateChartTheme = () => { if (chartInstance) updateChart(); };

    async function fetchAPI(endpoint, options = {}) {
        const res = await fetch(`https://thejadeeye.onrender.com/api${endpoint}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                ...options.headers
            }
        });
        if (res.status === 401) { logout(); return null; }
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || 'Ошибка запроса');
        }
        return res.status === 204 ? null : res.json();
    }

    async function loadData() {
        try {
            const [cats, exps] = await Promise.all([
                fetchAPI('/categories'),
                fetchAPI('/expenses')
            ]);
            categories = cats || [];
            expenses = exps || [];
            renderAll();
        } catch (err) {
            console.error('Ошибка загрузки:', err);
        }
    }

    function setError(input, errorId, message) {
        input.classList.add('invalid');
        const errorEl = document.getElementById(errorId);
        if (errorEl) { errorEl.textContent = message; errorEl.classList.add('visible'); }
    }
    function clearError(input, errorId) {
        input.classList.remove('invalid');
        const errorEl = document.getElementById(errorId);
        if (errorEl) { errorEl.textContent = ''; errorEl.classList.remove('visible'); }
    }

    catForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('cat-name');
        const name = input.value.trim();
        if (name.length < 2) return setError(input, 'cat-name-error', 'Минимум 2 символа');

        try {
            await fetchAPI('/categories', {
                method: 'POST',
                body: JSON.stringify({ name })
            });
            catForm.reset();
            clearError(input, 'cat-name-error');
            await loadData();
        } catch (err) {
            setError(input, 'cat-name-error', err.message);
        }
    });

    amountInput.addEventListener('input', () => {
        let v = amountInput.value.replace(/,/g, '.').replace(/[^\d.]/g, '');
        const firstDot = v.indexOf('.');
        if (firstDot !== -1) {
            const intPart = v.slice(0, firstDot);
            let decPart = v.slice(firstDot + 1).replace(/\./g, '');
            if (decPart.length > 2) decPart = decPart.slice(0, 2);
            v = intPart + '.' + decPart;
        }
        if (amountInput.value !== v) amountInput.value = v;
        clearError(amountInput, 'exp-amount-error');
    });

    expForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const catId = catSelect.value;
        const amountStr = amountInput.value.trim();
        const comment = document.getElementById('exp-comment').value.trim();
        let isValid = true;

        if (!catId) { setError(catSelect, 'exp-category-error', 'Выберите категорию'); isValid = false; }
        else { clearError(catSelect, 'exp-category-error'); }

        const amountRegex = /^\d+(\.\d{1,2})?$/;
        if (!amountStr || !amountRegex.test(amountStr) || parseFloat(amountStr) <= 0) {
            setError(amountInput, 'exp-amount-error', 'Сумма > 0 (до 2 знаков)');
            isValid = false;
        } else { clearError(amountInput, 'exp-amount-error'); }

        if (!isValid) return;

        try {
            await fetchAPI('/expenses', {
                method: 'POST',
                body: JSON.stringify({
                    category_id: parseInt(catId),
                    amount: parseFloat(amountStr),
                    comment: comment || null,
                    date: new Date().toISOString().split('T')[0]
                })
            });
            expForm.reset();
            await loadData();
        } catch (err) {
            setError(amountInput, 'exp-amount-error', err.message);
        }
    });

    window.editCategory = async function(id) {
        const cat = categories.find(c => c.id === id);
        const newName = prompt('Переименовать категорию:', cat.name);
        if (newName && newName.trim() && newName !== cat.name) {
            try {
                await fetchAPI(`/categories/${id}`, {
                    method: 'PUT', body: JSON.stringify({ name: newName.trim() })
                });
                await loadData();
            } catch (err) { alert(err.message); }
        }
    };

    window.deleteCategory = async function(id) {
        if (!confirm('Удалить категорию и все её расходы?')) return;
        try {
            await fetchAPI(`/categories/${id}`, { method: 'DELETE' });
            await loadData();
        } catch (err) { alert(err.message); }
    };

    window.deleteExpense = async function(id) {
        if (!confirm('Удалить этот расход?')) return;
        try {
            await fetchAPI(`/expenses/${id}`, { method: 'DELETE' });
            await loadData();
        } catch (err) { alert(err.message); }
    };

    window.editComment = async function(id) {
        const exp = expenses.find(e => e.id === id);
        const newComment = prompt('Редактировать комментарий:', exp.comment || '');
        if (newComment !== null && newComment !== exp.comment) {
            try {
                await fetchAPI(`/expenses/${id}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        category_id: exp.category_id,
                        amount: exp.amount,
                        comment: newComment.trim(),
                        date: exp.date
                    })
                });
                await loadData();
            } catch (err) { alert(err.message); }
        }
    };

    function renderAll() {
        renderCategoryOptions();
        renderList();
        updateChart();
    }

    function renderCategoryOptions() {
        const currentVal = catSelect.value;
        catSelect.innerHTML = '<option value="">Выберите...</option>';
        categories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat.id; opt.textContent = cat.name;
            catSelect.appendChild(opt);
        });
        if (categories.find(c => c.id == currentVal)) catSelect.value = currentVal;
    }

    function renderList() {
        categoriesList.innerHTML = '';
        if (categories.length === 0) {
            categoriesList.innerHTML = '<p class="text-center">Создайте первую категорию</p>';
            return;
        }

        const sortType = sortSelect.value;
        let sortedCategories = [...categories];

        if (sortType.startsWith('alpha')) {
            sortedCategories.sort((a, b) => sortType === 'alpha-asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
        } else if (sortType.startsWith('amount')) {
            const totals = {};
            expenses.forEach(e => { totals[e.category_id] = (totals[e.category_id] || 0) + e.amount; });
            sortedCategories.sort((a, b) => {
                const sumA = totals[a.id] || 0, sumB = totals[b.id] || 0;
                return sortType === 'amount-desc' ? sumB - sumA : sumA - sumB;
            });
        }

        sortedCategories.forEach(cat => {
            const catExpenses = expenses.filter(e => e.category_id === cat.id);
            const total = catExpenses.reduce((sum, e) => sum + e.amount, 0);

            const block = document.createElement('div');
            block.className = 'category-block';
            block.innerHTML = `
                <div class="category-header">
                    <span>${cat.name}</span>
                    <div class="category-actions">
                        <span class="category-total">${total.toLocaleString('ru-RU')} ₽</span>
                        <button class="btn-icon" onclick="editCategory(${cat.id})" title="Редактировать">${PENCIL_SVG}</button>
                        <button class="btn-icon btn-delete" onclick="deleteCategory(${cat.id})" title="Удалить">${TRASH_SVG}</button>
                    </div>
                </div>
            `;

            if (catExpenses.length > 0) {
                catExpenses.forEach(exp => {
                    const item = document.createElement('div');
                    item.className = 'expense-item';
                    item.innerHTML = `
                        <div class="expense-info">
                            <span class="expense-amount-text">${exp.amount.toLocaleString('ru-RU')} ₽</span>
                            <span class="expense-comment">${exp.comment || 'Без комментария'}</span>
                        </div>
                        <div class="expense-actions">
                            <button class="btn-icon" onclick="editComment(${exp.id})" title="Редактировать">${PENCIL_SVG}</button>
                            <button class="btn-icon btn-delete" onclick="deleteExpense(${exp.id})" title="Удалить">${TRASH_SVG}</button>
                        </div>
                    `;
                    block.appendChild(item);
                });
            } else {
                block.innerHTML += '<div class="expense-item"><span class="subtitle">Нет расходов</span></div>';
            }
            categoriesList.appendChild(block);
        });
    }

    function updateChart() {
        const totals = {};
        expenses.forEach(e => { totals[e.category_id] = (totals[e.category_id] || 0) + e.amount; });
        const labels = [], data = [];
        categories.forEach(cat => { if (totals[cat.id]) { labels.push(cat.name); data.push(totals[cat.id]); } });

        if (data.length === 0) {
            ctx.classList.add('hidden'); chartEmpty.classList.remove('hidden');
            if (chartInstance) chartInstance.destroy();
            return;
        } else { ctx.classList.remove('hidden'); chartEmpty.classList.add('hidden'); }

        if (chartInstance) chartInstance.destroy();
        const isDark = document.body.classList.contains('dark-theme');
        const bgColors = data.map((_, i) => `hsla(${(i * 137.5) % 360}, 70%, ${isDark ? 60 : 50}%, 0.8)`);

        chartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: { labels, datasets: [{ data, backgroundColor: bgColors, borderColor: isDark ? '#121212' : '#fff', borderWidth: 2 }] },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'bottom', labels: { color: isDark ? '#f0f0f0' : '#3e2723' } },
                    tooltip: { callbacks: { label: (c) => {
                        const val = c.parsed, tot = c.dataset.data.reduce((a, b) => a + b, 0);
                        return `${c.label}: ${val.toLocaleString('ru-RU')} ₽ (${((val / tot) * 100).toFixed(1)}%)`;
                    }}}
                }
            }
        });
    }

    sortSelect.addEventListener('change', renderList);
    await loadData();
});