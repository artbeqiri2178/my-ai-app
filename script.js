// ---- Element references ----
const questionInput  = document.getElementById('question');
const askBtn         = document.getElementById('askBtn');
const answerSection  = document.getElementById('answerSection');
const answerContent  = document.getElementById('answer');
const loading        = document.getElementById('loading');
const errorDiv       = document.getElementById('error');
const copyBtn        = document.getElementById('copyBtn');
const chips          = document.querySelectorAll('.chip');

// Configure marked options
marked.setOptions({
    breaks: true,
    gfm: true
});

// ---- Events ----
askBtn.addEventListener('click', askQuestion);

questionInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        askQuestion();
    }
});

chips.forEach(chip => {
    chip.addEventListener('click', () => {
        questionInput.value = chip.dataset.question;
        askQuestion();
    });
});

copyBtn.addEventListener('click', copyAnswer);

// ---- Core function ----
async function askQuestion() {
    const question = questionInput.value.trim();

    if (!question) {
        showError("Please enter a question first! 🤔");
        questionInput.focus();
        return;
    }

    // Reset UI
    answerSection.classList.add('hidden');
    errorDiv.classList.add('hidden');
    loading.classList.remove('hidden');
    setButtonLoading(true);

    try {
        // Call our local backend instead of the API directly
        const response = await fetch('/api/ask', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ question })
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || `Request failed (status ${response.status})`);
        }

        const data = await response.json();
        const answer = data.answer;

        loading.classList.add('hidden');
        answerSection.classList.remove('hidden');

        // Render Markdown
        answerContent.innerHTML = marked.parse(answer);

    } catch (error) {
        loading.classList.add('hidden');
        showError(`Hmm, something went wrong: ${error.message}`);
    } finally {
        setButtonLoading(false);
    }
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
        const txt = copyBtn.querySelector('.copy-text');
        const original = txt.textContent;
        txt.textContent = 'Copied!';
        copyBtn.style.background = '#10b981';
        copyBtn.style.color = '#fff';
        copyBtn.style.borderColor = '#10b981';
        setTimeout(() => {
            txt.textContent = original;
            copyBtn.style.background = '';
            copyBtn.style.color = '';
            copyBtn.style.borderColor = '';
        }, 1500);
    } catch {
        showError('Could not copy to clipboard.');
    }
}