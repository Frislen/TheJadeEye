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
    
    const isPublicPage = path.includes('login.html') || path.includes('register.html') || 
                         path.endsWith('/') || path.includes('index.html') || 
                         path.includes('contacts.html') || path.includes('example.html');

    if (!token) {
        updateNavbar(null);
        if (!isPublicPage) window.location.href = 'login.html';
        return;
    }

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

function updateNavbar(user) {
    const authItems = document.querySelectorAll('[data-requires-auth]');
    const guestItems = document.querySelectorAll('[data-requires-guest]');
    const usernameEl = document.getElementById('nav-username');

    if (user) {
        authItems.forEach(el => el.classList.remove('hidden'));
        guestItems.forEach(el => el.classList.add('hidden'));
        if (usernameEl) usernameEl.textContent = `Привет, ${user.name}`;
    } else {
        authItems.forEach(el => el.classList.add('hidden'));
        guestItems.forEach(el => el.classList.remove('hidden'));
    }
}

document.addEventListener('DOMContentLoaded', checkAuth);