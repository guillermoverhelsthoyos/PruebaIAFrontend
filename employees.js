// Configuración de la API
const API_BASE_URL = 'https://localhost:7284/api/v1';

// Variables globales
let currentPage = 1;
let pageSize = 10;
let totalPages = 1;
let currentEmployeeId = null;
let departments = [];

// Elementos del DOM
const userInfo = document.getElementById('userInfo');
const logoutBtn = document.getElementById('logoutBtn');
const searchInput = document.getElementById('searchInput');
const departmentFilter = document.getElementById('departmentFilter');
const statusFilter = document.getElementById('statusFilter');
const searchBtn = document.getElementById('searchBtn');
const clearFiltersBtn = document.getElementById('clearFiltersBtn');
const addEmployeeBtn = document.getElementById('addEmployeeBtn');
const employeesTableBody = document.getElementById('employeesTableBody');
const prevPageBtn = document.getElementById('prevPageBtn');
const nextPageBtn = document.getElementById('nextPageBtn');
const pageInfo = document.getElementById('pageInfo');
const pageSizeSelect = document.getElementById('pageSizeSelect');
const loadingSpinner = document.getElementById('loadingSpinner');
const messageContainer = document.getElementById('messageContainer');
const employeeModal = document.getElementById('employeeModal');
const modalTitle = document.getElementById('modalTitle');
const employeeForm = document.getElementById('employeeForm');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelBtn = document.getElementById('cancelBtn');
const saveBtn = document.getElementById('saveBtn');
const saveText = document.getElementById('saveText');
const saveSpinner = document.getElementById('saveSpinner');

// Funciones de utilidad del token (importadas del login)
function getToken() {
    const token = localStorage.getItem('accessToken');
    const expiry = localStorage.getItem('tokenExpiry');
    
    if (!token || !expiry) {
        return null;
    }
    
    if (Date.now() >= parseInt(expiry)) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('tokenExpiry');
        localStorage.removeItem('userEmail');
        return null;
    }
    
    return token;
}

function logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('tokenExpiry');
    localStorage.removeItem('userEmail');
    window.location.href = 'index.html';
}

// Función para hacer peticiones autenticadas
async function apiRequest(endpoint, options = {}) {
    const token = getToken();
    
    if (!token) {
        showMessage('Sesión expirada. Redirigiendo al login...', 'error');
        setTimeout(() => logout(), 2000);
        return null;
    }
    
    const defaultOptions = {
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        }
    };
    
    const mergedOptions = {
        ...defaultOptions,
        ...options,
        headers: {
            ...defaultOptions.headers,
            ...options.headers
        }
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, mergedOptions);
        
        if (response.status === 401) {
            showMessage('Sesión expirada. Redirigiendo al login...', 'error');
            setTimeout(() => logout(), 2000);
            return null;
        }
        
        return response;
    } catch (error) {
        console.error('Error en petición API:', error);
        showMessage('Error de conexión con el servidor', 'error');
        return null;
    }
}

// Función para mostrar mensajes
function showMessage(text, type = 'info', duration = 5000) {
    const message = document.createElement('div');
    message.className = `message message-${type}`;
    message.textContent = text;
    
    messageContainer.appendChild(message);
    messageContainer.style.display = 'block';
    
    setTimeout(() => {
        message.remove();
        if (messageContainer.children.length === 0) {
            messageContainer.style.display = 'none';
        }
    }, duration);
}

// Función para mostrar/ocultar loading
function setLoading(show) {
    loadingSpinner.style.display = show ? 'flex' : 'none';
}

// Función para cargar departamentos
async function loadDepartments() {
    const response = await apiRequest('/departments');
    if (response && response.ok) {
        const data = await response.json();
        departments = data.items || [];
        
        // Llenar filtro de departamentos
        departmentFilter.innerHTML = '<option value="">Todos los departamentos</option>';
        const modalDepartmentSelect = document.getElementById('departmentId');
        modalDepartmentSelect.innerHTML = '<option value="">Sin departamento</option>';
        
        departments.forEach(dept => {
            const option1 = new Option(dept.name, dept.id);
            const option2 = new Option(dept.name, dept.id);
            departmentFilter.appendChild(option1);
            modalDepartmentSelect.appendChild(option2);
        });
    }
}

// Función para cargar empleados
async function loadEmployees() {
    setLoading(true);
    
    const params = new URLSearchParams({
        page: currentPage,
        pageSize: pageSize
    });
    
    const search = searchInput.value.trim();
    if (search) params.append('search', search);
    
    const deptId = departmentFilter.value;
    if (deptId) params.append('departmentId', deptId);
    
    const status = statusFilter.value;
    if (status) params.append('isActive', status);
    
    const response = await apiRequest(`/employees?${params}`);
    setLoading(false);
    
    if (response && response.ok) {
        const data = await response.json();
        displayEmployees(data.items);
        updatePagination(data.page, data.pageSize, data.total);
    } else {
        showMessage('Error al cargar empleados', 'error');
    }
}

// Función para mostrar empleados en la tabla
function displayEmployees(employees) {
    employeesTableBody.innerHTML = '';
    
    if (employees.length === 0) {
        employeesTableBody.innerHTML = `
            <tr>
                <td colspan="10" style="text-align: center; padding: 40px; color: #666;">
                    No se encontraron empleados
                </td>
            </tr>
        `;
        return;
    }
    
    employees.forEach(employee => {
        const row = document.createElement('tr');
        
        const departmentName = employee.departmentId 
            ? departments.find(d => d.id === employee.departmentId)?.name || 'N/A'
            : 'Sin departamento';
        
        const statusBadge = employee.isActive 
            ? '<span class="status-badge status-active">Activo</span>'
            : '<span class="status-badge status-inactive">Inactivo</span>';
        
        const hireDate = new Date(employee.hireDate).toLocaleDateString('es-ES');
        const salary = new Intl.NumberFormat('es-ES', { 
            style: 'currency', 
            currency: 'USD' 
        }).format(employee.salary);
        
        row.innerHTML = `
            <td>${employee.id}</td>
            <td>${employee.documentNumber}</td>
            <td>${employee.firstName} ${employee.lastName}</td>
            <td>${employee.email || 'N/A'}</td>
            <td>${employee.phone || 'N/A'}</td>
            <td>${hireDate}</td>
            <td>${salary}</td>
            <td>${departmentName}</td>
            <td>${statusBadge}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary btn-sm" onclick="editEmployee(${employee.id})">
                        Editar
                    </button>
                    <button class="btn btn-secondary btn-sm" onclick="toggleEmployee(${employee.id})">
                        ${employee.isActive ? 'Desactivar' : 'Activar'}
                    </button>
                </div>
            </td>
        `;
        
        employeesTableBody.appendChild(row);
    });
}

// Función para actualizar paginación
function updatePagination(page, size, total) {
    currentPage = page;
    pageSize = size;
    totalPages = Math.ceil(total / size);
    
    pageInfo.textContent = `Página ${page} de ${totalPages} (${total} empleados)`;
    prevPageBtn.disabled = page <= 1;
    nextPageBtn.disabled = page >= totalPages;
    pageSizeSelect.value = size;
}

// Función para abrir modal
function openModal(title, employee = null) {
    modalTitle.textContent = title;
    currentEmployeeId = employee?.id || null;
    
    // Limpiar formulario
    employeeForm.reset();
    clearFormErrors();
    
    // Si es edición, llenar datos
    if (employee) {
        document.getElementById('documentNumber').value = employee.documentNumber;
        document.getElementById('firstName').value = employee.firstName;
        document.getElementById('lastName').value = employee.lastName;
        document.getElementById('email').value = employee.email || '';
        document.getElementById('phone').value = employee.phone || '';
        document.getElementById('hireDate').value = employee.hireDate.split('T')[0];
        document.getElementById('salary').value = employee.salary;
        document.getElementById('departmentId').value = employee.departmentId || '';
        document.getElementById('isActive').checked = employee.isActive;
    } else {
        // Valores por defecto para nuevo empleado
        document.getElementById('hireDate').value = new Date().toISOString().split('T')[0];
        document.getElementById('isActive').checked = true;
    }
    
    employeeModal.style.display = 'flex';
}

// Función para cerrar modal
function closeModal() {
    employeeModal.style.display = 'none';
    currentEmployeeId = null;
}

// Función para limpiar errores del formulario
function clearFormErrors() {
    const errorElements = document.querySelectorAll('.error-message');
    errorElements.forEach(el => el.textContent = '');
}

// Función para mostrar errores del formulario
function showFormErrors(errors) {
    clearFormErrors();
    
    Object.keys(errors).forEach(field => {
        const errorElement = document.getElementById(`${field}Error`);
        if (errorElement && errors[field].length > 0) {
            errorElement.textContent = errors[field][0];
        }
    });
}

// Función para crear empleado
async function createEmployee(employeeData) {
    const response = await apiRequest('/employees', {
        method: 'POST',
        body: JSON.stringify(employeeData)
    });
    
    if (response && response.ok) {
        showMessage('Empleado creado exitosamente', 'success');
        closeModal();
        loadEmployees();
    } else if (response) {
        const errorData = await response.json();
        if (errorData.errors) {
            showFormErrors(errorData.errors);
        } else {
            showMessage(errorData.detail || 'Error al crear empleado', 'error');
        }
    }
}

// Función para actualizar empleado
async function updateEmployee(id, employeeData) {
    const response = await apiRequest(`/employees/${id}`, {
        method: 'PUT',
        body: JSON.stringify(employeeData)
    });
    
    if (response && response.ok) {
        showMessage('Empleado actualizado exitosamente', 'success');
        closeModal();
        loadEmployees();
    } else if (response) {
        const errorData = await response.json();
        if (errorData.errors) {
            showFormErrors(errorData.errors);
        } else {
            showMessage(errorData.detail || 'Error al actualizar empleado', 'error');
        }
    }
}

// Función para editar empleado
async function editEmployee(id) {
    const response = await apiRequest(`/employees/${id}`);
    
    if (response && response.ok) {
        const employee = await response.json();
        openModal('Editar Empleado', employee);
    } else {
        showMessage('Error al cargar datos del empleado', 'error');
    }
}

// Función para activar/desactivar empleado
async function toggleEmployee(id) {
    const response = await apiRequest(`/employees/${id}/toggle`, {
        method: 'PATCH'
    });
    
    if (response && response.ok) {
        showMessage('Estado del empleado actualizado', 'success');
        loadEmployees();
    } else {
        showMessage('Error al cambiar estado del empleado', 'error');
    }
}

// Event Listeners
document.addEventListener('DOMContentLoaded', async () => {
    // Verificar autenticación
    const token = getToken();
    if (!token) {
        logout();
        return;
    }
    
    // Mostrar info del usuario
    const userEmail = localStorage.getItem('userEmail');
    if (userEmail) {
        userInfo.textContent = userEmail;
    }
    
    // Cargar datos iniciales
    await loadDepartments();
    await loadEmployees();
});

// Logout
logoutBtn.addEventListener('click', logout);

// Búsqueda y filtros
searchBtn.addEventListener('click', () => {
    currentPage = 1;
    loadEmployees();
});

clearFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    departmentFilter.value = '';
    statusFilter.value = '';
    currentPage = 1;
    loadEmployees();
});

// Búsqueda en tiempo real (opcional)
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        currentPage = 1;
        loadEmployees();
    }
});

// Paginación
prevPageBtn.addEventListener('click', () => {
    if (currentPage > 1) {
        currentPage--;
        loadEmployees();
    }
});

nextPageBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
        currentPage++;
        loadEmployees();
    }
});

pageSizeSelect.addEventListener('change', () => {
    pageSize = parseInt(pageSizeSelect.value);
    currentPage = 1;
    loadEmployees();
});

// Modal
addEmployeeBtn.addEventListener('click', () => {
    openModal('Nuevo Empleado');
});

closeModalBtn.addEventListener('click', closeModal);
cancelBtn.addEventListener('click', closeModal);

// Cerrar modal al hacer clic fuera
employeeModal.addEventListener('click', (e) => {
    if (e.target === employeeModal) {
        closeModal();
    }
});

// Formulario de empleado
employeeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData(employeeForm);
    const employeeData = {
        documentNumber: formData.get('documentNumber'),
        firstName: formData.get('firstName'),
        lastName: formData.get('lastName'),
        email: formData.get('email') || null,
        phone: formData.get('phone') || null,
        hireDate: formData.get('hireDate'),
        salary: parseFloat(formData.get('salary')),
        departmentId: formData.get('departmentId') ? parseInt(formData.get('departmentId')) : null,
        isActive: formData.get('isActive') === 'on'
    };
    
    // Mostrar loading en botón
    saveBtn.disabled = true;
    saveText.style.display = 'none';
    saveSpinner.style.display = 'block';
    
    try {
        if (currentEmployeeId) {
            await updateEmployee(currentEmployeeId, employeeData);
        } else {
            await createEmployee(employeeData);
        }
    } finally {
        // Quitar loading
        saveBtn.disabled = false;
        saveText.style.display = 'block';
        saveSpinner.style.display = 'none';
    }
});

// Hacer funciones globales para los botones de la tabla
window.editEmployee = editEmployee;
window.toggleEmployee = toggleEmployee;
