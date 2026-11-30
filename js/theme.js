document.addEventListener('DOMContentLoaded', () => {
    const saved = localStorage.getItem('jade_theme');
    if (saved === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
    }

    const toggle = document.getElementById('theme-toggle');
    if (!toggle) return;

    toggle.addEventListener('click', () => {
        const isCurrentlyDark = document.body.classList.contains('dark-theme');
        document.body.classList.toggle('dark-theme', !isCurrentlyDark);
        document.body.classList.toggle('light-theme', isCurrentlyDark);
        localStorage.setItem('jade_theme', isCurrentlyDark ? 'light' : 'dark');
        if (typeof window.updateChartTheme === 'function') window.updateChartTheme();
    });
});