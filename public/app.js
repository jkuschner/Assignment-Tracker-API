const TOKEN_KEY = 'cpsc449_jwt';
const USER_KEY = 'cpsc449_user';

const authSection = document.getElementById('authSection');
const appDashboard = document.getElementById('appDashboard');
const userStatus = document.getElementById('userStatus');
const statusBanner = document.getElementById('statusBanner');
const apiOutput = document.getElementById('apiOutput');
const lastEndpoint = document.getElementById('lastEndpoint');

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getUser() {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  renderSession();
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  renderSession();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showBanner(message, isError = false) {
  statusBanner.textContent = message;
  statusBanner.className = `banner ${isError ? 'banner-error' : 'banner-success'}`;
}

async function apiFetch(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  // Only set Content-Type when sending a JSON body (avoids Express empty-JSON error)
  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json();

  lastEndpoint.textContent = `${options.method || 'GET'} ${url} → ${res.status}`;
  apiOutput.textContent = JSON.stringify(data, null, 2);

  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

function renderSession() {
  const token = getToken();
  const user = getUser();

  if (token && user) {
    const roleClass = user.role === 'instructor' ? 'badge-instructor' : 'badge-student';
    userStatus.innerHTML = `
      <span>Logged in as <strong>${escapeHtml(user.name)}</strong></span>
      <span class="badge ${roleClass}">${escapeHtml(user.role)}</span>
      <button id="logoutBtn" class="btn btn-secondary">Logout</button>
    `;
    document.getElementById('logoutBtn').addEventListener('click', () => {
      clearSession();
      showBanner('Logged out.');
    });

    authSection.classList.add('hidden');
    appDashboard.classList.remove('hidden');
    loadTasks();
    loadCourses();
    loadHolidays();
  } else {
    userStatus.innerHTML = `<span class="badge badge-muted">Not Logged In</span>`;
    authSection.classList.remove('hidden');
    appDashboard.classList.add('hidden');
  }
}

// --- Auth ---
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('loginEmail').value.trim(),
        password: document.getElementById('loginPassword').value,
      }),
    });
    setSession(data.token, data.user);
    showBanner(`Welcome back, ${data.user.name} (${data.user.role})!`);
    e.target.reset();
  } catch (err) {
    showBanner(err.message, true);
  }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('regName').value.trim(),
        email: document.getElementById('regEmail').value.trim(),
        password: document.getElementById('regPassword').value,
        role: document.getElementById('regRole').value,
      }),
    });
    setSession(data.token, data.user);
    showBanner(`Registered and logged in as ${data.user.name} (${data.user.role})!`);
    e.target.reset();
  } catch (err) {
    showBanner(err.message, true);
  }
});

// --- Tasks CRUD + AI Breakdown ---
async function loadTasks() {
  const list = document.getElementById('taskList');
  try {
    const res = await apiFetch('/api/tasks');
    if (res.data.length === 0) {
      list.innerHTML = '<p class="hint">No tasks yet. Create one above!</p>';
      return;
    }

    list.innerHTML = res.data
      .map((task) => {
        const due = task.dueDate ? task.dueDate.split('T')[0] : 'No due date';
        const subtasksHtml =
          task.subtasks && task.subtasks.length
            ? `<ul class="subtasks">
                ${task.subtasks
                  .map(
                    (st, idx) => `
                  <li>
                    <label class="${st.completed ? 'subtask-done' : ''}">
                      <input type="checkbox" ${st.completed ? 'checked' : ''}
                        onchange="toggleSubtask('${task._id}', ${idx}, this.checked)" />
                      ${escapeHtml(st.title)}
                    </label>
                  </li>`
                  )
                  .join('')}
              </ul>`
            : '';

        return `
          <div class="item">
            <div class="item-top">
              <div class="item-title">${escapeHtml(task.title)}</div>
              <span class="badge badge-muted">${escapeHtml(task.difficulty)}</span>
            </div>
            <div class="item-meta">Due: ${escapeHtml(due)} | Status: ${escapeHtml(task.status)}</div>
            ${task.description ? `<div>${escapeHtml(task.description)}</div>` : ''}
            ${subtasksHtml}
            <div class="item-actions">
              <select onchange="updateTaskStatus('${task._id}', this.value)">
                <option value="not_started" ${task.status === 'not_started' ? 'selected' : ''}>not_started</option>
                <option value="in_progress" ${task.status === 'in_progress' ? 'selected' : ''}>in_progress</option>
                <option value="completed" ${task.status === 'completed' ? 'selected' : ''}>completed</option>
              </select>
              <button class="btn btn-ai" onclick="generateAiPlan('${task._id}', this)">AI Study Plan</button>
              <button class="btn btn-danger" onclick="deleteTask('${task._id}')">Delete</button>
            </div>
          </div>`;
      })
      .join('');
  } catch (err) {
    list.innerHTML = `<p class="hint">${escapeHtml(err.message)}</p>`;
  }
}

document.getElementById('createTaskForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const dueVal = document.getElementById('taskDueDate').value;
    await apiFetch('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('taskTitle').value.trim(),
        description: document.getElementById('taskDesc').value.trim(),
        difficulty: document.getElementById('taskDifficulty').value,
        status: document.getElementById('taskStatus').value,
        dueDate: dueVal || null,
      }),
    });
    showBanner('Task created!');
    e.target.reset();
    loadTasks();
  } catch (err) {
    showBanner(err.message, true);
  }
});

window.updateTaskStatus = async (id, status) => {
  try {
    await apiFetch(`/api/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    showBanner(`Task status updated to "${status}".`);
    loadTasks();
  } catch (err) {
    showBanner(err.message, true);
  }
};

window.toggleSubtask = async (taskId, subtaskIdx, completed) => {
  try {
    const taskRes = await apiFetch(`/api/tasks/${taskId}`);
    const subtasks = taskRes.data.subtasks.map((st, idx) =>
      idx === subtaskIdx ? { ...st, completed } : st
    );
    await apiFetch(`/api/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({ subtasks }),
    });
    loadTasks();
  } catch (err) {
    showBanner(err.message, true);
  }
};

window.generateAiPlan = async (id, btn) => {
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Generating...';
  try {
    await apiFetch(`/api/tasks/${id}/ai-breakdown`, { method: 'POST' });
    showBanner('AI study plan generated via Google Gemini!');
    loadTasks();
  } catch (err) {
    showBanner(err.message, true);
    btn.disabled = false;
    btn.textContent = originalText;
  }
};

window.deleteTask = async (id) => {
  try {
    await apiFetch(`/api/tasks/${id}`, { method: 'DELETE' });
    showBanner('Task deleted.');
    loadTasks();
  } catch (err) {
    showBanner(err.message, true);
  }
};

document.getElementById('refreshTasksBtn').addEventListener('click', loadTasks);

// --- Courses & RBAC ---
async function loadCourses() {
  const list = document.getElementById('courseList');
  try {
    const res = await apiFetch('/api/courses');
    if (res.data.length === 0) {
      list.innerHTML = '<p class="hint">No courses created yet.</p>';
      return;
    }

    list.innerHTML = res.data
      .map(
        (c) => `
      <div class="item">
        <div class="item-top">
          <div class="item-title">${escapeHtml(c.course_code)} — ${escapeHtml(c.title)}</div>
          <span class="badge badge-muted">${escapeHtml(c.term || 'N/A')}</span>
        </div>
        <div class="item-meta">Instructor: ${escapeHtml(c.instructor_id?.name || 'Unknown')}</div>
        ${c.description ? `<div>${escapeHtml(c.description)}</div>` : ''}
      </div>`
      )
      .join('');
  } catch (err) {
    list.innerHTML = `<p class="hint">${escapeHtml(err.message)}</p>`;
  }
}

document.getElementById('createCourseForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiFetch('/api/courses', {
      method: 'POST',
      body: JSON.stringify({
        course_code: document.getElementById('courseCode').value.trim(),
        term: document.getElementById('courseTerm').value.trim(),
        title: document.getElementById('courseTitle').value.trim(),
        description: document.getElementById('courseDesc').value.trim(),
      }),
    });
    showBanner('Course created (Instructor RBAC check passed)!');
    e.target.reset();
    loadCourses();
  } catch (err) {
    showBanner(err.message, true);
  }
});

document.getElementById('refreshCoursesBtn').addEventListener('click', loadCourses);

// --- Public Holidays (Nager.Date) ---
async function loadHolidays() {
  const list = document.getElementById('holidayList');
  try {
    const res = await apiFetch('/api/calendar/holidays');
    if (!res.data || res.data.length === 0) {
      list.innerHTML = '<p class="hint">No upcoming holidays found for this year.</p>';
      return;
    }
    list.innerHTML = res.data
      .map(
        (h) => `
      <div class="item">
        <div class="item-title">${escapeHtml(h.name)}</div>
        <div class="item-meta">${escapeHtml(h.date)} (${escapeHtml(h.countryCode)})</div>
      </div>`
      )
      .join('');
  } catch (err) {
    list.innerHTML = `<p class="hint">${escapeHtml(err.message)}</p>`;
  }
}

document.getElementById('loadHolidaysBtn').addEventListener('click', loadHolidays);

document.getElementById('checkDateForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const date = document.getElementById('holidayCheckDate').value;
  const resultBox = document.getElementById('holidayCheckResult');
  try {
    const res = await apiFetch(`/api/calendar/check-date?date=${encodeURIComponent(date)}`);
    resultBox.textContent = res.message;
    resultBox.classList.remove('hidden');
  } catch (err) {
    showBanner(err.message, true);
  }
});

// Initialize on load
renderSession();