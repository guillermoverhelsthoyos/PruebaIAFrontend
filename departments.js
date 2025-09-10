// API Configuration
const API_BASE_URL = 'https://localhost:7284/api/v1';

// State Management
let currentPage = 1;
let pageSize = 10;
let totalPages = 1;
let totalItems = 0;
let departments = [];
let currentDepartment = null;
let isEditing = false;

// DOM Elements
let searchInput, statusFilter, pageSizeSelect, tableBody, pageInfo;
let departmentModal, employeesModal, departmentForm;
let loadingSpinner, messageContainer;

// Initialize application
document.addEventListener('DOMContentLoaded', function() {
    initializeElements();
    checkAuthentication();
    setupEventListeners();
    loadDepartments();
});

// Initialize DOM elements
function initializeElements() {
    searchInput = document.getElementById('searchInput');
    statusFilter = document.getElementById('statusFilter');
    pageSizeSelect = document.getElementById('pageSizeSelect');
    tableBody = document.getElementById('departmentsTableBody');
    pageInfo = document.getElementById('pageInfo');
    departmentModal = document.getElementById('departmentModal');
    employeesModal = document.getElementById('employeesModal');
    departmentForm = document.getElementById('departmentForm');
    loadingSpinner = document.getElementById('loadingSpinner');
    messageContainer = document.getElementById('messageContainer');
}

// Check if user is authenticated
function checkAuthentication() {
    const token = localStorage.getItem('accessToken');
    const tokenExpiry = localStorage.getItem('tokenExpiry');
    
    if (!token || !tokenExpiry || new Date().getTime() > parseInt(tokenExpiry)) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('tokenExpiry');
        localStorage.removeItem('userEmail');
        window.location.href = 'index.html';
        return;
    }
    
    // Update user info in header
    const userEmail = localStorage.getItem('userEmail');
    const userInfoElement = document.getElementById('userInfo');
    if (userInfoElement && userEmail) {
        userInfoElement.textContent = userEmail;
    }
}

// Setup event listeners
function setupEventListeners() {
    // Search and filters
    searchInput.addEventListener('input', debounce(handleSearch, 300));
    statusFilter.addEventListener('change', handleFilterChange);
    pageSizeSelect.addEventListener('change', handlePageSizeChange);
    
    // Pagination buttons
    document.getElementById('prevPage').addEventListener('click', () => changePage(currentPage - 1));
    document.getElementById('nextPage').addEventListener('click', () => changePage(currentPage + 1));
    
    // Modal controls
    document.getElementById('addDepartmentBtn').addEventListener('click', openCreateModal);
    document.querySelectorAll('.close-btn').forEach(btn => {
        btn.addEventListener('click', closeModals);
    });
    
    // Form submission
    departmentForm.addEventListener('submit', handleFormSubmit);
    
    // Modal backdrop clicks
    departmentModal.addEventListener('click', (e) => {
        if (e.target === departmentModal) closeModals();
    });
    employeesModal.addEventListener('click', (e) => {
        if (e.target === employeesModal) closeModals();
    });
    
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
}

// Debounce function for search
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Handle search input
function handleSearch() {
    currentPage = 1;
    loadDepartments();
}

// Handle filter changes
function handleFilterChange() {
    currentPage = 1;
    loadDepartments();
}

// Handle page size change
function handlePageSizeChange() {
    pageSize = parseInt(pageSizeSelect.value);
    currentPage = 1;
    loadDepartments();
}

// Change page
function changePage(newPage) {
    if (newPage >= 1 && newPage <= totalPages) {
        currentPage = newPage;
        loadDepartments();
    }
}

// Make authenticated API request
async function makeAuthenticatedRequest(url, options = {}) {
    const token = localStorage.getItem('accessToken');
    
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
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
        const response = await fetch(url, mergedOptions);
        
        if (response.status === 401) {
            handleLogout();
            return null;
        }
        
        return response;
    } catch (error) {
        console.error('Request failed:', error);
        showMessage('Error de conexión con el servidor', 'error');
        return null;
    }
}

// Load departments from API
async function loadDepartments() {
    showLoading(true);
    
    const searchTerm = searchInput.value.trim();
    const status = statusFilter.value;
    
    const params = new URLSearchParams({
        page: currentPage,
        pageSize: pageSize
    });
    
    if (searchTerm) {
        params.append('search', searchTerm);
    }
    
    if (status) {
        params.append('isActive', status);
    }
    
    const response = await makeAuthenticatedRequest(`${API_BASE_URL}/departments?${params}`);
    
    if (response && response.ok) {
        const data = await response.json();
        departments = data.items || [];
        totalItems = data.total || 0;
        totalPages = Math.ceil(totalItems / pageSize);
        
        renderDepartmentsTable();
        updatePaginationInfo();
    } else {
        showMessage('Error al cargar los departamentos', 'error');
    }
    
    showLoading(false);
}

// Render departments table
function renderDepartmentsTable() {
    if (departments.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center" style="padding: 40px; color: #666; font-style: italic;">
                    No se encontraron departamentos
                </td>
            </tr>
        `;
        return;
    }
    
    tableBody.innerHTML = departments.map(dept => `
        <tr>
            <td>${escapeHtml(dept.name)}</td>
            <td>
                <span class="status-badge ${dept.isActive ? 'status-active' : 'status-inactive'}">
                    ${dept.isActive ? 'Activo' : 'Inactivo'}
                </span>
            </td>
            <td>
                <span class="employee-count" onclick="viewDepartmentEmployees(${dept.id})">
                    ${dept.employeeCount || 0} empleados
                </span>
            </td>
            <td>${formatDate(dept.createdAt)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-sm btn-primary" onclick="editDepartment(${dept.id})">
                        Editar
                    </button>
                    <button class="btn btn-sm ${dept.isActive ? 'btn-danger' : 'btn-success'}" 
                            onclick="toggleDepartmentStatus(${dept.id}, ${!dept.isActive})">
                        ${dept.isActive ? 'Desactivar' : 'Activar'}
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Update pagination info
function updatePaginationInfo() {
    const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const endItem = Math.min(currentPage * pageSize, totalItems);
    
    pageInfo.textContent = `Mostrando ${startItem}-${endItem} de ${totalItems} departamentos`;
    
    document.getElementById('prevPage').disabled = currentPage <= 1;
    document.getElementById('nextPage').disabled = currentPage >= totalPages;
}

// Open create modal
function openCreateModal() {
    isEditing = false;
    currentDepartment = null;
    document.getElementById('modalTitle').textContent = 'Crear Departamento';
    document.getElementById('submitBtn').textContent = 'Crear';
    
    // Reset form
    departmentForm.reset();
    document.getElementById('isActive').checked = true;
    clearFormErrors();
    
    departmentModal.style.display = 'flex';
}

// Edit department
async function editDepartment(id) {
    const department = departments.find(d => d.id === id);
    if (!department) {
        showMessage('Departamento no encontrado', 'error');
        return;
    }
    
    isEditing = true;
    currentDepartment = department;
    document.getElementById('modalTitle').textContent = 'Editar Departamento';
    document.getElementById('submitBtn').textContent = 'Actualizar';
    
    // Populate form
    document.getElementById('name').value = department.name;
    document.getElementById('isActive').checked = department.isActive;
    clearFormErrors();
    
    departmentModal.style.display = 'flex';
}

// Handle form submission
async function handleFormSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(departmentForm);
    const departmentData = {
        name: formData.get('name').trim(),
        isActive: formData.has('isActive')
    };
    
    // Validate form
    if (!validateForm(departmentData)) {
        return;
    }
    
    const submitBtn = document.getElementById('submitBtn');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Guardando...';
    
    try {
        let response;
        
        if (isEditing) {
            response = await makeAuthenticatedRequest(`${API_BASE_URL}/departments/${currentDepartment.id}`, {
                method: 'PUT',
                body: JSON.stringify(departmentData)
            });
        } else {
            response = await makeAuthenticatedRequest(`${API_BASE_URL}/departments`, {
                method: 'POST',
                body: JSON.stringify(departmentData)
            });
        }
        
        if (response && response.ok) {
            showMessage(
                `Departamento ${isEditing ? 'actualizado' : 'creado'} exitosamente`,
                'success'
            );
            closeModals();
            loadDepartments();
        } else if (response) {
            const errorData = await response.json();
            if (response.status === 400 && errorData.errors) {
                displayFormErrors(errorData.errors);
            } else {
                showMessage(errorData.detail || 'Error al guardar el departamento', 'error');
            }
        }
    } catch (error) {
        console.error('Error saving department:', error);
        showMessage('Error al guardar el departamento', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
}

// Validate form
function validateForm(data) {
    clearFormErrors();
    let isValid = true;
    
    if (!data.name) {
        showFieldError('name', 'El nombre es requerido');
        isValid = false;
    } else if (data.name.length < 2) {
        showFieldError('name', 'El nombre debe tener al menos 2 caracteres');
        isValid = false;
    } else if (data.name.length > 100) {
        showFieldError('name', 'El nombre no puede exceder 100 caracteres');
        isValid = false;
    }
    
    return isValid;
}

// Show field error
function showFieldError(fieldName, message) {
    const field = document.getElementById(fieldName);
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    
    field.style.borderColor = '#dc3545';
    field.parentNode.appendChild(errorDiv);
}

// Clear form errors
function clearFormErrors() {
    document.querySelectorAll('.error-message').forEach(el => el.remove());
    document.querySelectorAll('input').forEach(input => {
        input.style.borderColor = '';
    });
}

// Display form errors from server
function displayFormErrors(errors) {
    Object.keys(errors).forEach(field => {
        const fieldName = field.toLowerCase();
        const messages = errors[field];
        if (messages && messages.length > 0) {
            showFieldError(fieldName, messages[0]);
        }
    });
}

// Toggle department status
async function toggleDepartmentStatus(id, newStatus) {
    const department = departments.find(d => d.id === id);
    if (!department) return;
    
    const action = newStatus ? 'activar' : 'desactivar';
    
    if (!confirm(`¿Está seguro que desea ${action} el departamento "${department.name}"?`)) {
        return;
    }
    
    const response = await makeAuthenticatedRequest(`${API_BASE_URL}/departments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify([
            {
                op: 'replace',
                path: '/isActive',
                value: newStatus
            }
        ]),
        headers: {
            'Content-Type': 'application/json-patch+json',
            'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
        }
    });
    
    if (response && response.ok) {
        showMessage(`Departamento ${action}do exitosamente`, 'success');
        loadDepartments();
    } else {
        showMessage(`Error al ${action} el departamento`, 'error');
    }
}

// View department employees
async function viewDepartmentEmployees(departmentId) {
    const department = departments.find(d => d.id === departmentId);
    if (!department) return;
    
    document.getElementById('employeesModalTitle').textContent = `Empleados - ${department.name}`;
    
    const employeesContent = document.getElementById('employeesContent');
    employeesContent.innerHTML = '<div class="loading-spinner"><div class="spinner"></div><p>Cargando empleados...</p></div>';
    
    employeesModal.style.display = 'flex';
    
    const response = await makeAuthenticatedRequest(`${API_BASE_URL}/employees?departmentId=${departmentId}&pageSize=100`);
    
    if (response && response.ok) {
        const data = await response.json();
        const employees = data.items || [];
        
        if (employees.length === 0) {
            employeesContent.innerHTML = '<div class="no-employees">No hay empleados en este departamento</div>';
        } else {
            employeesContent.innerHTML = employees.map(emp => `
                <div class="employee-item">
                    <div class="employee-info">
                        <div class="employee-name">${escapeHtml(emp.firstName)} ${escapeHtml(emp.lastName)}</div>
                        <div class="employee-details">
                            ${escapeHtml(emp.email)} • ${escapeHtml(emp.documentNumber)}
                            <span class="status-badge ${emp.isActive ? 'status-active' : 'status-inactive'}">
                                ${emp.isActive ? 'Activo' : 'Inactivo'}
                            </span>
                        </div>
                    </div>
                </div>
            `).join('');
        }
    } else {
        employeesContent.innerHTML = '<div class="no-employees">Error al cargar los empleados</div>';
    }
}

// Close modals
function closeModals() {
    departmentModal.style.display = 'none';
    employeesModal.style.display = 'none';
    clearFormErrors();
}

// Show loading spinner
function showLoading(show) {
    loadingSpinner.style.display = show ? 'flex' : 'none';
}

// Show message
function showMessage(message, type = 'info') {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message message-${type}`;
    messageDiv.textContent = message;
    
    messageContainer.appendChild(messageDiv);
    
    setTimeout(() => {
        messageDiv.remove();
    }, 5000);
}

// Handle logout
function handleLogout() {
    if (confirm('¿Está seguro que desea cerrar sesión?')) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('tokenExpiry');
        localStorage.removeItem('userEmail');
        window.location.href = 'index.html';
    }
}

// Utility functions
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text ? text.replace(/[&<>"']/g, m => map[m]) : '';
}

function formatDate(dateString) {
    if (!dateString) return '';
    
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('es-ES', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
    } catch (error) {
        return dateString;
    }
}
