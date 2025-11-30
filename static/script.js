// --- Global Router ---

// --- Animation Configuration ---
const processingSteps = ['uploading', 'processing', 'analyzing', 'complete'];
const defaultTexts = {
    'uploading': 'Securely Uploading...',
    'processing': 'Extracting Text & Metadata...',
    'analyzing': 'Running A.R.I.S.E Inference Engine...',
    'complete': 'Process Complete!'
};

function updateProcessingUI(status, customText = null) {
    const modal = document.getElementById('processing-modal');
    const content = document.getElementById('processing-content');
    
    if (status === 'idle') {
        if(modal) {
            modal.classList.add('opacity-0');
            if(content) {
                content.classList.remove('scale-100');
                content.classList.add('scale-95');
            }
            setTimeout(() => modal.classList.add('hidden'), 300);
        }
        return;
    } else {
        if(modal) {
            modal.classList.remove('hidden');
            // Small timeout to allow display:block to apply before opacity transition
            setTimeout(() => {
                modal.classList.remove('opacity-0');
                if(content) {
                    content.classList.remove('scale-95');
                    content.classList.add('scale-100');
                }
            }, 10);
        }
    }

    // Text Update
    const textEl = document.getElementById('proc-status-text');
    if(textEl) {
        textEl.innerText = customText || defaultTexts[status] || 'Processing...';
    }

    // Progress Bar
    const currentIndex = processingSteps.indexOf(status);
    const lineEl = document.getElementById('proc-line');
    if (currentIndex >= 0 && lineEl) {
        const progressPercent = (currentIndex / (processingSteps.length - 1)) * 100;
        lineEl.style.width = `${progressPercent}%`;
    }

    // Steps Visuals
    document.querySelectorAll('.proc-step').forEach((el, idx) => {
        el.classList.remove('active', 'completed');
        if (idx < currentIndex) el.classList.add('completed');
        else if (idx === currentIndex) el.classList.add('active');
    });
    
    if(window.lucide) lucide.createIcons();
}
const router = {
    history: [],
    navigate: function(viewId, params = {}) {
        document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
        const target = document.getElementById(`view-${viewId}`);
        if(target) {
            target.classList.remove('hidden');
            target.classList.add('fade-in-up');
            this.history.push(viewId);
            
            // Logic Hooks
            if(viewId === 'projects') loadProjects();
            if(viewId === 'upload') populateUploadProjects();
            if(viewId === 'project-detail' && params.id) loadProjectDetail(params.id);
        }
        lucide.createIcons();
    },
    back: function() {
        if(this.history.length > 1) {
            this.history.pop();
            const prev = this.history[this.history.length - 1];
            this.navigate(prev);
            this.history.pop(); 
        } else {
            this.navigate('landing');
        }
    },
    openUploadForProject: function() {
        if(currentProjectId) this.navigate('upload', {projectId: currentProjectId});
        else this.navigate('upload');
    }
};



let currentProjectId = null;
let currentProjectCandidates = [];
let uploadFiles = [];
let activeCandidateIdx = null;

document.addEventListener('DOMContentLoaded', () => {
    // 1. Setup Desktop Nav
    const nav = document.getElementById('nav-links');
    const mobileNav = document.getElementById('mobile-menu'); // Get mobile container
    
    // Define the links structure
    const linksHTML = `
        <button onclick="router.navigate('landing'); closeMobileMenu()" class="text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-primary transition-colors w-full text-left py-2 md:py-0 md:w-auto">Home</button>
        <button onclick="router.navigate('projects'); closeMobileMenu()" class="text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-primary transition-colors w-full text-left py-2 md:py-0 md:w-auto">Projects</button>
        ${USER_ROLE === 'admin' ? '<a href="/dashboard" class="block text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-primary transition-colors w-full text-left py-2 md:py-0 md:w-auto">Dashboard</a>' : ''}
    `;

    if(nav) {
        nav.className = "hidden md:flex items-center gap-8"; 
        nav.innerHTML = linksHTML;
    }
    
    // 2. Populate Mobile Nav
    if(mobileNav) {
        mobileNav.innerHTML = linksHTML;
    }

    router.navigate('landing');
});

// Helper to close menu after clicking a link
function closeMobileMenu() {
    const menu = document.getElementById('mobile-menu');
    if(menu) menu.classList.add('hidden');
}
// --- Projects Logic ---
// Global variable to store projects for client-side searching
let globalProjectsList = [];

// --- Projects Logic (Updated) ---
async function loadProjects() {
    const container = document.getElementById('projects-container');
    container.innerHTML = '<div class="loader mx-auto col-span-full"></div>';
    try {
        const res = await fetch('/projects');
        const data = await res.json();
        
        // Store globally for search filtering
        globalProjectsList = data.projects || [];
        
        // Render all projects initially
        renderProjectsList(globalProjectsList);
        
    } catch(e) { console.error(e); }
}

// NEW: Helper to render the list (used by load and search)
function renderProjectsList(projects) {
    const container = document.getElementById('projects-container');
    container.innerHTML = '';

    if(!projects || projects.length === 0) {
        container.innerHTML = `<div class="col-span-full text-center text-gray-400 py-10">No projects found.</div>`;
        return;
    }

    projects.forEach(p => {
        const uploaded = p.stats.total_uploaded || 0;
        
        // We add event.stopPropagation() to the delete button so clicking it doesn't open the project
        container.innerHTML += `
            <div onclick="router.navigate('project-detail', {id: '${p.id}'})" class="bg-white dark:bg-dark-card p-6 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer group relative">
                
                <div class="flex justify-between items-start mb-4">
                    <div class="p-3 bg-orange-100 dark:bg-primary/10 rounded-xl text-primary">
                        <i data-lucide="folder" class="w-6 h-6"></i>
                    </div>
                    
                    <button onclick="deleteProject(event, '${p.id}', '${p.title}')" class="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all z-10">
                        <i data-lucide="trash-2" class="w-5 h-5"></i>
                    </button>
                </div>

                <h3 class="font-bold text-lg text-gray-900 dark:text-white mb-1 line-clamp-1">${p.title}</h3>
                <p class="text-sm text-gray-500 mb-4">${uploaded} Candidates</p>
                <div class="w-full bg-gray-100 dark:bg-gray-800 h-1.5 rounded-full overflow-hidden">
                    <div class="bg-primary h-full" style="width: ${Math.min(uploaded * 5, 100)}%"></div>
                </div>
            </div>
        `;
    });
    lucide.createIcons();
}

// NEW: Filter Function
function filterProjects(query) {
    const term = query.toLowerCase();
    const filtered = globalProjectsList.filter(p => 
        p.title.toLowerCase().includes(term)
    );
    renderProjectsList(filtered);
}

// NEW: Delete Project Function
async function deleteProject(event, id, title) {
    // Stop the card click event so it doesn't navigate to the project
    event.stopPropagation();
    
    if(!confirm(`Are you sure you want to delete the project "${title}"?\nAll associated candidates/resumes inside it will be lost.`)) {
        return;
    }

    try {
        const res = await fetch(`/projects/${id}`, { method: 'DELETE' });
        const data = await res.json();
        
        if(data.success) {
            // Refresh the list
            loadProjects();
        } else {
            alert('Error deleting project: ' + (data.error || 'Unknown error'));
        }
    } catch(e) {
        console.error(e);
        alert('Network error while deleting project.');
    }
}
// --- Upload Page Logic (Fixed) ---
async function populateUploadProjects() {
    const select = document.getElementById('upload-project-select');
    if(!select) return;
    
    select.innerHTML = '<option value="">(None) - Analyze Only</option>';
    
    try {
        const res = await fetch('/projects');
        const data = await res.json();
        if(data.projects) {
            data.projects.forEach(p => {
                // If a project was pre-selected via navigation, select it
                const selected = currentProjectId === p.id ? 'selected' : '';
                select.innerHTML += `<option value="${p.id}" ${selected}>${p.title}</option>`;
            });
        }
    } catch(e) { console.error("Dropdown fetch error", e); }
}

async function createProject() {
    const title = document.getElementById('new-project-title').value;
    if(!title) return;
    await fetch('/projects', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({title}) });
    toggleModal('project-modal');
    loadProjects();
}

// --- Detail & Results Logic ---
async function loadProjectDetail(id) {
    currentProjectId = id;
    const grid = document.getElementById('candidates-grid');
    grid.innerHTML = '<div class="loader mx-auto col-span-full"></div>';
    document.getElementById('detail-title').innerText = "Loading...";

    try {
        const res = await fetch(`/projects/${id}`);
        const data = await res.json();
        const p = data.project;
        
        document.getElementById('detail-title').innerText = p.title;
        document.getElementById('detail-subtitle').innerText = "Project Pipeline Report";
        renderCandidatesGrid(p.resumes || []);
    } catch(e) { console.error(e); }
}

// --- UPDATED: Render Grid with Bookmarks & Selection ---
function renderCandidatesGrid(candidates) {
    currentProjectCandidates = candidates;
    
    // Sort: Bookmarked first, then by ATS Score
    currentProjectCandidates.sort((a,b) => {
        if ((a.bookmarked || false) === (b.bookmarked || false)) {
            return (b.sections.ats_score || 0) - (a.sections.ats_score || 0);
        }
        return (a.bookmarked || false) ? -1 : 1;
    });

    const grid = document.getElementById('candidates-grid');
    grid.innerHTML = '';
    
    // Reset selection UI (hides the buttons initially)
    updateSelectionUI(); 

    if(currentProjectCandidates.length === 0) {
        grid.innerHTML = '<div class="col-span-full text-center text-gray-500 py-10">No candidates found.</div>';
        return;
    }

    // Populate "Quick Compare" Dropdowns
    const sel1 = document.getElementById('compare-select-1');
    const sel2 = document.getElementById('compare-select-2');
    if(sel1 && sel2) {
        sel1.innerHTML = sel2.innerHTML = '<option value="">Select Candidate...</option>';
        currentProjectCandidates.forEach((c, idx) => {
            const opt = `<option value="${idx}">${c.name} (${c.sections.ats_score || 0}%)</option>`;
            sel1.innerHTML += opt; sel2.innerHTML += opt;
        });
    }

    // Generate Cards
    currentProjectCandidates.forEach((c, idx) => {
        const score = c.sections.ats_score || 0;
        let color = 'text-red-600 bg-red-50 border-red-200';
        if(score >= 80) color = 'text-green-600 bg-green-50 border-green-200';
        else if(score >= 60) color = 'text-yellow-600 bg-yellow-50 border-yellow-200';

        let recSnippet = "No recommendation.";
        if (c.sections.recommendation) {
            recSnippet = c.sections.recommendation.replace(/\*\*.*?\*\*/g, '').replace(/###/g, '').substring(0, 100) + '...';
        }
        
        const bookmarkClass = c.bookmarked ? "fill-orange-500 text-orange-500" : "text-gray-400 hover:text-orange-500";

        grid.innerHTML += `
            <div onclick="openCandidateModal(${idx})" class="bg-white dark:bg-dark-card p-6 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer relative overflow-hidden group">
                
                <div onclick="event.stopPropagation()" class="absolute top-4 left-4 z-20">
                    <input type="checkbox" 
                           class="candidate-select-box w-5 h-5 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer" 
                           value="${idx}" 
                           onchange="updateSelectionUI()">
                </div>

                <button onclick="toggleCandidateBookmark(event, '${c.id}', ${idx})" class="absolute top-4 right-4 z-20 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors ${bookmarkClass}">
                    <i data-lucide="bookmark" class="w-5 h-5"></i>
                </button>

                <div class="absolute top-0 right-0 mt-14 mr-4 px-2 py-1 rounded text-[10px] font-bold border ${color}">
                    ${score}% Match
                </div>

                <div class="flex gap-4 items-center mb-4 pl-8 pt-2"> 
                    <div class="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center font-bold text-gray-500 text-xl group-hover:bg-primary group-hover:text-white transition-colors">
                        ${c.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <h3 class="font-bold text-lg text-gray-900 dark:text-white leading-tight line-clamp-1">${c.name}</h3>
                        <p class="text-xs text-gray-500 truncate max-w-[150px]">${c.email || 'No email'}</p>
                    </div>
                </div>
                <div class="p-3 bg-gray-50 dark:bg-dark-bg rounded-lg mb-4 h-16 overflow-hidden">
                    <p class="text-[10px] font-bold text-gray-400 uppercase mb-1">Snapshot</p>
                    <p class="text-xs text-gray-600 dark:text-gray-400 leading-snug line-clamp-2">${recSnippet}</p>
                </div>
                <button class="w-full py-2 rounded-lg border border-gray-200 dark:border-gray-700 text-sm font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition">View Analysis</button>
            </div>
        `;
    });
    lucide.createIcons();
}

// --- UPDATED: Selection Logic (Compare + Delete) ---
function updateSelectionUI() {
    const boxes = document.querySelectorAll('.candidate-select-box:checked');
    const container = document.getElementById('selection-actions');
    const deleteBtn = document.getElementById('btn-delete-selected');
    const compareBtn = document.getElementById('btn-compare-selected');
    const countSpan = document.getElementById('delete-count');
    
    if(container) {
        if (boxes.length > 0) {
            container.classList.remove('hidden');
            countSpan.innerText = boxes.length;
            
            // Show compare button ONLY if exactly 2 are selected
            if(boxes.length === 2) {
                compareBtn.classList.remove('hidden');
                compareBtn.innerHTML = `<i data-lucide="scale" class="w-4 h-4"></i> Compare (2)`;
                lucide.createIcons();
            } else {
                compareBtn.classList.add('hidden');
            }
        } else {
            container.classList.add('hidden');
        }
    }
}

// --- NEW: Compare Selected Function ---
function compareSelectedCandidates() {
    const boxes = document.querySelectorAll('.candidate-select-box:checked');
    if(boxes.length !== 2) return;
    
    // Get indices from values
    const idx1 = parseInt(boxes[0].value);
    const idx2 = parseInt(boxes[1].value);
    
    // Set dropdowns
    document.getElementById('compare-select-1').value = idx1;
    document.getElementById('compare-select-2').value = idx2;
    
    // Run existing comparison logic
    compareCandidates();
}

// --- NEW: Bookmark Function ---
async function toggleCandidateBookmark(event, resumeId, idx) {
    event.stopPropagation(); // Prevent modal opening
    if(!currentProjectId) return;
    
    // Optimistic UI Update
    const candidate = currentProjectCandidates[idx];
    candidate.bookmarked = !candidate.bookmarked;
    renderCandidatesGrid(currentProjectCandidates); // Re-render to sort and show status
    
    try {
        await fetch(`/projects/${currentProjectId}/resumes/${resumeId}/bookmark`, {
            method: 'POST'
        });
        // Silently succeed (UI already updated)
    } catch(e) {
        console.error("Bookmark failed", e);
        // Revert on error
        candidate.bookmarked = !candidate.bookmarked;
        renderCandidatesGrid(currentProjectCandidates);
        alert("Failed to save bookmark.");
    }
}

// --- Bulk Delete Logic ---

function updateDeleteUI() {
    const boxes = document.querySelectorAll('.candidate-select-box:checked');
    const btn = document.getElementById('btn-delete-selected');
    const countSpan = document.getElementById('delete-count');
    
    if(btn) {
        if (boxes.length > 0) {
            btn.classList.remove('hidden');
            countSpan.innerText = boxes.length;
        } else {
            btn.classList.add('hidden');
        }
    }
}

async function deleteSelectedCandidates() {
    if(!currentProjectId) return;
    
    const boxes = document.querySelectorAll('.candidate-select-box:checked');
    const idsToDelete = Array.from(boxes).map(box => box.value);
    
    if(idsToDelete.length === 0) return;
    
    if(!confirm(`Are you sure you want to delete ${idsToDelete.length} candidate(s)? This cannot be undone.`)) return;
    
    const btn = document.getElementById('btn-delete-selected');
    const ogText = btn.innerHTML;
    btn.innerHTML = `<div class="loader w-4 h-4 border-red-600"></div> Deleting...`;
    btn.disabled = true;

    try {
        // UPDATED URL HERE:
        const res = await fetch(`/projects/${currentProjectId}/bulk_actions/delete`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ ids: idsToDelete })
        });
        
        const data = await res.json();
        
        if(data.success) {
            // Reload the grid
            document.getElementById('detail-subtitle').innerText = "Updating list...";
            renderCandidatesGrid(data.project.resumes || []);
            document.getElementById('detail-subtitle').innerText = "Project Pipeline Report";
        } else {
            alert('Error deleting candidates: ' + (data.error || 'Unknown error'));
        }
    } catch(e) {
        console.error(e);
        alert('Network error while deleting.');
    } finally {
        btn.innerHTML = ogText;
        btn.disabled = false;
    }
}

// --- Upload Handler (Fixed) ---
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');

if(dropZone) {
    dropZone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => handleFiles(e.target.files));
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('border-primary', 'bg-primary/5'); });
    dropZone.addEventListener('dragleave', (e) => { e.preventDefault(); dropZone.classList.remove('border-primary', 'bg-primary/5'); });
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('border-primary', 'bg-primary/5');
        handleFiles(e.dataTransfer.files);
    });
}

function handleFiles(files) {
    // merge existing files + new ones, only PDFs
    uploadFiles = [
        ...uploadFiles,
        ...Array.from(files).filter(f => f.type === 'application/pdf')
    ];

    const list = document.getElementById('file-list');
    list.innerHTML = uploadFiles.map(f => `
        <div class="flex items-center gap-3 p-3 bg-gray-50 dark:bg-dark-bg rounded-lg border border-gray-200 dark:border-gray-700 text-sm">
            <i data-lucide="file-text" class="w-4 h-4 text-primary"></i>
            <span class="truncate flex-1 text-gray-700 dark:text-gray-300">${f.name}</span>
            <span class="text-xs text-gray-400">${(f.size/1024/1024).toFixed(2)}MB</span>
        </div>
    `).join('');
    lucide.createIcons();
}


async function startUpload() {
    if(uploadFiles.length === 0) return alert("Select files first.");
    const jd = document.getElementById('upload-jd').value;
    if(!jd) return alert("Enter JD.");
    
    const select = document.getElementById('upload-project-select');
    const selectedProjectId = select ? select.value : currentProjectId;

    const url = selectedProjectId ? `/projects/${selectedProjectId}/upload_resume` : '/upload_resume';
    const formData = new FormData();
    uploadFiles.forEach(f => formData.append('resume', f));
    formData.append('job_description', jd);

    try {
        // 1. Uploading
        updateProcessingUI('uploading');

        // Simulate a brief "Processing" phase for visual smoothness
        setTimeout(() => updateProcessingUI('processing'), 800);
        
        // 2. Analyzing (Start the real fetch)
        // We set this just before the heavy wait
        setTimeout(() => updateProcessingUI('analyzing'), 2000);

        const res = await fetch(url, { method: 'POST', body: formData });
        const data = await res.json();
        
        if(data.candidates) {
            // 3. Complete
            updateProcessingUI('complete', `Analyzed ${data.candidates.length} Resume(s)!`);
            
            // Wait 1.5s to show completion before closing
            await new Promise(r => setTimeout(r, 1500));
            updateProcessingUI('idle');

            uploadFiles = [];
            document.getElementById('file-list').innerHTML = '';
            
            if(selectedProjectId) {
                router.navigate('project-detail', {id: selectedProjectId});
            } else {
                router.navigate('project-detail'); 
                document.getElementById('detail-title').innerText = "Instant Analysis";
                document.getElementById('detail-subtitle').innerText = "Results from recent upload";
                renderCandidatesGrid(data.candidates); 
            }
        } else {
            throw new Error(data.error || "Upload failed");
        }
    } catch(e) { 
        console.error(e); 
        alert("Upload/Analysis failed: " + e.message); 
        updateProcessingUI('idle');
    }
}

async function autoGenerateJD() {
    const titleInput = document.getElementById('job-title-input');
    const role = titleInput.value.trim();
    if(!role) {
        titleInput.focus();
        titleInput.classList.add('ring-2', 'ring-red-500');
        setTimeout(() => titleInput.classList.remove('ring-2', 'ring-red-500'), 1500);
        return;
    }
    
    document.getElementById('upload-jd').value = "Generating...";
    try {
        const res = await fetch('/api/generate_jd', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({job_role:role})});
        const data = await res.json();
        document.getElementById('upload-jd').value = data.job_description;
    } catch(e) { document.getElementById('upload-jd').value = "Error generating."; }
}

// --- Gmail Auth ---
// --- Updated Gmail Logic ---

// 1. Start Auth (Step 1)
// 1. Start Auth (Step 1) - ROBUST VERSION
async function startGmailAuth() {
    const role = document.getElementById('gmail-role').value;
    if(!role) return alert("Enter a Job Role first.");

    const btn = document.getElementById('btn-gmail-auth');
    const originalText = btn.innerHTML;
    
    btn.innerHTML = '<div class="loader w-4 h-4 border-white inline-block mr-2"></div> Waiting for Google...';
    btn.disabled = true;

    // Open Auth Window
    const authWin = window.open('/authenticate', 'Auth', 'width=500,height=600');
    
    // Polling Strategy: Check every 1 second if the popup is closed
    const pollTimer = setInterval(async () => {
        if (authWin.closed) {
            clearInterval(pollTimer);
            
            // Popup is gone. Let's assume Auth is done and try to scan.
            // If Auth succeeded, the session cookie is set, and this scan will work.
            btn.innerHTML = 'Verifying & Scanning...';
            
            try {
                await performGmailScan(); 
                // If performGmailScan succeeds, it will switch the UI to Step 2.
            } catch (e) {
                // If scan fails (e.g. they closed the popup without logging in)
                console.error("Scan failed:", e);
                // Reset button so they can try again
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        }
    }, 1000);
}

// --- NEW: Auto-Generate JD for Gmail ---
async function autoGenerateGmailJD() {
    // Get the role from Step 1 input
    const roleInput = document.getElementById('gmail-role');
    const role = roleInput ? roleInput.value : '';
    
    if(!role) {
        alert("Please go back and enter a Job Role in Step 1 first.");
        return;
    }

    const textarea = document.getElementById('gmail-jd');
    const originalVal = textarea.value;
    
    // UI Feedback
    textarea.value = `Generating professional job description for "${role}"...\nPlease wait...`;
    textarea.disabled = true;

    try {
        const res = await fetch('/api/generate_jd', { 
            method: 'POST', 
            headers: {'Content-Type':'application/json'}, 
            body: JSON.stringify({job_role: role})
        });
        
        const data = await res.json();
        
        if (data.job_description) {
            textarea.value = data.job_description;
        } else {
            throw new Error("No description returned");
        }
    } catch(e) {
        console.error("JD Gen Error:", e);
        textarea.value = originalVal; // Revert on error
        alert("Could not generate JD automatically. Please paste one manually.");
    } finally {
        textarea.disabled = false;
        textarea.focus(); // Focus so user can edit if needed
    }
}

// 2. Scan & Transition (Transition to Step 2)
async function performGmailScan() {
    const role = document.getElementById('gmail-role').value;
    const days = document.getElementById('gmail-days').value;

    try {
        const res = await fetch('/scan_gmail', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ job_role: role, days_filter: days })
        });
        const data = await res.json();

        if(data.success) {
            // Update Count
            document.getElementById('gmail-count').innerText = data.count;
            
            // Switch UI Steps
            document.getElementById('gmail-step-1').classList.add('hidden');
            document.getElementById('gmail-step-2').classList.remove('hidden');
            
            // Populate Project Dropdown
            populateGmailProjects();
        } else {
            alert("Error scanning Gmail: " + data.error);
            resetGmailView();
        }
    } catch(e) {
        console.error(e);
        alert("Network error during scan.");
        resetGmailView();
    }
}

// 3. Populate Dropdown for Step 2
async function populateGmailProjects() {
    const select = document.getElementById('gmail-project-select');
    select.innerHTML = '<option value="">(Create New Project)</option>';
    
    try {
        const res = await fetch('/projects');
        const data = await res.json();
        if(data.projects) {
            data.projects.forEach(p => {
                select.innerHTML += `<option value="${p.id}">${p.title}</option>`;
            });
        }
    } catch(e) { console.error("Dropdown fetch error", e); }
}

// 4. Final Analysis (Step 2 -> Action)
async function processGmailResumes() {
    const role = document.getElementById('gmail-role').value;
    const days = document.getElementById('gmail-days').value;
    const jd = document.getElementById('gmail-jd').value;
    const projectId = document.getElementById('gmail-project-select').value;

    if(!jd) return alert("Please enter a Job Description.");

    try {
        let targetPid = projectId;

        // 1. Connection Phase
        updateProcessingUI('uploading', 'Connecting to Gmail...');
        
        if(!targetPid) {
            const pRes = await fetch('/projects', { 
                method:'POST', 
                headers:{'Content-Type':'application/json'}, 
                body:JSON.stringify({title: `Gmail: ${role} (${new Date().toLocaleDateString()})`})
            });
            const pData = await pRes.json();
            targetPid = pData.project.id;
        }

        // 2. Scanning Phase (Visual update before the big fetch)
        setTimeout(() => updateProcessingUI('processing', `Scanning for "${role}"...`), 1000);

        // 3. Analysis Phase (Visual update)
        setTimeout(() => updateProcessingUI('analyzing', 'AI Scoring & Extraction...'), 2500);

        // Actual Backend Call
        const res = await fetch('/fetch_resumes', {
            method: 'POST',
            headers: {'Content-Type':'application/json'},
            body: JSON.stringify({
                job_role: role, 
                days_filter: days, 
                project_id: targetPid,
                job_description: jd
            })
        });
        
        const data = await res.json();

        // 4. Complete
        if(data.candidates && data.candidates.length > 0) {
            updateProcessingUI('complete', `Found & Analyzed ${data.candidates.length} Candidates!`);
        } else {
             updateProcessingUI('complete', 'No matching resumes found.');
        }

        await new Promise(r => setTimeout(r, 1500));
        updateProcessingUI('idle');

        router.navigate('project-detail', {id: targetPid});
        setTimeout(resetGmailView, 1000);

    } catch(e) {
        console.error(e);
        alert("Gmail Analysis failed.");
        updateProcessingUI('idle');
    }
}

// Helper: Reset View
function resetGmailView() {
    document.getElementById('gmail-step-1').classList.remove('hidden');
    document.getElementById('gmail-step-2').classList.add('hidden');
    document.getElementById('btn-gmail-auth').disabled = false;
    document.getElementById('btn-gmail-auth').innerHTML = '<i data-lucide="key" class="w-4 h-4"></i> Authenticate & Scan';
}

// ===============================================
//  ROBUST PARSING ENGINE (FIXED)
// ===============================================

// Helper: Clean markdown bolding, headers, etc.
function cleanText(text) {
    if (!text) return "";
    return text
        .replace(/\*\*/g, '')      // Remove bold
        .replace(/###/g, '')       // Remove headers
        .replace(/^[\-\*•]\s*/, '') // Remove list bullets
        .replace(/^:\s*/, '')      // Remove leading colon
        .trim();
}

// Helper: Convert text block to array
function parseBulletsToArray(text) {
    if (!text) return [];
    return text.split('\n')
        .map(line => cleanText(line))
        .filter(line => line.length > 5); // Filter short garbage lines
}

function safeSetText(id, value) {
    const el = document.getElementById(id);
    if (el) el.innerText = value;
}

function safeSetHTML(id, html) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
}


function openCandidateModal(idx) {
    console.log("openCandidateModal called with idx =", idx);   // debug log

    activeCandidateIdx = idx;
    const c = currentProjectCandidates[idx];

    if (!c) {
        console.error("No candidate at index", idx, currentProjectCandidates);
        return;
    }
    const s = c.sections || {};

    // ---------- HEADER ----------
    safeSetText('modal-initials', c.name ? c.name.charAt(0).toUpperCase() : '?');
    safeSetText('modal-name', c.name || 'Unknown');
    safeSetText('modal-email', c.email || 'N/A');

    // Reset to first tab
    switchTab('basic');

    // ---------- TAB 1: BASIC INFO ----------
    safeSetText('info-name', c.name || 'Unknown');
    safeSetText('info-email', c.email || 'N/A');
    safeSetText('info-phone', c.phone || 'N/A');
    safeSetText('info-file', c.filename || 'N/A');

    const basicRaw = s.basic_info || "";
    const basicLines = parseBulletsToArray(basicRaw)
        .filter(l => !c.name || (!l.includes(c.name) && !l.includes(c.email || '')));

    safeSetHTML(
        'info-basic-parsed',
        basicLines.map(l => `
            <div class="flex gap-2 items-start">
                <span class="w-1.5 h-1.5 rounded-full bg-gray-400 mt-2 shrink-0"></span>
                <p>${l}</p>
            </div>`).join('')
    );

    // ---------- TAB 2: STRENGTHS & WEAKNESSES ----------
    // ---------- TAB 2: STRENGTHS & WEAKNESSES ----------
const swRaw = s.strengths_weaknesses || "";
let strengths = [];
let weaknesses = [];
let currentMode = "strength"; // default bucket

// 1) Split into lines and clean
const swLines = swRaw
    .split("\n")
    .map(line => cleanText(line))
    .map(line => line.replace(/^[*+\-\u2022]\s*/, "").trim()) // remove bullets
    .filter(line => line.length > 0);

// Helper: detect heading-ish lines
const isHeading = (txt) => {
    const lower = txt.toLowerCase();
    // short and looks like a section title
    if (txt.length <= 60 && !/[.!?]/.test(txt)) {
        if (/(strength|strong point|positive)/.test(lower)) return "strength";
        if (/(weakness|area for improvement|areas for improvement|development area|improvement area|limitation)/.test(lower)) return "weakness";
    }
    return null;
};

swLines.forEach(line => {
    const lower = line.toLowerCase();

    // 2) Switch mode if line looks like a heading
    const headingMode = isHeading(line);
    if (headingMode) {
        currentMode = headingMode;
        return;
    }

    // 3) Explicit labels inside the line
    let content = line;

    // Strength:* / Strength - / Strength :
    if (/^strengths?\s*[:\-]/i.test(content)) {
        content = content.replace(/^strengths?\s*[:\-]\s*/i, "").trim();
        if (content.length > 5) strengths.push(content);
        return;
    }

    // Weakness:* / Weakness - / Weakness :
    if (/^weakness(es)?\s*[:\-]/i.test(content)) {
        content = content.replace(/^weakness(es)?\s*[:\-]\s*/i, "").trim();
        if (content.length > 5) weaknesses.push(content);
        return;
    }

    // "Strength:" somewhere in the beginning of the sentence
    if (/^strengths?\s/i.test(content)) {
        content = content.replace(/^strengths?\s*/i, "").trim();
        if (content.length > 5) strengths.push(content);
        return;
    }

    // "Weakness:" somewhere in the beginning
    if (/^weakness(es)?\s/i.test(content)) {
        content = content.replace(/^weakness(es)?\s*/i, "").trim();
        if (content.length > 5) weaknesses.push(content);
        return;
    }

    // 4) Generic line → go to current bucket
    if (content.length > 5) {
        if (currentMode === "strength") strengths.push(content);
        else weaknesses.push(content);
    }
});

safeSetHTML(
    "content-strengths",
    strengths.length
        ? strengths.map(t => `
            <div class="p-3 bg-blue-100/50 dark:bg-blue-900/30 rounded-lg flex gap-3 text-sm text-gray-700 dark:text-gray-300">
                <i data-lucide="plus" class="w-4 h-4 text-blue-600 mt-0.5 shrink-0"></i>
                <span>${t}</span>
            </div>`).join("")
        : '<p class="text-gray-400 italic">No specific strengths listed.</p>'
);

safeSetHTML(
    "content-weaknesses",
    weaknesses.length
        ? weaknesses.map(t => `
            <div class="p-3 bg-orange-100/50 dark:bg-orange-900/30 rounded-lg flex gap-3 text-sm text-gray-700 dark:text-gray-300">
                <i data-lucide="minus" class="w-4 h-4 text-orange-600 mt-0.5 shrink-0"></i>
                <span>${t}</span>
            </div>`).join("")
        : '<p class="text-gray-400 italic">No specific weaknesses listed.</p>'
);


    // ---------- TAB 3: SUMMARY & JUSTIFICATION ----------
    safeSetHTML(
        'content-summary',
        parseBulletsToArray(s.hr_summary || "").map(t => `
            <div class="summary-item">
                <i data-lucide="play" class="summary-icon w-3 h-3 fill-current shrink-0"></i>
                <p>${t}</p>
            </div>`).join('')
    );

    safeSetHTML(
        'content-justification',
        parseBulletsToArray(s.justification || "").map(t => `
            <div class="summary-item">
                <i data-lucide="play" class="summary-icon w-3 h-3 fill-current shrink-0"></i>
                <p>${t}</p>
            </div>`).join('')
    );

    // ---------- TAB 4: RECOMMENDATION ----------
    // ---------- TAB 4: RECOMMENDATION ----------
let recRaw = s.recommendation || "";

// 1) Normalize headings so even plain/bulleted lines become bold markers
let normalizedRec = recRaw;

// Any variant of "Why Select This Candidate"
normalizedRec = normalizedRec.replace(
    /[\s*+\-\u2022]*why select this candidate\s*:?/gi,
    "\n\n**Why Select This Candidate:**"
);

// Any variant of "Why This Candidate Not Suitable"
normalizedRec = normalizedRec.replace(
    /[\s*+\-\u2022]*why this candidate\s+not\s+suitable\s*:?/gi,
    "\n\n**Why This Candidate Not Suitable:**"
);

// Any variant of "Additional Future Potential"
normalizedRec = normalizedRec.replace(
    /[\s*+\-\u2022]*additional future potential\s*:?/gi,
    "\n\n**Additional Future Potential:**"
);

const recParts = normalizedRec.split(/\*\*Why This Candidate Not Suitable:\*\*|\*\*Additional Future Potential:\*\*/i);
let selectBlock = recParts[0] || "";
let notSuitableBlock = "";
let futureBlock = "";

const notSuitableMatch = normalizedRec.match(/\*\*Why This Candidate Not Suitable:\*\*([\s\S]*?)(\*\*Additional Future Potential:\*\*|$)/i);
if (notSuitableMatch) notSuitableBlock = notSuitableMatch[1].trim();

const futureMatch = normalizedRec.match(/\*\*Additional Future Potential:\*\*([\s\S]*)/i);
if (futureMatch) futureBlock = futureMatch[1].trim();

const formatLines = block =>
    block.split("\n")
        .map(l => cleanText(l).replace(/^[*+\-\u2022]\s*/, "").trim())
        .filter(l => l.length > 0);

const selectLines      = formatLines(selectBlock.replace(/\*\*Why Select This Candidate:\*\*/i, ""));
const notSuitableLines = formatLines(notSuitableBlock);
const futureLines      = formatLines(futureBlock);

const selectHTML = selectLines.length
    ? `<ul class="space-y-1 text-sm text-gray-700 dark:text-gray-200">
         ${selectLines.map(l => `<li class="flex gap-2"><span class="mt-1">•</span><span>${l}</span></li>`).join("")}
       </ul>`
    : '<p class="text-gray-400 italic">No specific data provided.</p>';

const notSuitableHTML = notSuitableLines.length
    ? `<ul class="space-y-1 text-sm text-gray-700 dark:text-gray-200">
         ${notSuitableLines.map(l => `<li class="flex gap-2"><span class="mt-1">•</span><span>${l}</span></li>`).join("")}
       </ul>`
    : '<p class="text-gray-400 italic">No specific data provided.</p>';

const futureHTML = futureLines.length
    ? `<ul class="space-y-1 text-sm text-gray-700 dark:text-gray-200">
         ${futureLines.map(l => `<li class="flex gap-2"><span class="mt-1">•</span><span>${l}</span></li>`).join("")}
       </ul>`
    : '<p class="text-gray-400 italic">No specific future potential data.</p>';

const recSelect  = document.getElementById("rec-why-select");
const recNot     = document.getElementById("rec-not-suitable");
const recFuture  = document.getElementById("rec-potential");

if (recSelect && recSelect.querySelector(".content"))  recSelect.querySelector(".content").innerHTML  = selectHTML;
if (recNot && recNot.querySelector(".content"))        recNot.querySelector(".content").innerHTML     = notSuitableHTML;
if (recFuture && recFuture.querySelector(".content"))  recFuture.querySelector(".content").innerHTML  = futureHTML;

    // ---------- TAB 5: INTERVIEW QUESTIONS ----------
// ---------- TAB 5: INTERVIEW QUESTIONS (robust) ----------
// ---------- TAB 5: INTERVIEW QUESTIONS (robust) ----------
// ---------- TAB 5: INTERVIEW QUESTIONS ----------
const qsRaw = s.interview_questions || "";

// 1) Normalise line endings
let normQs = qsRaw.replace(/\r\n/g, "\n");

normQs = normQs.replace(/(Question\s*\d*:)/gi, "\n$1");
normQs = normQs.replace(/\b(Q(?:uestion)?\s*\d+[\.)]?)/gi, "\n$1:");

// 2) Turn many different "question" formats into "Question:"
normQs = normQs.replace(
    /(^|\n)\s*(?:\d+[\.)]\s+|Q\d*\.?\s*|Q\d*:\s*|Q:\s*|Question\s*\d*\.?\s*|Question\s*\d*:\s*|Interview\s+Question\s*\d*\.?\s*|Interview\s+Question\s*:\s*|-\s*Question\s*\d*\.?\s*|[\-\u2022]\s+(?=[^.\n]*\?))/gi,
    "\n\nQuestion: "
);

// 3) Split into blocks by our normalized marker
const qBlocks = normQs
    .split(/Question:/i)
    .map(block => cleanText(block).trim())
    .filter(block => block.length > 0);

// 4) Extract question, match level, and explanation/insight
const questions = qBlocks.map(block => {
    // Try to find match level (Match level / Match Level / MATCH LEVEL)
    const matchLevelMatch =
        block.match(/Match level:\s*(.*?)(?:\n|$)/i) ||
        block.match(/Match:\s*(.*?)(?:\n|$)/i);

    // Support both "Explanation:" and "Insight:"
    const explanationMatch =
        block.match(/Explanation:\s*([\s\S]*)/i) ||
        block.match(/Insight:\s*([\s\S]*)/i);

    // Question text = first non-empty line
    const lines = block.split("\n").map(l => l.trim()).filter(Boolean);
    let questionText = lines.length ? lines[0] : "";

    // Strip leftover numbering/bullets
    questionText = questionText.replace(/^[\dQq.():\- ]+/ , "").trim();

    return {
        question:   questionText || "Question not clearly parsed.",
        matchLevel: matchLevelMatch ? matchLevelMatch[1].trim() : "Not specified",
        explanation: explanationMatch ? explanationMatch[1].trim() : "No explanation provided."
    };
});

// 5) Render to UI
const qsContainer = document.getElementById("content-questions");
if (qsContainer) {
    if (!questions.length) {
        qsContainer.innerHTML = '<p class="text-gray-400 italic">No specific interview questions generated.</p>';
    } else {
        qsContainer.innerHTML = questions.map(q => `
            <div class="rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-3">
                <div class="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1">
                    MATCH LEVEL:
                    <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border uppercase tracking-wide ${
                        q.matchLevel.toLowerCase().includes("clear")
                            ? "border-green-500 text-green-700"
                            : q.matchLevel.toLowerCase().includes("partial")
                            ? "border-yellow-500 text-yellow-700"
                            : "border-red-500 text-red-700"
                    }">
                        ${q.matchLevel}
                    </span>
                </div>
                <h4 class="font-medium text-sm mb-1 text-gray-900 dark:text-gray-100">
                    ${q.question}
                </h4>
                <p class="text-xs text-gray-600 dark:text-gray-300">
                    <span class="font-semibold">Insight:</span> ${q.explanation}
                </p>
            </div>
        `).join("");
    }
}



    // ---------- SHOW MODAL ----------
    const modal = document.getElementById('candidate-modal');
    if (modal) {
        modal.classList.remove('hidden');
        lucide.createIcons();
    } else {
        console.error("No element with id 'candidate-modal' found in HTML.");
    }
}



function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.tab-btn').forEach(el => {
        el.classList.remove('active', 'text-orange-500', 'border-orange-500');
        el.classList.add('text-gray-500', 'border-transparent');
    });
    
    document.getElementById(`tab-${tabName}`).classList.remove('hidden');
    const btn = document.querySelector(`.tab-btn[data-target="${tabName}"]`);
    if(btn) {
        btn.classList.add('active', 'text-orange-500', 'border-orange-500');
        btn.classList.remove('text-gray-500', 'border-transparent');
    }
}

function toggleModal(id) { document.getElementById(id).classList.toggle('hidden'); }
function closeCandidateModal() { document.getElementById('candidate-modal').classList.add('hidden'); }
function toggleBookmarkUI(btn) {
    const icon = btn.querySelector('i');
    if(icon.classList.contains('fill-current')) {
        icon.classList.remove('fill-current', 'text-orange-500');
    } else {
        icon.classList.add('fill-current', 'text-orange-500');
    }
}

async function sendEmail(type) {
    const c = currentProjectCandidates[activeCandidateIdx];
    if(!confirm(`Send ${type} email to ${c.name}?`)) return;
    await fetch('/send_email', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({email: c.email, name: c.name, type, job_description: "Provided"})
    });
    alert("Email Sent!");
}

// --- 1. SELECTION UI LOGIC ---
function updateSelectionUI() {
    const boxes = document.querySelectorAll('.candidate-select-box:checked');
    const container = document.getElementById('selection-actions');
    const compareBtn = document.getElementById('btn-compare-selected');
    const countSpan = document.getElementById('delete-count');
    
    if(container) {
        if (boxes.length > 0) {
            container.classList.remove('hidden'); // Show the toolbar
            countSpan.innerText = boxes.length;
            
            // Show compare button ONLY if exactly 2 are selected
            if(boxes.length === 2) {
                compareBtn.classList.remove('hidden');
                compareBtn.innerHTML = `<i data-lucide="scale" class="w-4 h-4"></i> Compare (2)`;
                lucide.createIcons();
            } else {
                compareBtn.classList.add('hidden');
            }
        } else {
            container.classList.add('hidden'); // Hide the toolbar
        }
    }
}

// --- 2. BOOKMARK LOGIC ---
async function toggleCandidateBookmark(event, resumeId, idx) {
    event.stopPropagation();
    if(!currentProjectId) return;
    
    const candidate = currentProjectCandidates[idx];
    candidate.bookmarked = !candidate.bookmarked;
    renderCandidatesGrid(currentProjectCandidates); // Re-render to sort
    
    try {
        await fetch(`/projects/${currentProjectId}/resumes/${resumeId}/bookmark`, { method: 'POST' });
    } catch(e) { console.error(e); }
}

// --- 3. COMPARE SELECTED (Checkbox Button) ---
function compareSelectedCandidates() {
    const boxes = document.querySelectorAll('.candidate-select-box:checked');
    if(boxes.length !== 2) return;
    
    const idx1 = parseInt(boxes[0].value);
    const idx2 = parseInt(boxes[1].value);
    
    runComparison(idx1, idx2);
}

// --- 4. COMPARE DROPDOWN (Run Button) ---
function compareCandidates() {
    const sel1 = document.getElementById('compare-select-1');
    const sel2 = document.getElementById('compare-select-2');
    const idx1 = sel1.value;
    const idx2 = sel2.value;
    
    if(idx1 === "" || idx2 === "") return alert("Please select two candidates.");
    if(idx1 === idx2) return alert("Select different candidates.");
    
    runComparison(idx1, idx2);
}

// --- 5. SHARED COMPARISON RENDERER ---
// --- Global variables for comparison context ---
let compCandidate1 = null;
let compCandidate2 = null;

// Helper: Clean Markdown (*, #, etc) for cleaner UI
function cleanMD(text) {
    if(!text) return "Not specified.";
    return text.replace(/\*\*/g, '').replace(/###/g, '').replace(/-\s+/g, '').trim();
}

// Helper: Close Modal
function closeComparisonModal() {
    document.getElementById('comparison-modal').classList.add('hidden');
    // Clear chat
    document.getElementById('comp-chat-response').classList.add('hidden');
    document.getElementById('comp-chat-input').value = '';
}

// --- UPDATED COMPARISON RENDERER ---
function runComparison(idx1, idx2) {
    // 1. Store context for AI Chat
    compCandidate1 = currentProjectCandidates[idx1];
    compCandidate2 = currentProjectCandidates[idx2];
    
    const modal = document.getElementById('comparison-modal');
    const col1 = document.getElementById('comp-col-1');
    const col2 = document.getElementById('comp-col-2');
    
    // 2. Build detailed HTML for a candidate
    const buildFullHTML = (c) => {
        const s = c.sections || {};
        const score = s.ats_score || 0;
        const scoreColor = score >= 75 ? 'text-green-600 bg-green-50 border-green-200' : (score >= 50 ? 'text-yellow-600 bg-yellow-50 border-yellow-200' : 'text-red-600 bg-red-50 border-red-200');

        // Clean up lists
        const cleanList = (text) => {
            if(!text) return '<p class="text-gray-400 italic">None listed.</p>';
            return text.split('\n')
                .filter(l => l.trim().length > 3)
                .map(l => `<li class="flex gap-2 items-start"><span class="mt-1.5 w-1.5 h-1.5 rounded-full bg-gray-400 shrink-0"></span><span>${cleanMD(l)}</span></li>`)
                .join('');
        };

        return `
            <div class="text-center border-b border-gray-100 dark:border-gray-700 pb-6">
                <div class="w-16 h-16 mx-auto bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center text-2xl font-bold text-gray-500 mb-3">
                    ${c.name.charAt(0).toUpperCase()}
                </div>
                <h2 class="text-2xl font-bold text-gray-900 dark:text-white">${c.name}</h2>
                <p class="text-sm text-gray-500 mb-3">${c.email}</p>
                <div class="inline-block px-4 py-1.5 rounded-full text-sm font-bold border ${scoreColor}">
                    ATS Score: ${score}%
                </div>
            </div>

            <div>
                <h4 class="font-bold text-sm uppercase text-gray-400 tracking-wider mb-3">HR Summary</h4>
                <div class="p-4 bg-gray-50 dark:bg-dark-bg rounded-xl text-sm leading-relaxed text-gray-700 dark:text-gray-300">
                    <ul class="space-y-2">${cleanList(s.hr_summary)}</ul>
                </div>
            </div>

            <div>
                <h4 class="font-bold text-sm uppercase text-blue-600 tracking-wider mb-3">Key Strengths</h4>
                <ul class="space-y-2 text-sm text-gray-700 dark:text-gray-300">
                    ${cleanList(s.strengths_weaknesses ? s.strengths_weaknesses.split('Weakness')[0] : '')}
                </ul>
            </div>

            <div>
                <h4 class="font-bold text-sm uppercase text-orange-600 tracking-wider mb-3">Potential Concerns</h4>
                <ul class="space-y-2 text-sm text-gray-700 dark:text-gray-300">
                     ${cleanList(s.strengths_weaknesses ? (s.strengths_weaknesses.split('Weakness')[1] || "") : '')}
                </ul>
            </div>

            <div>
                <h4 class="font-bold text-sm uppercase text-green-600 tracking-wider mb-3">Recommendation</h4>
                <div class="text-sm text-gray-700 dark:text-gray-300 space-y-3">
                    ${s.recommendation ? s.recommendation.replace(/\*\*/g, '').split('\n').filter(l=>l.trim()).map(l=>`<p>${l}</p>`).join('') : 'No recommendation data.'}
                </div>
            </div>
        `;
    };

    col1.innerHTML = buildFullHTML(compCandidate1);
    col2.innerHTML = buildFullHTML(compCandidate2);
    
    // Show modal
    modal.classList.remove('hidden');
    lucide.createIcons();
}

// --- NEW: AI COMPARISON CHAT LOGIC ---
async function sendComparisonChat() {
    const input = document.getElementById('comp-chat-input');
    const btn = document.getElementById('btn-comp-chat');
    const responseBox = document.getElementById('comp-chat-response');
    const responseText = document.getElementById('comp-chat-text');
    
    const query = input.value.trim();
    if(!query || !compCandidate1 || !compCandidate2) return;

    // UI Loading State
    const originalBtnText = btn.innerText;
    btn.innerText = "...";
    btn.disabled = true;
    
    // Prepare data
    const payload = {
        message: query,
        c1: compCandidate1,
        c2: compCandidate2
    };

    try {
        const res = await fetch('/api/compare_chat', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        
        // Show Response
        responseBox.classList.remove('hidden');
        responseText.innerHTML = data.response.replace(/\n/g, '<br>'); // Simple format
        
    } catch(e) {
        console.error(e);
        alert("Failed to get AI comparison.");
    } finally {
        btn.innerText = originalBtnText;
        btn.disabled = false;
        input.value = ''; // Clear input
    }
}