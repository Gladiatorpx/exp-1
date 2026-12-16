import React, { useEffect, useMemo, useState } from "react";

const TASKS_KEY = "daylight-todo-tasks-v1";
const THEME_KEY = "daylight-todo-theme-v1";

const CATEGORIES = ["Personal", "Work", "Study", "Health", "Other"];
const PRIORITIES = ["Low", "Medium", "High"];

function readTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(TASKS_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function makeId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(dateString) {
  if (!dateString) return "No due date";
  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function Icon({ children, className = "" }) {
  return <span aria-hidden="true" className={`icon ${className}`}>{children}</span>;
}

const initialForm = {
  title: "",
  notes: "",
  category: "Personal",
  priority: "Medium",
  dueDate: "",
};

export default function App() {
  const [tasks, setTasks] = useState(readTasks);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) || "light";
    } catch {
      return "light";
    }
  });
  const [filter, setFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.error("Could not save tasks to local storage:", error);
    }
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // The app still works if browser storage is unavailable.
    }
  }, [theme]);

  const today = localDateString();
  const completedCount = tasks.filter((task) => task.completed).length;
  const activeCount = tasks.length - completedCount;
  const todayCount = tasks.filter(
    (task) => !task.completed && task.dueDate === today
  ).length;
  const completion = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;

  const visibleTasks = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return tasks
      .filter((task) => {
        if (filter === "active" && task.completed) return false;
        if (filter === "completed" && !task.completed) return false;
        if (filter === "today" && task.dueDate !== today) return false;
        if (filter === "upcoming") {
          if (!task.dueDate || task.dueDate <= today || task.completed) return false;
        }
        if (categoryFilter !== "All" && task.category !== categoryFilter) return false;
        if (normalizedQuery) {
          const searchable = `${task.title} ${task.notes || ""} ${task.category}`.toLowerCase();
          if (!searchable.includes(normalizedQuery)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }, [tasks, filter, categoryFilter, query, today]);

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openNewTask() {
    setEditingId(null);
    setForm(initialForm);
    setFormOpen(true);
    window.setTimeout(() => document.getElementById("task-title")?.focus(), 0);
  }

  function startEditing(task) {
    setEditingId(task.id);
    setForm({
      title: task.title,
      notes: task.notes || "",
      category: task.category || "Personal",
      priority: task.priority || "Medium",
      dueDate: task.dueDate || "",
    });
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => document.getElementById("task-title")?.focus(), 250);
  }

  function cancelForm() {
    setFormOpen(false);
    setEditingId(null);
    setForm(initialForm);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) return;

    if (editingId) {
      setTasks((current) => current.map((task) =>
        task.id === editingId
          ? { ...task, ...form, title, updatedAt: Date.now() }
          : task
      ));
    } else {
      setTasks((current) => [
        {
          id: makeId(),
          ...form,
          title,
          completed: false,
          createdAt: Date.now(),
        },
        ...current,
      ]);
    }
    cancelForm();
  }

  function toggleTask(id) {
    setTasks((current) => current.map((task) =>
      task.id === id ? { ...task, completed: !task.completed } : task
    ));
  }

  function deleteTask(id) {
    setTasks((current) => current.filter((task) => task.id !== id));
    if (editingId === id) cancelForm();
  }

  function clearCompleted() {
    setTasks((current) => current.filter((task) => !task.completed));
  }

  function dueStatus(task) {
    if (!task.dueDate) return { label: "No due date", kind: "muted" };
    if (!task.completed && task.dueDate < today) {
      return { label: `Overdue · ${formatDate(task.dueDate)}`, kind: "overdue" };
    }
    if (task.dueDate === today) return { label: "Due today", kind: "today" };
    return { label: formatDate(task.dueDate), kind: "muted" };
  }

  const filterItems = [
    { id: "all", label: "All tasks", icon: "▦", count: tasks.length },
    { id: "today", label: "Today", icon: "◷", count: todayCount },
    { id: "active", label: "To do", icon: "○", count: activeCount },
    { id: "completed", label: "Completed", icon: "✓", count: completedCount },
    { id: "upcoming", label: "Upcoming", icon: "↗", count: tasks.filter((task) => !task.completed && task.dueDate > today).length },
  ];

  return (
    <div className={`app-shell ${theme}`}>
      <style>{styles}</style>
      <div className="app-layout">
        <aside className="sidebar">
          <a className="brand" href="#home" aria-label="Daylight home">
            <span className="brand-mark"><span>✳</span></span>
            <span className="brand-name">daylight<span>.</span></span>
          </a>

          <div className="sidebar-label">WORKSPACE</div>
          <nav className="nav-list" aria-label="Task filters">
            {filterItems.map((item) => (
              <button
                className={`nav-item ${filter === item.id ? "selected" : ""}`}
                key={item.id}
                onClick={() => setFilter(item.id)}
                type="button"
              >
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
                <span className="nav-count">{item.count}</span>
              </button>
            ))}
          </nav>

          <div className="sidebar-label category-label">CATEGORIES</div>
          <div className="category-list">
            <button
              className={`category-item ${categoryFilter === "All" ? "active-category" : ""}`}
              onClick={() => setCategoryFilter("All")}
              type="button"
            >
              <span className="category-dot all-dot" /> All categories
            </button>
            {CATEGORIES.map((category) => (
              <button
                className={`category-item ${categoryFilter === category ? "active-category" : ""}`}
                key={category}
                onClick={() => setCategoryFilter(categoryFilter === category ? "All" : category)}
                type="button"
              >
                <span className={`category-dot dot-${category.toLowerCase()}`} />
                {category}
              </button>
            ))}
          </div>

          <div className="sidebar-bottom">
            <div className="sidebar-note">
              <span className="note-sparkle">✦</span>
              <p>Small steps every day add up to big things.</p>
            </div>
            <button
              className="theme-toggle"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              type="button"
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            >
              <span>{theme === "light" ? "☾" : "☀"}</span>
              <span>{theme === "light" ? "Dark appearance" : "Light appearance"}</span>
              <span className="toggle-track"><span /></span>
            </button>
            <div className="sidebar-credit">MADE FOR A MORE MINDFUL DAY</div>
          </div>
        </aside>

        <main className="main-content" id="home">
          <header className="topbar">
            <div className="breadcrumb">Your space <span>/</span> Tasks</div>
            <div className="topbar-right">
              <span className="date-pill"><span>✳</span> {new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span>
              <div className="avatar" aria-label="Your profile">Y</div>
            </div>
          </header>

          <section className="page-heading">
            <div>
              <div className="eyebrow">A LITTLE PROGRESS GOES A LONG WAY</div>
              <h1>{getGreeting()}, <em>you got this.</em></h1>
              <p className="page-subtitle">Make room for what matters. One task at a time.</p>
            </div>
            <div className="heading-decoration" aria-hidden="true">
              <span className="sun-core">✳</span>
              <span className="sun-orbit orbit-one" />
              <span className="sun-orbit orbit-two" />
            </div>
          </section>

          <section className="overview-grid" aria-label="Your progress">
            <div className="overview-card focus-card">
              <div className="overview-top"><span>YOUR FOCUS</span><span className="mini-sparkle">✦</span></div>
              <div className="focus-value">{activeCount}<span> tasks left</span></div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${completion}%` }} /></div>
              <div className="progress-caption">{completion}% of your list completed</div>
            </div>
            <div className="overview-card">
              <div className="stat-icon peach">◷</div>
              <div className="stat-number">{todayCount.toString().padStart(2, "0")}</div>
              <div className="stat-label">Due today</div>
              <div className="stat-foot">Keep your day in flow</div>
            </div>
            <div className="overview-card">
              <div className="stat-icon green">✓</div>
              <div className="stat-number">{completedCount.toString().padStart(2, "0")}</div>
              <div className="stat-label">Completed</div>
              <div className="stat-foot">Every win counts</div>
            </div>
          </section>

          <section className="tasks-section">
            <div className="section-heading">
              <div>
                <div className="eyebrow">THE PLAN</div>
                <h2>Your tasks <span className="task-total">{visibleTasks.length}</span></h2>
              </div>
              <button className="primary-button" onClick={openNewTask} type="button">
                <span className="plus">＋</span> New task
              </button>
            </div>

            {formOpen && (
              <form className="task-form" onSubmit={handleSubmit}>
                <div className="form-heading">
                  <div>
                    <span className="form-kicker">{editingId ? "MAKE IT JUST RIGHT" : "A FRESH START"}</span>
                    <h3>{editingId ? "Edit your task" : "What needs your attention?"}</h3>
                  </div>
                  <button className="icon-button close-button" onClick={cancelForm} type="button" aria-label="Close form">×</button>
                </div>
                <label className="field-label" htmlFor="task-title">Task name</label>
                <input
                  id="task-title"
                  className="text-input title-input"
                  maxLength={100}
                  onChange={(event) => updateForm("title", event.target.value)}
                  placeholder="e.g. Finish the project proposal"
                  required
                  value={form.title}
                />
                <label className="field-label" htmlFor="task-notes">A few details <span>(optional)</span></label>
                <textarea
                  id="task-notes"
                  className="text-input notes-input"
                  maxLength={500}
                  onChange={(event) => updateForm("notes", event.target.value)}
                  placeholder="Add a note or break it down..."
                  rows={2}
                  value={form.notes}
                />
                <div className="form-options">
                  <div className="form-field">
                    <label className="field-label" htmlFor="task-category">Category</label>
                    <select id="task-category" className="text-input select-input" onChange={(event) => updateForm("category", event.target.value)} value={form.category}>
                      {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="field-label" htmlFor="task-priority">Priority</label>
                    <select id="task-priority" className="text-input select-input" onChange={(event) => updateForm("priority", event.target.value)} value={form.priority}>
                      {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="field-label" htmlFor="task-date">Due date</label>
                    <input id="task-date" className="text-input date-input" onChange={(event) => updateForm("dueDate", event.target.value)} type="date" value={form.dueDate} />
                  </div>
                </div>
                <div className="form-actions">
                  <button className="plain-button" onClick={cancelForm} type="button">Cancel</button>
                  <button className="primary-button save-button" type="submit">{editingId ? "Save changes" : "Add to my list"} <span>↗</span></button>
                </div>
              </form>
            )}

            <div className="task-toolbar">
              <div className="filter-tabs" role="group" aria-label="Quick task filters">
                <button className={filter === "all" ? "tab-active" : ""} onClick={() => setFilter("all")} type="button">All</button>
                <button className={filter === "active" ? "tab-active" : ""} onClick={() => setFilter("active")} type="button">In progress</button>
                <button className={filter === "completed" ? "tab-active" : ""} onClick={() => setFilter("completed")} type="button">Done</button>
              </div>
              <div className="toolbar-right">
                <div className="search-box">
                  <Icon>⌕</Icon>
                  <input aria-label="Search tasks" onChange={(event) => setQuery(event.target.value)} placeholder="Search your list..." value={query} />
                  {query && <button aria-label="Clear search" onClick={() => setQuery("")} type="button">×</button>}
                </div>
                {completedCount > 0 && <button className="clear-button" onClick={clearCompleted} type="button">Clear done</button>}
              </div>
            </div>

            <div className="task-list">
              {visibleTasks.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-illustration"><span>✳</span><i>✦</i></div>
                  <h3>{tasks.length === 0 ? "A clean slate." : "Nothing to see here."}</h3>
                  <p>{tasks.length === 0 ? "Add your first task and make today count." : "Try another filter or search for something else."}</p>
                  {tasks.length === 0 && <button className="text-link" onClick={openNewTask} type="button">Create your first task <span>↗</span></button>}
                </div>
              ) : (
                visibleTasks.map((task) => {
                  const due = dueStatus(task);
                  return (
                    <article className={`task-card ${task.completed ? "task-completed" : ""}`} key={task.id}>
                      <button
                        aria-label={task.completed ? `Mark ${task.title} as not completed` : `Complete ${task.title}`}
                        className={`check-button ${task.completed ? "checked" : ""}`}
                        onClick={() => toggleTask(task.id)}
                        type="button"
                      >
                        {task.completed ? "✓" : ""}
                      </button>
                      <div className="task-copy">
                        <div className="task-title-row">
                          <h3>{task.title}</h3>
                          <span className={`priority-badge priority-${(task.priority || "Medium").toLowerCase()}`}>{task.priority || "Medium"}</span>
                        </div>
                        {task.notes && <p className="task-notes">{task.notes}</p>}
                        <div className="task-meta">
                          <span className="category-tag"><i className={`category-dot dot-${(task.category || "Other").toLowerCase()}`} />{task.category || "Other"}</span>
                          <span className={`due-tag due-${due.kind}`}><span>{due.kind === "overdue" ? "!" : "◷"}</span>{due.label}</span>
                        </div>
                      </div>
                      <div className="task-actions">
                        <button aria-label={`Edit ${task.title}`} className="icon-button" onClick={() => startEditing(task)} type="button" title="Edit">✎</button>
                        <button aria-label={`Delete ${task.title}`} className="icon-button delete-action" onClick={() => deleteTask(task.id)} type="button" title="Delete">⌫</button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
            <div className="list-footer">
              <span>Showing {visibleTasks.length} of {tasks.length} {tasks.length === 1 ? "task" : "tasks"}</span>
              <span className="footer-motto">MAKE TODAY MATTER <b>✳</b></span>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

const styles = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500;1,600&display=swap');
:root { font-family: 'DM Sans', sans-serif; color: #343a32; background: #f7f7f2; font-synthesis: none; }
* { box-sizing: border-box; }
body { margin: 0; min-width: 320px; }
button, input, textarea, select { font: inherit; }
button { cursor: pointer; }
.app-shell { --bg: #f7f7f2; --surface: #fffefa; --surface-soft: #f3f3eb; --ink: #343a32; --muted: #8a8d82; --line: #e9e9df; --green: #697b5c; --green-dark: #536549; --green-pale: #edf1e8; --peach: #f6e7dc; --shadow: 0 10px 35px rgba(48, 55, 42, .045); min-height: 100vh; background: var(--bg); color: var(--ink); transition: background .2s, color .2s; }
.app-shell.dark { --bg: #20251f; --surface: #292f28; --surface-soft: #343b32; --ink: #eff0e8; --muted: #a3a99b; --line: #41493e; --green: #b2c49f; --green-dark: #d3dfc7; --green-pale: #374336; --peach: #514237; --shadow: 0 10px 35px rgba(0,0,0,.12); }
.app-layout { max-width: 1600px; margin: 0 auto; min-height: 100vh; display: grid; grid-template-columns: 252px minmax(0, 1fr); }
.sidebar { background: var(--surface); border-right: 1px solid var(--line); padding: 30px 18px 22px; display: flex; flex-direction: column; min-height: 100vh; position: sticky; top: 0; height: 100vh; }
.brand { display: flex; align-items: center; gap: 11px; margin: 1px 0 57px 10px; text-decoration: none; color: var(--ink); width: fit-content; }
.brand-mark { width: 34px; height: 34px; border-radius: 12px; display: grid; place-items: center; color: #fff; background: #758568; font-size: 23px; transform: rotate(-8deg); }
.brand-mark span { transform: rotate(8deg); }
.brand-name { font-family: 'Playfair Display', Georgia, serif; font-weight: 700; font-size: 25px; letter-spacing: -.8px; }
.brand-name span { color: #819370; }
.sidebar-label { font-size: 9px; letter-spacing: 1.6px; color: var(--muted); font-weight: 700; margin: 0 0 13px 13px; }
.nav-list { display: grid; gap: 5px; }
.nav-item { border: 0; background: transparent; color: var(--muted); border-radius: 9px; padding: 11px 12px; display: flex; align-items: center; gap: 12px; text-align: left; font-size: 12px; transition: .18s; }
.nav-item:hover, .category-item:hover { background: var(--surface-soft); color: var(--ink); }
.nav-item.selected { background: var(--green-pale); color: var(--green-dark); font-weight: 700; }
.nav-icon { width: 17px; font-size: 17px; text-align: center; line-height: 1; }
.nav-count { margin-left: auto; font-size: 10px; color: var(--muted); }
.selected .nav-count { color: var(--green-dark); }
.category-label { margin-top: 40px; }
.category-list { display: grid; gap: 4px; }
.category-item { display: flex; align-items: center; gap: 11px; border: 0; background: transparent; color: var(--muted); text-align: left; font-size: 11px; border-radius: 8px; padding: 9px 12px; }
.active-category { color: var(--ink); font-weight: 700; }
.category-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; flex: 0 0 7px; background: #a7a99e; }
.all-dot { background: #89957c; }
.dot-personal { background: #d69b78; }.dot-work { background: #8b9ec1; }.dot-study { background: #b49acb; }.dot-health { background: #8eaf91; }.dot-other { background: #b1a995; }
.sidebar-bottom { margin-top: auto; }
.sidebar-note { margin: 0 4px 23px; padding: 16px 15px; background: var(--surface-soft); border-radius: 11px; position: relative; }
.note-sparkle { color: #9aab87; font-size: 17px; }
.sidebar-note p { font-family: 'Playfair Display', Georgia, serif; font-style: italic; font-size: 13px; line-height: 1.5; color: var(--muted); margin: 8px 0 0; }
.theme-toggle { width: 100%; border: 0; background: transparent; color: var(--muted); display: flex; align-items: center; gap: 10px; padding: 11px 9px; font-size: 10px; text-align: left; }
.theme-toggle > span:first-child { font-size: 17px; color: var(--ink); width: 17px; }
.toggle-track { margin-left: auto; width: 27px; height: 15px; border-radius: 20px; background: var(--line); padding: 2px; }
.toggle-track span { display: block; height: 11px; width: 11px; border-radius: 50%; background: #8b9b7b; transition: transform .2s; }
.dark .toggle-track span { transform: translateX(12px); }
.sidebar-credit { margin: 19px 9px 0; font-size: 8px; letter-spacing: 1.15px; color: var(--muted); opacity: .75; }
.main-content { width: 100%; max-width: 1190px; padding: 0 54px 55px; margin: 0 auto; min-width: 0; }
.topbar { height: 76px; border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; }
.breadcrumb { font-size: 11px; color: var(--muted); }.breadcrumb span { margin: 0 8px; color: #bdc0b4; }
.topbar-right { display: flex; gap: 17px; align-items: center; }
.date-pill { border: 1px solid var(--line); border-radius: 30px; padding: 8px 12px; color: var(--muted); font-size: 10px; background: var(--surface); }
.date-pill span { color: #9aaa88; margin-right: 5px; }
.avatar { width: 31px; height: 31px; border-radius: 50%; background: #e7d7c9; display: grid; place-items: center; color: #8c705d; font-family: 'Playfair Display', serif; font-size: 13px; }
.page-heading { padding: 49px 0 31px; display: flex; justify-content: space-between; align-items: center; position: relative; }
.eyebrow { font-size: 9px; letter-spacing: 1.7px; color: #8c9a7d; font-weight: 700; }
h1 { font-family: 'Playfair Display', Georgia, serif; font-weight: 500; letter-spacing: -1.25px; font-size: clamp(32px, 4vw, 43px); line-height: 1.2; margin: 12px 0 8px; }
h1 em { color: #819271; font-weight: 500; }
.page-subtitle { margin: 0; font-size: 12px; color: var(--muted); }
.heading-decoration { width: 112px; height: 94px; position: relative; margin-right: 26px; display: grid; place-items: center; color: #a9b596; }
.sun-core { font-size: 35px; z-index: 1; }
.sun-orbit { position: absolute; border: 1px solid #dfe4d7; border-radius: 50%; transform: rotate(-32deg); }
.orbit-one { width: 82px; height: 45px; }.orbit-two { width: 104px; height: 60px; transform: rotate(42deg); }
.overview-grid { display: grid; grid-template-columns: 1.6fr 1fr 1fr; gap: 14px; }
.overview-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 18px 20px; min-height: 140px; box-shadow: var(--shadow); }
.focus-card { background: #eaf0e5; border-color: #e5ebdf; color: #354331; }
.dark .focus-card { background: #354334; border-color: #475543; color: #edf1e8; }
.overview-top { display: flex; justify-content: space-between; font-size: 9px; letter-spacing: 1.4px; font-weight: 700; color: #78886c; }
.mini-sparkle { font-size: 17px; }
.focus-value { font-family: 'Playfair Display', Georgia, serif; font-size: 31px; margin-top: 9px; letter-spacing: -.6px; }
.focus-value span { font-family: 'DM Sans', sans-serif; font-size: 11px; color: #75816c; letter-spacing: 0; }
.progress-track { height: 5px; background: rgba(111,130,95,.18); border-radius: 10px; margin-top: 12px; overflow: hidden; }
.progress-fill { height: 100%; background: #819570; border-radius: 10px; transition: width .3s; }
.progress-caption { color: #78866e; margin-top: 8px; font-size: 9px; }
.stat-icon { width: 26px; height: 26px; border-radius: 8px; display: grid; place-items: center; font-size: 15px; margin-bottom: 5px; }
.stat-icon.peach { background: var(--peach); color: #b47e5c; }.stat-icon.green { background: var(--green-pale); color: var(--green); }
.stat-number { font-family: 'Playfair Display', Georgia, serif; font-size: 25px; margin-top: 2px; line-height: 1.2; }
.stat-label { color: var(--ink); font-size: 10px; font-weight: 700; margin-top: 2px; }
.stat-foot { color: var(--muted); font-size: 9px; margin-top: 5px; }
.tasks-section { margin-top: 47px; }
.section-heading { display: flex; align-items: end; justify-content: space-between; margin-bottom: 19px; }
h2 { font-family: 'Playfair Display', Georgia, serif; font-size: 27px; font-weight: 500; margin: 6px 0 0; letter-spacing: -.5px; }
.task-total { display: inline-grid; place-items: center; background: var(--surface-soft); color: var(--muted); font: 10px 'DM Sans', sans-serif; width: 22px; height: 22px; border-radius: 50%; vertical-align: 4px; margin-left: 5px; }
.primary-button { border: 0; background: #718365; color: #fff; padding: 10px 16px; border-radius: 7px; font-size: 10px; font-weight: 700; display: inline-flex; gap: 7px; align-items: center; box-shadow: 0 4px 10px rgba(80,100,68,.13); transition: background .18s, transform .18s; }
.primary-button:hover { background: #5e7252; transform: translateY(-1px); }
.plus { font-size: 16px; line-height: 10px; font-weight: 400; }
.task-form { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 23px; box-shadow: var(--shadow); margin: 0 0 20px; animation: reveal .2s ease-out; }
@keyframes reveal { from { opacity: 0; transform: translateY(-5px); } to { opacity: 1; transform: translateY(0); } }
.form-heading { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 19px; }
.form-kicker { font-size: 8px; font-weight: 700; letter-spacing: 1.4px; color: #8c9a7d; }
h3 { margin: 0; }
.form-heading h3 { font-family: 'Playfair Display', Georgia, serif; font-size: 20px; font-weight: 500; margin-top: 4px; }
.field-label { display: block; font-size: 10px; color: var(--ink); font-weight: 700; margin: 13px 0 7px; }
.field-label span { color: var(--muted); font-weight: 400; }
.text-input { width: 100%; border: 1px solid var(--line); border-radius: 7px; background: var(--bg); color: var(--ink); outline: 0; font-size: 11px; padding: 10px 12px; transition: border .15s, box-shadow .15s; }
.text-input:focus { border-color: #91a183; box-shadow: 0 0 0 3px rgba(129,146,113,.12); }
.text-input::placeholder { color: #a7aa9e; }
.title-input { font-size: 12px; }
.notes-input { resize: vertical; min-height: 58px; line-height: 1.5; }
.form-options { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
.form-options .field-label { margin-top: 14px; }
.select-input, .date-input { padding: 9px 10px; }
.form-actions { display: flex; justify-content: flex-end; align-items: center; gap: 10px; margin-top: 20px; }
.plain-button { background: transparent; color: var(--muted); border: 0; font-size: 10px; padding: 9px 12px; }
.save-button { padding: 10px 15px; }
.icon-button { width: 28px; height: 28px; display: inline-grid; place-items: center; border: 0; border-radius: 6px; background: transparent; color: var(--muted); font-size: 16px; transition: .15s; }
.icon-button:hover { background: var(--surface-soft); color: var(--ink); }
.close-button { font-size: 23px; }
.task-toolbar { display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--line); gap: 15px; }
.filter-tabs { display: flex; gap: 20px; }
.filter-tabs button { background: transparent; border: 0; color: var(--muted); font-size: 10px; padding: 12px 1px 11px; border-bottom: 2px solid transparent; }
.filter-tabs button.tab-active { color: var(--green-dark); border-bottom-color: #819271; font-weight: 700; }
.toolbar-right { display: flex; gap: 13px; align-items: center; }
.search-box { width: 188px; display: flex; align-items: center; gap: 7px; background: var(--surface); border: 1px solid var(--line); border-radius: 6px; padding: 0 8px; height: 31px; }
.search-box .icon { color: var(--muted); font-size: 18px; line-height: 1; transform: rotate(-20deg); }
.search-box input { min-width: 0; flex: 1; border: 0; outline: 0; background: transparent; color: var(--ink); font-size: 9px; }
.search-box input::placeholder { color: #a3a69a; }
.search-box button { border: 0; background: transparent; color: var(--muted); font-size: 16px; padding: 0; }
.clear-button { border: 0; background: transparent; color: var(--muted); font-size: 9px; white-space: nowrap; }
.clear-button:hover, .plain-button:hover { color: var(--ink); }
.task-list { display: grid; gap: 9px; padding-top: 13px; }
.task-card { display: flex; align-items: flex-start; gap: 13px; background: var(--surface); border: 1px solid var(--line); border-radius: 9px; padding: 15px 14px; transition: border .15s, transform .15s, box-shadow .15s; }
.task-card:hover { border-color: #d8dfd0; transform: translateY(-1px); box-shadow: var(--shadow); }
.check-button { width: 18px; height: 18px; flex: 0 0 18px; border-radius: 50%; border: 1.4px solid #c8cdbf; background: transparent; margin-top: 2px; color: white; font-size: 11px; line-height: 15px; padding: 0; transition: .15s; }
.check-button:hover { border-color: #829372; background: var(--green-pale); }
.check-button.checked { border-color: #839574; background: #839574; }
.task-copy { flex: 1; min-width: 0; }
.task-title-row { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
.task-title-row h3 { font-size: 11px; font-weight: 700; color: var(--ink); line-height: 1.5; }
.task-completed .task-title-row h3 { text-decoration: line-through; color: var(--muted); }
.priority-badge { font-size: 8px; padding: 3px 7px; border-radius: 4px; font-weight: 600; }
.priority-high { background: #f8e9e4; color: #b66d56; }.priority-medium { background: #f6f0df; color: #a88b4d; }.priority-low { background: #e9efe5; color: #718665; }
.dark .priority-high { background: #503a34; color: #e6a38d; }.dark .priority-medium { background: #4a4432; color: #d9c18b; }.dark .priority-low { background: #394738; color: #b5c9a6; }
.task-notes { font-size: 10px; color: var(--muted); line-height: 1.5; margin: 5px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.task-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 13px; margin-top: 9px; }
.category-tag, .due-tag { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 9px; }
.category-tag .category-dot { width: 6px; height: 6px; flex-basis: 6px; }
.due-tag > span { font-size: 11px; }
.due-today { color: #b17c56; }.due-overdue { color: #c16d5a; font-weight: 700; }
.task-completed .task-meta { opacity: .7; }
.task-actions { display: flex; gap: 2px; margin: -4px -5px 0 4px; opacity: 0; transition: opacity .15s; }
.task-card:hover .task-actions, .task-actions:focus-within { opacity: 1; }
.delete-action:hover { background: #f8e9e4; color: #b66d56; }
.empty-state { text-align: center; padding: 51px 15px 47px; background: var(--surface); border: 1px dashed var(--line); border-radius: 10px; }
.empty-illustration { width: 51px; height: 51px; display: grid; place-items: center; border-radius: 50%; background: var(--green-pale); color: #8a9b7b; margin: 0 auto 15px; position: relative; font-size: 25px; }
.empty-illustration i { position: absolute; font-size: 12px; top: 3px; right: 2px; font-style: normal; color: #c3a17b; }
.empty-state h3 { font: 500 20px 'Playfair Display', Georgia, serif; }
.empty-state p { color: var(--muted); font-size: 10px; margin: 7px 0 12px; }
.text-link { border: 0; color: var(--green-dark); background: transparent; font-size: 10px; font-weight: 700; }
.text-link span { margin-left: 4px; }
.list-footer { display: flex; justify-content: space-between; padding: 17px 2px 0; color: var(--muted); font-size: 9px; }
.footer-motto { font-size: 8px; letter-spacing: 1.2px; }.footer-motto b { color: #94a383; margin-left: 4px; font-size: 12px; }
@media (max-width: 1050px) { .main-content { padding-left: 35px; padding-right: 35px; }.app-layout { grid-template-columns: 220px minmax(0,1fr); }.sidebar { padding-left: 14px; padding-right: 14px; } }
@media (max-width: 790px) { .app-layout { display: block; }.sidebar { position: relative; height: auto; min-height: 0; padding: 14px 20px; border-right: 0; border-bottom: 1px solid var(--line); }.brand { margin: 0; }.sidebar-label, .category-list, .category-label, .sidebar-bottom { display: none; }.nav-list { display: flex; overflow-x: auto; gap: 4px; margin-top: 15px; padding-bottom: 1px; }.nav-item { white-space: nowrap; padding: 9px 11px; }.nav-count { display: none; }.main-content { padding: 0 24px 40px; }.topbar { height: 59px; }.page-heading { padding-top: 37px; }.heading-decoration { margin-right: 3px; transform: scale(.8); }.overview-grid { gap: 9px; }.overview-card { padding: 15px; }.tasks-section { margin-top: 37px; } }
@media (max-width: 560px) { .main-content { padding-left: 16px; padding-right: 16px; }.page-heading { padding-top: 30px; padding-bottom: 23px; }.heading-decoration { display: none; }h1 { font-size: 32px; }.overview-grid { grid-template-columns: 1fr 1fr; }.focus-card { grid-column: 1 / -1; min-height: 126px; }.overview-card:not(.focus-card) { min-height: 120px; }.section-heading { align-items: center; }.task-toolbar { align-items: flex-start; flex-direction: column; padding-bottom: 10px; gap: 10px; }.toolbar-right { width: 100%; }.search-box { flex: 1; }.filter-tabs { gap: 17px; }.form-options { grid-template-columns: 1fr 1fr; }.form-field:last-child { grid-column: 1 / -1; }.task-form { padding: 17px; }.task-card { gap: 10px; padding: 13px 10px; }.task-actions { opacity: 1; }.task-actions .icon-button { width: 25px; }.list-footer { font-size: 8px; }.date-pill { font-size: 9px; padding: 7px 9px; }.topbar-right { gap: 9px; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; animation-duration: .01ms !important; transition-duration: .01ms !important; } }
`;
