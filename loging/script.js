// Configuration
const processingSteps = ['uploading', 'processing', 'analyzing', 'complete'];
const processingTexts = {
    'uploading': 'Securely Uploading Documents...',
    'processing': 'Extracting Text & Metadata...',
    'analyzing': 'Running A.R.I.S.E Inference Engine...',
    'complete': 'Process Complete Successfully!'
};

// Core Animation UI Function
function updateProcessingUI(status) {
    const modal = document.getElementById('processing-modal');
    const content = document.getElementById('processing-content');
    
    if (status === 'idle') {
        modal.classList.add('opacity-0');
        content.classList.remove('scale-100');
        content.classList.add('scale-95');
        setTimeout(() => modal.classList.add('hidden'), 300);
        return;
    } else {
        modal.classList.remove('hidden');
        requestAnimationFrame(() => {
            modal.classList.remove('opacity-0');
            content.classList.remove('scale-95');
            content.classList.add('scale-100');
        });
    }

    // Default text update
    const textEl = document.getElementById('proc-status-text');
    if(processingTexts[status]) {
        textEl.innerText = processingTexts[status];
    }

    // Progress Bar
    const currentIndex = processingSteps.indexOf(status);
    const lineEl = document.getElementById('proc-line');
    if (currentIndex >= 0) {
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

// --- 1. Standard Upload Simulation ---
async function startUploadSimulation() {
    updateProcessingUI('uploading');
    await new Promise(r => setTimeout(r, 2000));
    
    updateProcessingUI('processing');
    await new Promise(r => setTimeout(r, 2000));
    
    updateProcessingUI('analyzing');
    await new Promise(r => setTimeout(r, 2500));
    
    updateProcessingUI('complete');
    await new Promise(r => setTimeout(r, 1500));
    updateProcessingUI('idle');
}

// --- 2. Gmail Fetch Simulation (NEW) ---
async function startGmailSimulation() {
    const role = document.getElementById('gmail-role').value || "Candidates";
    const days = document.getElementById('gmail-days').value;

    // Step 1: Connecting
    updateProcessingUI('uploading'); 
    // Override text for Gmail context
    document.getElementById('proc-status-text').innerText = "Connecting to Gmail via OAuth...";
    
    await new Promise(r => setTimeout(r, 1500));

    // Step 2: Scanning
    updateProcessingUI('processing');
    // Dynamic text based on input
    document.getElementById('proc-status-text').innerText = `Scanning Inbox for "${role}" (Last ${days} Days)...`;
    
    await new Promise(r => setTimeout(r, 2500));

    // Step 3: Analyzing
    updateProcessingUI('analyzing');
    document.getElementById('proc-status-text').innerText = "AI Scoring & Keyword Matching...";
    
    await new Promise(r => setTimeout(r, 3000));

    // Step 4: Complete
    updateProcessingUI('complete');
    document.getElementById('proc-status-text').innerText = "Found 8 Matching Resumes!";
    
    await new Promise(r => setTimeout(r, 2000));
    updateProcessingUI('idle');
}