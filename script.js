// ---- Element references ----
const questionInput  = document.getElementById('question');
const askBtn         = document.getElementById('askBtn');
const answerSection  = document.getElementById('answerSection');
const answerContent  = document.getElementById('answer');
const loading        = document.getElementById('loading');
const errorDiv       = document.getElementById('error');
const chips          = document.querySelectorAll('.chip');

// Selectors
const educationSelect = document.getElementById('educationLevel');
const subjectSelect   = document.getElementById('subject');

// Action Buttons
const copyBtn   = document.getElementById('copyBtn');
const readBtn   = document.getElementById('readBtn');
const exportBtn = document.getElementById('exportBtn');

// Sidebar
const sidebar        = document.getElementById('historySidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const openSidebarBtn = document.getElementById('openSidebarBtn');
const closeSidebarBtn= document.getElementById('closeSidebarBtn');
const historyList    = document.getElementById('historyList');

// Mic
const micBtn = document.getElementById('micBtn');

let isReading = false;
let recognition = null;

// Configure marked
marked.setOptions({ breaks: true, gfm: true });

// ---- Dynamic Accent Colors ----
const subjectColors = {
    "General Knowledge": { color: "#6366f1", glow: "rgba(99, 102, 241, 0.4)" }, // Indigo
    "Mathematics": { color: "#3b82f6", glow: "rgba(59, 130, 246, 0.4)" },       // Blue
    "Science": { color: "#10b981", glow: "rgba(16, 185, 129, 0.4)" },           // Emerald
    "History": { color: "#f59e0b", glow: "rgba(245, 158, 11, 0.4)" },           // Amber
    "Computer Science": { color: "#06b6d4", glow: "rgba(6, 182, 212, 0.4)" },   // Cyan
    "Literature": { color: "#ec4899", glow: "rgba(236, 72, 153, 0.4)" },        // Pink
    "Art": { color: "#d946ef", glow: "rgba(217, 70, 239, 0.4)" }                // Fuchsia
};

function updateAccentColor(subject) {
    const colors = subjectColors[subject] || subjectColors["General Knowledge"];
    document.documentElement.style.setProperty('--accent-color', colors.color);
    document.documentElement.style.setProperty('--accent-glow', colors.glow);
}

// ---- Initialization ----
document.addEventListener('DOMContentLoaded', loadHistory);
updateAccentColor(subjectSelect.value); // Set initial color

// Setup Voice Recognition if supported
if ('webkitSpeechRecognition' in window) {
    recognition = new webkitSpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (e) => {
        questionInput.value = e.results[0][0].transcript;
        micBtn.classList.remove('listening');
        micBtn.textContent = '🎤';
    };
    
    recognition.onerror = () => {
        micBtn.classList.remove('listening');
        micBtn.textContent = '🎤';
    };
}

// ---- Events ----
askBtn.addEventListener('click', askQuestion);
questionInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); askQuestion(); } });
subjectSelect.addEventListener('change', () => updateAccentColor(subjectSelect.value));

chips.forEach(chip => chip.addEventListener('click', () => { questionInput.value = chip.dataset.question; askQuestion(); }));

copyBtn.addEventListener('click', copyAnswer);
readBtn.addEventListener('click', toggleReadAloud);
exportBtn.addEventListener('click', exportNotes);

openSidebarBtn.addEventListener('click', () => { sidebar.classList.add('open'); sidebarOverlay.classList.remove('hidden'); });
closeSidebarBtn.addEventListener('click', closeSidebar);
sidebarOverlay.addEventListener('click', closeSidebar);

micBtn.addEventListener('click', toggleMic);

// ---- Core Function ----
async function askQuestion() {
    const question = questionInput.value.trim();
    if (!question) { showError("Please enter a question first! 🤔"); return; }

    // Reset UI
    answerSection.classList.add('hidden');
    errorDiv.classList.add('hidden');
    loading.classList.remove('hidden');
    setButtonLoading(true);
    if (isReading) toggleReadAloud(); // Stop reading if generating new answer

    try {
        const response = await fetch('/api/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                question, 
                educationLevel: educationSelect.value, 
                subject: subjectSelect.value 
            })
        });

        if (!response.ok) throw new Error('Request failed');

        const data = await response.json();
        const answer = data.answer;

        loading.classList.add('hidden');
        answerSection.classList.remove('hidden');
        answerContent.innerHTML = marked.parse(answer);

        // Save to History
        saveToHistory(question, answer, subjectSelect.value);

    } catch (error) {
        loading.classList.add('hidden');
        showError(`Hmm, something went wrong: ${error.message}`);
    } finally {
        setButtonLoading(false);
    }
}

// ---- History Functions ----
function saveToHistory(question, answer, subject) {
    let history = JSON.parse(localStorage.getItem('studybuddy_history') || '[]');
    history.unshift({ id: Date.now(), question, answer, subject, date: new Date().toLocaleString() });
    if (history.length > 20) history.pop(); // Keep max 20 items
    localStorage.setItem('studybuddy_history', JSON.stringify(history));
    loadHistory();
}

function loadHistory() {
    const history = JSON.parse(localStorage.getItem('studybuddy_history') || '[]');
    historyList.innerHTML = '';
    
    if (history.length === 0) {
        historyList.innerHTML = '<p style="color: var(--text-light); font-size: 0.9rem; text-align: center; padding: 20px;">No history yet.<br>Ask a question to start!</p>';
        return;
    }

    history.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `
            <button class="del" data-id="${item.id}">🗑️</button>
            <span class="q">${item.question}</span>
            <span class="date">${item.date} • ${item.subject}</span>
        `;
        // Click to view
        div.addEventListener('click', (e) => {
            if (!e.target.classList.contains('del')) {
                questionInput.value = item.question;
                answerSection.classList.remove('hidden');
                answerContent.innerHTML = marked.parse(item.answer);
                closeSidebar();
                setTimeout(() => answerSection.scrollIntoView({ behavior: 'smooth' }), 100);
            }
        });
        // Delete click
        div.querySelector('.del').addEventListener('click', (e) => {
            e.stopPropagation();
            deleteHistory(item.id);
        });
        historyList.appendChild(div);
    });
}

function deleteHistory(id) {
    let history = JSON.parse(localStorage.getItem('studybuddy_history') || '[]');
    history = history.filter(item => item.id !== id);
    localStorage.setItem('studybuddy_history', JSON.stringify(history));
    loadHistory();
}

function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.add('hidden');
}

// ---- Voice Input ----
function toggleMic() {
    if (!recognition) { showError("Voice input not supported in this browser."); return; }
    
    if (micBtn.classList.contains('listening')) {
        recognition.stop();
        micBtn.classList.remove('listening');
        micBtn.textContent = '🎤';
    } else {
        recognition.start();
        micBtn.classList.add('listening');
        micBtn.textContent = '🛑';
    }
}

// ---- Read Aloud ----
function toggleReadAloud() {
    if (!('speechSynthesis' in window)) { showError("Text-to-speech not supported."); return; }

    if (isReading) {
        window.speechSynthesis.cancel();
        isReading = false;
        readBtn.classList.remove('active');
    } else {
        const text = answerContent.innerText;
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.onend = () => { isReading = false; readBtn.classList.remove('active'); };
        window.speechSynthesis.speak(utterance);
        isReading = true;
        readBtn.classList.add('active');
    }
}

// ---- Export Notes ----
function exportNotes() {
    const text = answerContent.innerText;
    if (!text) return;
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studybuddy_notes_${Date.now()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ---- Helpers ----
function setButtonLoading(isLoading) {
    askBtn.disabled = isLoading;
    askBtn.querySelector('.btn-text').textContent = isLoading ? 'Thinking…' : 'Explain It';
}

function showError(message) {
    errorDiv.textContent = message;
    errorDiv.classList.remove('hidden');
}

async function copyAnswer() {
    const text = answerContent.innerText;
    if (!text) return;
    try {
        await navigator.clipboard.writeText(text);
        copyBtn.innerHTML = '<span>✅</span>';
        setTimeout(() => copyBtn.innerHTML = '<span>📋</span>', 1500);
    } catch { showError('Could not copy to clipboard.'); }
}