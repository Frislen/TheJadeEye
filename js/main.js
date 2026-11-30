document.addEventListener('DOMContentLoaded', () => {
    // === Анимация появления при скролле ===
    const revealElements = document.querySelectorAll('.reveal');
    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: "0px 0px -50px 0px" });
    revealElements.forEach(el => revealObserver.observe(el));

    // === Fetch API: Курсы валют ===
    const currencyContent = document.getElementById('currency-content');
    const refreshBtn = document.getElementById('refresh-rates');

    async function fetchCurrencyRates() {
        if (!currencyContent) return;

        currencyContent.innerHTML = '<p class="loading-text">Загрузка данных...</p>';

        try {
            const response = await fetch('https://www.cbr-xml-daily.ru/daily_json.js');
            if (!response.ok) {
                throw new Error('Ошибка сети: ' + response.status);
            }
            const data = await response.json();

            const usd = data.Valute.USD.Value;
            const eur = data.Valute.EUR.Value;
            const cny = data.Valute.CNY.Value;

            const dateObj = new Date(data.Date);
            dateObj.setDate(dateObj.getDate() - 1);
            const dateStr = dateObj.toLocaleDateString('ru-RU');

            currencyContent.innerHTML = `
                <div class="currency-grid">
                    <div class="currency-card">
                        <div class="currency-name">Доллар США ($)</div>
                        <div class="currency-value">${usd.toFixed(2)} ₽</div>
                    </div>
                    <div class="currency-card">
                        <div class="currency-name">Евро (€)</div>
                        <div class="currency-value">${eur.toFixed(2)} ₽</div>
                    </div>
                    <div class="currency-card">
                        <div class="currency-name">Китайский юань (¥)</div>
                        <div class="currency-value">${cny.toFixed(2)} ₽</div>
                    </div>
                </div>
                <p class="subtitle currency-updated">Курс на: ${dateStr}</p>
            `;
        } catch (error) {
            currencyContent.innerHTML = `
                <p class="error-text">Не удалось загрузить курсы валют. Проверьте подключение к интернету и обновите страницу.</p>
            `;
            console.error('Ошибка fetch:', error);
        }
    }

    if (currencyContent) {
        fetchCurrencyRates();
        if (refreshBtn) {
            refreshBtn.addEventListener('click', fetchCurrencyRates);
        }
    }
});