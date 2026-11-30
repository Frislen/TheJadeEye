const API_URL = 'https://thejadeeye.onrender.com/api'; 

function getToken() {
    return localStorage.getItem('jade_token');
}

function logout() {
    localStorage.removeItem('jade_token');
    localStorage.removeItem('jade_user');
    window.location.href = 'login.html';
}

async function checkAuth() {
    const token = getToken();
    const path = window.location.pathname;
    
    // Публичные страницы (доступны без входа)
    const isPublicPage = path.includes('login.html') || path.includes('register.html') || 
                         path.endsWith('/') || path.includes('index.html') || path.includes('contacts.html');

    if (!token && !isPublicPage) {
        window.location.href = 'login.html';
        return;
    }

    if (token) {
        try {
            const res = await fetch(`${API_URL}/me`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) throw new Error('Токен недействителен');
            const user = await res.json();
            localStorage.setItem('jade_user', JSON.stringify(user));
            updateNavbar(user);
        } catch (e) {
            logout();
        }
    }
}

function updateNavbar(user) {
    const navList = document.querySelector('.main-nav ul');
    if (!navList) return;
    
    const loginLi = Array.from(navList.children).find(li => li.innerHTML.includes('login.html'));
    
    if (loginLi) {
        loginLi.innerHTML = `
            <span class="nav-username">Привет, ${user.name}</span>
            <a href="#" onclick="logout(); return false;" class="theme-btn logout-btn">Выйти</a>
        `;
    }
}

document.addEventListener('DOMContentLoaded', checkAuth);