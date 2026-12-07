const API_URL = '/api/items';

const itemForm = document.getElementById('itemForm');
const formTitle = document.getElementById('formTitle');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const editIdInput = document.getElementById('editId');
const titleInput = document.getElementById('title');
const categoryInput = document.getElementById('category');
const statusInput = document.getElementById('status');
const itemsList = document.getElementById('itemsList');
const totalBadge = document.getElementById('totalBadge');
const apiAlert = document.getElementById('apiAlert');

function showError(msg) {
  apiAlert.textContent = msg;
  apiAlert.classList.remove('d-none');
}

function hideError() {
  apiAlert.classList.add('d-none');
}

// GET all items from the API and render cards
async function fetchItems() {
  hideError();
  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error('Failed to load items from API.');
    const items = await res.json();
    renderItems(items);
  } catch (err) {
    showError(err.message);
  }
}

function getStatusBadgeClass(status) {
  if (status === 'Completed') return 'bg-success';
  if (status === 'In Progress') return 'bg-warning text-dark';
  return 'bg-secondary';
}

function renderItems(items) {
  totalBadge.textContent = `${items.length} ${items.length === 1 ? 'Item' : 'Items'}`;
  itemsList.innerHTML = '';

  if (items.length === 0) {
    itemsList.innerHTML = `
      <div class="col-12">
        <div class="p-4 bg-white rounded-4 border text-center text-muted">
          No items in the API yet. Add one using the form on the left!
        </div>
      </div>`;
    return;
  }

  items.forEach((item) => {
    const col = document.createElement('div');
    col.className = 'col-md-6';
    col.innerHTML = `
      <div class="card api-card shadow-sm p-3 h-100">
        <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
          <h6 class="fw-bold mb-0">${item.title}</h6>
          <span class="badge ${getStatusBadgeClass(item.status)}">${item.status}</span>
        </div>
        <p class="text-muted small mb-3">Category: <strong>${item.category}</strong></p>
        <div class="d-flex gap-2 mt-auto">
          <button class="btn btn-sm btn-outline-primary" onclick="startEdit(${item.id}, '${encodeURIComponent(item.title)}', '${item.category}', '${item.status}')">
            Edit (PUT)
          </button>
          <button class="btn btn-sm btn-outline-danger" onclick="deleteItem(${item.id})">
            Delete
          </button>
        </div>
      </div>`;
    itemsList.appendChild(col);
  });
}

// POST (create) or PUT (update) on form submit
itemForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError();

  const payload = {
    title: titleInput.value.trim(),
    category: categoryInput.value,
    status: statusInput.value
  };

  if (!payload.title) {
    return showError('Please enter a title before saving.');
  }

  const editingId = editIdInput.value;
  const method = editingId ? 'PUT' : 'POST';
  const url = editingId ? `${API_URL}/${editingId}` : API_URL;

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not save item.');

    resetForm();
    await fetchItems();
  } catch (err) {
    showError(err.message);
  }
});

function startEdit(id, encodedTitle, category, status) {
  editIdInput.value = id;
  titleInput.value = decodeURIComponent(encodedTitle);
  categoryInput.value = category;
  statusInput.value = status;
  formTitle.textContent = `Edit Item #${id}`;
  submitBtn.textContent = 'Update Item (PUT)';
  cancelEditBtn.classList.remove('d-none');
  titleInput.focus();
}

function resetForm() {
  editIdInput.value = '';
  itemForm.reset();
  formTitle.textContent = 'Add New API Item';
  submitBtn.textContent = 'Create Item (POST)';
  cancelEditBtn.classList.add('d-none');
}

cancelEditBtn.addEventListener('click', resetForm);

// DELETE an item by ID
async function deleteItem(id) {
  hideError();
  try {
    const res = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not delete item.');
    await fetchItems();
  } catch (err) {
    showError(err.message);
  }
}

document.getElementById('refreshBtn').addEventListener('click', fetchItems);
window.addEventListener('DOMContentLoaded', fetchItems);