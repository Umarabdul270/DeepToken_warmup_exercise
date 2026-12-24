const USE_MOCK_DATA = false;

let mockWorkspace = {
  email: "user@example.com",
  username: "sample-user",
  lists: [
    {
      id: "list-1",
      name: "Weekend",
      editable: 1,
      sharedWith: [],
      items: [
        { id: "task-1", list: "list-1", text: "Buy groceries", done: 0, due: "2027-01-05" },
        { id: "task-2", list: "list-1", text: "Finish UI layout", done: 1, due: null }
      ]
    },
    {
      id: "list-2",
      name: "Team Shared (Read-Only Demo)",
      editable: 0,
      sharedWith: ["user@example.com"],
      items: [
        { id: "task-3", list: "list-2", text: "Review API contract", done: 0, due: null }
      ]
    }
  ]
};


let workspace = { email: "", lists: [] };
let activeListId = null;
let currentFilter = "all"; 


const userEmailEl = document.getElementById("user-email");
const logoutBtn = document.getElementById("logout-btn");
const statusBanner = document.getElementById("workspace-status");

const newListForm = document.getElementById("new-list-form");
const newListInput = document.getElementById("new-list-input");
const listsNav = document.getElementById("lists-nav");

const loadingState = document.getElementById("loading-state");

const noListState = document.getElementById("no-list-state");
const activeListView = document.getElementById("active-list-view");
const activeListTitle = document.getElementById("active-list-title");
const openCountBadge = document.getElementById("open-count-badge");
const readonlyBadge = document.getElementById("readonly-badge");
const listActions = document.getElementById("list-actions");
const renameListBtn = document.getElementById("rename-list-btn");
const deleteListBtn = document.getElementById("delete-list-btn");

const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const addTaskBtn = document.getElementById("add-task-btn");
const taskListEl = document.getElementById("task-list");
const emptyTasksState = document.getElementById("empty-tasks-state");



async function loadWorkspace() {
  try {
    clearBanner();

    if (USE_MOCK_DATA) {
      workspace = JSON.parse(JSON.stringify(mockWorkspace));
    } else {
      workspace = await apiRequest("/api/lists");
    }

    userEmailEl.textContent = workspace.username || workspace.email;

    if (!workspace.lists.some((list) => list.id === activeListId)) {
      activeListId = workspace.lists.length > 0 ? workspace.lists[0].id : null;
    }

    render();
    loadingState.classList.add("hidden");
  } catch (err) {
    if (err.message !== "Unauthorized") {
      loadingState.classList.add("hidden");
      showBanner(err.message);
    }
  }
}

function render() {
  listsNav.innerHTML = "";
  workspace.lists.forEach((list) => {
    const openCount = list.items.filter((item) => item.done === 0).length;

    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `list-nav-btn ${list.id === activeListId ? "active" : ""}`;
    btn.innerHTML = `<span>${escapeHtml(list.name)}</span><span class="badge">${openCount}</span>`;

    btn.addEventListener("click", () => {
      activeListId = list.id;
      render();
    });

    li.appendChild(btn);
    listsNav.appendChild(li);
  });

  
  const currentList = workspace.lists.find((list) => list.id === activeListId);
  if (!currentList) {
    noListState.classList.remove("hidden");
    activeListView.classList.add("hidden");
    return;
  }

  noListState.classList.add("hidden");
  activeListView.classList.remove("hidden");

  // Only an explicit 0 means read-only; a backend without sharing omits `editable`.
  const isEditable = currentList.editable !== 0;
  const openTasksCount = currentList.items.filter((item) => item.done === 0).length;

  activeListTitle.textContent = currentList.name;
  openCountBadge.textContent = `${openTasksCount} open`;

  readonlyBadge.classList.toggle("hidden", isEditable);
  listActions.classList.toggle("hidden", !isEditable);
  taskForm.classList.toggle("hidden", !isEditable);

  taskListEl.innerHTML = "";

  const visibleItems = currentList.items.filter((item) => {
    if (currentFilter === "active") return item.done === 0;
    if (currentFilter === "completed") return item.done === 1;
    return true; 
  });

  if (visibleItems.length === 0) {
    emptyTasksState.classList.remove("hidden");
  } else {
    emptyTasksState.classList.add("hidden");

    visibleItems.forEach((item) => {
      const isDone = item.done === 1;

      const li = document.createElement("li");
      li.className = `task-item ${isDone ? "completed" : ""}`;

      const label = document.createElement("label");
      label.className = "task-label";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "task-checkbox";
      checkbox.checked = isDone;
      checkbox.disabled = !isEditable;
      checkbox.addEventListener("change", () => toggleTask(item.id, !isDone));

      const span = document.createElement("span");
      span.className = "task-text";
      span.textContent = item.text;

      label.append(checkbox, span);
      li.appendChild(label);

      if (isEditable) {
        const actions = document.createElement("div");
        actions.className = "task-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn-secondary btn-sm";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", () => editTask(item));

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "delete-btn";
        delBtn.setAttribute("aria-label", "Delete task");
        delBtn.textContent = "✕";
        delBtn.addEventListener("click", () => deleteTask(item.id));

        actions.append(editBtn, delBtn);
        li.appendChild(actions);
      }

      taskListEl.appendChild(li);
    });
  }
}


newListForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = newListInput.value.trim();
  if (!name) return;

  try {
    if (USE_MOCK_DATA) {
      const newId = "list-" + Date.now();
      mockWorkspace.lists.push({ id: newId, name, editable: 1, sharedWith: [], items: [] });
      activeListId = newId;
    } else {
      const created = await apiRequest("/api/lists", "POST", { name });
      activeListId = created.id;
    }
    newListInput.value = "";
    await loadWorkspace();
  } catch (err) {
    showBanner(err.message);
  }
});

renameListBtn.addEventListener("click", async () => {
  const currentList = workspace.lists.find((l) => l.id === activeListId);
  if (!currentList) return;

  const newName = prompt("Rename list:", currentList.name);
  if (!newName || !newName.trim() || newName.trim() === currentList.name) return;

  try {
    if (USE_MOCK_DATA) {
      const target = mockWorkspace.lists.find((l) => l.id === activeListId);
      if (target) target.name = newName.trim();
    } else {
      await apiRequest(`/api/lists/${activeListId}`, "PATCH", { name: newName.trim() });
    }
    await loadWorkspace();
  } catch (err) {
    showBanner(err.message);
  }
});

deleteListBtn.addEventListener("click", async () => {
  const currentList = workspace.lists.find((l) => l.id === activeListId);
  if (!currentList) return;

  if (!confirm(`Are you sure you want to delete "${currentList.name}"?`)) return;

  try {
    if (USE_MOCK_DATA) {
      mockWorkspace.lists = mockWorkspace.lists.filter((l) => l.id !== activeListId);
    } else {
      await apiRequest(`/api/lists/${activeListId}`, "DELETE", {});
    }
    await loadWorkspace();
  } catch (err) {
    showBanner(err.message);
  }
});


taskForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = taskInput.value.trim();
  if (!text || !activeListId) return;

  addTaskBtn.disabled = true;
  try {
    if (USE_MOCK_DATA) {
      const target = mockWorkspace.lists.find((l) => l.id === activeListId);
      if (target) {
        target.items.push({ id: "task-" + Date.now(), list: activeListId, text, done: 0, due: null });
      }
    } else {
      await apiRequest(`/api/lists/${activeListId}/items`, "POST", { text, due: null });
    }
    taskInput.value = "";
    await loadWorkspace();
  } catch (err) {
    showBanner(err.message);
  } finally {
    addTaskBtn.disabled = false;
  }
});

async function toggleTask(itemId, doneBool) {
  try {
    if (USE_MOCK_DATA) {
      const targetList = mockWorkspace.lists.find((l) => l.id === activeListId);
      const targetItem = targetList?.items.find((i) => i.id === itemId);
      if (targetItem) targetItem.done = doneBool ? 1 : 0;
    } else {
      await apiRequest(`/api/lists/${activeListId}/items/${itemId}`, "PATCH", { done: doneBool });
    }
    await loadWorkspace();
  } catch (err) {
    showBanner(err.message);
  }
}

async function editTask(item) {
  const newText = prompt("Edit task:", item.text);
  if (!newText || !newText.trim() || newText.trim() === item.text) return;

  try {
    if (USE_MOCK_DATA) {
      const targetList = mockWorkspace.lists.find((l) => l.id === activeListId);
      const targetItem = targetList?.items.find((i) => i.id === item.id);
      if (targetItem) targetItem.text = newText.trim();
    } else {
      await apiRequest(`/api/lists/${activeListId}/items/${item.id}`, "PATCH", {
      text: newText.trim(),
      due: item.due || null,
    });
    }
    await loadWorkspace();
    } catch (err) {
      showBanner(err.message);
    }
  }

async function deleteTask(itemId) {
  try {
    if (USE_MOCK_DATA) {
      const targetList = mockWorkspace.lists.find((l) => l.id === activeListId);
      if (targetList) {
        targetList.items = targetList.items.filter((i) => i.id !== itemId);
      }
    } else {
      await apiRequest(`/api/lists/${activeListId}/items/${itemId}`, "DELETE", {});
    }
    await loadWorkspace();
  } catch (err) {
    showBanner(err.message);
  }
}


logoutBtn.addEventListener("click", async () => {
  if (!USE_MOCK_DATA) {
    await apiRequest("/api/logout", "POST", {}).catch(() => {});
  }
  window.location.href = "/index.html";
});

async function apiRequest(url, method = "GET", body = null) {
  const options = { method, headers: {} };

  if (body !== null) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  const response = await fetch(url, options);
  if (response.status === 401) {
    window.location.href = "/index.html";
    throw new Error("Unauthorized");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Request failed. Please try again.");
  }
return data;
}

function showBanner(msg) {
  statusBanner.textContent = msg;
  statusBanner.classList.remove("hidden");
}

function clearBanner() {
  statusBanner.classList.add("hidden");
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentFilter = btn.dataset.filter;

    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    render();
  });
});



loadWorkspace();