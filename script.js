// TaskMaster Glass Dashboard - strong animations & interactions
const menuItems = document.querySelectorAll('.menu-item');
const sections = {
  dashboard: document.getElementById('dashboard-view'),
  tasks: document.getElementById('tasks-view'),
  notes: document.getElementById('notes-view'),
  settings: document.getElementById('settings-view')
};
const taskForm = document.getElementById('task-form');
const taskListEl = document.getElementById('task-list');
const recentList = document.getElementById('recent-list');
const upcomingList = document.getElementById('upcoming-list');
const completedCountEl = document.getElementById('completed-count');
const progressCircle = document.getElementById('progress-circle');
const percentageText = document.querySelector('.percentage');
const searchInput = document.getElementById('global-search');
const filters = document.querySelectorAll('.filter');
const sortBy = document.getElementById('sort-by');
const noteInput = document.getElementById('note-input');
const notesGrid = document.getElementById('notes-grid');
const btnAdd = document.getElementById('btn-add');
const btnTheme = document.getElementById('btn-theme');

let tasks = [];
let notes = [];
let dragging = null;
let editingId = null;

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const saveAll = () => { localStorage.setItem('tm.tasks', JSON.stringify(tasks)); localStorage.setItem('tm.notes', JSON.stringify(notes)); };
const loadAll = () => { tasks = JSON.parse(localStorage.getItem('tm.tasks')||'[]'); notes = JSON.parse(localStorage.getItem('tm.notes')||'[]'); render(); renderNotes(); };

// view switching with subtle animations
menuItems.forEach(btn => {
  btn.addEventListener('click', ()=>{
    menuItems.forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    const view = btn.dataset.view;
    Object.values(sections).forEach(s=> s.classList.add('hidden'));
    const el = sections[view];
    el.classList.remove('hidden');
    el.animate([{opacity:0, transform:'translateY(8px)'},{opacity:1, transform:'translateY(0)'}], {duration:360, easing:'cubic-bezier(.2,.9,.3,1)'});
  });
});

btnAdd.addEventListener('click', ()=>{
  document.querySelector('.menu-item[data-view="tasks"]').click();
  document.getElementById('task-title').focus();
});

btnTheme.addEventListener('click', ()=>{
  document.body.classList.toggle('neon-theme');
  btnTheme.animate([{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],{duration:500});
});

taskForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  const title = document.getElementById('task-title').value.trim();
  if(!title) return;
  const t = {
    id: uid(),
    title,
    priority: document.getElementById('task-priority').value,
    due: document.getElementById('task-due').value,
    tag: document.getElementById('task-tag').value.trim(),
    completed:false,
    created: Date.now()
  };
  tasks.unshift(t); saveAll(); taskForm.reset(); render();
});

function toggleComplete(id){
  tasks = tasks.map(t => t.id===id ? {...t, completed: !t.completed} : t);
  saveAll(); render();
}

function removeTask(id){ if(!confirm('Delete task?')) return; tasks = tasks.filter(t => t.id!==id); saveAll(); render(); }

function openEdit(task){
  editingId = task.id;
  const d = document.getElementById('edit-dialog');
  document.getElementById('edit-title').value = task.title;
  document.getElementById('edit-priority').value = task.priority;
  document.getElementById('edit-due').value = task.due || '';
  document.getElementById('edit-tag').value = task.tag || '';
  d.showModal();
}

document.getElementById('cancel-edit').addEventListener('click', ()=> document.getElementById('edit-dialog').close());
document.getElementById('save-edit').addEventListener('click', ()=>{
  const val = document.getElementById('edit-title').value.trim();
  if(!val) return;
  tasks = tasks.map(t=> t.id===editingId ? {...t, title: val, priority: document.getElementById('edit-priority').value, due: document.getElementById('edit-due').value, tag: document.getElementById('edit-tag').value} : t);
  saveAll(); document.getElementById('edit-dialog').close(); render();
});

filters.forEach(f=> f.addEventListener('click', ()=>{ filters.forEach(b=>b.classList.remove('active')); f.classList.add('active'); render(); }));
searchInput.addEventListener('input', ()=> render());
sortBy.addEventListener('change', ()=> render());

noteInput && noteInput.addEventListener('keydown', (e)=>{
  if(e.key==='Enter' && !e.shiftKey){
    e.preventDefault();
    const v = noteInput.value.trim(); if(!v) return;
    notes.unshift({id: uid(), text: v, created: Date.now()}); noteInput.value=''; saveAll(); renderNotes();
  }
});

function renderNotes(){
  if(!notesGrid) return;
  notesGrid.innerHTML='';
  notes.forEach(n => {
    const el = document.createElement('div'); el.className='note';
    el.innerHTML = `<div style="font-size:12px;color:var(--muted)">${new Date(n.created).toLocaleString()}</div><div style="margin-top:8px">${escapeHtml(n.text)}</div>`;
    notesGrid.appendChild(el);
  });
}

function render(){
  const q = (searchInput.value||'').toLowerCase().trim();
  const filter = document.querySelector('.filter.active')?.dataset.filter || 'all';
  const sorted = [...tasks].sort((a,b)=>{
    const s = sortBy.value;
    if(s==='due') return (a.due||'').localeCompare(b.due||'');
    if(s==='priority'){ const map = {high:0, medium:1, low:2}; return (map[a.priority]-map[b.priority]); }
    return b.created - a.created;
  });
  const visible = sorted.filter(t=>{
    if(filter==='active' && t.completed) return false;
    if(filter==='completed' && !t.completed) return false;
    if(q && !t.title.toLowerCase().includes(q) && !(t.tag||'').toLowerCase().includes(q)) return false;
    return true;
  });

  taskListEl.innerHTML='';
  visible.forEach(t=>{
    const li = document.createElement('li'); li.className='task-item'; li.draggable = true;
    li.innerHTML = `<div class="left"><button class="checkbox ${t.completed?'checked':''}" aria-label="toggle"></button><div style="min-width:0"><div class="title">${escapeHtml(t.title)}</div><div class="meta">${t.tag?escapeHtml(t.tag)+' • ':''}${t.due? 'due '+new Date(t.due).toLocaleDateString():''}</div></div></div><div class="badge">${t.priority}</div><div class="item-actions"><button class="icon edit">✎</button><button class="icon del">🗑</button></div>`;

    // interactions
    li.querySelector('.checkbox').addEventListener('click', ()=> { li.animate([{transform:'scale(1)'},{transform:'scale(1.04)'},{transform:'scale(1)'}],{duration:220}); toggleComplete(t.id); });
    li.querySelector('.edit').addEventListener('click', ()=> openEdit(t));
    li.querySelector('.del').addEventListener('click', ()=> removeTask(t.id));

    // drag & drop
    li.addEventListener('dragstart', (e)=> { dragging = t; li.style.opacity = '0.6'; e.dataTransfer.effectAllowed = 'move'; });
    li.addEventListener('dragend', ()=> { dragging = null; li.style.opacity = ''; saveAll(); render(); });

    li.addEventListener('dragover', (e)=> { e.preventDefault(); li.classList.add('drag-over'); });
    li.addEventListener('dragleave', ()=> { li.classList.remove('drag-over'); });
    li.addEventListener('drop', (e)=> {
      e.preventDefault();
      li.classList.remove('drag-over');
      if(!dragging || dragging.id === t.id) return;
      const from = tasks.findIndex(x=>x.id===dragging.id);
      const to = tasks.findIndex(x=>x.id===t.id);
      tasks.splice(to, 0, tasks.splice(from,1)[0]);
      saveAll(); render();
    });

    taskListEl.appendChild(li);
  });

  // dashboard stats
  const total = tasks.length;
  const comp = tasks.filter(t=>t.completed).length;
  completedCountEl.textContent = `${comp} / ${total}`;
  const pct = total ? Math.round((comp/total)*100) : 0;
  percentageText.textContent = pct + '%';
  progressCircle.setAttribute('stroke-dasharray', `${pct} ${100-pct}`);

  // recent & upcoming
  recentList.innerHTML=''; upcomingList.innerHTML='';
  tasks.slice(0,5).forEach(t=>{ const el = document.createElement('li'); el.textContent = t.title; recentList.appendChild(el); });
  tasks.filter(t=>t.due).sort((a,b)=> (a.due||'').localeCompare(b.due||'')).slice(0,5).forEach(t=>{ const el = document.createElement('li'); el.textContent = `${t.title} • ${new Date(t.due).toLocaleDateString()}`; upcomingList.appendChild(el); });
}

function escapeHtml(s){ return String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

// sample data for first run if none exists
if(!localStorage.getItem('tm.tasks')){
  tasks = [
    {id:uid(), title:'Finish portfolio homepage', priority:'high', due:'', tag:'portfolio', completed:false, created:Date.now()-1000*60*60},
    {id:uid(), title:'Practice CSS animations', priority:'medium', due:'', tag:'css', completed:false, created:Date.now()-1000*60*30},
    {id:uid(), title:'Build Quiz App', priority:'high', due:'', tag:'project', completed:true, created:Date.now()-1000*60*10},
  ]; saveAll();
}

loadAll();
