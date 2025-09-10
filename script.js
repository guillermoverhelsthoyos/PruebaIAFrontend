// Configuración de la API
const API_BASE_URL = 'https://localhost:7284/api/v1';

// Elementos del DOM
const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const loginBtn = document.getElementById('loginBtn');
const loginText = document.getElementById('loginText');
const loginSpinner = document.getElementById('loginSpinner');
const emailError = document.getElementById('emailError');
const passwordError = document.getElementById('passwordError');
const generalError = document.getElementById('generalError');
const successMessage = document.getElementById('successMessage');

// Función para limpiar errores
function clearErrors() {
    emailError.textContent = '';
    passwordError.textContent = '';
    generalError.style.display = 'none';
    successMessage.style.display = 'none';
}

// Función para mostrar error general
function showGeneralError(message) {
    generalError.textContent = message;
    generalError.style.display = 'block';
}

// Función para mostrar mensaje de éxito
function showSuccess(message) {
    successMessage.textContent = message;
    successMessage.style.display = 'block';
}

// Función para validar email
function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Función para mostrar estado de carga
function setLoadingState(isLoading) {
    loginBtn.disabled = isLoading;
    if (isLoading) {
        loginText.style.display = 'none';
        loginSpinner.style.display = 'block';
    } else {
        loginText.style.display = 'block';
        loginSpinner.style.display = 'none';
    }
}

// Función para realizar login
async function performLogin(email, password) {
    try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: email,
                password: password
            })
        });

        const data = await response.json();

        if (response.ok) {
            // Login exitoso
            const { accessToken, expiresIn } = data;
            
            // Guardar token en localStorage
            localStorage.setItem('accessToken', accessToken);
            localStorage.setItem('tokenExpiry', Date.now() + (expiresIn * 1000));
            localStorage.setItem('userEmail', email);
            
            showSuccess('¡Login exitoso! Redirigiendo...');
            
            // Redirigir a la vista de empleados después del login
            setTimeout(() => {
                window.location.href = 'employees.html';
            }, 1500);
            
        } else {
            // Error del servidor
            if (data.detail) {
                showGeneralError(data.detail);
            } else if (data.title) {
                showGeneralError(data.title);
            } else {
                showGeneralError('Error al iniciar sesión. Verifique sus credenciales.');
            }
        }
    } catch (error) {
        console.error('Error de conexión:', error);
        showGeneralError('Error de conexión. Verifique que el servidor esté funcionando.');
    }
}

// Event listener para el formulario
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Limpiar errores previos
    clearErrors();
    
    // Obtener valores
    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();
    
    // Validaciones del lado cliente
    let hasErrors = false;
    
    if (!email) {
        emailError.textContent = 'El email es requerido';
        hasErrors = true;
    } else if (!validateEmail(email)) {
        emailError.textContent = 'Ingrese un email válido';
        hasErrors = true;
    }
    
    if (!password) {
        passwordError.textContent = 'La contraseña es requerida';
        hasErrors = true;
    } else if (password.length < 3) {
        passwordError.textContent = 'La contraseña debe tener al menos 3 caracteres';
        hasErrors = true;
    }
    
    if (hasErrors) {
        return;
    }
    
    // Mostrar estado de carga
    setLoadingState(true);
    
    // Realizar login
    await performLogin(email, password);
    
    // Quitar estado de carga
    setLoadingState(false);
});

// Función para verificar si hay un token válido
function isTokenValid() {
    const token = localStorage.getItem('accessToken');
    const expiry = localStorage.getItem('tokenExpiry');
    
    if (!token || !expiry) {
        return false;
    }
    
    return Date.now() < parseInt(expiry);
}

// Función para obtener el token
function getToken() {
    if (isTokenValid()) {
        return localStorage.getItem('accessToken');
    }
    return null;
}

// Función para logout
function logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('tokenExpiry');
    localStorage.removeItem('userEmail');
    window.location.reload();
}

// Verificar si ya hay una sesión activa al cargar la página
document.addEventListener('DOMContentLoaded', () => {
    if (isTokenValid()) {
        const userEmail = localStorage.getItem('userEmail');
        showSuccess(`Ya tienes una sesión activa como ${userEmail}`);
        
        // Opcional: crear botón de logout
        const logoutBtn = document.createElement('button');
        logoutBtn.textContent = 'Cerrar Sesión';
        logoutBtn.className = 'login-btn';
        logoutBtn.style.background = '#e74c3c';
        logoutBtn.style.marginTop = '10px';
        logoutBtn.onclick = logout;
        
        loginForm.appendChild(logoutBtn);
        loginBtn.style.display = 'none';
    }
});

// Exportar funciones para uso global
window.getToken = getToken;
window.isTokenValid = isTokenValid;
window.logout = logout;
