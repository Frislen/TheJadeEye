document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('contact-form');
    if (!form) return;

    const nameInput = document.getElementById('name');
    const emailInput = document.getElementById('email');
    const messageInput = document.getElementById('message');
    const successMsg = document.getElementById('form-success');

    // Вспомогательные функции для ошибок
    function setError(input, errorId, message) {
        input.classList.add('invalid');
        input.classList.remove('valid');
        const errorEl = document.getElementById(errorId);
        errorEl.textContent = message;
        errorEl.classList.add('visible');
    }

    function clearError(input, errorId) {
        input.classList.remove('invalid');
        input.classList.add('valid');
        const errorEl = document.getElementById(errorId);
        errorEl.textContent = '';
        errorEl.classList.remove('visible');
    }

    // Валидация email через регулярное выражение
    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        let isValid = true;
        successMsg.classList.add('hidden');

        // Валидация имени
        if (nameInput.value.trim().length < 2) {
            setError(nameInput, 'name-error', 'Имя должно содержать хотя бы 2 символа');
            isValid = false;
        } else {
            clearError(nameInput, 'name-error');
        }

        // Валидация email
        if (!isValidEmail(emailInput.value.trim())) {
            setError(emailInput, 'email-error', 'Введите корректный email (например, test@mail.ru)');
            isValid = false;
        } else {
            clearError(emailInput, 'email-error');
        }

        // Валидация сообщения
        if (messageInput.value.trim().length < 10) {
            setError(messageInput, 'message-error', 'Сообщение должно быть не короче 10 символов');
            isValid = false;
        } else {
            clearError(messageInput, 'message-error');
        }

        if (isValid) {
            form.reset();
            nameInput.classList.remove('valid');
            emailInput.classList.remove('valid');
            messageInput.classList.remove('valid');
            successMsg.classList.remove('hidden');
            setTimeout(() => { successMsg.classList.add('hidden'); }, 5000);
        }
    });

    // Очистка ошибки при вводе
    nameInput.addEventListener('input', () => clearError(nameInput, 'name-error'));
    emailInput.addEventListener('input', () => clearError(emailInput, 'email-error'));
    messageInput.addEventListener('input', () => clearError(messageInput, 'message-error'));
});