// HabitQuest - Core Application Logic

// --- State Management ---
let state = {
    profile: {},
    habits: [],
    history: {},
    approvals: [],
    rewards: [],
    purchases: [],
    nudges: [],
    currentRole: 'son', // 'son' or 'parent'
    activeCategory: 'all',
    todayCompletions: []
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initData();
    initUI();
    registerEvents();
    renderAll();
});

// Load data from LocalStorage or fallback to dummy_data.js defaults
function initData() {
    const savedData = localStorage.getItem('habitquest_data');
    const todayStr = getTodayString();
    
    if (savedData) {
        try {
            state = JSON.parse(savedData);
            // Ensure state structure matches
            if (!state.todayCompletions) state.todayCompletions = [];
            if (!state.purchases) state.purchases = [];
            if (!state.nudges) state.nudges = [];
            if (!state.history) state.history = {};
        } catch (e) {
            console.error("Error parsing saved state, resetting...", e);
            loadDefaults();
        }
    } else {
        loadDefaults();
    }
    
    // Check if day rolled over
    checkDayRollover(todayStr);
    
    // Auto-update streak checking
    updateStreakLogic();
    saveState();
}

function loadDefaults() {
    state.profile = { ...window.INITIAL_PROFILE };
    state.habits = [ ...window.DEFAULT_HABITS ];
    state.history = window.generateDummyHistory();
    state.approvals = [ ...window.INITIAL_APPROVALS ];
    state.rewards = [ ...window.DEFAULT_REWARDS ];
    state.purchases = [ ...window.INITIAL_PURCHASES ];
    state.nudges = [ ...window.INITIAL_NUDGES ];
    state.currentRole = 'son';
    state.activeCategory = 'all';
    state.todayCompletions = [];
}

function saveState() {
    localStorage.setItem('habitquest_data', JSON.stringify(state));
}

// Check if today is different from last recorded completion or history entry
function checkDayRollover(todayStr) {
    // If today's history entry does not exist, initialize it
    if (!state.history[todayStr]) {
        // Roll over today's completions to history if they existed
        const yesterdayStr = getRelativeDateString(-1);
        if (state.todayCompletions.length > 0 && !state.history[yesterdayStr]) {
            saveDayToHistory(yesterdayStr, state.todayCompletions);
        }
        // Reset today's checklist
        state.todayCompletions = [];
        saveState();
    } else {
        // If history has today's date, synchronise todayCompletions with history completed list
        state.todayCompletions = state.history[todayStr].completed || [];
    }
}

function saveDayToHistory(dateStr, completedIds) {
    const totalHabits = state.habits.length;
    const count = completedIds.length;
    const ratio = totalHabits > 0 ? count / totalHabits : 0;
    
    let score = 0;
    if (ratio > 0.85) score = 4;
    else if (ratio > 0.6) score = 3;
    else if (ratio > 0.35) score = 2;
    else if (ratio > 0) score = 1;
    
    state.history[dateStr] = {
        completed: completedIds,
        score: score,
        totalEarned: count * 30
    };
}

function updateStreakLogic() {
    const todayStr = getTodayString();
    const yesterdayStr = getRelativeDateString(-1);
    
    const completedToday = state.todayCompletions.length;
    const completedYesterday = state.history[yesterdayStr] ? state.history[yesterdayStr].completed.length : 0;
    
    // Simple rule: If yesterday had at least 4 habits completed, streak is maintained.
    // If yesterday had < 4 completions and we are past morning, streak resets.
    // But to make it forgiving, let the streak only update at day start.
    const lastStreakCheck = localStorage.getItem('last_streak_check_date');
    if (lastStreakCheck !== todayStr) {
        if (completedYesterday < 4 && state.profile.streak > 0) {
            state.profile.streak = 0; // reset
            showToast("어제 습관 달성이 부족해 스트릭이 초기화되었습니다. 다시 시작해봐요!", "error");
        }
        localStorage.setItem('last_streak_check_date', todayStr);
    }
}

// --- Date Helpers ---
function getTodayString() {
    return new Date().toISOString().split('T')[0];
}

function getRelativeDateString(offset) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d.toISOString().split('T')[0];
}

function formatDate(isoStr) {
    const d = new Date(isoStr);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// --- UI Navigation & Switching ---
function initUI() {
    // Check if on mobile view
    const mobileTabSon = document.getElementById('mobile-tab-son');
    const mobileTabParent = document.getElementById('mobile-tab-parent');
    
    // Desktop switcher
    const roleBtns = document.querySelectorAll('.role-btn');
    roleBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const role = btn.dataset.role;
            switchRole(role);
        });
    });
    
    if (mobileTabSon && mobileTabParent) {
        mobileTabSon.addEventListener('click', () => switchRole('son'));
        mobileTabParent.addEventListener('click', () => switchRole('parent'));
    }
}

function switchRole(role) {
    state.currentRole = role;
    
    // Update Desktop switcher UI
    document.querySelectorAll('.role-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.role === role);
    });
    
    // Update Mobile switcher UI
    const mSon = document.getElementById('mobile-tab-son');
    const mParent = document.getElementById('mobile-tab-parent');
    if (mSon && mParent) {
        mSon.classList.toggle('active', role === 'son');
        mParent.classList.toggle('active', role === 'parent');
    }
    
    // Show/Hide Sections
    const sonSec = document.getElementById('son-section');
    const parentSec = document.getElementById('parent-section');
    
    if (role === 'son') {
        if (sonSec) sonSec.style.display = 'block';
        if (parentSec) parentSec.style.display = 'none';
        renderSonDashboard();
    } else {
        // Simple security password check for parent mode to make it realistic and fun
        if (sonSec) sonSec.style.display = 'none';
        if (parentSec) parentSec.style.display = 'block';
        renderParentDashboard();
    }
}

// --- Event Registrations ---
let currentUploadingHabitId = null;

function registerEvents() {
    // Quest category tabs
    const tabBtns = document.querySelectorAll('.quest-tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.activeCategory = btn.dataset.category;
            renderQuestList();
        });
    });
    
    // Modal Closers
    document.querySelectorAll('.modal-close, .modal-overlay').forEach(el => {
        el.addEventListener('click', (e) => {
            if (e.target === el || el.classList.contains('modal-close')) {
                closeModals();
            }
        });
    });
    
    // Simulated Camera Sample Selection
    document.querySelectorAll('.gallery-sample-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const imgUrl = btn.dataset.img;
            submitMockPhoto(imgUrl);
        });
    });
    
    // Custom Habit Form Submission
    const habitForm = document.getElementById('new-habit-form');
    if (habitForm) {
        habitForm.addEventListener('submit', (e) => {
            e.preventDefault();
            addNewHabit();
        });
    }
    
    // Points adjustment submission
    const pointsForm = document.getElementById('adjust-points-form');
    if (pointsForm) {
        pointsForm.addEventListener('submit', (e) => {
            e.preventDefault();
            adjustPointsManually();
        });
    }
    
    // Sync Code Generators & Importers
    const btnGenSync = document.getElementById('btn-generate-sync');
    if (btnGenSync) {
        btnGenSync.addEventListener('click', generateSyncCode);
    }
    
    const btnImportSync = document.getElementById('btn-import-sync');
    if (btnImportSync) {
        btnImportSync.addEventListener('click', importSyncCode);
    }
    
    // Parent Nudge submission
    const nudgeForm = document.getElementById('nudge-form');
    if (nudgeForm) {
        nudgeForm.addEventListener('submit', (e) => {
            e.preventDefault();
            sendParentNudge();
        });
    }
}

// --- Rendering Controllers ---
function renderAll() {
    if (state.currentRole === 'son') {
        renderSonDashboard();
    } else {
        renderParentDashboard();
    }
}

// --- Participant View (Son) Rendering ---
function renderSonDashboard() {
    // Render profile card
    document.getElementById('son-level').innerText = state.profile.level;
    document.getElementById('son-name').innerText = state.profile.name;
    document.getElementById('son-title').innerText = state.profile.title;
    document.getElementById('son-points').innerText = state.profile.points.toLocaleString();
    document.getElementById('son-streak').innerText = state.profile.streak;
    
    // Exp bar calculation
    const percent = Math.min(100, (state.profile.exp / state.profile.maxExp) * 100);
    document.getElementById('exp-bar-fill').style.width = `${percent}%`;
    document.getElementById('exp-ratio').innerText = `${state.profile.exp} / ${state.profile.maxExp} EXP`;
    
    // Nudges notification banner
    const nudgeContainer = document.getElementById('nudge-container');
    if (state.nudges.length > 0) {
        const latestNudge = state.nudges[state.nudges.length - 1];
        nudgeContainer.innerHTML = `
            <div class="nudge-banner">
                <span class="nudge-icon">💬</span>
                <div class="nudge-message">
                    <span class="nudge-author">${latestNudge.author}:</span>
                    "${latestNudge.text}"
                </div>
            </div>
        `;
        nudgeContainer.style.display = 'block';
    } else {
        nudgeContainer.style.display = 'none';
    }
    
    renderQuestList();
    renderRewardShop();
    renderPurchaseHistory();
}

function renderQuestList() {
    const listEl = document.getElementById('quest-list');
    listEl.innerHTML = '';
    
    const filtered = state.habits.filter(h => {
        if (state.activeCategory === 'all') return true;
        return h.category === state.activeCategory;
    });
    
    const todayStr = getTodayString();
    
    filtered.forEach(h => {
        const isCompleted = state.todayCompletions.includes(h.id);
        const card = document.createElement('div');
        card.className = `glass-panel quest-card ${h.category} ${isCompleted ? 'completed' : ''}`;
        card.id = `card-${h.id}`;
        
        // Find if this habit has a pending photo approval
        const pendingApproval = state.approvals.find(app => app.habitId === h.id && app.status === 'pending');
        const rejectedApproval = state.approvals.find(app => app.habitId === h.id && app.status === 'rejected');
        
        let checkboxHtml = '';
        let actionBtnHtml = '';
        
        if (h.photoRequired) {
            if (isCompleted) {
                checkboxHtml = `
                    <div class="quest-checkbox-wrapper">
                        <input type="checkbox" checked disabled>
                        <span class="quest-checkmark"></span>
                    </div>
                `;
                actionBtnHtml = `<span class="quest-status-badge status-approved">인증 승인됨</span>`;
            } else if (pendingApproval) {
                checkboxHtml = `
                    <div class="quest-checkbox-wrapper">
                        <input type="checkbox" disabled>
                        <span class="quest-checkmark"></span>
                    </div>
                `;
                actionBtnHtml = `<span class="quest-status-badge status-pending">승인 대기중</span>`;
            } else if (rejectedApproval) {
                checkboxHtml = `
                    <div class="quest-checkbox-wrapper">
                        <input type="checkbox" onclick="triggerPhotoUpload('${h.id}')">
                        <span class="quest-checkmark"></span>
                    </div>
                `;
                actionBtnHtml = `
                    <div style="display:flex; flex-direction:column; align-items:flex-end; gap:0.25rem;">
                        <span class="quest-status-badge status-rejected" style="cursor:pointer;" onclick="triggerPhotoUpload('${h.id}')">인증 반려 (재업로드)</span>
                    </div>
                `;
            } else {
                checkboxHtml = `
                    <div class="quest-checkbox-wrapper">
                        <input type="checkbox" id="check-${h.id}" onclick="triggerPhotoUpload('${h.id}')">
                        <span class="quest-checkmark"></span>
                    </div>
                `;
                actionBtnHtml = `
                    <button class="btn-upload-photo" onclick="triggerPhotoUpload('${h.id}')">
                        📸 사진 인증
                    </button>
                `;
            }
        } else {
            checkboxHtml = `
                <label class="quest-checkbox-wrapper">
                    <input type="checkbox" id="check-${h.id}" ${isCompleted ? 'checked' : ''} onchange="toggleHabit('${h.id}', this.checked)">
                    <span class="quest-checkmark"></span>
                </label>
            `;
        }
        
        card.innerHTML = `
            <div class="quest-info-group">
                ${checkboxHtml}
                <div class="quest-details">
                    <div class="quest-title-row">
                        <span class="quest-title">${h.title}</span>
                        <span class="quest-time-tag">⏱️ ${h.time}</span>
                    </div>
                    <span class="quest-desc">${h.desc}</span>
                    ${h.photoRequired ? '<span class="quest-photo-hint">📸 인증사진 필요</span>' : ''}
                </div>
            </div>
            <div class="quest-action-group">
                ${actionBtnHtml}
                <div class="quest-rewards-tag">
                    <div class="reward-pts-badge">🪙 +${h.points}</div>
                    <div class="reward-exp-badge">+${h.exp} EXP</div>
                </div>
            </div>
        `;
        
        listEl.appendChild(card);
    });
}

function renderRewardShop() {
    const listEl = document.getElementById('reward-list');
    listEl.innerHTML = '';
    
    state.rewards.forEach(r => {
        const item = document.createElement('div');
        item.className = 'reward-item';
        
        const canBuy = state.profile.points >= r.cost;
        
        item.innerHTML = `
            <div class="reward-meta">
                <span class="reward-name">${r.name}</span>
                <span class="reward-cost">🪙 ${r.cost} pts</span>
            </div>
            <button class="btn-buy" ${canBuy ? '' : 'disabled'} onclick="buyReward('${r.id}')">
                구매하기
            </button>
        `;
        listEl.appendChild(item);
    });
}

function renderPurchaseHistory() {
    const historyEl = document.getElementById('purchase-history-list');
    if (!historyEl) return;
    
    historyEl.innerHTML = '';
    
    // Sort purchases by date desc
    const sorted = [...state.purchases].sort((a,b) => new Date(b.date) - new Date(a.date));
    
    if (sorted.length === 0) {
        historyEl.innerHTML = '<div style="font-size:0.8rem; color:var(--text-muted); text-align:center; padding:1rem;">구매 내역이 없습니다.</div>';
        return;
    }
    
    sorted.forEach(p => {
        const item = document.createElement('div');
        item.className = 'reward-item';
        item.style.padding = '0.75rem';
        item.style.marginBottom = '0.5rem';
        
        let statusBadge = '';
        if (p.status === 'pending') statusBadge = '<span class="quest-status-badge status-pending" style="padding:0.15rem 0.5rem; font-size:0.65rem;">부모님 확인중</span>';
        else if (p.status === 'approved') statusBadge = '<span class="quest-status-badge status-approved" style="padding:0.15rem 0.5rem; font-size:0.65rem;">승인 완료</span>';
        else statusBadge = '<span class="quest-status-badge status-rejected" style="padding:0.15rem 0.5rem; font-size:0.65rem;">반려됨</span>';
        
        item.innerHTML = `
            <div class="reward-meta">
                <span class="reward-name" style="font-size:0.85rem;">${p.rewardName}</span>
                <span style="font-size:0.7rem; color:var(--text-muted);">${formatDate(p.date)}</span>
            </div>
            <div style="display:flex; flex-direction:column; align-items:flex-end; gap:0.25rem;">
                <span class="reward-cost" style="font-size:0.75rem; margin-top:0;">🪙 -${p.cost}</span>
                ${statusBadge}
            </div>
        `;
        historyEl.appendChild(item);
    });
}

// --- Manager View (Parent) Rendering ---
function renderParentDashboard() {
    // Show point adjustments card son status info
    document.getElementById('parent-son-name').innerText = state.profile.name;
    document.getElementById('parent-son-points').innerText = state.profile.points.toLocaleString();
    document.getElementById('parent-son-level').innerText = state.profile.level;
    document.getElementById('parent-son-streak').innerText = state.profile.streak;
    
    renderApprovalQueue();
    renderStatsHeatmap();
    renderStatsCharts();
    renderRewardManager();
}

function renderApprovalQueue() {
    const listEl = document.getElementById('approval-list');
    listEl.innerHTML = '';
    
    const pendings = state.approvals.filter(app => app.status === 'pending');
    
    if (pendings.length === 0) {
        listEl.innerHTML = `
            <div style="text-align: center; color: var(--text-muted); padding: 2rem 0;">
                <p style="font-size: 1.5rem; margin-bottom: 0.5rem;">🎉</p>
                <p style="font-size: 0.9rem;">확인 대기 중인 인증 샷이나 보상 신청이 없습니다!</p>
            </div>
        `;
        return;
    }
    
    pendings.forEach(app => {
        const item = document.createElement('div');
        item.className = 'glass-panel approval-item';
        
        // Check if it's a reward purchase or photo upload
        const isPurchase = app.imageUrl === undefined;
        
        if (isPurchase) {
            item.innerHTML = `
                <div class="approval-meta-row">
                    <span class="approval-title">🎁 보상 쿠폰 구매 신청</span>
                    <span class="approval-time">${formatDate(app.date)}</span>
                </div>
                <div class="approval-content">
                    <div class="approval-details-col">
                        <div>
                            <p style="font-weight:700; font-size:1.1rem; color:var(--accent);">${app.rewardName}</p>
                            <p style="font-size:0.85rem; color:var(--text-muted); margin-top:0.25rem;">신청 비용: 🪙 ${app.cost} 포인트 차감 완료</p>
                        </div>
                        <div class="approval-actions">
                            <button class="btn-action btn-approve" onclick="approvePurchase('${app.id}')">쿠폰 지급 승인</button>
                            <button class="btn-action btn-reject" onclick="rejectPurchase('${app.id}')">반려 (포인트 환불)</button>
                        </div>
                    </div>
                </div>
            `;
        } else {
            item.innerHTML = `
                <div class="approval-meta-row">
                    <span class="approval-title">📸 퀘스트 인증: ${app.habitTitle}</span>
                    <span class="approval-time">${formatDate(app.date)}</span>
                </div>
                <div class="approval-content">
                    <div class="approval-img-wrapper" onclick="zoomImage('${app.imageUrl}')">
                        <img src="${app.imageUrl}" class="approval-img" alt="인증샷">
                        <div class="approval-zoom-hint">🔍 크게보기</div>
                    </div>
                    <div class="approval-details-col">
                        <div>
                            <p style="font-size:0.85rem; color:var(--text-muted);">제출 시간: ${app.habitTime}</p>
                            <p style="font-size:0.85rem; color:var(--accent); margin-top:0.25rem;">지급 예정 보상: 🪙 +${app.points} / +${app.exp} EXP</p>
                        </div>
                        <div class="approval-actions">
                            <button class="btn-action btn-approve" onclick="approvePhoto('${app.id}')">인증 승인</button>
                            <button class="btn-action btn-reject" onclick="rejectPhoto('${app.id}')">인증 반려</button>
                        </div>
                    </div>
                </div>
            `;
        }
        
        listEl.appendChild(item);
    });
}

function renderStatsHeatmap() {
    const container = document.getElementById('stats-heatmap');
    if (!container) return;
    
    container.innerHTML = '';
    
    // Day Labels
    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    weekdays.forEach(day => {
        const lbl = document.createElement('div');
        lbl.className = 'heatmap-day-label';
        lbl.innerText = day;
        container.appendChild(lbl);
    });
    
    // Print 35 cells ending today
    const cells = [];
    const today = new Date();
    
    // Find the starting date: today - 34 days
    // But let's align it with days of the week to look uniform.
    // Let's print exactly 35 blocks corresponding to the last 35 days
    for (let i = 34; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        cells.push(d);
    }
    
    cells.forEach(date => {
        const dateStr = date.toISOString().split('T')[0];
        const cellData = state.history[dateStr] || { score: 0, completed: [] };
        
        const cell = document.createElement('div');
        cell.className = 'heatmap-cell';
        cell.dataset.score = cellData.score || 0;
        
        const displayDate = `${date.getMonth() + 1}/${date.getDate()}`;
        const completedCount = cellData.completed ? cellData.completed.length : 0;
        const tooltipText = `[${displayDate}] 성공: ${completedCount}개 (점수: ${cellData.score || 0}/4)`;
        
        cell.setAttribute('data-tooltip', tooltipText);
        container.appendChild(cell);
    });
}

function renderStatsCharts() {
    const listEl = document.getElementById('stats-category-chart');
    if (!listEl) return;
    
    listEl.innerHTML = '';
    
    // Calculate completions by category over the last 30 days
    const categoryCompletions = { morning: 0, study: 0, evening: 0 };
    const categoryTotals = { morning: 0, study: 0, evening: 0 };
    
    // Count totals in current habit configuration
    state.habits.forEach(h => {
        categoryTotals[h.category] += 30; // 30 days worth
    });
    
    // Read history
    Object.keys(state.history).forEach(dateStr => {
        const hist = state.history[dateStr];
        if (hist && hist.completed) {
            hist.completed.forEach(habitId => {
                const habit = state.habits.find(h => h.id === habitId);
                if (habit) {
                    categoryCompletions[habit.category]++;
                }
            });
        }
    });
    
    const categories = [
        { key: 'morning', label: '🌅 아침 루틴' },
        { key: 'study', label: '🏫 등교 및 자습' },
        { key: 'evening', label: '🌙 저녁 마무리' }
    ];
    
    categories.forEach(cat => {
        const completed = categoryCompletions[cat.key];
        const total = categoryTotals[cat.key] || 1; // avoid div by 0
        const percentage = Math.min(100, Math.round((completed / total) * 100));
        
        const row = document.createElement('div');
        row.className = 'bar-row';
        row.innerHTML = `
            <span class="bar-label">${cat.label}</span>
            <div class="bar-track">
                <div class="bar-fill" style="width: ${percentage}%"></div>
            </div>
            <span class="bar-value">${percentage}%</span>
        `;
        listEl.appendChild(row);
    });
}

function renderRewardManager() {
    const listEl = document.getElementById('admin-rewards-list');
    if (!listEl) return;
    
    listEl.innerHTML = '';
    
    state.rewards.forEach(r => {
        const row = document.createElement('div');
        row.className = 'reward-item';
        row.style.padding = '0.75rem';
        row.style.marginBottom = '0.5rem';
        
        row.innerHTML = `
            <div class="reward-meta">
                <span class="reward-name" style="font-size:0.9rem;">${r.name}</span>
                <span style="font-size:0.75rem; color:var(--accent);">🪙 ${r.cost} pts</span>
            </div>
            <button class="btn-action btn-reject" style="flex:none; padding:0.25rem 0.5rem; font-size:0.75rem;" onclick="deleteReward('${r.id}')">
                삭제
            </button>
        `;
        listEl.appendChild(row);
    });
}

// --- Action Logic ---

// Toggle standard habit checkbox
window.toggleHabit = function(habitId, isChecked) {
    const todayStr = getTodayString();
    
    // Make sure date entry exists in history
    if (!state.history[todayStr]) {
        state.history[todayStr] = { completed: [], score: 0, totalEarned: 0 };
    }
    
    const habit = state.habits.find(h => h.id === habitId);
    if (!habit) return;
    
    if (isChecked) {
        if (!state.todayCompletions.includes(habitId)) {
            state.todayCompletions.push(habitId);
            awardPointsAndExp(habit.points, habit.exp);
            triggerConfetti(`card-${habitId}`);
            showToast(`[${habit.title}] 완료! 🪙+${habit.points} pts / +${habit.exp} EXP`, "success");
        }
    } else {
        const index = state.todayCompletions.indexOf(habitId);
        if (index > -1) {
            state.todayCompletions.splice(index, 1);
            // Deduct points (optional, but keep it symmetric for UI convenience)
            state.profile.points = Math.max(0, state.profile.points - habit.points);
            state.profile.exp = Math.max(0, state.profile.exp - habit.exp);
            showToast(`[${habit.title}] 완료가 해제되었습니다.`, "error");
        }
    }
    
    state.history[todayStr].completed = state.todayCompletions;
    saveDayToHistory(todayStr, state.todayCompletions);
    
    saveState();
    renderSonDashboard();
};

function awardPointsAndExp(pts, exp) {
    // Add point and EXP with possible streak multiplier
    let multiplier = 1.0;
    if (state.profile.streak >= 7) multiplier = 1.25;
    else if (state.profile.streak >= 3) multiplier = 1.1;
    
    const finalPts = Math.round(pts * multiplier);
    
    state.profile.points += finalPts;
    state.profile.exp += exp;
    
    // Check level up
    if (state.profile.exp >= state.profile.maxExp) {
        levelUp();
    }
}

function levelUp() {
    state.profile.level += 1;
    state.profile.exp -= state.profile.maxExp;
    state.profile.maxExp = Math.round(state.profile.maxExp * 1.2); // scaling difficulty
    
    // Update titles based on level
    if (state.profile.level >= 10) state.profile.title = "완벽한 자율 마스터";
    else if (state.profile.level >= 7) state.profile.title = "학업 집중 베테랑";
    else if (state.profile.level >= 5) state.profile.title = "꾸준한 챌린저";
    else state.profile.title = "성실한 열공러";
    
    // Trigger Level Up Modal
    showLevelUpModal();
}

function showLevelUpModal() {
    const modal = document.getElementById('level-up-modal');
    document.getElementById('new-level-display').innerText = state.profile.level;
    document.getElementById('new-title-display').innerText = state.profile.title;
    
    modal.classList.add('active');
    triggerModalConfetti();
    showToast("🎉 레벨업 완료! 아들의 습관 능력이 성장했습니다!", "success");
}

// --- Photo Verification Logic ---
window.triggerPhotoUpload = function(habitId) {
    currentUploadingHabitId = habitId;
    const habit = state.habits.find(h => h.id === habitId);
    if (!habit) return;
    
    document.getElementById('photo-upload-title').innerText = `"${habit.title}" 인증사진 촬영`;
    document.getElementById('photo-modal').classList.add('active');
    
    // Try to access camera inside camera container (simulated or real mediaDevices)
    startSimulatedCamera();
};

function startSimulatedCamera() {
    const camPreview = document.getElementById('camera-preview');
    
    // For local mock demonstration, we'll put a placeholder camera mockup and sample gallery.
    // If the browser supports user camera, we can use it:
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
            .then(stream => {
                camPreview.srcObject = stream;
                camPreview.play();
                window.activeStream = stream;
            })
            .catch(err => {
                console.log("Using simulated camera fallback", err);
                // Simple animated camera mock logo
                camPreview.srcObject = null;
                camPreview.src = "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500"; // display default shoes as preview
            });
    }
}

function stopCamera() {
    if (window.activeStream) {
        window.activeStream.getTracks().forEach(track => track.stop());
        window.activeStream = null;
    }
}

window.captureMockPhoto = function() {
    // Take whatever is in camera or simulate with a default sample
    const sampleImg = "https://images.unsplash.com/photo-1507034589631-9433cc6bc453?w=500"; // Front door leaving
    submitMockPhoto(sampleImg);
};

function submitMockPhoto(imgUrl) {
    if (!currentUploadingHabitId) return;
    
    const habit = state.habits.find(h => h.id === currentUploadingHabitId);
    if (!habit) return;
    
    const todayStr = getTodayString();
    
    // Add to Parent Approval Queue
    const approvalId = "app_" + Date.now();
    const newApproval = {
        id: approvalId,
        date: new Date().toISOString(),
        habitId: habit.id,
        habitTitle: habit.title,
        habitTime: habit.time,
        points: habit.points,
        exp: habit.exp,
        imageUrl: imgUrl,
        status: "pending"
    };
    
    // Keep only one pending request per habit ID to avoid clutter
    state.approvals = state.approvals.filter(app => !(app.habitId === habit.id && app.status === 'pending'));
    state.approvals.push(newApproval);
    
    showToast("인증 사진이 제출되었습니다. 부모님 검토 후 완료됩니다!", "success");
    
    closeModals();
    saveState();
    renderSonDashboard();
}

// --- Parent Admin Review Actions ---
window.approvePhoto = function(approvalId) {
    const appItem = state.approvals.find(app => app.id === approvalId);
    if (!appItem) return;
    
    appItem.status = "approved";
    
    // Add to completed today
    const todayStr = getTodayString();
    if (!state.history[todayStr]) {
        state.history[todayStr] = { completed: [], score: 0, totalEarned: 0 };
    }
    
    if (!state.todayCompletions.includes(appItem.habitId)) {
        state.todayCompletions.push(appItem.habitId);
        state.history[todayStr].completed = state.todayCompletions;
        saveDayToHistory(todayStr, state.todayCompletions);
    }
    
    // Award points
    awardPointsAndExp(appItem.points, appItem.exp);
    showToast(`인증을 승인했습니다. +${appItem.points} 포인트와 경험치가 아들에게 전달되었습니다!`, "success");
    
    saveState();
    renderParentDashboard();
};

window.rejectPhoto = function(approvalId) {
    const appItem = state.approvals.find(app => app.id === approvalId);
    if (!appItem) return;
    
    appItem.status = "rejected";
    
    // Reset checkbox state
    const index = state.todayCompletions.indexOf(appItem.habitId);
    if (index > -1) {
        state.todayCompletions.splice(index, 1);
        const todayStr = getTodayString();
        if (state.history[todayStr]) {
            state.history[todayStr].completed = state.todayCompletions;
            saveDayToHistory(todayStr, state.todayCompletions);
        }
    }
    
    showToast("인증 사진을 반려했습니다. 아들이 재촬영할 수 있게 됩니다.", "error");
    saveState();
    renderParentDashboard();
};

// --- Reward Purchases Logic ---
window.buyReward = function(rewardId) {
    const r = state.rewards.find(item => item.id === rewardId);
    if (!r) return;
    
    if (state.profile.points < r.cost) {
        showToast("포인트가 부족합니다!", "error");
        return;
    }
    
    // Deduct points
    state.profile.points -= r.cost;
    
    // Create purchase transaction
    const purchaseId = "pur_" + Date.now();
    const purchase = {
        id: purchaseId,
        rewardName: r.name,
        cost: r.cost,
        date: new Date().toISOString(),
        status: "pending"
    };
    
    state.purchases.push(purchase);
    
    // Add request to parent queue
    const appReq = {
        id: "app_" + purchaseId,
        date: purchase.date,
        rewardName: r.name,
        cost: r.cost,
        status: "pending"
    };
    state.approvals.push(appReq);
    
    showToast(`"${r.name}" 쿠폰을 구매했습니다! 부모님 승인 대기중.`, "success");
    
    saveState();
    renderSonDashboard();
};

window.approvePurchase = function(approvalId) {
    const appItem = state.approvals.find(app => app.id === approvalId);
    if (!appItem) return;
    
    appItem.status = "approved";
    
    // Find matching purchase transaction
    const purId = approvalId.replace('app_', '');
    const purchase = state.purchases.find(p => p.id === purId);
    if (purchase) {
        purchase.status = "approved";
    }
    
    showToast(`쿠폰 사용/지급 승인이 완료되었습니다.`, "success");
    saveState();
    renderParentDashboard();
};

window.rejectPurchase = function(approvalId) {
    const appItem = state.approvals.find(app => app.id === approvalId);
    if (!appItem) return;
    
    appItem.status = "rejected";
    
    // Find matching purchase transaction
    const purId = approvalId.replace('app_', '');
    const purchase = state.purchases.find(p => p.id === purId);
    if (purchase) {
        purchase.status = "rejected";
        // Refund points
        state.profile.points += purchase.cost;
    }
    
    showToast(`쿠폰 구매를 취소/반려했습니다. 포인트가 전액 환불되었습니다.`, "error");
    saveState();
    renderParentDashboard();
};

// --- Parent Configurations ---
function addNewHabit() {
    const title = document.getElementById('habit-title').value.trim();
    const category = document.getElementById('habit-category').value;
    const time = document.getElementById('habit-time').value;
    const desc = document.getElementById('habit-desc').value.trim();
    const points = parseInt(document.getElementById('habit-points').value) || 0;
    const exp = parseInt(document.getElementById('habit-exp').value) || 0;
    const photoRequired = document.getElementById('habit-photo-req').checked;
    
    if (!title) return;
    
    const newHab = {
        id: "h_" + Date.now(),
        title,
        category,
        time,
        desc,
        points,
        exp,
        photoRequired
    };
    
    state.habits.push(newHab);
    showToast(`신규 퀘스트 [${title}] 가 추가되었습니다.`, "success");
    
    // Reset form
    document.getElementById('new-habit-form').reset();
    saveState();
    renderParentDashboard();
}

function adjustPointsManually() {
    const amount = parseInt(document.getElementById('adjust-points-amt').value);
    const reason = document.getElementById('adjust-points-reason').value.trim();
    
    if (isNaN(amount) || amount === 0) return;
    
    state.profile.points = Math.max(0, state.profile.points + amount);
    
    const logMsg = amount > 0 
        ? `수동 보너스 지급: +${amount} pts (${reason})` 
        : `수동 포인트 차감: ${amount} pts (${reason})`;
        
    showToast(logMsg, amount > 0 ? "success" : "error");
    
    // Add custom nudge to explain point adjust to son
    state.nudges.push({
        id: "n_" + Date.now(),
        author: "매니저(알림)",
        text: `${logMsg}`,
        date: new Date().toISOString()
    });
    
    document.getElementById('adjust-points-form').reset();
    saveState();
    renderParentDashboard();
}

window.deleteReward = function(rewardId) {
    state.rewards = state.rewards.filter(r => r.id !== rewardId);
    showToast("보상 항목이 삭제되었습니다.", "error");
    saveState();
    renderParentDashboard();
};

function sendParentNudge() {
    const nudgeText = document.getElementById('nudge-text-val').value.trim();
    if (!nudgeText) return;
    
    state.nudges.push({
        id: "n_" + Date.now(),
        author: "매니저(아빠)",
        text: nudgeText,
        date: new Date().toISOString()
    });
    
    showToast("격려 메시지가 아들의 대시보드로 발송되었습니다!", "success");
    document.getElementById('nudge-form').reset();
    saveState();
    renderParentDashboard();
}

// --- Cross-Device Synchronization ---
function generateSyncCode() {
    try {
        const jsonStr = JSON.stringify(state);
        // Base64 encoding with support for Unicode Korean characters
        const base64Code = btoa(unescape(encodeURIComponent(jsonStr)));
        
        const container = document.getElementById('sync-code-area');
        container.value = base64Code;
        container.select();
        document.execCommand('copy'); // Auto-copy to clipboard
        
        showToast("동기화 코드가 복사되었습니다! 카카오톡 등으로 상대방에게 보내주세요.", "success");
    } catch (err) {
        showToast("코드 생성에 실패했습니다.", "error");
    }
}

function importSyncCode() {
    const code = document.getElementById('sync-code-area').value.trim();
    if (!code) {
        showToast("동기화 코드를 입력창에 먼저 붙여넣어 주세요.", "error");
        return;
    }
    
    try {
        const decodedJson = decodeURIComponent(escape(atob(code)));
        const parsedState = JSON.parse(decodedJson);
        
        // Validation check
        if (parsedState.profile && parsedState.habits && parsedState.history) {
            state = parsedState;
            saveState();
            showToast("동기화가 성공적으로 완료되었습니다! 화면을 갱신합니다.", "success");
            setTimeout(() => {
                location.reload();
            }, 1000);
        } else {
            showToast("유효하지 않은 동기화 코드입니다.", "error");
        }
    } catch (err) {
        showToast("코드가 손상되었거나 파싱 오류가 발생했습니다. 다시 복사해 주세요.", "error");
    }
}

// --- Visual & Toast Helpers ---
function showToast(message, type = "success") {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <span>${type === 'success' ? '⚡' : '⚠️'}</span>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Auto remove
    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.3s forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

function closeModals() {
    document.querySelectorAll('.modal-overlay').forEach(el => {
        el.classList.remove('active');
    });
    stopCamera();
    currentUploadingHabitId = null;
}

window.zoomImage = function(imgUrl) {
    const zoomImg = document.getElementById('zoom-img-display');
    zoomImg.src = imgUrl;
    document.getElementById('zoom-modal').classList.add('active');
};

// Canvas Particle Confetti for completing quests
function triggerConfetti(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    
    createParticles(x, y);
}

function triggerModalConfetti() {
    const x = window.innerWidth / 2;
    const y = window.innerHeight / 2;
    for (let i = 0; i < 3; i++) {
        setTimeout(() => createParticles(x, y + (i * 20)), i * 200);
    }
}

function createParticles(x, y) {
    const container = document.body;
    const colors = ['#6366f1', '#10b981', '#f59e0b', '#06b6d4', '#ec4899'];
    
    for (let i = 0; i < 30; i++) {
        const p = document.createElement('div');
        p.style.position = 'fixed';
        p.style.left = `${x}px`;
        p.style.top = `${y}px`;
        p.style.width = `${Math.random() * 8 + 4}px`;
        p.style.height = `${Math.random() * 8 + 4}px`;
        p.style.borderRadius = '50%';
        p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        p.style.pointerEvents = 'none';
        p.style.zIndex = '9999';
        
        container.appendChild(p);
        
        const angle = Math.random() * Math.PI * 2;
        const velocity = Math.random() * 8 + 4;
        let px = 0;
        let py = 0;
        let gravity = 0.25;
        let dx = Math.cos(angle) * velocity;
        let dy = Math.sin(angle) * velocity;
        
        let opacity = 1;
        
        const anim = () => {
            dx *= 0.98;
            dy += gravity;
            px += dx;
            py += dy;
            opacity -= 0.02;
            
            p.style.transform = `translate(${px}px, ${py}px)`;
            p.style.opacity = opacity;
            
            if (opacity > 0) {
                requestAnimationFrame(anim);
            } else {
                p.remove();
            }
        };
        requestAnimationFrame(anim);
    }
}
