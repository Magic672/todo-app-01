'use strict';

/* 1) Sélection des éléments */
const form = document.getElementById('todo-form');
const input = document.getElementById('task-input');
const list = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const counter = document.getElementById('counter');
const total = document.getElementById('total');
const filters = document.getElementById('filters');
const filterButtons = Array.from(filters.querySelectorAll('button[data-filter]'));
const clearDoneBtn = document.getElementById('clear-done');
const errorEl = document.getElementById('error');
const exportBtn = document.getElementById('export');


/* --- Storage --- */
const STORAGE_KEY = 'todo-app-01.v1';
function load(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

/* 2) État de l’app */
let tasks = load(); // { id, text, done }
let currentFilter = 'all'; // 'all' | 'active' | 'done'

/* 3) Helpers */
const uid = () => Math.random().toString(36).slice(2, 9);

function normalize(s){ return s.toLowerCase().replace(/\s+/g,' ').trim(); }

function isDuplicate(text, exceptId = null){
  const n = normalize(text);
  return tasks.some(t => (exceptId ? t.id !== exceptId : true) && normalize(t.text) === n);
}

function showError(msg){
  if(!errorEl) return;
  errorEl.textContent = msg;
  errorEl.style.display = 'block';
  input.setAttribute('aria-invalid','true');
}
function clearError(){
  if(!errorEl) return;
  errorEl.textContent = '';
  errorEl.style.display = 'none';
  input.removeAttribute('aria-invalid');
}

function visibleTasks(){
  if (currentFilter === 'active') return tasks.filter(t => !t.done);
  if (currentFilter === 'done')   return tasks.filter(t =>  t.done);
  return tasks;
}

function updateFilterButtons(){
  filterButtons.forEach(btn => {
    const pressed = btn.dataset.filter === currentFilter;
    btn.setAttribute('aria-pressed', String(pressed));
  });
}

function removeTask(id){
  const idx = tasks.findIndex(t => t.id === id);
  if (idx !== -1){
    tasks.splice(idx, 1);
    save();
    render();
  }
}

/* 4) Rendu */
function render(){
  list.innerHTML = '';

  const visible = visibleTasks();

  if (visible.length === 0){
    emptyState.style.display = '';
  } else {
    emptyState.style.display = 'none';

    for (const t of visible){
      const li = document.createElement('li');
      li.classList.toggle('done', t.done);

      // Checkbox
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = t.done;
      checkbox.setAttribute('aria-label', t.done ? `Marquer “${t.text}” comme non terminée` : `Marquer “${t.text}” comme terminée`);
      checkbox.addEventListener('change', () => {
        t.done = checkbox.checked;
        save();
        render();
      });

      // Texte (span)
      const span = document.createElement('span');
      span.className = 'task-text';
      span.textContent = t.text;
      span.title = 'Double-cliquez pour éditer';
      span.addEventListener('dblclick', () => startInlineEdit(li, t));
      span.tabIndex = 0;
      span.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startInlineEdit(li, t);
        }

      });

      // Bouton supprimer
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = 'Supprimer';
      del.setAttribute('aria-label', `Supprimer la tâche “${t.text}”`);
      del.addEventListener('click', () => removeTask(t.id));

      // Aligner : [checkbox] [texte] [bouton]
      li.append(checkbox, span, del);
      list.appendChild(li);
    }
  }
      exportBtn.addEventListener('click', () => {
      const data = JSON.stringify(tasks, null, 2);           // joli JSON
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = 'mes-taches.json';                        // nom du fichier
      a.click();

      URL.revokeObjectURL(url);                              // nettoyage
    });
    
  // Compteurs
  const active = tasks.filter(t => !t.done).length;
  counter.textContent = `${active} active${active > 1 ? 's' : ''}`;
  total.textContent = `/ ${tasks.length} au total`;

  // Clear done activé s’il existe au moins une tâche cochée
  clearDoneBtn.disabled = tasks.every(t => !t.done);

  // État visuel des filtres
  updateFilterButtons();
}

/* 5) Interactions */
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();

  if (text.length < 2) {
    showError('Veuillez saisir au moins 2 caractères.');
    input.focus();
    return;
  }
  if (isDuplicate(text)) {
    showError('Cette tâche existe déjà.');
    input.focus();
    input.select();
    return;
  }

  clearError();
  tasks.push({ id: uid(), text, done: false });
  save();
  input.value = '';
  render();
});

filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.filter;
    render();
  });
});

clearDoneBtn.addEventListener('click', () => {
  for (let i = tasks.length - 1; i >= 0; i--) {
    if (tasks[i].done) tasks.splice(i, 1);
  }
  save();
  render();
});

input.addEventListener('input', () => {
  if (errorEl && errorEl.style.display === 'block') clearError();
});

/* 6) Édition inline */
function startInlineEdit(li, task){
  const oldSpan = li.querySelector('.task-text');

  const inputEdit = document.createElement('input');
  inputEdit.type = 'text';
  inputEdit.value = task.text;
  inputEdit.className = 'edit-input';

  li.replaceChild(inputEdit, oldSpan);

  inputEdit.focus();
  inputEdit.setSelectionRange(task.text.length, task.text.length);

  inputEdit.addEventListener('input', () => {
    if (errorEl && errorEl.style.display === 'block') clearError();
  });

  const commit = () => {
    const newText = inputEdit.value.trim();

    if (newText.length < 2) {
      showError('Veuillez saisir au moins 2 caractères.');
      inputEdit.focus();
      return;
    }
    if (isDuplicate(newText, task.id)) {
      showError('Un autre élément possède déjà ce texte.');
      inputEdit.focus();
      inputEdit.select();
      return;
    }

    clearError();
    task.text = newText;
    save();
    render();
  };

  inputEdit.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') render();
  });

  inputEdit.addEventListener('blur', commit);
}

const importInput = document.getElementById('import');
importInput.addEventListener('change', async () => {
  const file = importInput.files?.[0]; if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('format');
    // (petit contrôle souple)
    tasks = data
      .filter(x => x && typeof x.text === 'string')
      .map(x => ({ id: x.id || Math.random().toString(36).slice(2,9), text: x.text.trim(), done: !!x.done }));
    save(); render();
  } catch {
    alert("Fichier invalide : on attend un tableau JSON de tâches.");
  } finally {
    importInput.value = '';
  }
});

/* 7) Premier affichage */
render();
