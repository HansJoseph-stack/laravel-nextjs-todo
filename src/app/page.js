"use client";

import { useState, useEffect, useCallback } from "react";

export default function Home() {
  // State variables
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter States
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // 'all', 'active', 'completed'
  const [priorityFilter, setPriorityFilter] = useState("all"); // 'all', 'low', 'medium', 'high'
  const [categoryFilter, setCategoryFilter] = useState("all"); // 'all', 'Work', 'Personal', etc.

  // New Task Form State
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [newDueDate, setNewDueDate] = useState("");
  const [newCategory, setNewCategory] = useState("");

  // Edit Task State
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState("medium");
  const [editDueDate, setEditDueDate] = useState("");
  const [editCategory, setEditCategory] = useState("");

  // Fetch Tasks with filters
  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      
      // Build query string
      const params = new URLSearchParams();
      if (statusFilter === "active") params.append("is_completed", "false");
      if (statusFilter === "completed") params.append("is_completed", "true");
      if (priorityFilter !== "all") params.append("priority", priorityFilter);
      if (categoryFilter !== "all") params.append("category", categoryFilter);
      if (search.trim()) params.append("search", search);

      const response = await fetch(`/api/tasks?${params.toString()}`);
      if (!response.ok) {
        throw new Error("Failed to fetch tasks");
      }
      const data = await response.json();
      setTasks(data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Could not load tasks. Please verify database connection.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, categoryFilter, search]);

  // Fetch tasks on initial render and filter change
  useEffect(() => {
    // Debounce search input to avoid hitting backend on every keystroke
    const handler = setTimeout(() => {
      fetchTasks();
    }, 300);

    return () => clearTimeout(handler);
  }, [fetchTasks]);

  // Get list of unique categories for category filters
  const categoriesList = ["Work", "Personal", "Shopping", "Fitness", "Urgent"];

  // Add Task
  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          description: newDescription,
          priority: newPriority,
          due_date: newDueDate || null,
          category: newCategory || null,
        }),
      });

      if (!response.ok) throw new Error("Failed to add task");

      // Reset form
      setNewTitle("");
      setNewDescription("");
      setNewPriority("medium");
      setNewDueDate("");
      setNewCategory("");
      
      // Refresh list
      fetchTasks();
    } catch (err) {
      console.error(err);
      alert("Error adding task");
    }
  };

  // Toggle Complete status
  const handleToggleComplete = async (task) => {
    try {
      // Optimistic update
      setTasks((prevTasks) =>
        prevTasks.map((t) =>
          t.id === task.id ? { ...t, is_completed: !t.is_completed } : t
        )
      );

      const response = await fetch(`/api/tasks/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          is_completed: !task.is_completed,
        }),
      });

      if (!response.ok) throw new Error("Failed to toggle completion");
      fetchTasks(); // sync with database
    } catch (err) {
      console.error(err);
      fetchTasks(); // revert changes
    }
  };

  // Start Editing
  const startEditing = (task) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDescription(task.description || "");
    setEditPriority(task.priority);
    setEditDueDate(task.due_date ? task.due_date.substring(0, 16) : "");
    setEditCategory(task.category || "");
  };

  // Save Task Edit
  const handleSaveEdit = async (id) => {
    if (!editTitle.trim()) return;

    try {
      const response = await fetch(`/api/tasks/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
          priority: editPriority,
          due_date: editDueDate || null,
          category: editCategory || null,
        }),
      });

      if (!response.ok) throw new Error("Failed to update task");

      setEditingId(null);
      fetchTasks();
    } catch (err) {
      console.error(err);
      alert("Error saving task");
    }
  };

  // Delete Task
  const handleDeleteTask = async (id) => {
    if (!confirm("Are you sure you want to delete this task?")) return;

    try {
      const response = await fetch(`/api/tasks/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete task");

      fetchTasks();
    } catch (err) {
      console.error(err);
      alert("Error deleting task");
    }
  };

  // Date Formatting Helper
  const formatDueDate = (dateStr) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const today = new Date();
    
    // Reset hours for day comparisons
    const todayReset = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const dateReset = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    
    const diffTime = dateReset - todayReset;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const formattedTime = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (diffDays < 0) {
      return { text: `Overdue (${date.toLocaleDateString()})`, type: "overdue" };
    } else if (diffDays === 0) {
      return { text: `Today at ${formattedTime}`, type: "today" };
    } else if (diffDays === 1) {
      return { text: `Tomorrow at ${formattedTime}`, type: "tomorrow" };
    } else {
      return { text: `${date.toLocaleDateString()} at ${formattedTime}`, type: "upcoming" };
    }
  };

  // Calculate statistics
  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.is_completed).length;
  const pendingCount = totalCount - completedCount;
  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="container">
      {/* Background blobs */}
      <div className="ambient-bg">
        <div className="blob-1"></div>
        <div className="blob-2"></div>
      </div>

      {/* Title & Branding */}
      <header className="header">
        <div className="title-area">
          <h1>Caluya, Hans Joseph T.</h1>
          <p>192.168.20.165/24</p>
        </div>
      </header>

      {/* Statistics Banner */}
      <div className="glass-panel stats-bar">
        <div className="stat-item">
          <span className="stat-label">Total</span>
          <span className="stat-value">{totalCount}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Pending</span>
          <span className="stat-value pending">{pendingCount}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Completed</span>
          <span className="stat-value completed">{completedCount}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Progress</span>
          <span className="stat-value" style={{ color: "var(--primary-hover)" }}>{completionRate}%</span>
        </div>
        <div className="progress-container">
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${completionRate}%` }}></div>
          </div>
        </div>
      </div>

      {/* Task Creator Form (Glassmorphic) */}
      <div className="glass-panel">
        <h2 className="form-title">Create New Task</h2>
        <form onSubmit={handleAddTask} className="task-form">
          <div className="form-group-full">
            <input
              type="text"
              placeholder="What needs to be done?"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div className="form-group-full">
            <textarea
              placeholder="Description (optional)"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className="input-field textarea-field"
            />
          </div>
          <div className="form-row">
            <div className="form-select-wrapper">
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value)}
                className="form-select"
              >
                <option value="low">Priority: Low</option>
                <option value="medium">Priority: Medium</option>
                <option value="high">Priority: High</option>
              </select>
            </div>
            <div className="form-select-wrapper">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="form-select"
              >
                <option value="">No Category</option>
                {categoriesList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <input
                type="datetime-local"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="input-field"
                title="Due Date"
              />
            </div>
          </div>
          <button type="submit" className="form-submit-btn">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add Task
          </button>
        </form>
      </div>

      {/* Search & Filters */}
      <div className="filter-strip">
        <div className="search-wrap">
          <svg
            className="search-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field search-input"
          />
        </div>
        
        {/* Status filters */}
        <div className="filter-group">
          <button
            onClick={() => setStatusFilter("all")}
            className={`filter-btn ${statusFilter === "all" ? "active" : ""}`}
          >
            All
          </button>
          <button
            onClick={() => setStatusFilter("active")}
            className={`filter-btn ${statusFilter === "active" ? "active" : ""}`}
          >
            Active
          </button>
          <button
            onClick={() => setStatusFilter("completed")}
            className={`filter-btn ${statusFilter === "completed" ? "active" : ""}`}
          >
            Completed
          </button>
        </div>

        {/* Priority Filter */}
        <div className="filter-group">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="form-select"
            style={{ padding: '6px 12px', fontSize: '0.85rem', borderRadius: '99px' }}
          >
            <option value="all">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
      </div>

      {/* Category Pills Strip */}
      <div className="category-filter-wrap">
        <button
          onClick={() => setCategoryFilter("all")}
          className={`category-pill ${categoryFilter === "all" ? "active" : ""}`}
        >
          All Categories
        </button>
        {categoriesList.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`category-pill ${categoryFilter === cat ? "active" : ""}`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="tasks-list">
        {loading ? (
          <div className="no-tasks">
            <div className="no-tasks-icon">⏳</div>
            <p>Loading tasks from database...</p>
          </div>
        ) : error ? (
          <div className="no-tasks" style={{ borderColor: 'var(--priority-high)' }}>
            <div className="no-tasks-icon" style={{ color: 'var(--priority-high)' }}>⚠️</div>
            <p style={{ color: 'var(--priority-high)' }}>{error}</p>
            <button onClick={fetchTasks} className="btn-secondary" style={{ marginTop: '16px' }}>Retry Connection</button>
          </div>
        ) : tasks.length === 0 ? (
          <div className="no-tasks">
            <div className="no-tasks-icon">🎯</div>
            <p>No tasks found. Create one above to get started!</p>
          </div>
        ) : (
          tasks.map((task) => {
            const dueDateInfo = formatDueDate(task.due_date);
            const isEditing = editingId === task.id;

            return (
              <div
                key={task.id}
                className={`task-item priority-${task.priority} ${
                  task.is_completed ? "completed" : ""
                }`}
              >
                {isEditing ? (
                  // Inline Editing Panel
                  <div className="edit-form-wrap">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="input-field"
                      placeholder="Title"
                      required
                    />
                    <textarea
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="input-field textarea-field"
                      placeholder="Description"
                    />
                    <div className="form-row">
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value)}
                        className="form-select"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        className="form-select"
                      >
                        <option value="">No Category</option>
                        {categoriesList.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      <input
                        type="datetime-local"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        className="input-field"
                      />
                    </div>
                    <div className="edit-actions">
                      <button
                        onClick={() => setEditingId(null)}
                        className="btn-secondary"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleSaveEdit(task.id)}
                        className="btn-primary-sm"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  // Normal Task Display
                  <>
                    {/* Completion Checkbox */}
                    <div className="checkbox-container">
                      <button
                        onClick={() => handleToggleComplete(task)}
                        className="custom-checkbox"
                        aria-label="Toggle Complete"
                      >
                        <div className="checkmark"></div>
                      </button>
                    </div>

                    {/* Task Content */}
                    <div className="task-content-block">
                      <div className="task-header-row">
                        <h3 className="task-title">{task.title}</h3>
                      </div>
                      
                      {task.description && (
                        <p className="task-desc">{task.description}</p>
                      )}

                      <div className="task-meta-row">
                        {/* Priority Badge */}
                        <span className={`badge priority-${task.priority}`}>
                          {task.priority}
                        </span>

                        {/* Category Badge */}
                        {task.category && (
                          <span className="badge category">{task.category}</span>
                        )}

                        {/* Due Date Indicator */}
                        {dueDateInfo && (
                          <span className={`meta-date ${dueDateInfo.type}`}>
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              style={{ marginRight: '2px', display: 'inline' }}
                            >
                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            {dueDateInfo.text}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions Panel */}
                    <div className="task-actions">
                      {/* Edit Button */}
                      <button
                        onClick={() => startEditing(task)}
                        className="action-btn"
                        title="Edit Task"
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                        </svg>
                      </button>

                      {/* Delete Button */}
                      <button
                        onClick={() => handleDeleteTask(task.id)}
                        className="action-btn delete"
                        title="Delete Task"
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          <line x1="10" y1="11" x2="10" y2="17" />
                          <line x1="14" y1="11" x2="14" y2="17" />
                        </svg>
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
