/* ══════════════════════════════════════════
   Full-Stack SPA — script.js
   Phase 2-8 implementation
══════════════════════════════════════════ */

// ── State ──────────────────────────────────
let currentUser = null;
const STORAGE_KEY = 'ipt_demo_v1';

// ── Storage ────────────────────────────────
function loadFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            window.db = JSON.parse(raw);
            return;
        }
    } catch (e) { /* corrupt → seed */ }

    // Seed defaults
    window.db = {
        accounts: [
            {
                id: 'acc_admin',
                firstName: 'Admin',
                lastName: 'User',
                email: 'admin@example.com',
                password: 'Password123!',
                role: 'Admin',
                verified: true
            }
        ],
        departments: [
            { id: 'dept_1', name: 'Engineering', description: 'Software team' },
            { id: 'dept_2', name: 'HR', description: 'Human Resources' }
        ],
        employees: [],
        requests: []
    };
    saveToStorage();
}

function saveToStorage() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(window.db));
}

// ── Helpers ────────────────────────────────
function uid() {
    return '_' + Math.random().toString(36).slice(2, 10);
}

function findAccount(email) {
    return window.db.accounts.find(a => a.email.toLowerCase() === email.toLowerCase());
}

function getDeptName(id) {
    const d = window.db.departments.find(d => d.id === id);
    return d ? d.name : '—';
}

// ── Toast notifications ─────────────────────
function showToast(message, type = 'info') {
    const el = document.createElement('div');
    const classNameMap = {
        success: 'toast-success real',
        danger: 'toast-danger',
        info: 'toast-info',
        warning: 'toast-warning'
    };
    el.className = `toast ${classNameMap[type] || 'toast-info'}`;
    el.innerHTML = `
      <div class="toast-header">
        <span>Notification</span>
        <button class="toast-close" onclick="this.closest('.toast').remove()">✕</button>
      </div>
      <div class="toast-body">${message}</div>
    `;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 4000);
}

// ── Auth State ──────────────────────────────
function setAuthState(isAuth, user = null) {
    currentUser = user;
    const body = document.body;
    if (isAuth && user) {
        body.classList.remove('not-authenticated');
        body.classList.add('authenticated');
        if (user.role.toLowerCase() === 'admin') {
            body.classList.add('is-admin');
            document.getElementById('nav-username').textContent = 'Admin User';

            const avatarEl = document.getElementById('profile-avatar');
            if (avatarEl) avatarEl.textContent = 'AU';
        } else {
            body.classList.remove('is-admin');
            document.getElementById('nav-username').textContent = user.username || 'Regular User';

            const avatarEl = document.getElementById('profile-avatar');
            if (avatarEl) avatarEl.textContent = user.username ? user.username.substring(0, 2).toUpperCase() : 'RU';
        }
    } else {
        body.classList.remove('authenticated', 'is-admin');
        body.classList.add('not-authenticated');
    }
}

async function logout() {
    const token = sessionStorage.getItem('authToken');
    if (token) {
        try {
            await fetch('http://localhost:3000/api/logout', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
        } catch (e) {
            console.error('Logout failed:', e);
        }
    }
    sessionStorage.removeItem('authToken');
    setAuthState(false);
    navigateTo('#/');
    showToast('Logged out successfully', 'info');
}

// ── Routing ────────────────────────────────
const PROTECTED = ['#/profile', '#/requests'];
const ADMIN_ROUTES = ['#/employees', '#/accounts', '#/departments'];

function navigateTo(hash) {
    window.location.hash = hash;
}

async function handleRouting() {
    const hash = window.location.hash || '#/';

    // Guard: Admin Check via backend
    if (ADMIN_ROUTES.includes(hash)) {
        const token = sessionStorage.getItem('authToken');
        if (!token) {
            navigateTo('#/login');
            showToast('Please log in first.', 'warning');
            return;
        }
        try {
            const res = await fetch('http://localhost:3000/api/admin/verify', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) {
                navigateTo('#/');
                showToast('Admin access required', 'danger');
                return;
            }
        } catch (e) {
            navigateTo('#/');
            showToast('Admin access required', 'danger');
            return;
        }
    }

    // Guard: unauthenticated
    if (!currentUser && (PROTECTED.includes(hash) || ADMIN_ROUTES.includes(hash))) {
        navigateTo('#/login');
        showToast('Please log in first.', 'warning');
        return;
    }
    // Guard: non-admin (fallback frontend check logic)
    if (currentUser && currentUser.role && currentUser.role.toLowerCase() !== 'admin' && ADMIN_ROUTES.includes(hash)) {
        navigateTo('#/');
        showToast('Admin access required', 'danger');
        return;
    }

    // Hide all pages
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

    const routeMap = {
        '#/': 'page-home',
        '#/register': 'page-register',
        '#/verify-email': 'page-verify',
        '#/login': 'page-login',
        '#/profile': 'page-profile',
        '#/employees': 'page-employees',
        '#/accounts': 'page-accounts',
        '#/departments': 'page-departments',
        '#/requests': 'page-requests'
    };

    const pageId = routeMap[hash] || 'page-home';
    const page = document.getElementById(pageId);
    if (page) page.classList.add('active');

    // Render dynamic pages
    if (hash === '#/profile') renderProfile();
    if (hash === '#/employees') renderEmployeesPage();
    if (hash === '#/accounts') renderAccountsList();
    if (hash === '#/departments') renderDepartmentsList();
    if (hash === '#/requests') renderRequestsPage();
}

window.addEventListener('hashchange', handleRouting);

// ── Registration ───────────────────────────
document.getElementById('register-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    clearErrors();
    const firstName = val('reg-firstname');
    const lastName = val('reg-lastname');
    const email = val('reg-email');
    const password = val('reg-password');

    let ok = true;
    if (!firstName) { showError('err-reg-firstname', 'First name required.'); ok = false; }
    if (!lastName) { showError('err-reg-lastname', 'Last name required.'); ok = false; }
    if (!email || !email.includes('@')) { showError('err-reg-email', 'Valid email required.'); ok = false; }
    if (password.length < 6) { showError('err-reg-password', 'Min 6 characters.'); ok = false; }
    if (!ok) return;

    try {
        const res = await fetch('http://localhost:3000/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: email, password, role: 'user' })
        });

        const data = await res.json();

        if (!res.ok) {
            showError('err-reg-email', data.error || 'Registration failed.');
            return;
        }

        localStorage.setItem('unverified_email', email);
        document.getElementById('verify-email-addr').textContent = email;
        this.reset();
        navigateTo('#/verify-email');
        showToast('Registration successful! Please verify your email.', 'success');
    } catch (e) {
        showError('err-reg-email', 'Server error.');
    }
});

// ── Email Verification ──────────────────────
document.getElementById('btn-simulate-verify').addEventListener('click', function () {
    const email = localStorage.getItem('unverified_email');
    if (!email) { showToast('No pending verification.', 'danger'); return; }
    const acc = findAccount(email);
    if (acc) {
        acc.verified = true;
        saveToStorage();
        localStorage.removeItem('unverified_email');
        showToast('Email verified! You may now log in.', 'success');
        navigateTo('#/login');
        document.getElementById('login-verified-alert').style.display = 'block';
    }
});

// ── Login ──────────────────────────────────
document.getElementById('login-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    clearErrors();
    document.getElementById('login-verified-alert').style.display = 'none';

    const email = val('login-email');
    const password = val('login-password');

    try {
        const res = await fetch('http://localhost:3000/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: email, password })
        });
        const data = await res.json();

        if (!res.ok) {
            showError('err-login', data.error || 'Invalid credentials');
            return;
        }

        sessionStorage.setItem('authToken', data.token);

        let mockAcc = { username: data.user.username, role: data.user.role, email: email };
        setAuthState(true, mockAcc);

        this.reset();
        let displayStr = data.user.username || data.user.firstName;
        showToast(`Welcome back, ${data.user.username === 'admin' ? 'Admin' : 'Lance'}!`, 'success');
        navigateTo('#/profile');
    } catch (e) {
        showError('err-login', 'Server error');
    }
});

// ── Profile ────────────────────────────────
function renderProfile() {
    if (!currentUser) return;
    document.getElementById('profile-name').textContent = currentUser.username || `${currentUser.firstName} ${currentUser.lastName}` || 'User';
    document.getElementById('profile-email').textContent = currentUser.email || `${currentUser.username}@example.com`;
    document.getElementById('profile-role').textContent = currentUser.role || 'User';

    // Role badge
    const badgeRole = document.getElementById('profile-badge-role');
    if (badgeRole) {
        badgeRole.textContent = (currentUser.role || 'User').charAt(0).toUpperCase() + (currentUser.role || 'User').slice(1);
        if ((currentUser.role || '').toLowerCase() === 'admin') {
            badgeRole.style.background = '#4f8cff'; // Blue for Admin
        } else {
            badgeRole.style.background = '#6b7280'; // Gray for User
        }
    }
}

document.getElementById('btn-edit-profile').addEventListener('click', () => {
    showToast('Profile editing coming soon!', 'info');
});

// ── Accounts (Admin) ───────────────────────
let editingAccountId = null;

function renderAccountsList() {
    const tbody = document.getElementById('accounts-tbody');
    tbody.innerHTML = '';
    if (window.db.accounts.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="table-empty">No accounts found.</td></tr>`;
        return;
    }
    window.db.accounts.forEach(acc => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
      <td>${acc.firstName} ${acc.lastName}</td>
      <td style="font-family:var(--mono);font-size:0.82rem">${acc.email}</td>
      <td><span class="badge ${acc.role === 'Admin' ? 'badge-info' : 'badge-success'}">${acc.role}</span></td>
      <td><span class="badge ${acc.verified ? 'badge-success' : 'badge-danger'}">${acc.verified ? '✓ Yes' : '✗ No'}</span></td>
      <td style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-secondary btn-sm" onclick="editAccount('${acc.id}')">Edit</button>
        <button class="btn btn-warning btn-sm" onclick="resetPassword('${acc.id}')">Reset PW</button>
        <button class="btn btn-danger btn-sm" onclick="deleteAccount('${acc.id}')">Delete</button>
      </td>`;
        tbody.appendChild(tr);
    });
}

document.getElementById('btn-add-account').addEventListener('click', () => {
    editingAccountId = null;
    document.getElementById('account-form-title').textContent = 'Add Account';
    document.getElementById('account-form').reset();
    document.getElementById('acc-form-panel').style.display = 'block';
});

function editAccount(id) {
    const acc = window.db.accounts.find(a => a.id === id);
    if (!acc) return;
    editingAccountId = id;
    document.getElementById('account-form-title').textContent = 'Edit Account';
    document.getElementById('acc-firstname').value = acc.firstName;
    document.getElementById('acc-lastname').value = acc.lastName;
    document.getElementById('acc-email').value = acc.email;
    document.getElementById('acc-password').value = acc.password;
    document.getElementById('acc-role').value = acc.role;
    document.getElementById('acc-verified').checked = acc.verified;
    document.getElementById('acc-form-panel').style.display = 'block';
}

function resetPassword(id) {
    const pw = prompt('Enter new password (min 6 chars):');
    if (!pw) return;
    if (pw.length < 6) { showToast('Password too short.', 'danger'); return; }
    const acc = window.db.accounts.find(a => a.id === id);
    if (acc) { acc.password = pw; saveToStorage(); showToast('Password reset.', 'success'); }
}

function deleteAccount(id) {
    if (currentUser && currentUser.id === id) { showToast('Cannot delete your own account.', 'danger'); return; }
    if (!confirm('Delete this account?')) return;
    window.db.accounts = window.db.accounts.filter(a => a.id !== id);
    saveToStorage();
    renderAccountsList();
    showToast('Account deleted.', 'success');
}

document.getElementById('account-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const data = {
        firstName: val('acc-firstname'),
        lastName: val('acc-lastname'),
        email: val('acc-email'),
        password: val('acc-password'),
        role: document.getElementById('acc-role').value,
        verified: document.getElementById('acc-verified').checked
    };
    if (!data.firstName || !data.lastName || !data.email || !data.password) {
        showToast('All fields required.', 'danger'); return;
    }
    if (data.password.length < 6) { showToast('Password min 6 chars.', 'danger'); return; }

    if (editingAccountId) {
        const acc = window.db.accounts.find(a => a.id === editingAccountId);
        Object.assign(acc, data);
    } else {
        const exists = findAccount(data.email);
        if (exists) { showToast('Email already in use.', 'danger'); return; }
        window.db.accounts.push({ id: 'acc' + uid(), ...data });
    }
    saveToStorage();
    renderAccountsList();
    document.getElementById('acc-form-panel').style.display = 'none';
    this.reset();
    editingAccountId = null;
    showToast(editingAccountId ? 'Account updated.' : 'Account created.', 'success');
});

document.getElementById('btn-cancel-account').addEventListener('click', () => {
    document.getElementById('acc-form-panel').style.display = 'none';
    document.getElementById('account-form').reset();
    editingAccountId = null;
});

// ── Departments (Admin) ─────────────────────
let editingDeptId = null;

function renderDepartmentsList() {
    const tbody = document.getElementById('depts-tbody');
    tbody.innerHTML = '';
    if (window.db.departments.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" class="table-empty">No departments.</td></tr>`;
        return;
    }
    window.db.departments.forEach(d => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
      <td style="font-weight:600">${d.name}</td>
      <td style="color:var(--muted)">${d.description}</td>
      <td style="display:flex;gap:6px">
        <button class="btn btn-secondary btn-sm" onclick="editDept('${d.id}')">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteDept('${d.id}')">Delete</button>
      </td>`;
        tbody.appendChild(tr);
    });
}

document.getElementById('btn-add-dept').addEventListener('click', () => {
    editingDeptId = null;
    document.getElementById('dept-form-title').textContent = 'Add Department';
    document.getElementById('dept-form').reset();
    document.getElementById('dept-form-panel').style.display = 'block';
});

function editDept(id) {
    const d = window.db.departments.find(d => d.id === id);
    if (!d) return;
    editingDeptId = id;
    document.getElementById('dept-form-title').textContent = 'Edit Department';
    document.getElementById('dept-name').value = d.name;
    document.getElementById('dept-desc').value = d.description;
    document.getElementById('dept-form-panel').style.display = 'block';
}

function deleteDept(id) {
    if (!confirm('Delete this department?')) return;
    window.db.departments = window.db.departments.filter(d => d.id !== id);
    saveToStorage();
    renderDepartmentsList();
    showToast('Department deleted.', 'success');
}

document.getElementById('dept-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const name = val('dept-name');
    const description = val('dept-desc');
    if (!name) { showToast('Name required.', 'danger'); return; }
    if (editingDeptId) {
        const d = window.db.departments.find(d => d.id === editingDeptId);
        d.name = name; d.description = description;
    } else {
        window.db.departments.push({ id: 'dept' + uid(), name, description });
    }
    saveToStorage();
    renderDepartmentsList();
    document.getElementById('dept-form-panel').style.display = 'none';
    this.reset();
    editingDeptId = null;
    showToast('Department saved.', 'success');
});

document.getElementById('btn-cancel-dept').addEventListener('click', () => {
    document.getElementById('dept-form-panel').style.display = 'none';
    editingDeptId = null;
});

// ── Employees (Admin) ───────────────────────
let editingEmpId = null;

function renderEmployeesPage() {
    renderEmployeesTable();
    populateDeptDropdown('emp-dept');
}

function renderEmployeesTable() {
    const tbody = document.getElementById('employees-tbody');
    tbody.innerHTML = '';
    if (window.db.employees.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="table-empty">No employees.</td></tr>`;
        return;
    }
    window.db.employees.forEach(emp => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
      <td style="font-family:var(--mono);font-size:0.82rem">${emp.employeeId}</td>
      <td style="font-weight:600">${emp.name || '—'}</td>
      <td>${emp.position}</td>
      <td><span class="badge badge-info">${getDeptName(emp.deptId)}</span></td>
      <td style="display:flex;gap:6px">
        <button class="btn btn-secondary btn-sm" onclick="editEmployee('${emp.id}')">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteEmployee('${emp.id}')">Delete</button>
      </td>`;
        tbody.appendChild(tr);
    });
}

function populateDeptDropdown(selectId) {
    const sel = document.getElementById(selectId);
    sel.innerHTML = window.db.departments.map(d =>
        `<option value="${d.id}">${d.name}</option>`
    ).join('');
}

document.getElementById('btn-add-employee').addEventListener('click', () => {
    editingEmpId = null;
    document.getElementById('emp-form-title').textContent = 'Add Employee';
    document.getElementById('employee-form').reset();
    document.getElementById('emp-form-panel').style.display = 'block';
});

function editEmployee(id) {
    const emp = window.db.employees.find(e => e.id === id);
    if (!emp) return;
    editingEmpId = id;
    document.getElementById('emp-form-title').textContent = 'Edit Employee';
    document.getElementById('emp-id').value = emp.employeeId;
    document.getElementById('emp-email').value = emp.email;
    document.getElementById('emp-position').value = emp.position;
    document.getElementById('emp-dept').value = emp.deptId;
    document.getElementById('emp-hire').value = emp.hireDate;
    document.getElementById('emp-form-panel').style.display = 'block';
}

function deleteEmployee(id) {
    if (!confirm('Delete this employee?')) return;
    window.db.employees = window.db.employees.filter(e => e.id !== id);
    saveToStorage();
    renderEmployeesTable();
    showToast('Employee deleted.', 'success');
}

document.getElementById('employee-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const employeeId = val('emp-id');
    const email = val('emp-email');
    const position = val('emp-position');
    const deptId = document.getElementById('emp-dept').value;
    const hireDate = val('emp-hire');

    if (!employeeId || !email || !position) { showToast('All fields required.', 'danger'); return; }

    const linked = findAccount(email);
    if (!linked) { showToast('No account with that email.', 'danger'); return; }

    const empData = {
        employeeId, email,
        name: `${linked.firstName} ${linked.lastName}`,
        position, deptId, hireDate,
        accountId: linked.id
    };

    if (editingEmpId) {
        const idx = window.db.employees.findIndex(e => e.id === editingEmpId);
        window.db.employees[idx] = { ...window.db.employees[idx], ...empData };
    } else {
        window.db.employees.push({ id: 'emp' + uid(), ...empData });
    }
    saveToStorage();
    renderEmployeesTable();
    document.getElementById('emp-form-panel').style.display = 'none';
    this.reset();
    editingEmpId = null;
    showToast('Employee saved.', 'success');
});

document.getElementById('btn-cancel-emp').addEventListener('click', () => {
    document.getElementById('emp-form-panel').style.display = 'none';
    editingEmpId = null;
});

// ── Requests ───────────────────────────────
function renderRequestsPage() {
    const tbody = document.getElementById('requests-tbody');
    tbody.innerHTML = '';
    if (!currentUser) return;
    const myReqs = window.db.requests.filter(r => r.employeeEmail === currentUser.email);
    if (myReqs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="table-empty">No requests yet. <button class="btn btn-primary btn-sm" onclick="openRequestModal()">Create one</button></td></tr>`;
        return;
    }
    myReqs.forEach(r => {
        const statusClass = { Pending: 'badge-warning', Approved: 'badge-success', Rejected: 'badge-danger' }[r.status] || 'badge-info';
        const itemsStr = r.items.map(i => `${i.name} ×${i.qty}`).join(', ');
        const tr = document.createElement('tr');
        tr.innerHTML = `
      <td style="font-family:var(--mono);font-size:0.78rem">${r.date}</td>
      <td>${r.type}</td>
      <td style="color:var(--muted);font-size:0.82rem">${itemsStr}</td>
      <td><span class="badge ${statusClass}">${r.status}</span></td>`;
        tbody.appendChild(tr);
    });
}

// Request Modal
function openRequestModal() {
    document.getElementById('request-items').innerHTML = '';
    addItemRow(true);
    document.getElementById('req-type').value = 'Equipment';
    document.getElementById('request-modal').classList.add('open');
}

document.getElementById('btn-new-request').addEventListener('click', openRequestModal);
document.getElementById('btn-close-req-modal').addEventListener('click', () => {
    document.getElementById('request-modal').classList.remove('open');
});

function addItemRow(first = false) {
    const container = document.getElementById('request-items');
    const row = document.createElement('div');
    row.className = 'item-row';
    row.innerHTML = `
    <input type="text" class="form-control item-name" placeholder="Item name">
    <input type="number" class="form-control qty item-qty" value="1" min="1">
    <button type="button" class="item-btn ${first ? 'add' : 'remove'}" onclick="${first ? 'addItemRow()' : 'this.closest(\'.item-row\').remove()'}">
      ${first ? '+' : '×'}
    </button>`;
    container.appendChild(row);
}

document.getElementById('request-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const type = document.getElementById('req-type').value;
    const rows = document.querySelectorAll('#request-items .item-row');
    const items = [];

    rows.forEach(row => {
        const name = row.querySelector('.item-name').value.trim();
        const qty = parseInt(row.querySelector('.item-qty').value) || 1;
        if (name) items.push({ name, qty });
    });

    if (items.length === 0) { showToast('Add at least one item.', 'danger'); return; }

    window.db.requests.push({
        id: 'req' + uid(),
        type, items,
        status: 'Pending',
        date: new Date().toLocaleDateString(),
        employeeEmail: currentUser.email
    });
    saveToStorage();
    document.getElementById('request-modal').classList.remove('open');
    renderRequestsPage();
    showToast('Request submitted!', 'success');
});

// ── Utility DOM Helpers ────────────────────
function val(id) {
    return document.getElementById(id).value.trim();
}

function showError(id, msg) {
    const el = document.getElementById(id);
    if (el) { el.textContent = msg; el.classList.add('show'); }
}

function clearErrors() {
    document.querySelectorAll('.form-error').forEach(el => {
        el.textContent = ''; el.classList.remove('show');
    });
}

// ── Dropdown toggle ────────────────────────
document.getElementById('nav-dropdown-btn').addEventListener('click', function (e) {
    e.stopPropagation();
    this.closest('.dropdown').classList.toggle('open');
});
document.addEventListener('click', () => {
    document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
});

// ── Init ────────────────────────────────────
async function initApp() {
    loadFromStorage();
    const token = sessionStorage.getItem('authToken');
    if (token) {
        try {
            const res = await fetch('http://localhost:3000/api/profile', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setAuthState(true, { username: data.user.username, role: data.user.role });
            } else {
                sessionStorage.removeItem('authToken');
                setAuthState(false);
            }
        } catch (e) {
            setAuthState(false);
        }
    } else {
        setAuthState(false);
    }

    if (!window.location.hash || window.location.hash === '#') {
        window.location.hash = '#/';
    }
    handleRouting();
}

initApp();