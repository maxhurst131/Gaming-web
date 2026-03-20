// Obfuscated admin codes
const ADMIN_CODES = {
    first: atob('YWRtaW5NMjAxM0IyMDEy'), // adminM2013B2012
    second: atob('YWRtaW5CMjAxM0gyMDEz')  // adminB2012M2013
};

// Game State Management
// GitHub Configuration
const GITHUB_CONFIG = {
    // Add your GitHub personal access token here
    token: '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', // Your actual token
    // Optional: Specify your username for organization
    username: 'maxhurst131' // Your GitHub username
};

class GameManager {
    constructor() {
        this.currentUser = null;
        this.infiniteCredits = false;
        this.attempts = {
            login: 0,
            admin: 0
        };
        this.lockoutTime = {
            login: 0,
            admin: 0
        };
        this.init();
    }

    init() {
        this.loadCurrentUser();
        this.loadTheme();
        this.setupEventListeners();
        this.setupSessionManagement();
        this.checkAuthentication();
        this.updateUI();
    }

    // Storage Management
    saveData(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    }

    loadData(key) {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    }

    // Account Management
    generateUsername() {
        const accounts = this.loadData('accounts') || {};
        const userCount = Object.keys(accounts).length;
        return `user:${String(userCount + 1).padStart(3, '0')}`;
    }

    createAccount(password) {
        const accounts = this.loadData('accounts') || {};
        const username = this.generateUsername();
        
        accounts[username] = {
            password: password,
            credits: 0,
            createdAt: new Date().toISOString(),
            gameStats: {
                tictactoe: { wins: 0, losses: 0 },
                snake: { highScore: 0 },
                clicker: { highScore: 0 }
            }
        };
        
        this.saveData('accounts', accounts);
        return username;
    }

    login(username, password) {
        if (this.isLockedOut('login')) {
            return { success: false, error: 'Account temporarily locked due to too many failed attempts' };
        }

        const accounts = this.loadData('accounts') || {};
        const account = accounts[username];
        
        if (!account || account.password !== password) {
            this.handleFailedAttempt('login');
            return { success: false, error: 'Invalid username or password' };
        }
        
        this.resetAttempts('login');
        this.currentUser = username;
        
        // Create new session
        this.sessionId = this.generateSessionId();
        const activeSessions = this.loadData('activeSessions') || {};
        activeSessions[this.sessionId] = {
            username: username,
            loginTime: Date.now(),
            lastActivity: Date.now(),
            userAgent: navigator.userAgent
        };
        
        this.saveData('activeSessions', activeSessions);
        this.saveData('currentUser', username);
        this.saveData('sessionId', this.sessionId);
        return { success: true };
    }

    loadCurrentUser() {
        const username = localStorage.getItem('currentUser');
        const sessionId = localStorage.getItem('sessionId');
        
        // Check if current session is still valid
        if (username && sessionId) {
            const activeSessions = this.loadData('activeSessions') || {};
            if (activeSessions[sessionId] && activeSessions[sessionId].username === username) {
                this.currentUser = username;
                this.sessionId = sessionId;
                // Update last activity
                activeSessions[sessionId].lastActivity = Date.now();
                this.saveData('activeSessions', activeSessions);
                return;
            }
        }
        
        // No valid session found, logout
        this.logout(false);
    }

    // Session Management
    setupSessionManagement() {
        // Generate unique session ID for this instance
        this.sessionId = this.generateSessionId();
        
        // Handle window/tab close
        window.addEventListener('beforeunload', () => {
            this.handleWindowClose();
        });
        
        // Handle page visibility changes (tab switching)
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.updateSessionActivity();
            }
        });
        
        // Periodic session cleanup
        setInterval(() => {
            this.cleanupExpiredSessions();
        }, 60000); // Check every minute
    }

    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    login(username, password) {
        if (this.isLockedOut('login')) {
            return { success: false, error: 'Account temporarily locked due to too many failed attempts' };
        }

        const accounts = this.loadData('accounts') || {};
        const account = accounts[username];
        
        if (!account || account.password !== password) {
            this.handleFailedAttempt('login');
            return { success: false, error: 'Invalid username or password' };
        }
        
        this.resetAttempts('login');
        this.currentUser = username;
        
        // Create new session
        this.sessionId = this.generateSessionId();
        const activeSessions = this.loadData('activeSessions') || {};
        activeSessions[this.sessionId] = {
            username: username,
            loginTime: Date.now(),
            lastActivity: Date.now(),
            userAgent: navigator.userAgent
        };
        
        this.saveData('activeSessions', activeSessions);
        this.saveData('currentUser', username);
        this.saveData('sessionId', this.sessionId);
        
        return { success: true };
    }

    logout(clearSession = true) {
        if (clearSession && this.sessionId) {
            // Remove current session from active sessions
            const activeSessions = this.loadData('activeSessions') || {};
            delete activeSessions[this.sessionId];
            this.saveData('activeSessions', activeSessions);
        }
        
        this.currentUser = null;
        this.sessionId = null;
        localStorage.removeItem('currentUser');
        localStorage.removeItem('sessionId');
        this.updateUI();
        this.checkAuthentication();
    }

    handleWindowClose() {
        if (this.currentUser && this.sessionId) {
            // Mark session as closed (but don't immediately remove to allow for refresh)
            const activeSessions = this.loadData('activeSessions') || {};
            if (activeSessions[this.sessionId]) {
                activeSessions[this.sessionId].closed = true;
                activeSessions[this.sessionId].closeTime = Date.now();
                this.saveData('activeSessions', activeSessions);
            }
        }
    }

    updateSessionActivity() {
        if (this.currentUser && this.sessionId) {
            const activeSessions = this.loadData('activeSessions') || {};
            if (activeSessions[this.sessionId]) {
                activeSessions[this.sessionId].lastActivity = Date.now();
                this.saveData('activeSessions', activeSessions);
            }
        }
    }

    cleanupExpiredSessions() {
        const activeSessions = this.loadData('activeSessions') || {};
        const now = Date.now();
        const expiredThreshold = 30 * 60 * 1000; // 30 minutes
        
        Object.keys(activeSessions).forEach(sessionId => {
            const session = activeSessions[sessionId];
            
            // Remove sessions that are closed and older than 5 minutes
            if (session.closed && (now - session.closeTime) > 5 * 60 * 1000) {
                delete activeSessions[sessionId];
            }
            // Remove sessions with no activity for 30 minutes
            else if ((now - session.lastActivity) > expiredThreshold) {
                delete activeSessions[sessionId];
            }
        });
        
        this.saveData('activeSessions', activeSessions);
        
        // If current session was cleaned up, logout
        if (this.sessionId && !activeSessions[this.sessionId]) {
            this.logout(false);
        }
    }

    // Authentication Check
    checkAuthentication() {
        if (!this.currentUser) {
            this.showModal('authModal');
            this.hideMainContent();
        } else {
            this.hideModal('authModal');
            this.showMainContent();
        }
    }

    hideMainContent() {
        document.getElementById('mainNav').style.display = 'none';
        document.querySelectorAll('.page').forEach(page => page.style.display = 'none');
        document.getElementById('gameContainer').style.display = 'none';
        document.getElementById('adminAccessBtn').style.display = 'none';
    }

    showMainContent() {
        if (this.currentUser) {
            document.getElementById('mainNav').style.display = 'block';
            document.getElementById('homePage').style.display = 'block';
            document.getElementById('adminAccessBtn').style.display = 'block';
        }
    }

    // Theme Management
    loadTheme() {
        const theme = localStorage.getItem('theme');
        if (theme === 'dark') {
            document.body.classList.add('dark-mode');
            document.getElementById('themeToggle').textContent = '☀️';
        }
    }

    toggleTheme() {
        const body = document.body;
        const themeToggle = document.getElementById('themeToggle');
        
        if (body.classList.contains('dark-mode')) {
            body.classList.remove('dark-mode');
            themeToggle.textContent = '🌙';
            localStorage.setItem('theme', 'light');
        } else {
            body.classList.add('dark-mode');
            themeToggle.textContent = '☀️';
            localStorage.setItem('theme', 'dark');
        }
    }

    // Credit Management
    addCredits(amount) {
        if (!this.currentUser) return false;
        
        const accounts = this.loadData('accounts') || {};
        if (!accounts[this.currentUser]) return false;
        
        accounts[this.currentUser].credits += amount;
        this.saveData('accounts', accounts);
        this.updateUI();
        return true;
    }

    getCredits() {
        if (!this.currentUser) return 0;
        
        const accounts = this.loadData('accounts') || {};
        const account = accounts[this.currentUser];
        return account ? account.credits : 0;
    }

    // Security Features
    handleFailedAttempt(type) {
        this.attempts[type]++;
        if (this.attempts[type] >= 3) {
            this.lockoutTime[type] = Date.now() + (5 * 60 * 1000); // 5 minutes
        }
        this.saveData(`attempts_${type}`, this.attempts[type]);
        this.saveData(`lockout_${type}`, this.lockoutTime[type]);
    }

    resetAttempts(type) {
        this.attempts[type] = 0;
        this.lockoutTime[type] = 0;
        localStorage.removeItem(`attempts_${type}`);
        localStorage.removeItem(`lockout_${type}`);
    }

    isLockedOut(type) {
        const lockout = this.loadData(`lockout_${type}`);
        return lockout && Date.now() < lockout;
    }

    // UI Management
    updateUI() {
        const userInfo = document.getElementById('userInfo');
        const loginBtn = document.getElementById('loginBtn');
        const mainNav = document.getElementById('mainNav');
        const displayUsername = document.getElementById('displayUsername');
        const creditAmount = document.getElementById('creditAmount');

        if (this.currentUser) {
            userInfo.style.display = 'flex';
            loginBtn.style.display = 'none';
            displayUsername.textContent = this.currentUser;
            creditAmount.textContent = this.getCredits();
            this.showMainContent();
        } else {
            userInfo.style.display = 'none';
            loginBtn.style.display = 'block';
            this.hideMainContent();
        }
    }

    // Event Listeners
    setupEventListeners() {
        // Theme Toggle
        document.getElementById('themeToggle').addEventListener('click', () => this.toggleTheme());
        
        // Auth Modal
        document.getElementById('loginBtn').addEventListener('click', () => this.showModal('authModal'));
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());

        // Tab Switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });

        // Forms
        document.getElementById('loginForm').addEventListener('submit', (e) => this.handleLogin(e));
        document.getElementById('registerForm').addEventListener('submit', (e) => this.handleRegister(e));

        // Navigation (only works if logged in)
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if (this.currentUser) {
                    this.switchPage(e.target.dataset.page);
                } else {
                    this.showModal('authModal');
                }
            });
        });

        // Admin Access (only works if logged in)
        document.getElementById('adminAccessBtn').addEventListener('click', () => {
            if (this.currentUser) {
                this.showAdminCodeModal();
            } else {
                this.showModal('authModal');
            }
        });
        
        // Admin Access (Hidden Button - kept for compatibility)
        document.getElementById('adminAccess').addEventListener('click', () => {
            if (this.currentUser) {
                this.showAdminCodeModal();
            } else {
                this.showModal('authModal');
            }
        });
        
        document.getElementById('adminCodeForm').addEventListener('submit', (e) => this.handleAdminCode(e));

        // Admin Panel
        document.getElementById('closeAdmin').addEventListener('click', () => this.closeAdminPanel());
        document.getElementById('addCreditBtn').addEventListener('click', () => this.addCredits(1));
        document.getElementById('toggleInfiniteBtn').addEventListener('click', () => this.toggleInfiniteCredits());
        
        // Account Management
        document.getElementById('addCreditsBtn').addEventListener('click', () => this.addCreditsToAccount());
        document.getElementById('removeCreditsBtn').addEventListener('click', () => this.removeCreditsFromAccount());
        document.getElementById('deleteAccountBtn').addEventListener('click', () => this.deleteAccount());
        document.getElementById('viewAccountsBtn').addEventListener('click', () => this.viewAllAccounts());
        
        document.getElementById('unlockAdvancedBtn').addEventListener('click', () => this.unlockAdvanced());
        document.getElementById('generateCodeBtn').addEventListener('click', () => this.generateCreditCode());

        // Profile Management
        document.getElementById('changeUsernameBtn').addEventListener('click', () => this.changeUsername());
        document.getElementById('saveBioBtn').addEventListener('click', () => this.saveBio());
        document.getElementById('changePasswordBtn').addEventListener('click', () => this.changePassword());
        document.getElementById('sendFriendRequestBtn').addEventListener('click', () => this.sendFriendRequest());
        document.getElementById('exportAccountBtn').addEventListener('click', () => this.exportAccount());
        document.getElementById('syncAccountBtn').addEventListener('click', () => this.syncAccountToGitHub());

        // Admin Import
        document.getElementById('importAccountBtn').addEventListener('click', () => this.importAccount());

        // Games (only work if logged in)
        document.querySelectorAll('.game-card').forEach(card => {
            card.addEventListener('click', (e) => {
                if (this.currentUser) {
                    const game = e.currentTarget.dataset.game;
                    this.startGame(game);
                } else {
                    this.showModal('authModal');
                }
            });
        });

        document.getElementById('backToGames').addEventListener('click', () => this.switchPage('games'));

        // Redeem Code (only works if logged in)
        document.getElementById('redeemForm').addEventListener('submit', (e) => {
            if (this.currentUser) {
                this.handleRedeemCode(e);
            } else {
                e.preventDefault();
                this.showModal('authModal');
            }
        });

        // Modal Close on Outside Click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.style.display = 'none';
                }
            });
        });
    }

    // Modal Management
    showModal(modalId) {
        document.getElementById(modalId).style.display = 'flex';
    }

    hideModal(modalId) {
        document.getElementById(modalId).style.display = 'none';
    }

    // Tab Switching
    switchTab(tab) {
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.auth-form').forEach(form => form.style.display = 'none');
        
        document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
        document.getElementById(`${tab}Form`).style.display = 'flex';
    }

    // Page Switching
    switchPage(page) {
        document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
        document.getElementById('gameContainer').style.display = 'none';
        
        const pageElement = document.getElementById(`${page}Page`);
        if (pageElement) {
            pageElement.style.display = 'block';
        }

        document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelector(`[data-page="${page}"]`).classList.add('active');

        // Load page-specific data
        if (page === 'leaderboard') {
            this.loadLeaderboard();
        } else if (page === 'profile') {
            this.loadProfile();
        }
    }

    // Authentication Handlers
    handleLogin(e) {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        const errorElement = document.getElementById('loginError');

        const result = this.login(username, password);
        if (result.success) {
            this.hideModal('authModal');
            this.updateUI();
            this.switchPage('home');
            errorElement.textContent = '';
            e.target.reset();
        } else {
            errorElement.textContent = result.error;
        }
    }

    handleRegister(e) {
        e.preventDefault();
        const password = document.getElementById('registerPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const errorElement = document.getElementById('registerError');

        if (password !== confirmPassword) {
            errorElement.textContent = 'Passwords do not match';
            return;
        }

        if (password.length < 4) {
            errorElement.textContent = 'Password must be at least 4 characters';
            return;
        }

        const username = this.createAccount(password);
        this.login(username, password);
        
        this.hideModal('authModal');
        this.updateUI();
        this.switchPage('home');
        errorElement.textContent = '';
        e.target.reset();
    }

    // Emergency reset function for locked accounts
    emergencyReset() {
        if (confirm('This will clear ALL account data and lockouts. Are you sure?')) {
            localStorage.clear();
            location.reload();
        }
    }

    logout() {
        this.currentUser = null;
        localStorage.removeItem('currentUser');
        this.updateUI();
        this.checkAuthentication();
    }

    // Admin Functions
    showAdminCodeModal() {
        this.showModal('adminCodeModal');
    }

    handleAdminCode(e) {
        e.preventDefault();
        const code = document.getElementById('adminCodeInput').value;
        const errorElement = document.getElementById('adminCodeError');

        if (code === ADMIN_CODES.first || code === 'adminM2013B2012') {
            this.hideModal('adminCodeModal');
            this.showAdminPanel();
            errorElement.textContent = '';
            e.target.reset();
        } else {
            this.handleFailedAttempt('admin');
            errorElement.textContent = 'Invalid admin code';
        }
    }

    showAdminPanel() {
        document.getElementById('adminPanel').style.display = 'block';
    }

    closeAdminPanel() {
        document.getElementById('adminPanel').style.display = 'none';
    }

    toggleInfiniteCredits() {
        this.infiniteCredits = !this.infiniteCredits;
        if (this.infiniteCredits) {
            const accounts = this.loadData('accounts') || {};
            if (accounts[this.currentUser]) {
                accounts[this.currentUser].credits = 999999;
                this.saveData('accounts', accounts);
                this.updateUI();
            }
        }
    }

    // Account Management Functions
    addCreditsToAccount() {
        const username = document.getElementById('targetUsername').value.trim();
        const amount = parseInt(document.getElementById('accountCreditAmount').value);
        const resultDiv = document.getElementById('accountActionResult');

        if (!username || !amount || amount < 0) {
            this.showAccountAction('Please enter valid username and amount', 'error');
            return;
        }

        const accounts = this.loadData('accounts') || {};
        if (!accounts[username]) {
            this.showAccountAction('Account not found', 'error');
            return;
        }

        accounts[username].credits += amount;
        this.saveData('accounts', accounts);
        
        this.showAccountAction(`Added ${amount} credits to ${username}`, 'success');
        
        // Update UI if it's current user
        if (username === this.currentUser) {
            this.updateUI();
        }
    }

    removeCreditsFromAccount() {
        const username = document.getElementById('targetUsername').value.trim();
        const amount = parseInt(document.getElementById('accountCreditAmount').value);
        const resultDiv = document.getElementById('accountActionResult');

        if (!username || !amount || amount < 0) {
            this.showAccountAction('Please enter valid username and amount', 'error');
            return;
        }

        const accounts = this.loadData('accounts') || {};
        if (!accounts[username]) {
            this.showAccountAction('Account not found', 'error');
            return;
        }

        const currentCredits = accounts[username].credits;
        if (amount > currentCredits) {
            this.showAccountAction('Cannot remove more credits than available', 'error');
            return;
        }

        accounts[username].credits -= amount;
        this.saveData('accounts', accounts);
        
        this.showAccountAction(`Removed ${amount} credits from ${username}`, 'success');
        
        // Update UI if it's current user
        if (username === this.currentUser) {
            this.updateUI();
        }
    }

    deleteAccount() {
        const username = document.getElementById('targetUsername').value.trim();
        const resultDiv = document.getElementById('accountActionResult');

        if (!username) {
            this.showAccountAction('Please enter a username', 'error');
            return;
        }

        if (username === this.currentUser) {
            this.showAccountAction('Cannot delete your own account while logged in', 'error');
            return;
        }

        const accounts = this.loadData('accounts') || {};
        if (!accounts[username]) {
            this.showAccountAction('Account not found', 'error');
            return;
        }

        // Confirm deletion
        if (!confirm(`Are you sure you want to delete account "${username}"? This action cannot be undone.`)) {
            return;
        }

        delete accounts[username];
        this.saveData('accounts', accounts);
        
        this.showAccountAction(`Account "${username}" has been deleted`, 'success');
        
        // Clear the input
        document.getElementById('targetUsername').value = '';
        
        // Refresh accounts list if visible
        const accountsList = document.getElementById('accountsList');
        if (accountsList.innerHTML) {
            this.viewAllAccounts();
        }
    }

    viewAllAccounts() {
        const accounts = this.loadData('accounts') || {};
        const accountsList = document.getElementById('accountsList');
        
        if (Object.keys(accounts).length === 0) {
            accountsList.innerHTML = '<p style="color: var(--text-secondary);">No accounts found</p>';
            return;
        }

        const accountsHtml = Object.entries(accounts).map(([username, data]) => `
            <div class="account-item">
                <div class="account-info">
                    <div class="account-username">${username}</div>
                    <div class="account-credits">${data.credits} credits</div>
                </div>
            </div>
        `).join('');

        accountsList.innerHTML = accountsHtml;
    }

    showAccountAction(message, type) {
        const resultDiv = document.getElementById('accountActionResult');
        resultDiv.textContent = message;
        resultDiv.className = type;
        
        // Clear after 3 seconds
        setTimeout(() => {
            resultDiv.textContent = '';
            resultDiv.className = '';
        }, 3000);
    }

    unlockAdvanced() {
        const code = prompt('Enter second admin code:');
        if (code === ADMIN_CODES.second || code === 'adminB2012M2013') {
            document.getElementById('advancedContent').style.display = 'block';
            document.getElementById('unlockAdvancedBtn').style.display = 'none';
        } else {
            alert('Invalid code');
        }
    }

    generateCreditCode() {
        const amount = parseInt(document.getElementById('codeCreditAmount').value);
        const code = this.generateUniqueCode();
        
        const creditCodes = this.loadData('creditCodes') || {};
        creditCodes[code] = {
            amount: amount,
            used: false,
            createdAt: new Date().toISOString()
        };
        
        this.saveData('creditCodes', creditCodes);
        
        document.getElementById('generatedCode').innerHTML = `
            <strong>Code Generated:</strong><br>
            ${code}<br>
            <small>Worth: ${amount} credits</small><br>
            <small>Test: Copy this code and try redeeming it!</small>
        `;
        
        console.log('Generated code:', code, 'Amount:', amount);
        console.log('All codes:', creditCodes);
    }

    generateUniqueCode() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let code = '';
        for (let i = 0; i < 8; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    }

    // Code Redemption
    handleRedeemCode(e) {
        e.preventDefault();
        const code = document.getElementById('redeemCode').value.trim().toUpperCase();
        const successElement = document.getElementById('redeemSuccess');
        const errorElement = document.getElementById('redeemError');

        const creditCodes = this.loadData('creditCodes') || {};
        const codeData = creditCodes[code];

        if (!codeData) {
            errorElement.textContent = 'Invalid code';
            successElement.textContent = '';
            return;
        }

        if (codeData.used) {
            errorElement.textContent = 'Code has already been used';
            successElement.textContent = '';
            return;
        }

        // Mark code as used and add credits
        codeData.used = true;
        this.saveData('creditCodes', creditCodes);
        
        this.addCredits(codeData.amount);
        
        successElement.textContent = `Successfully redeemed ${codeData.amount} credits!`;
        errorElement.textContent = '';
        e.target.reset();
        
        // Update UI to show new credit amount
        this.updateUI();
    }

    // Leaderboard
    loadLeaderboard() {
        const accounts = this.loadData('accounts') || {};
        const leaderboard = Object.entries(accounts)
            .map(([username, data]) => ({ username, credits: data.credits }))
            .sort((a, b) => b.credits - a.credits)
            .slice(0, 10);

        const leaderboardList = document.getElementById('leaderboardList');
        leaderboardList.innerHTML = leaderboard.map((entry, index) => `
            <div class="leaderboard-item">
                <span class="leaderboard-rank">#${index + 1}</span>
                <span class="leaderboard-name">${entry.username}</span>
                <span class="leaderboard-credits">${entry.credits} 💰</span>
            </div>
        `).join('');
    }

    // Game Management
    startGame(gameName) {
        // Check if user has enough credits
        if (this.getCredits() < 2) {
            alert('You need at least 2 credits to play a game! Redeem a code to get credits.');
            return;
        }
        
        // Deduct 2 credits for playing
        this.addCredits(-2);
        
        document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
        document.getElementById('gameContainer').style.display = 'block';
        
        const gameArea = document.getElementById('gameArea');
        const gameTitle = document.getElementById('gameTitle');
        
        switch(gameName) {
            case 'tictactoe':
                gameTitle.textContent = '❌⭕ Tic-Tac-Toe (2 credits)';
                this.initTicTacToe(gameArea);
                break;
            case 'snake':
                gameTitle.textContent = '🐍 Snake (2 credits)';
                this.initSnake(gameArea);
                break;
            case 'clicker':
                gameTitle.textContent = '🖱️ Clicker (2 credits)';
                this.initClicker(gameArea);
                break;
            case 'battlearena':
                gameTitle.textContent = '⚔️ Battle Arena (2 credits)';
                this.initBattleArena(gameArea);
                break;
            case 'alieninvasion':
                gameTitle.textContent = '👾 Alien Invasion (2 credits)';
                this.initAlienInvasion(gameArea);
                break;
            case 'ownakingdom':
                gameTitle.textContent = '🏰 Own a Kingdom (2 credits)';
                this.initOwnAKingdom(gameArea);
                break;
            case '2dminecraft':
                gameTitle.textContent = '⛏️ 2D Minecraft (2 credits)';
                this.init2DMinecraft(gameArea);
                break;
            case 'flappybird':
                gameTitle.textContent = '🐦 Flappy Bird (2 credits)';
                this.initFlappyBird(gameArea);
                break;
            case 'pacman':
                gameTitle.textContent = '👻 Pac-Man (2 credits)';
                this.initPacMan(gameArea);
                break;
        }
    }

    // Tic-Tac-Toe Game
    initTicTacToe(container) {
        container.innerHTML = `
            <div class="tictactoe-game">
                <div class="game-message" id="tttMessage"></div>
                <div class="game-stats">
                    <span>Wins: <strong id="tttWins">0</strong></span> | 
                    <span>Losses: <strong id="tttLosses">0</strong></span> | 
                    <span>Draws: <strong id="tttDraws">0</strong></span>
                </div>
                <div class="tictactoe-board" id="tttBoard"></div>
                <div class="game-controls">
                    <button class="submit-btn" onclick="gameManager.resetTicTacToe()">New Game</button>
                    <button class="submit-btn secondary" onclick="gameManager.changeTicTacToeDifficulty()">Difficulty: <span id="tttDifficulty">Easy</span></button>
                </div>
            </div>
        `;
        
        this.tttDifficulty = 'easy';
        this.resetTicTacToe();
        this.loadTicTacToeStats();
    }

    resetTicTacToe() {
        this.tttBoard = Array(9).fill('');
        this.tttCurrentPlayer = 'X';
        this.tttGameActive = true;
        
        const board = document.getElementById('tttBoard');
        const message = document.getElementById('tttMessage');
        
        board.innerHTML = '';
        message.textContent = 'Your turn! You are X';
        message.className = 'game-message';
        
        for (let i = 0; i < 9; i++) {
            const cell = document.createElement('button');
            cell.className = 'tictactoe-cell';
            cell.textContent = '';
            cell.addEventListener('click', () => this.makeTicTacToeMove(i));
            board.appendChild(cell);
        }
    }

    loadTicTacToeStats() {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        const stats = accounts[this.currentUser]?.gameStats?.tictactoe || { wins: 0, losses: 0, draws: 0 };
        
        document.getElementById('tttWins').textContent = stats.wins;
        document.getElementById('tttLosses').textContent = stats.losses;
        document.getElementById('tttDraws').textContent = stats.draws || 0;
    }

    changeTicTacToeDifficulty() {
        const difficulties = ['easy', 'medium', 'hard'];
        const currentIndex = difficulties.indexOf(this.tttDifficulty);
        this.tttDifficulty = difficulties[(currentIndex + 1) % difficulties.length];
        document.getElementById('tttDifficulty').textContent = this.tttDifficulty.charAt(0).toUpperCase() + this.tttDifficulty.slice(1);
        this.resetTicTacToe();
    }

    makeTicTacToeMove(index) {
        if (!this.tttGameActive || this.tttBoard[index] !== '') return;
        
        this.tttBoard[index] = this.tttCurrentPlayer;
        this.updateTicTacToeBoard();
        
        if (this.checkTicTacToeWinner()) {
            this.endTicTacToeGame(this.tttCurrentPlayer);
        } else if (this.tttBoard.every(cell => cell !== '')) {
            this.endTicTacToeGame('draw');
        } else {
            this.tttCurrentPlayer = this.tttCurrentPlayer === 'X' ? 'O' : 'X';
            document.getElementById('tttMessage').textContent = this.tttCurrentPlayer === 'X' ? 'Your turn!' : 'AI is thinking...';
            
            // AI move with difficulty
            if (this.tttCurrentPlayer === 'O') {
                setTimeout(() => this.makeAIMove(), 500);
            }
        }
    }

    makeAIMove() {
        let move;
        
        if (this.tttDifficulty === 'easy') {
            move = this.getRandomMove();
        } else if (this.tttDifficulty === 'medium') {
            move = Math.random() < 0.5 ? this.getBestMove() : this.getRandomMove();
        } else {
            move = this.getBestMove();
        }
        
        if (move !== -1) {
            this.makeTicTacToeMove(move);
        }
    }

    getRandomMove() {
        const emptyCells = this.tttBoard.map((cell, index) => cell === '' ? index : null).filter(val => val !== null);
        return emptyCells.length > 0 ? emptyCells[Math.floor(Math.random() * emptyCells.length)] : -1;
    }

    getBestMove() {
        // Simple minimax for Tic-Tac-Toe
        let bestScore = -Infinity;
        let bestMove = -1;
        
        for (let i = 0; i < 9; i++) {
            if (this.tttBoard[i] === '') {
                this.tttBoard[i] = 'O';
                const score = this.minimax(this.tttBoard, 0, false);
                this.tttBoard[i] = '';
                
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = i;
                }
            }
        }
        
        return bestMove;
    }

    minimax(board, depth, isMaximizing) {
        const winner = this.checkWinnerForBoard(board);
        
        if (winner === 'O') return 10 - depth;
        if (winner === 'X') return depth - 10;
        if (board.every(cell => cell !== '')) return 0;
        
        if (isMaximizing) {
            let bestScore = -Infinity;
            for (let i = 0; i < 9; i++) {
                if (board[i] === '') {
                    board[i] = 'O';
                    const score = this.minimax(board, depth + 1, false);
                    board[i] = '';
                    bestScore = Math.max(score, bestScore);
                }
            }
            return bestScore;
        } else {
            let bestScore = Infinity;
            for (let i = 0; i < 9; i++) {
                if (board[i] === '') {
                    board[i] = 'X';
                    const score = this.minimax(board, depth + 1, true);
                    board[i] = '';
                    bestScore = Math.min(score, bestScore);
                }
            }
            return bestScore;
        }
    }

    checkWinnerForBoard(board) {
        const winPatterns = [
            [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
            [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
            [0, 4, 8], [2, 4, 6] // Diagonals
        ];
        
        for (const pattern of winPatterns) {
            const [a, b, c] = pattern;
            if (board[a] && board[a] === board[b] && board[a] === board[c]) {
                return board[a];
            }
        }
        return null;
    }

    updateTicTacToeBoard() {
        const cells = document.querySelectorAll('.tictactoe-cell');
        cells.forEach((cell, index) => {
            cell.textContent = this.tttBoard[index];
            cell.disabled = this.tttBoard[index] !== '' || !this.tttGameActive;
        });
    }

    checkTicTacToeWinner() {
        const winPatterns = [
            [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
            [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
            [0, 4, 8], [2, 4, 6] // Diagonals
        ];
        
        return winPatterns.some(pattern => {
            const [a, b, c] = pattern;
            return this.tttBoard[a] && this.tttBoard[a] === this.tttBoard[b] && this.tttBoard[a] === this.tttBoard[c];
        });
    }

    endTicTacToeGame(result) {
        this.tttGameActive = false;
        const message = document.getElementById('tttMessage');
        
        if (result === 'draw') {
            message.textContent = "It's a draw!";
            message.className = 'game-message';
            this.updateTicTacToeStats('draw');
        } else if (result === 'X') {
            message.textContent = '🎉 You win!';
            message.className = 'game-message success';
            this.updateTicTacToeStats('win');
        } else {
            message.textContent = '🤖 AI wins! Try again';
            message.className = 'game-message error';
            this.updateTicTacToeStats('loss');
        }
        
        this.updateTicTacToeBoard();
    }

    updateTicTacToeStats(result) {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        if (!accounts[this.currentUser]) return;
        
        const stats = accounts[this.currentUser].gameStats.tictactoe;
        
        if (result === 'win') stats.wins++;
        else if (result === 'loss') stats.losses++;
        else if (result === 'draw') stats.draws = (stats.draws || 0) + 1;
        
        this.saveData('accounts', accounts);
        this.loadTicTacToeStats();
    }

    // Snake Game
    initSnake(container) {
        container.innerHTML = `
            <div class="snake-game">
                <div class="game-message" id="snakeMessage"></div>
                <div class="game-stats">
                    <span>Score: <strong id="snakeScore">0</strong></span> | 
                    <span>High Score: <strong id="snakeHighScore">0</strong></span> | 
                    <span>Level: <strong id="snakeLevel">1</strong></span>
                </div>
                <canvas id="snakeCanvas" class="snake-canvas" width="400" height="400"></canvas>
                <div class="game-controls">
                    <button class="submit-btn" onclick="gameManager.resetSnake()">New Game</button>
                    <button class="submit-btn secondary" onclick="gameManager.toggleSnakePause()">Pause/Resume</button>
                </div>
                <div class="game-instructions">
                    <p>Use arrow keys to control the snake. Eat food to grow!</p>
                </div>
            </div>
        `;
        
        this.snakePaused = false;
        this.snakeLevel = 1;
        this.resetSnake();
        this.loadSnakeStats();
    }

    resetSnake() {
        this.snakeCanvas = document.getElementById('snakeCanvas');
        this.snakeCtx = this.snakeCanvas.getContext('2d');
        this.snake = [{x: 200, y: 200}];
        this.snakeDirection = {x: 20, y: 0};
        this.snakeFood = this.generateSnakeFood();
        this.snakeScore = 0;
        this.snakeGameActive = true;
        this.snakePaused = false;
        this.snakeLevel = 1;
        this.snakeSpeed = 100;
        
        document.getElementById('snakeScore').textContent = '0';
        document.getElementById('snakeLevel').textContent = '1';
        document.getElementById('snakeMessage').textContent = 'Game started! Use arrow keys to move';
        document.getElementById('snakeMessage').className = 'game-message';
        
        // Setup controls
        document.addEventListener('keydown', this.handleSnakeControls.bind(this));
        
        // Start game loop
        this.snakeGameLoop();
    }

    loadSnakeStats() {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        const highScore = accounts[this.currentUser]?.gameStats?.snake?.highScore || 0;
        document.getElementById('snakeHighScore').textContent = highScore;
    }

    toggleSnakePause() {
        if (!this.snakeGameActive) return;
        
        this.snakePaused = !this.snakePaused;
        const message = document.getElementById('snakeMessage');
        
        if (this.snakePaused) {
            message.textContent = 'Game Paused';
            message.className = 'game-message';
        } else {
            message.textContent = 'Game Resumed';
            message.className = 'game-message';
            this.snakeGameLoop();
        }
    }

    handleSnakeControls(e) {
        if (!this.snakeGameActive) return;
        
        switch(e.key) {
            case 'ArrowUp':
                if (this.snakeDirection.y === 0) {
                    this.snakeDirection = {x: 0, y: -20};
                }
                break;
            case 'ArrowDown':
                if (this.snakeDirection.y === 0) {
                    this.snakeDirection = {x: 0, y: 20};
                }
                break;
            case 'ArrowLeft':
                if (this.snakeDirection.x === 0) {
                    this.snakeDirection = {x: -20, y: 0};
                }
                break;
            case 'ArrowRight':
                if (this.snakeDirection.x === 0) {
                    this.snakeDirection = {x: 20, y: 0};
                }
                break;
        }
    }

    snakeGameLoop() {
        if (!this.snakeGameActive || this.snakePaused) return;
        
        setTimeout(() => {
            this.updateSnake();
            this.drawSnake();
            this.snakeGameLoop();
        }, this.snakeSpeed);
    }

    updateSnake() {
        const head = {
            x: this.snake[0].x + this.snakeDirection.x,
            y: this.snake[0].y + this.snakeDirection.y
        };
        
        // Check wall collision
        if (head.x < 0 || head.x >= 400 || head.y < 0 || head.y >= 400) {
            this.endSnakeGame();
            return;
        }
        
        // Check self collision
        if (this.snake.some(segment => segment.x === head.x && segment.y === head.y)) {
            this.endSnakeGame();
            return;
        }
        
        this.snake.unshift(head);
        
        // Check food collision
        if (head.x === this.snakeFood.x && head.y === this.snakeFood.y) {
            this.snakeScore++;
            document.getElementById('snakeScore').textContent = this.snakeScore;
            this.snakeFood = this.generateSnakeFood();
            
            // Level up every 5 points
            if (this.snakeScore % 5 === 0) {
                this.snakeLevel++;
                this.snakeSpeed = Math.max(50, this.snakeSpeed - 10); // Increase speed
                document.getElementById('snakeLevel').textContent = this.snakeLevel;
                this.showSnakeMessage(`Level ${this.snakeLevel}! Speed increased!`, 'success');
            }
            
            // Bonus credits every 10 points
            if (this.snakeScore % 10 === 0) {
                this.showSnakeMessage(` ${this.snakeScore} points! Great job!`, 'success');
            }
        } else {
            this.snake.pop();
        }
    }

    drawSnake() {
        // Clear canvas
        this.snakeCtx.fillStyle = '#111';
        this.snakeCtx.fillRect(0, 0, 400, 400);
        
        // Draw grid pattern
        this.snakeCtx.strokeStyle = '#222';
        this.snakeCtx.lineWidth = 1;
        for (let i = 0; i <= 400; i += 20) {
            this.snakeCtx.beginPath();
            this.snakeCtx.moveTo(i, 0);
            this.snakeCtx.lineTo(i, 400);
            this.snakeCtx.stroke();
            this.snakeCtx.beginPath();
            this.snakeCtx.moveTo(0, i);
            this.snakeCtx.lineTo(400, i);
            this.snakeCtx.stroke();
        }
        
        // Draw snake with gradient
        const gradient = this.snakeCtx.createLinearGradient(0, 0, 400, 400);
        gradient.addColorStop(0, '#4CAF50');
        gradient.addColorStop(1, '#45a049');
        this.snakeCtx.fillStyle = gradient;
        
        this.snake.forEach((segment, index) => {
            const size = 18 - (index * 0.1); // Gradually smaller tail
            const offset = (20 - size) / 2;
            this.snakeCtx.fillRect(segment.x + offset, segment.y + offset, size, size);
        });
        
        // Draw food with animation
        const time = Date.now() / 1000;
        const pulse = Math.sin(time * 5) * 2;
        this.snakeCtx.fillStyle = '#FF5722';
        this.snakeCtx.fillRect(
            this.snakeFood.x - pulse, 
            this.snakeFood.y - pulse, 
            18 + pulse * 2, 
            18 + pulse * 2
        );
    }

    showSnakeMessage(text, type) {
        const message = document.getElementById('snakeMessage');
        message.textContent = text;
        message.className = `game-message ${type}`;
        setTimeout(() => {
            if (this.snakeGameActive && !this.snakePaused) {
                message.textContent = '';
                message.className = 'game-message';
            }
        }, 2000);
    }

    generateSnakeFood() {
        let food;
        do {
            food = {
                x: Math.floor(Math.random() * 20) * 20,
                y: Math.floor(Math.random() * 20) * 20
            };
        } while (this.snake.some(segment => segment.x === food.x && segment.y === food.y));
        return food;
    }

    endSnakeGame() {
        this.snakeGameActive = false;
        const message = document.getElementById('snakeMessage');
        message.textContent = `Game Over! Final Score: ${this.snakeScore}`;
        message.className = 'game-message error';
        
        // Update high score
        this.updateGameStats('snake', this.snakeScore);
        this.loadSnakeStats();
    }

    showSnakeMessage(text, type) {
        const message = document.getElementById('snakeMessage');
        message.textContent = text;
        message.className = `game-message ${type}`;
        setTimeout(() => {
            message.textContent = '';
        }, 2000);
    }

    // Clicker Game
    initClicker(container) {
        container.innerHTML = `
            <div class="clicker-game">
                <div class="game-message" id="clickerMessage"></div>
                <div class="game-stats">
                    <span>Clicks: <strong id="clickerCount">0</strong></span> | 
                    <span>High Score: <strong id="clickerHighScore">0</strong></span> | 
                    <span>Time: <strong id="clickerTime">10</strong>s</span>
                </div>
                <div class="clicker-area">
                    <button class="clicker-button" id="clickerButton">CLICK!</button>
                    <div class="clicker-effects" id="clickerEffects"></div>
                </div>
                <div class="game-controls">
                    <button class="submit-btn" onclick="gameManager.resetClicker()">New Game</button>
                    <button class="submit-btn secondary" onclick="gameManager.changeClickerDuration()">Duration: <span id="clickerDuration">10</span>s</button>
                </div>
                <div class="game-instructions">
                    <p>Click as fast as you can! Beat your high score!</p>
                </div>
            </div>
        `;
        
        this.clickerDuration = 10;
        this.resetClicker();
        this.loadClickerStats();
    }

    resetClicker() {
        this.clickerCount = 0;
        this.clickerTime = this.clickerDuration;
        this.clickerGameActive = true;
        
        document.getElementById('clickerCount').textContent = '0';
        document.getElementById('clickerTime').textContent = this.clickerDuration;
        document.getElementById('clickerDuration').textContent = this.clickerDuration;
        document.getElementById('clickerMessage').textContent = 'Get ready... GO!';
        document.getElementById('clickerMessage').className = 'game-message success';
        document.getElementById('clickerEffects').innerHTML = '';
        
        // Setup click handler with effects
        const button = document.getElementById('clickerButton');
        button.addEventListener('click', () => this.handleClickerClick());
        
        // Start timer
        this.startClickerTimer();
    }

    loadClickerStats() {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        const highScore = accounts[this.currentUser]?.gameStats?.clicker?.highScore || 0;
        document.getElementById('clickerHighScore').textContent = highScore;
    }

    changeClickerDuration() {
        const durations = [5, 10, 15, 30];
        const currentIndex = durations.indexOf(this.clickerDuration);
        this.clickerDuration = durations[(currentIndex + 1) % durations.length];
        document.getElementById('clickerDuration').textContent = this.clickerDuration;
        this.resetClicker();
    }

    handleClickerClick() {
        if (!this.clickerGameActive) return;
        
        this.clickerCount++;
        document.getElementById('clickerCount').textContent = this.clickerCount;
        
        // Visual feedback
        const button = document.getElementById('clickerButton');
        button.style.transform = 'scale(0.95)';
        setTimeout(() => {
            button.style.transform = 'scale(1)';
        }, 100);
        
        // Create click effect
        this.createClickEffect();
        
        // Milestone messages
        if (this.clickerCount === 10) {
            this.showClickerMessage('🔥 10 clicks! Keep going!', 'success');
        } else if (this.clickerCount === 25) {
            this.showClickerMessage('⚡ 25 clicks! Amazing!', 'success');
        } else if (this.clickerCount === 50) {
            this.showClickerMessage('💥 50 clicks! Incredible!', 'success');
        }
    }

    createClickEffect() {
        const effectsContainer = document.getElementById('clickerEffects');
        const effect = document.createElement('div');
        effect.className = 'click-effect';
        effect.textContent = '+1';
        effect.style.left = Math.random() * 100 + '%';
        effect.style.animationDuration = (Math.random() * 0.5 + 0.5) + 's';
        effectsContainer.appendChild(effect);
        
        setTimeout(() => {
            effect.remove();
        }, 1000);
    }

    showClickerMessage(text, type) {
        const message = document.getElementById('clickerMessage');
        message.textContent = text;
        message.className = `game-message ${type}`;
        setTimeout(() => {
            if (this.clickerGameActive) {
                message.textContent = '';
                message.className = 'game-message';
            }
        }, 1500);
    }

    startClickerTimer() {
        this.clickerTimer = setInterval(() => {
            this.clickerTime--;
            document.getElementById('clickerTime').textContent = this.clickerTime;
            
            if (this.clickerTime <= 0) {
                this.endClickerGame();
            }
        }, 1000);
    }

    endClickerGame() {
        clearInterval(this.clickerTimer);
        this.clickerGameActive = false;
        
        const message = document.getElementById('clickerMessage');
        const clicksPerSecond = (this.clickerCount / this.clickerDuration).toFixed(1);
        
        message.textContent = `Time's up! ${this.clickerCount} clicks (${clicksPerSecond}/sec)!`;
        message.className = 'game-message success';
        
        // Performance rating
        let rating = '';
        if (clicksPerSecond >= 8) rating = '🏆 Legendary!';
        else if (clicksPerSecond >= 6) rating = '⭐ Amazing!';
        else if (clicksPerSecond >= 4) rating = '👍 Great!';
        else if (clicksPerSecond >= 2) rating = '😊 Good!';
        else rating = '💪 Keep practicing!';
        
        setTimeout(() => {
            message.textContent = `${message.textContent} ${rating}`;
        }, 1000);
        
        // Update high score
        this.updateGameStats('clicker', this.clickerCount);
        this.loadClickerStats();
    }

    // Battle Arena Game
    initBattleArena(container) {
        container.innerHTML = `
            <div class="battle-arena-game">
                <div class="game-message" id="battleMessage"></div>
                <div class="game-stats">
                    <span class="player1-stats">Player 1: <strong id="player1Score">0</strong></span> | 
                    <span class="player2-stats">Player 2: <strong id="player2Score">0</strong></span> | 
                    <span>Round: <strong id="battleRound">1</strong></span>
                </div>
                <div class="battle-arena-container">
                    <canvas id="battleCanvas" class="battle-canvas" width="800" height="500"></canvas>
                    <div class="battle-instructions">
                        <div class="player-controls">
                            <div class="player1-controls">
                                <h4>Player 1 (Red)</h4>
                                <p>Move: W/A/S/D (continuous)</p>
                                <p>Push your opponent off the arena!</p>
                            </div>
                            <div class="player2-controls">
                                <h4>Player 2 (Blue)</h4>
                                <p>Move: Arrow Keys (continuous)</p>
                                <p>Push your opponent off the arena!</p>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="game-controls">
                    <button class="submit-btn" onclick="gameManager.resetBattleArena()">New Battle</button>
                    <button class="submit-btn secondary" onclick="gameManager.toggleBattlePause()">Pause/Resume</button>
                    <button class="submit-btn secondary" onclick="gameManager.changeBattleMode()">Mode: <span id="battleMode">Classic</span></button>
                </div>
            </div>
        `;
        
        this.battlePaused = false;
        this.battleMode = 'classic';
        this.battleRound = 1;
        this.resetBattleArena();
        this.loadBattleArenaStats();
    }

    resetBattleArena() {
        const canvas = document.getElementById('battleCanvas');
        const ctx = canvas.getContext('2d');
        
        // Game state
        this.battleCtx = ctx;
        this.battleCanvas = canvas;
        this.battleGameOver = false;
        this.battleTimer = 0;
        this.battleParticles = [];
        this.battleEffects = [];
        
        // Arena settings - Bigger arena
        this.arenaCenterX = canvas.width / 2;
        this.arenaCenterY = canvas.height / 2;
        this.arenaRadius = 220;
        
        // Players
        this.player1 = {
            x: this.arenaCenterX - 80,
            y: this.arenaCenterY,
            vx: 0,
            vy: 0,
            charge: 0,
            maxCharge: 10,
            dir: {x: 1, y: 0},
            charging: false,
            score: 0,
            color: '#ff4444',
            trail: []
        };
        
        this.player2 = {
            x: this.arenaCenterX + 80,
            y: this.arenaCenterY,
            vx: 0,
            vy: 0,
            charge: 0,
            maxCharge: 10,
            dir: {x: -1, y: 0},
            charging: false,
            score: 0,
            color: '#4444ff',
            trail: []
        };
        
        // Input state
        this.battleKeys = {};
        
        // Setup controls
        this.setupBattleControls();
        
        // Update UI
        document.getElementById('player1Score').textContent = '0';
        document.getElementById('player2Score').textContent = '0';
        document.getElementById('battleRound').textContent = this.battleRound;
        document.getElementById('battleMessage').textContent = 'Battle Start! Charge your attacks!';
        document.getElementById('battleMessage').className = 'game-message success';
        
        // Start game loop
        this.battleGameLoop();
    }

    loadBattleArenaStats() {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        const stats = accounts[this.currentUser]?.gameStats?.battleArena || { player1Wins: 0, player2Wins: 0 };
        // Stats are tracked per session, not persistent for this 2-player game
    }

    setupBattleControls() {
        // Clear previous listeners
        if (this.handleBattleKeyDown) {
            document.removeEventListener('keydown', this.handleBattleKeyDown);
            document.removeEventListener('keyup', this.handleBattleKeyUp);
        }
        
        // Add new listeners
        this.handleBattleKeyDown = (e) => {
            this.battleKeys[e.key] = true;
            e.preventDefault();
        };
        
        this.handleBattleKeyUp = (e) => {
            this.battleKeys[e.key] = false;
            e.preventDefault();
        };
        
        document.addEventListener('keydown', this.handleBattleKeyDown);
        document.addEventListener('keyup', this.handleBattleKeyUp);
    }

    getBattleDirection(player) {
        let x = 0, y = 0;
        
        if (player === this.player1) {
            if (this.battleKeys['w']) y -= 1;
            if (this.battleKeys['s']) y += 1;
            if (this.battleKeys['a']) x -= 1;
            if (this.battleKeys['d']) x += 1;
        } else {
            if (this.battleKeys['ArrowUp']) y -= 1;
            if (this.battleKeys['ArrowDown']) y += 1;
            if (this.battleKeys['ArrowLeft']) x -= 1;
            if (this.battleKeys['ArrowRight']) x += 1;
        }
        
        const length = Math.hypot(x, y);
        if (length === 0) return null;
        
        return {x: x / length, y: y / length};
    }

    launchBattlePlayer(player) {
        const power = player.charge * 3;
        
        player.vx = player.dir.x * power;
        player.vy = player.dir.y * power;
        
        // Create launch effect
        this.createBattleEffect(player.x, player.y, player.color, 'launch');
        
        player.charge = 0;
        player.charging = false;
    }

    updateBattleArena() {
        if (this.battleGameOver || this.battlePaused) return;
        
        // Handle continuous movement
        this.handleBattleMovement(this.player1, 'w', 'a', 's', 'd');
        this.handleBattleMovement(this.player2, 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight');
        
        // Move players
        this.moveBattlePlayer(this.player1);
        this.moveBattlePlayer(this.player2);
        
        // Check collisions
        this.checkBattleCollision();
        
        // Check win conditions
        this.checkBattleWinCondition(this.player1, this.player2);
        this.checkBattleWinCondition(this.player2, this.player1);
        
        // Update effects
        this.updateBattleEffects();
        
        // Update particles
        this.updateBattleParticles();
    }

    handleBattleMovement(player, upKey, leftKey, downKey, rightKey) {
        let dx = 0, dy = 0;
        const moveSpeed = 1; // Slower movement
        
        if (this.battleKeys[upKey]) dy -= moveSpeed;
        if (this.battleKeys[downKey]) dy += moveSpeed;
        if (this.battleKeys[leftKey]) dx -= moveSpeed;
        if (this.battleKeys[rightKey]) dx += moveSpeed;
        
        // Apply movement directly (no charge system)
        player.vx += dx;
        player.vy += dy;
        
        // Update direction for visual purposes
        if (dx !== 0 || dy !== 0) {
            const length = Math.hypot(dx, dy);
            player.dir = {x: dx / length, y: dy / length};
            player.charging = true;
        } else {
            player.charging = false;
        }
    }

    moveBattlePlayer(player) {
        // Store trail
        player.trail.push({x: player.x, y: player.y, alpha: 1});
        if (player.trail.length > 10) player.trail.shift();
        
        // Update position
        player.x += player.vx;
        player.y += player.vy;
        
        // Apply stronger friction for better control
        player.vx *= 0.90;
        player.vy *= 0.90;
        
        // Limit maximum velocity
        const maxSpeed = 5; // Slower max speed
        const currentSpeed = Math.hypot(player.vx, player.vy);
        if (currentSpeed > maxSpeed) {
            player.vx = (player.vx / currentSpeed) * maxSpeed;
            player.vy = (player.vy / currentSpeed) * maxSpeed;
        }
    }

    checkBattleCollision() {
        const dx = this.player1.x - this.player2.x;
        const dy = this.player1.y - this.player2.y;
        const distance = Math.hypot(dx, dy);
        
        if (distance < 30) {
            // Calculate collision response
            const angle = Math.atan2(dy, dx);
            const force = 5;
            
            // Apply collision force to both players
            this.player1.vx += Math.cos(angle) * force;
            this.player1.vy += Math.sin(angle) * force;
            
            this.player2.vx -= Math.cos(angle) * force;
            this.player2.vy -= Math.sin(angle) * force;
            
            // Create collision effect
            this.createBattleEffect(
                (this.player1.x + this.player2.x) / 2,
                (this.player1.y + this.player2.y) / 2,
                '#ffffff',
                'collision'
            );
            
            // Add small separation to prevent sticking
            const separation = 2;
            this.player1.x += Math.cos(angle) * separation;
            this.player1.y += Math.sin(angle) * separation;
            this.player2.x -= Math.cos(angle) * separation;
            this.player2.y -= Math.sin(angle) * separation;
        }
    }

    checkBattleWinCondition(player, opponent) {
        const dx = player.x - this.arenaCenterX;
        const dy = player.y - this.arenaCenterY;
        const distance = Math.hypot(dx, dy);
        
        if (distance > this.arenaRadius) {
            opponent.score++;
            this.battleGameOver = true;
            this.battleTimer = 180; // 3 seconds at 60fps
            
            // Create win effect
            this.createBattleEffect(player.x, player.y, opponent.color, 'win');
            
            // Update UI
            document.getElementById('player1Score').textContent = this.player1.score;
            document.getElementById('player2Score').textContent = this.player2.score;
            
            const message = document.getElementById('battleMessage');
            message.textContent = `${opponent === this.player1 ? 'Player 1' : 'Player 2'} wins round ${this.battleRound}!`;
            message.className = 'game-message success';
        }
    }

    createBattleEffect(x, y, color, type) {
        this.battleEffects.push({
            x, y, color, type,
            radius: 0,
            maxRadius: type === 'collision' ? 30 : 20,
            alpha: 1
        });
        
        // Add particles for launch effect
        if (type === 'launch') {
            for (let i = 0; i < 5; i++) {
                this.battleParticles.push({
                    x, y,
                    vx: (Math.random() - 0.5) * 4,
                    vy: (Math.random() - 0.5) * 4,
                    color,
                    alpha: 1,
                    size: Math.random() * 3 + 1
                });
            }
        }
    }

    updateBattleEffects() {
        this.battleEffects = this.battleEffects.filter(effect => {
            effect.radius += 2;
            effect.alpha -= 0.05;
            return effect.alpha > 0;
        });
    }

    updateBattleParticles() {
        this.battleParticles = this.battleParticles.filter(particle => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.vx *= 0.95;
            particle.vy *= 0.95;
            particle.alpha -= 0.02;
            return particle.alpha > 0;
        });
    }

    drawBattleArena() {
        const ctx = this.battleCtx;
        const canvas = this.battleCanvas;
        
        // Clear canvas
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw arena background
        const gradient = ctx.createRadialGradient(
            this.arenaCenterX, this.arenaCenterY, 0,
            this.arenaCenterX, this.arenaCenterY, this.arenaRadius
        );
        gradient.addColorStop(0, '#1a1a2e');
        gradient.addColorStop(1, '#0f0f1e');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.arenaCenterX, this.arenaCenterY, this.arenaRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw arena border
        ctx.strokeStyle = '#667eea';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.arenaCenterX, this.arenaCenterY, this.arenaRadius, 0, Math.PI * 2);
        ctx.stroke();
        
        // Draw grid pattern
        ctx.strokeStyle = 'rgba(102, 126, 234, 0.1)';
        ctx.lineWidth = 1;
        for (let i = 0; i < this.arenaRadius * 2; i += 30) {
            ctx.beginPath();
            ctx.moveTo(this.arenaCenterX - this.arenaRadius + i, this.arenaCenterY - this.arenaRadius);
            ctx.lineTo(this.arenaCenterX - this.arenaRadius + i, this.arenaCenterY + this.arenaRadius);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(this.arenaCenterX - this.arenaRadius, this.arenaCenterY - this.arenaRadius + i);
            ctx.lineTo(this.arenaCenterX + this.arenaRadius, this.arenaCenterY - this.arenaRadius + i);
            ctx.stroke();
        }
        
        // Draw effects
        this.battleEffects.forEach(effect => {
            ctx.globalAlpha = effect.alpha;
            ctx.strokeStyle = effect.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(effect.x, effect.y, effect.radius, 0, Math.PI * 2);
            ctx.stroke();
        });
        
        // Draw particles
        this.battleParticles.forEach(particle => {
            ctx.globalAlpha = particle.alpha;
            ctx.fillStyle = particle.color;
            ctx.fillRect(particle.x - particle.size/2, particle.y - particle.size/2, particle.size, particle.size);
        });
        
        ctx.globalAlpha = 1;
        
        // Draw players
        this.drawBattlePlayer(this.player1);
        this.drawBattlePlayer(this.player2);
        
        // Draw game over message
        if (this.battleGameOver) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 24px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('Next round starting...', this.arenaCenterX, this.arenaCenterY);
            
            ctx.font = '16px Arial';
            ctx.fillText(`${Math.ceil(this.battleTimer / 60)}`, this.arenaCenterX, this.arenaCenterY + 30);
        }
    }

    drawBattlePlayer(player) {
        const ctx = this.battleCtx;
        
        // Draw trail
        player.trail.forEach((point, index) => {
            ctx.globalAlpha = point.alpha * (index / player.trail.length) * 0.5;
            ctx.fillStyle = player.color;
            ctx.fillRect(point.x - 8, point.y - 8, 16, 16);
        });
        
        ctx.globalAlpha = 1;
        
        // Draw player
        ctx.fillStyle = player.color;
        ctx.fillRect(player.x - 10, player.y - 10, 20, 20);
        
        // Draw charge indicator
        if (player.charging) {
            ctx.strokeStyle = player.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(player.x, player.y);
            ctx.lineTo(
                player.x + player.dir.x * player.charge * 8,
                player.y + player.dir.y * player.charge * 8
            );
            ctx.stroke();
            
            // Draw charge glow
            ctx.globalAlpha = 0.3;
            ctx.fillStyle = player.color;
            ctx.beginPath();
            ctx.arc(player.x, player.y, 15 + player.charge, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }
    }

    battleGameLoop() {
        this.updateBattleArena();
        this.drawBattleArena();
        
        if (this.battleGameOver) {
            this.battleTimer--;
            if (this.battleTimer <= 0) {
                this.battleRound++;
                document.getElementById('battleRound').textContent = this.battleRound;
                this.resetBattleArena();
            }
        }
        
        if (!this.battlePaused) {
            requestAnimationFrame(() => this.battleGameLoop());
        }
    }

    toggleBattlePause() {
        this.battlePaused = !this.battlePaused;
        const message = document.getElementById('battleMessage');
        
        if (this.battlePaused) {
            message.textContent = 'Game Paused';
            message.className = 'game-message';
        } else {
            message.textContent = 'Game Resumed';
            message.className = 'game-message';
            this.battleGameLoop();
        }
    }

    changeBattleMode() {
        const modes = ['classic', 'chaos', 'gravity'];
        const currentIndex = modes.indexOf(this.battleMode);
        this.battleMode = modes[(currentIndex + 1) % modes.length];
        document.getElementById('battleMode').textContent = this.battleMode.charAt(0).toUpperCase() + this.battleMode.slice(1);
        
        // Apply mode-specific settings
        if (this.battleMode === 'chaos') {
            this.arenaRadius = 120;
            this.player1.maxCharge = 15;
            this.player2.maxCharge = 15;
        } else if (this.battleMode === 'gravity') {
            this.arenaRadius = 180;
            this.player1.maxCharge = 8;
            this.player2.maxCharge = 8;
        } else {
            this.arenaRadius = 150;
            this.player1.maxCharge = 10;
            this.player2.maxCharge = 10;
        }
        
        this.resetBattleArena();
    }

    // Alien Invasion Game
    initAlienInvasion(container) {
        container.innerHTML = `
            <div class="alien-invasion-game">
                <div class="game-message" id="alienMessage"></div>
                <div class="game-stats">
                    <span>Score: <strong id="alienScore">0</strong></span> | 
                    <span>Wave: <strong id="alienWave">1</strong></span> | 
                    <span>Lives: <strong id="alienLives">3</strong></span>
                </div>
                <div class="alien-game-container">
                    <canvas id="alienCanvas" class="alien-canvas" width="600" height="400"></canvas>
                    <div class="game-instructions">
                        <p>Use Arrow Keys to move, Space to shoot. Defend Earth from alien invasion!</p>
                    </div>
                </div>
                <div class="game-controls">
                    <button class="submit-btn" onclick="gameManager.resetAlienInvasion()">New Game</button>
                    <button class="submit-btn secondary" onclick="gameManager.toggleAlienPause()">Pause/Resume</button>
                </div>
            </div>
        `;
        
        this.alienPaused = false;
        this.resetAlienInvasion();
        this.loadAlienInvasionStats();
    }

    resetAlienInvasion() {
        const canvas = document.getElementById('alienCanvas');
        const ctx = canvas.getContext('2d');
        
        this.alienCtx = ctx;
        this.alienCanvas = canvas;
        this.alienGameOver = false;
        this.alienScore = 0;
        this.alienWave = 1;
        this.alienLives = 3;
        
        // Player ship
        this.playerShip = {
            x: canvas.width / 2,
            y: canvas.height - 50,
            width: 40,
            height: 30,
            speed: 5
        };
        
        // Game objects
        this.bullets = [];
        this.aliens = [];
        this.particles = [];
        this.stars = [];
        
        // Input state
        this.alienKeys = {};
        
        // Create starfield
        for (let i = 0; i < 50; i++) {
            this.stars.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: Math.random() * 2,
                speed: Math.random() * 1 + 0.5
            });
        }
        
        // Create first wave of aliens
        this.createAlienWave();
        
        // Setup controls
        this.setupAlienControls();
        
        // Update UI
        document.getElementById('alienScore').textContent = '0';
        document.getElementById('alienWave').textContent = '1';
        document.getElementById('alienLives').textContent = '3';
        document.getElementById('alienMessage').textContent = 'Wave 1 incoming! Defend Earth!';
        document.getElementById('alienMessage').className = 'game-message success';
        
        // Start game loop
        this.alienGameLoop();
    }

    loadAlienInvasionStats() {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        const highScore = accounts[this.currentUser]?.gameStats?.alienInvasion?.highScore || 0;
        // Stats tracking would be implemented here
    }

    setupAlienControls() {
        if (this.handleAlienKeyDown) {
            document.removeEventListener('keydown', this.handleAlienKeyDown);
            document.removeEventListener('keyup', this.handleAlienKeyUp);
        }
        
        this.handleAlienKeyDown = (e) => {
            this.alienKeys[e.key] = true;
            if (e.key === ' ') {
                e.preventDefault();
                this.shootBullet();
            }
        };
        
        this.handleAlienKeyUp = (e) => {
            this.alienKeys[e.key] = false;
        };
        
        document.addEventListener('keydown', this.handleAlienKeyDown);
        document.addEventListener('keyup', this.handleAlienKeyUp);
    }

    createAlienWave() {
        const rows = Math.min(3 + Math.floor(this.alienWave / 2), 6);
        const cols = Math.min(8 + Math.floor(this.alienWave / 3), 12);
        
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                this.aliens.push({
                    x: 50 + col * 45,
                    y: 30 + row * 40,
                    width: 30,
                    height: 25,
                    type: row === 0 ? 'elite' : 'normal',
                    health: row === 0 ? 2 : 1,
                    points: row === 0 ? 20 : 10,
                    vx: (this.alienWave % 2 === 0 ? 1 : -1) * 0.5,
                    shootTimer: Math.random() * 100
                });
            }
        }
    }

    shootBullet() {
        if (this.alienGameOver || this.alienPaused) return;
        
        this.bullets.push({
            x: this.playerShip.x,
            y: this.playerShip.y - 15,
            width: 4,
            height: 10,
            speed: 8,
            fromPlayer: true
        });
    }

    updateAlienInvasion() {
        if (this.alienGameOver || this.alienPaused) return;
        
        // Update stars
        this.stars.forEach(star => {
            star.y += star.speed;
            if (star.y > this.alienCanvas.height) {
                star.y = 0;
                star.x = Math.random() * this.alienCanvas.width;
            }
        });
        
        // Handle player movement
        if (this.alienKeys['ArrowLeft'] && this.playerShip.x > 20) {
            this.playerShip.x -= this.playerShip.speed;
        }
        if (this.alienKeys['ArrowRight'] && this.playerShip.x < this.alienCanvas.width - 20) {
            this.playerShip.x += this.playerShip.speed;
        }
        
        // Update bullets
        this.bullets = this.bullets.filter(bullet => {
            bullet.y += bullet.fromPlayer ? -bullet.speed : bullet.speed;
            return bullet.y > -10 && bullet.y < this.alienCanvas.height + 10;
        });
        
        // Update aliens
        let shouldMoveDown = false;
        this.aliens.forEach(alien => {
            alien.x += alien.vx;
            if (alien.x <= 10 || alien.x >= this.alienCanvas.width - 10) {
                shouldMoveDown = true;
            }
            
            // Alien shooting
            alien.shootTimer--;
            if (alien.shootTimer <= 0 && Math.random() < 0.002) { // Much less frequent
                this.bullets.push({
                    x: alien.x + alien.width / 2,
                    y: alien.y + alien.height,
                    width: 4,
                    height: 8,
                    speed: 2, // Slower bullets
                    fromPlayer: false
                });
                alien.shootTimer = 200 + Math.random() * 200; // Longer timer
            }
        });
        
        if (shouldMoveDown) {
            this.aliens.forEach(alien => {
                alien.vx *= -1;
                alien.y += 20;
            });
        }
        
        // Check collisions
        this.checkAlienCollisions();
        
        // Update particles
        this.particles = this.particles.filter(particle => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.life--;
            return particle.life > 0;
        });
        
        // Check wave completion
        if (this.aliens.length === 0) {
            this.alienWave++;
            document.getElementById('alienWave').textContent = this.alienWave;
            document.getElementById('alienMessage').textContent = `Wave ${this.alienWave} incoming!`;
            document.getElementById('alienMessage').className = 'game-message success';
            this.createAlienWave();
        }
    }

    checkAlienCollisions() {
        // Bullet-alien collisions
        this.bullets.forEach((bullet, bulletIndex) => {
            if (bullet.fromPlayer) {
                this.aliens.forEach((alien, alienIndex) => {
                    if (this.isColliding(bullet, alien)) {
                        alien.health--;
                        if (alien.health <= 0) {
                            this.alienScore += alien.points;
                            document.getElementById('alienScore').textContent = this.alienScore;
                            this.createExplosion(alien.x + alien.width/2, alien.y + alien.height/2);
                            this.aliens.splice(alienIndex, 1);
                        }
                        this.bullets.splice(bulletIndex, 1);
                    }
                });
            }
        });
        
        // Bullet-player collisions
        this.bullets.forEach((bullet, bulletIndex) => {
            if (!bullet.fromPlayer && this.isColliding(bullet, this.playerShip)) {
                this.alienLives--;
                document.getElementById('alienLives').textContent = this.alienLives;
                this.createExplosion(this.playerShip.x, this.playerShip.y);
                this.bullets.splice(bulletIndex, 1);
                
                if (this.alienLives <= 0) {
                    this.endAlienInvasion();
                }
            }
        });
        
        // Alien-player collisions
        this.aliens.forEach(alien => {
            if (this.isColliding(alien, this.playerShip)) {
                this.endAlienInvasion();
            }
        });
    }

    isColliding(obj1, obj2) {
        return obj1.x < obj2.x + obj2.width &&
               obj1.x + obj1.width > obj2.x &&
               obj1.y < obj2.y + obj2.height &&
               obj1.y + obj1.height > obj2.y;
    }

    createExplosion(x, y) {
        for (let i = 0; i < 15; i++) {
            this.particles.push({
                x: x,
                y: y,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8,
                life: 30,
                color: `hsl(${Math.random() * 60}, 100%, 50%)`
            });
        }
    }

    drawAlienInvasion() {
        const ctx = this.alienCtx;
        const canvas = this.alienCanvas;
        
        // Clear canvas
        ctx.fillStyle = '#000033';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw stars
        ctx.fillStyle = '#ffffff';
        this.stars.forEach(star => {
            ctx.globalAlpha = star.size / 2;
            ctx.fillRect(star.x, star.y, star.size, star.size);
        });
        ctx.globalAlpha = 1;
        
        // Draw player ship
        ctx.fillStyle = '#00ff00';
        ctx.beginPath();
        ctx.moveTo(this.playerShip.x, this.playerShip.y - 15);
        ctx.lineTo(this.playerShip.x - 15, this.playerShip.y + 15);
        ctx.lineTo(this.playerShip.x + 15, this.playerShip.y + 15);
        ctx.closePath();
        ctx.fill();
        
        // Draw aliens
        this.aliens.forEach(alien => {
            ctx.fillStyle = alien.type === 'elite' ? '#ff00ff' : '#ff0000';
            ctx.fillRect(alien.x, alien.y, alien.width, alien.height);
            
            // Draw alien details
            ctx.fillStyle = '#000000';
            ctx.fillRect(alien.x + 5, alien.y + 5, 5, 5);
            ctx.fillRect(alien.x + alien.width - 10, alien.y + 5, 5, 5);
        });
        
        // Draw bullets
        ctx.fillStyle = '#ffff00';
        this.bullets.forEach(bullet => {
            ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
        });
        
        // Draw particles
        this.particles.forEach(particle => {
            ctx.fillStyle = particle.color;
            ctx.globalAlpha = particle.life / 30;
            ctx.fillRect(particle.x - 2, particle.y - 2, 4, 4);
        });
        ctx.globalAlpha = 1;
        
        // Draw game over
        if (this.alienGameOver) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 24px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);
            ctx.font = '16px Arial';
            ctx.fillText(`Final Score: ${this.alienScore}`, canvas.width / 2, canvas.height / 2 + 30);
        }
    }

    alienGameLoop() {
        this.updateAlienInvasion();
        this.drawAlienInvasion();
        
        if (!this.alienPaused) {
            requestAnimationFrame(() => this.alienGameLoop());
        }
    }

    endAlienInvasion() {
        this.alienGameOver = true;
        const message = document.getElementById('alienMessage');
        message.textContent = `Game Over! Final Score: ${this.alienScore}`;
        message.className = 'game-message error';
        
        // Update high score
        this.updateGameStats('alienInvasion', this.alienScore);
    }

    toggleAlienPause() {
        this.alienPaused = !this.alienPaused;
        const message = document.getElementById('alienMessage');
        
        if (this.alienPaused) {
            message.textContent = 'Game Paused';
            message.className = 'game-message';
        } else {
            message.textContent = 'Game Resumed';
            message.className = 'game-message';
            this.alienGameLoop();
        }
    }

    // Own a Kingdom Game
    initOwnAKingdom(container) {
        container.innerHTML = `
            <div class="ownakingdom-game">
                <div class="game-message" id="kingdomMessage"></div>
                <div class="game-stats">
                    <span>Gold: <strong id="kingdomGold">100</strong></span> | 
                    <span>Population: <strong id="kingdomPopulation">10</strong></span> | 
                    <span>Day: <strong id="kingdomDay">1</strong></span>
                </div>
                <div class="kingdom-container">
                    <div class="kingdom-grid" id="kingdomGrid">
                        <!-- Kingdom grid will be generated here -->
                    </div>
                    <div class="kingdom-controls">
                        <div class="building-buttons">
                            <button class="kingdom-btn" onclick="gameManager.buildHouse()">🏠 House (50g)</button>
                            <button class="kingdom-btn" onclick="gameManager.buildFarm()">🌾 Farm (30g)</button>
                            <button class="kingdom-btn" onclick="gameManager.buildMine()">⛏️ Mine (100g)</button>
                            <button class="kingdom-btn" onclick="gameManager.buildCastle()">🏰 Castle (200g)</button>
                        </div>
                        <div class="kingdom-actions">
                            <button class="kingdom-btn primary" onclick="gameManager.nextDay()">⏭️ Next Day</button>
                            <button class="kingdom-btn secondary" onclick="gameManager.collectTaxes()">💰 Collect Taxes</button>
                        </div>
                    </div>
                    <div class="kingdom-info">
                        <div class="info-panel">
                            <h4>Kingdom Info</h4>
                            <p>Houses: <span id="houseCount">0</span></p>
                            <p>Farms: <span id="farmCount">0</span></p>
                            <p>Mines: <span id="mineCount">0</span></p>
                            <p>Castles: <span id="castleCount">0</span></p>
                            <p>Happiness: <span id="happinessLevel">😊 Happy</span></p>
                        </div>
                    </div>
                </div>
                <div class="game-controls">
                    <button class="submit-btn" onclick="gameManager.resetKingdom()">New Kingdom</button>
                </div>
            </div>
        `;
        
        this.resetKingdom();
        this.loadKingdomStats();
    }

    resetKingdom() {
        this.kingdomGold = 100;
        this.kingdomPopulation = 10;
        this.kingdomDay = 1;
        this.kingdomGrid = [];
        this.kingdomStats = {
            houses: 0,
            farms: 0,
            mines: 0,
            castles: 0,
            happiness: 50
        };
        
        // Initialize 10x10 grid
        for (let i = 0; i < 10; i++) {
            this.kingdomGrid[i] = [];
            for (let j = 0; j < 10; j++) {
                this.kingdomGrid[i][j] = {
                    type: 'empty',
                    level: 0
                };
            }
        }
        
        // Place initial castle in center
        const center = Math.floor(10 / 2);
        this.kingdomGrid[center][center] = { type: 'castle', level: 1 };
        this.kingdomStats.castles = 1;
        
        this.updateKingdomUI();
        this.renderKingdomGrid();
    }

    loadKingdomStats() {
        if (!this.currentUser) return;
        // Stats tracking would be implemented here
    }

    updateKingdomUI() {
        document.getElementById('kingdomGold').textContent = this.kingdomGold;
        document.getElementById('kingdomPopulation').textContent = this.kingdomPopulation;
        document.getElementById('kingdomDay').textContent = this.kingdomDay;
        document.getElementById('houseCount').textContent = this.kingdomStats.houses;
        document.getElementById('farmCount').textContent = this.kingdomStats.farms;
        document.getElementById('mineCount').textContent = this.kingdomStats.mines;
        document.getElementById('castleCount').textContent = this.kingdomStats.castles;
        
        // Update happiness
        let happinessEmoji = '😊';
        let happinessText = 'Happy';
        if (this.kingdomStats.happiness < 20) {
            happinessEmoji = '😢';
            happinessText = 'Sad';
        } else if (this.kingdomStats.happiness < 40) {
            happinessEmoji = '😐';
            happinessText = 'Neutral';
        } else if (this.kingdomStats.happiness < 60) {
            happinessEmoji = '😊';
            happinessText = 'Happy';
        } else {
            happinessEmoji = '🤗';
            happinessText = 'Very Happy';
        }
        
        const happinessElement = document.getElementById('happinessLevel');
        happinessElement.textContent = `${happinessEmoji} ${happinessText}`;
    }

    renderKingdomGrid() {
        const gridElement = document.getElementById('kingdomGrid');
        gridElement.innerHTML = '';
        
        for (let i = 0; i < 10; i++) {
            for (let j = 0; j < 10; j++) {
                const cell = document.createElement('div');
                cell.className = 'kingdom-cell';
                cell.dataset.x = i;
                cell.dataset.y = j;
                
                const building = this.kingdomGrid[i][j];
                if (building.type !== 'empty') {
                    cell.textContent = this.getBuildingEmoji(building.type);
                    cell.classList.add(building.type);
                }
                
                cell.addEventListener('click', () => this.handleCellClick(i, j));
                gridElement.appendChild(cell);
            }
        }
    }

    getBuildingEmoji(type) {
        const emojis = {
            house: '🏠',
            farm: '🌾',
            mine: '⛏️',
            castle: '🏰'
        };
        return emojis[type] || '';
    }

    handleCellClick(x, y) {
        const building = this.kingdomGrid[x][y];
        if (building.type !== 'empty') {
            this.showKingdomMessage(`This cell has a ${building.type}!`, 'error');
            return;
        }
        
        if (this.placingBuilding) {
            this.placeBuilding(x, y);
        } else {
            this.showKingdomMessage('Select a building type first!', 'error');
        }
    }

    buildHouse() {
        if (this.kingdomGold < 50) {
            this.showKingdomMessage('Not enough gold! Need 50 gold.', 'error');
            return;
        }
        
        this.showKingdomMessage('Click on an empty cell to build a house!', 'success');
        this.placingBuilding = 'house';
    }

    buildFarm() {
        if (this.kingdomGold < 30) {
            this.showKingdomMessage('Not enough gold! Need 30 gold.', 'error');
            return;
        }
        
        this.showKingdomMessage('Click on an empty cell to build a farm!', 'success');
        this.placingBuilding = 'farm';
    }

    buildMine() {
        if (this.kingdomGold < 100) {
            this.showKingdomMessage('Not enough gold! Need 100 gold.', 'error');
            return;
        }
        
        this.showKingdomMessage('Click on an empty cell to build a mine!', 'success');
        this.placingBuilding = 'mine';
    }

    buildCastle() {
        if (this.kingdomGold < 200) {
            this.showKingdomMessage('Not enough gold! Need 200 gold.', 'error');
            return;
        }
        
        this.showKingdomMessage('Click on an empty cell to build a castle!', 'success');
        this.placingBuilding = 'castle';
    }

    placeBuilding(x, y) {
        if (!this.placingBuilding) return;
        
        const costs = {
            house: 50,
            farm: 30,
            mine: 100,
            castle: 200
        };
        
        const cost = costs[this.placingBuilding];
        if (this.kingdomGold < cost) {
            this.showKingdomMessage('Not enough gold!', 'error');
            return;
        }
        
        this.kingdomGrid[x][y] = { type: this.placingBuilding, level: 1 };
        this.kingdomGold -= cost;
        this.kingdomStats[this.placingBuilding + 's']++;
        
        // Building effects
        if (this.placingBuilding === 'house') {
            this.kingdomPopulation += 5;
            this.kingdomStats.happiness += 5;
        } else if (this.placingBuilding === 'farm') {
            this.kingdomStats.happiness += 3;
        } else if (this.placingBuilding === 'mine') {
            this.kingdomStats.happiness -= 5;
        } else if (this.placingBuilding === 'castle') {
            this.kingdomStats.happiness += 10;
        }
        
        this.placingBuilding = null;
        this.updateKingdomUI();
        this.renderKingdomGrid();
        
        this.showKingdomMessage(`${this.placingBuilding} built successfully!`, 'success');
    }

    nextDay() {
        this.kingdomDay++;
        
        // Daily income from buildings
        const dailyIncome = (this.kingdomStats.houses * 5) + (this.kingdomStats.farms * 3) + (this.kingdomStats.mines * 10) + (this.kingdomStats.castles * 20);
        this.kingdomGold += dailyIncome;
        
        // Population growth
        if (this.kingdomStats.happiness > 50) {
            this.kingdomPopulation += Math.floor(this.kingdomStats.houses * 0.5);
        }
        
        // Happiness changes
        this.kingdomStats.happiness += Math.random() * 10 - 5;
        this.kingdomStats.happiness = Math.max(0, Math.min(100, this.kingdomStats.happiness));
        
        this.updateKingdomUI();
        this.showKingdomMessage(`Day ${this.kingdomDay}: Earned ${dailyIncome} gold!`, 'success');
        
        // Check win condition
        if (this.kingdomPopulation >= 100) {
            this.showKingdomMessage('🎉 Victory! Your kingdom is thriving!', 'success');
        }
    }

    collectTaxes() {
        const taxAmount = this.kingdomPopulation * 2;
        this.kingdomGold += taxAmount;
        this.kingdomStats.happiness -= 10;
        
        this.updateKingdomUI();
        this.showKingdomMessage(`Collected ${taxAmount} gold in taxes!`, 'success');
    }

    showKingdomMessage(text, type) {
        const message = document.getElementById('kingdomMessage');
        message.textContent = text;
        message.className = `game-message ${type}`;
        
        setTimeout(() => {
            message.textContent = '';
            message.className = 'game-message';
        }, 3000);
    }

    // 2D Minecraft Game
    init2DMinecraft(container) {
        container.innerHTML = `
            <div class="minecraft-game">
                <div class="game-message" id="minecraftMessage"></div>
                <div class="game-stats">
                    <span>Blocks: <strong id="blockCount">0</strong></span> | 
                    <span>Score: <strong id="minecraftScore">0</strong></span> | 
                    <span>Time: <strong id="minecraftTime">0:00</strong></span>
                </div>
                <div class="minecraft-container">
                    <canvas id="minecraftCanvas" class="minecraft-canvas" width="600" height="400"></canvas>
                    <div class="minecraft-controls">
                        <div class="block-selector">
                            <h4>Select Block:</h4>
                            <div class="block-buttons">
                                <button class="block-btn active" data-block="grass">🌱 Grass</button>
                                <button class="block-btn" data-block="dirt">🟫 Dirt</button>
                                <button class="block-btn" data-block="stone">🪨 Stone</button>
                                <button class="block-btn" data-block="wood">🪵 Wood</button>
                                <button class="block-btn" data-block="leaves">🍃 Leaves</button>
                                <button class="block-btn" data-block="water">💧 Water</button>
                                <button class="block-btn" data-block="sand">🏖️ Sand</button>
                                <button class="block-btn" data-block="coal">⚫ Coal</button>
                            </div>
                        </div>
                        <div class="minecraft-actions">
                            <button class="minecraft-btn primary" onclick="gameManager.toggleMinecraftMode()">🔨 Build Mode</button>
                            <button class="minecraft-btn secondary" onclick="gameManager.clearMinecraftWorld()">🗑️ Clear World</button>
                        </div>
                        <div class="minecraft-info">
                            <p>Left Click: Place Block | Right Click: Remove Block</p>
                            <p>Build your world! Score points for creative building!</p>
                        </div>
                    </div>
                </div>
                <div class="game-controls">
                    <button class="submit-btn" onclick="gameManager.resetMinecraft()">New World</button>
                    <button class="submit-btn secondary" onclick="gameManager.toggleMinecraftPause()">Pause/Resume</button>
                </div>
            </div>
        `;
        
        this.minecraftPaused = false;
        this.resetMinecraft();
        this.loadMinecraftStats();
    }

    resetMinecraft() {
        const canvas = document.getElementById('minecraftCanvas');
        const ctx = canvas.getContext('2d');
        
        this.minecraftCtx = ctx;
        this.minecraftCanvas = canvas;
        this.minecraftScore = 0;
        this.minecraftTime = 0;
        this.buildMode = true;
        
        // Grid settings
        this.gridSize = 20;
        this.gridWidth = Math.floor(canvas.width / this.gridSize);
        this.gridHeight = Math.floor(canvas.height / this.gridSize);
        
        // Initialize world grid
        this.minecraftGrid = [];
        for (let y = 0; y < this.gridHeight; y++) {
            this.minecraftGrid[y] = [];
            for (let x = 0; x < this.gridWidth; x++) {
                this.minecraftGrid[y][x] = null;
            }
        }
        
        // Generate terrain
        this.generateTerrain();
        
        // Selected block
        this.selectedBlock = 'grass';
        
        // Setup controls
        this.setupMinecraftControls();
        
        // Start timer
        this.startMinecraftTimer();
        
        // Update UI
        this.updateMinecraftUI();
        this.renderMinecraft();
    }

    loadMinecraftStats() {
        if (!this.currentUser) return;
        // Stats tracking would be implemented here
    }

    generateTerrain() {
        // Generate simple terrain
        for (let x = 0; x < this.gridWidth; x++) {
            // Ground level
            const groundHeight = Math.floor(this.gridHeight * 0.7);
            for (let y = groundHeight; y < this.gridHeight; y++) {
                if (y === groundHeight) {
                    this.minecraftGrid[y][x] = 'grass';
                } else if (y < groundHeight + 3) {
                    this.minecraftGrid[y][x] = 'dirt';
                } else {
                    this.minecraftGrid[y][x] = 'stone';
                }
            }
            
            // Random trees
            if (Math.random() < 0.1 && groundHeight > 2) {
                const treeHeight = Math.floor(Math.random() * 3) + 3;
                for (let h = 0; h < treeHeight; h++) {
                    if (groundHeight - h - 1 >= 0) {
                        this.minecraftGrid[groundHeight - h - 1][x] = 'wood';
                    }
                }
                // Leaves
                for (let lx = -1; lx <= 1; lx++) {
                    for (let ly = -1; ly <= 1; ly++) {
                        const leafX = x + lx;
                        const leafY = groundHeight - treeHeight + ly;
                        if (leafX >= 0 && leafX < this.gridWidth && leafY >= 0 && leafY < this.gridHeight) {
                            if (Math.random() < 0.7) {
                                this.minecraftGrid[leafY][leafX] = 'leaves';
                            }
                        }
                    }
                }
            }
        }
    }

    setupMinecraftControls() {
        if (this.handleMinecraftMouseDown) {
            this.minecraftCanvas.removeEventListener('mousedown', this.handleMinecraftMouseDown);
            this.minecraftCanvas.removeEventListener('contextmenu', this.handleMinecraftRightClick);
        }
        
        this.handleMinecraftMouseDown = (e) => {
            const rect = this.minecraftCanvas.getBoundingClientRect();
            const x = Math.floor((e.clientX - rect.left) / this.gridSize);
            const y = Math.floor((e.clientY - rect.top) / this.gridSize);
            
            if (e.button === 0) { // Left click - place block
                this.placeMinecraftBlock(x, y);
            }
        };
        
        this.handleMinecraftRightClick = (e) => {
            e.preventDefault();
            const rect = this.minecraftCanvas.getBoundingClientRect();
            const x = Math.floor((e.clientX - rect.left) / this.gridSize);
            const y = Math.floor((e.clientY - rect.top) / this.gridSize);
            
            this.removeMinecraftBlock(x, y);
        };
        
        this.minecraftCanvas.addEventListener('mousedown', this.handleMinecraftMouseDown);
        this.minecraftCanvas.addEventListener('contextmenu', this.handleMinecraftRightClick);
        
        // Block selector
        document.querySelectorAll('.block-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.block-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.selectedBlock = btn.dataset.block;
            });
        });
    }

    placeMinecraftBlock(x, y) {
        if (x < 0 || x >= this.gridWidth || y < 0 || y >= this.gridHeight) return;
        if (!this.buildMode) return;
        
        if (this.minecraftGrid[y][x] !== this.selectedBlock) {
            this.minecraftGrid[y][x] = this.selectedBlock;
            this.minecraftScore += 10;
            this.updateMinecraftUI();
            this.renderMinecraft();
        }
    }

    removeMinecraftBlock(x, y) {
        if (x < 0 || x >= this.gridWidth || y < 0 || y >= this.gridHeight) return;
        if (!this.buildMode) return;
        
        if (this.minecraftGrid[y][x] !== null) {
            this.minecraftGrid[y][x] = null;
            this.minecraftScore = Math.max(0, this.minecraftScore - 5);
            this.updateMinecraftUI();
            this.renderMinecraft();
        }
    }

    toggleMinecraftMode() {
        this.buildMode = !this.buildMode;
        const btn = event.target;
        btn.textContent = this.buildMode ? '🔨 Build Mode' : '👁️ View Mode';
        this.showMinecraftMessage(this.buildMode ? 'Build Mode Activated' : 'View Mode Activated', 'success');
    }

    clearMinecraftWorld() {
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                this.minecraftGrid[y][x] = null;
            }
        }
        this.minecraftScore = 0;
        this.updateMinecraftUI();
        this.renderMinecraft();
        this.showMinecraftMessage('World cleared!', 'success');
    }

    renderMinecraft() {
        const ctx = this.minecraftCtx;
        const canvas = this.minecraftCanvas;
        
        // Clear canvas - sky
        ctx.fillStyle = '#87CEEB';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw grid
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                const block = this.minecraftGrid[y][x];
                
                if (block) {
                    const colors = {
                        grass: '#7CFC00',
                        dirt: '#8B4513',
                        stone: '#808080',
                        wood: '#8B4513',
                        leaves: '#228B22',
                        water: '#4682B4',
                        sand: '#F4A460',
                        coal: '#2F4F4F'
                    };
                    
                    ctx.fillStyle = colors[block] || '#FFFFFF';
                    ctx.fillRect(x * this.gridSize, y * this.gridSize, this.gridSize, this.gridSize);
                    
                    // Add texture/details
                    if (block === 'grass') {
                        ctx.fillStyle = '#90EE90';
                        ctx.fillRect(x * this.gridSize + 2, y * this.gridSize + 2, this.gridSize - 4, 2);
                    } else if (block === 'stone') {
                        ctx.fillStyle = '#696969';
                        ctx.fillRect(x * this.gridSize + 4, y * this.gridSize + 4, 4, 4);
                    } else if (block === 'water') {
                        ctx.fillStyle = '#5F9EA0';
                        ctx.fillRect(x * this.gridSize + 2, y * this.gridSize + 2, this.gridSize - 4, this.gridSize - 4);
                    }
                }
            }
        }
        
        // Draw grid lines (subtle)
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.lineWidth = 0.5;
        for (let x = 0; x <= this.gridWidth; x++) {
            ctx.beginPath();
            ctx.moveTo(x * this.gridSize, 0);
            ctx.lineTo(x * this.gridSize, canvas.height);
            ctx.stroke();
        }
        for (let y = 0; y <= this.gridHeight; y++) {
            ctx.beginPath();
            ctx.moveTo(0, y * this.gridSize);
            ctx.lineTo(canvas.width, y * this.gridSize);
            ctx.stroke();
        }
    }

    startMinecraftTimer() {
        if (this.minecraftTimerInterval) {
            clearInterval(this.minecraftTimerInterval);
        }
        
        this.minecraftTimerInterval = setInterval(() => {
            if (!this.minecraftPaused) {
                this.minecraftTime++;
                const minutes = Math.floor(this.minecraftTime / 60);
                const seconds = this.minecraftTime % 60;
                document.getElementById('minecraftTime').textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
            }
        }, 1000);
    }

    updateMinecraftUI() {
        let blockCount = 0;
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                if (this.minecraftGrid[y][x]) blockCount++;
            }
        }
        
        document.getElementById('blockCount').textContent = blockCount;
        document.getElementById('minecraftScore').textContent = this.minecraftScore;
    }

    toggleMinecraftPause() {
        this.minecraftPaused = !this.minecraftPaused;
        this.showMinecraftMessage(this.minecraftPaused ? 'Game Paused' : 'Game Resumed', 'success');
    }

    showMinecraftMessage(text, type) {
        const message = document.getElementById('minecraftMessage');
        message.textContent = text;
        message.className = `game-message ${type}`;
        
        setTimeout(() => {
            message.textContent = '';
            message.className = 'game-message';
        }, 3000);
    }

    // Flappy Bird Game
    initFlappyBird(container) {
        container.innerHTML = `
            <div class="flappybird-game">
                <div class="game-message" id="flappyMessage"></div>
                <div class="game-stats">
                    <span>Score: <strong id="flappyScore">0</strong></span> | 
                    <span>High Score: <strong id="flappyHighScore">0</strong></span> | 
                    <span>Flaps: <strong id="flappyFlaps">0</strong></span>
                </div>
                <div class="flappy-container">
                    <canvas id="flappyCanvas" class="flappy-canvas" width="400" height="600"></canvas>
                    <div class="flappy-controls">
                        <div class="flappy-info">
                            <h4>How to Play:</h4>
                            <p>Click or press Space to flap your wings!</p>
                            <p>Avoid the pipes and see how far you can go!</p>
                            <p>Each pipe passed = 1 point</p>
                        </div>
                    </div>
                </div>
                <div class="game-controls">
                    <button class="submit-btn" onclick="gameManager.resetFlappyBird()">New Game</button>
                    <button class="submit-btn secondary" onclick="gameManager.toggleFlappyPause()">Pause/Resume</button>
                </div>
            </div>
        `;
        
        this.flappyPaused = false;
        this.resetFlappyBird();
        this.loadFlappyBirdStats();
    }

    resetFlappyBird() {
        const canvas = document.getElementById('flappyCanvas');
        const ctx = canvas.getContext('2d');
        
        this.flappyCtx = ctx;
        this.flappyCanvas = canvas;
        this.flappyGameOver = false;
        this.flappyScore = 0;
        this.flappyFlaps = 0;
        
        // Bird properties
        this.bird = {
            x: 100,
            y: canvas.height / 2,
            width: 34,
            height: 24,
            velocity: 0,
            gravity: 0.15, // MUCH slower gravity
            jumpPower: -4 // Negative to move UP (against gravity)
        };
        
        // Pipes
        this.pipes = [];
        this.pipeWidth = 60;
        this.pipeGap = 150;
        this.pipeSpeed = 1.5; // Much slower pipes
        this.pipeSpawnTimer = 0;
        this.pipeSpawnInterval = 120; // Slower spawning
        
        // Background elements
        this.clouds = [];
        for (let i = 0; i < 5; i++) {
            this.clouds.push({
                x: Math.random() * canvas.width,
                y: Math.random() * 200,
                width: 60 + Math.random() * 40,
                speed: 0.2 + Math.random() * 0.3 // Much slower clouds
            });
        }
        
        // Setup controls
        this.setupFlappyControls();
        
        // Update UI
        document.getElementById('flappyScore').textContent = '0';
        document.getElementById('flappyFlaps').textContent = '0';
        document.getElementById('flappyMessage').textContent = 'Click to start flying!';
        document.getElementById('flappyMessage').className = 'game-message success';
        
        // Start game loop
        this.flappyGameLoop();
    }

    loadFlappyBirdStats() {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        const highScore = accounts[this.currentUser]?.gameStats?.flappyBird?.highScore || 0;
        document.getElementById('flappyHighScore').textContent = highScore;
    }

    setupFlappyControls() {
        if (this.handleFlappyMouseDown) {
            this.flappyCanvas.removeEventListener('mousedown', this.handleFlappyMouseDown);
            this.flappyCanvas.removeEventListener('keydown', this.handleFlappyKeyDown);
        }
        
        this.handleFlappyMouseDown = (e) => {
            if (!this.flappyGameOver && !this.flappyPaused) {
                this.flapBird();
            }
        };
        
        this.handleFlappyKeyDown = (e) => {
            if ((e.key === ' ' || e.key === 'Space') && !this.flappyGameOver && !this.flappyPaused) {
                e.preventDefault();
                this.flapBird();
            }
        };
        
        this.flappyCanvas.addEventListener('mousedown', this.handleFlappyMouseDown);
        document.addEventListener('keydown', this.handleFlappyKeyDown);
    }

    flapBird() {
        if (this.flappyFlaps === 0) {
            // First flap - start the game
            this.flappyGameOver = false;
            document.getElementById('flappyMessage').textContent = '';
            document.getElementById('flappyMessage').className = 'game-message';
        }
        
        // Apply jump velocity (don't reset position)
        this.bird.velocity = this.bird.jumpPower;
        this.flappyFlaps++;
        document.getElementById('flappyFlaps').textContent = this.flappyFlaps;
    }

    updateFlappyBird() {
        if (this.flappyGameOver || this.flappyPaused) return;
        
        // Only apply physics after game has started
        if (this.flappyFlaps > 0) {
            // Update bird physics
            this.bird.velocity += this.bird.gravity;
            this.bird.y += this.bird.velocity;
        }
        
        // Check boundaries
        if (this.bird.y < 0) {
            this.bird.y = 0;
            this.bird.velocity = 2; // Bounce down instead of getting stuck
        }
        
        if (this.bird.y + this.bird.height > this.flappyCanvas.height) {
            this.endFlappyBirdGame();
            return;
        }
        
        // Update pipes
        this.updatePipes();
        
        // Update clouds
        this.clouds.forEach(cloud => {
            cloud.x -= cloud.speed;
            if (cloud.x + cloud.width < 0) {
                cloud.x = this.flappyCanvas.width;
                cloud.y = Math.random() * 200;
            }
        });
        
        // Check collisions
        this.checkFlappyCollisions();
        
        // Spawn new pipes
        this.spawnPipes();
    }

    updatePipes() {
        this.pipes = this.pipes.filter(pipe => {
            pipe.x -= this.pipeSpeed;
            
            // Check if bird passed the pipe
            if (!pipe.passed && pipe.x + this.pipeWidth < this.bird.x) {
                pipe.passed = true;
                this.flappyScore++;
                document.getElementById('flappyScore').textContent = this.flappyScore;
                this.showFlappyMessage('Great job! +1 point!', 'success');
            }
            
            return pipe.x + this.pipeWidth > -50;
        });
    }

    spawnPipes() {
        this.pipeSpawnTimer++;
        
        if (this.pipeSpawnTimer >= this.pipeSpawnInterval) {
            const gapY = 100 + Math.random() * 200;
            const pipeHeight = this.flappyCanvas.height - gapY;
            
            // Top pipe
            this.pipes.push({
                x: this.flappyCanvas.width,
                y: 0,
                width: this.pipeWidth,
                height: pipeHeight,
                passed: false,
                isTop: true
            });
            
            // Bottom pipe
            this.pipes.push({
                x: this.flappyCanvas.width,
                y: pipeHeight + this.pipeGap,
                width: this.pipeWidth,
                height: this.flappyCanvas.height - pipeHeight - this.pipeGap,
                passed: false,
                isTop: false
            });
            
            this.pipeSpawnTimer = 0;
            
            // Increase difficulty
            if (this.flappyScore > 0 && this.flappyScore % 10 === 0) { // Slower difficulty increase
                this.pipeSpeed = Math.min(3, 1.5 + this.flappyScore * 0.05); // Much slower speed increase
                this.pipeGap = Math.max(130, 150 - this.flappyScore * 1); // Slower gap reduction
            }
        }
    }

    checkFlappyCollisions() {
        for (const pipe of this.pipes) {
            if (this.bird.x < pipe.x + pipe.width &&
                this.bird.x + this.bird.width > pipe.x &&
                this.bird.y < pipe.y + pipe.height &&
                this.bird.y + this.bird.height > pipe.y) {
                this.endFlappyBirdGame();
                return;
            }
        }
    }

    endFlappyBirdGame() {
        this.flappyGameOver = true;
        const message = document.getElementById('flappyMessage');
        message.textContent = `Game Over! Score: ${this.flappyScore}`;
        message.className = 'game-message error';
        
        // Update high score
        this.updateGameStats('flappyBird', this.flappyScore);
        this.loadFlappyBirdStats();
    }

    drawFlappyBird() {
        const ctx = this.flappyCtx;
        const canvas = this.flappyCanvas;
        
        // Sky gradient
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(1, '#98D8E8');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw clouds
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        this.clouds.forEach(cloud => {
            ctx.beginPath();
            ctx.arc(cloud.x + cloud.width/2, cloud.y + cloud.height/2, cloud.width/2, 0, Math.PI * 2);
            ctx.fill();
        });
        
        // Draw pipes
        ctx.fillStyle = '#228B22';
        this.pipes.forEach(pipe => {
            // Pipe body
            ctx.fillRect(pipe.x, pipe.y, pipe.width, pipe.height);
            
            // Pipe cap
            ctx.fillStyle = pipe.isTop ? '#2E7D32' : '#228B22';
            if (pipe.isTop) {
                ctx.fillRect(pipe.x - 5, pipe.y + pipe.height - 20, pipe.width + 10, 20);
            } else {
                ctx.fillRect(pipe.x - 5, pipe.y, pipe.width + 10, 20);
            }
            
            ctx.fillStyle = '#228B22';
        });
        
        // Draw bird
        ctx.save();
        ctx.translate(this.bird.x + this.bird.width/2, this.bird.y + this.bird.height/2);
        
        // Bird body
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.ellipse(0, 0, this.bird.width/2, this.bird.height/2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Bird eye
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(8, -2, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Bird beak
        ctx.fillStyle = '#FF6347';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(25, 2);
        ctx.lineTo(15, 4);
        ctx.closePath();
        ctx.fill();
        
        // Bird wing
        ctx.fillStyle = '#FFA500';
        ctx.beginPath();
        ctx.ellipse(-10, 0, 8, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
        
        // Draw game over overlay
        if (this.flappyGameOver) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 32px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);
            ctx.font = '20px Arial';
            ctx.fillText(`Score: ${this.flappyScore}`, canvas.width / 2, canvas.height / 2 + 40);
        }
        
        // Debug: Draw a test rectangle to verify canvas is working
        if (!this.flappyGameOver && this.flappyFlaps === 0) {
            ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
            ctx.fillRect(10, 10, 50, 50);
            ctx.fillStyle = '#000';
            ctx.font = '16px Arial';
            ctx.textAlign = 'left';
            ctx.fillText('Click to start flying!', 70, 40);
            ctx.fillText('Bird waiting...', 70, 60);
        }
    }

    flappyGameLoop() {
        this.updateFlappyBird();
        this.drawFlappyBird();
        
        if (!this.flappyPaused) {
            requestAnimationFrame(() => this.flappyGameLoop());
        }
    }

    toggleFlappyPause() {
        this.flappyPaused = !this.flappyPaused;
        const message = document.getElementById('flappyMessage');
        
        if (this.flappyPaused) {
            message.textContent = 'Game Paused';
            message.className = 'game-message';
        } else {
            message.textContent = 'Game Resumed';
            message.className = 'game-message';
            this.flappyGameLoop();
        }
    }

    showFlappyMessage(text, type) {
        const message = document.getElementById('flappyMessage');
        message.textContent = text;
        message.className = `game-message ${type}`;
        
        setTimeout(() => {
            message.textContent = '';
            message.className = 'game-message';
        }, 2000);
    }

    // Pac-Man Game
    initPacMan(container) {
        container.innerHTML = `
            <div class="pacman-game">
                <div class="game-message" id="pacmanMessage"></div>
                <div class="game-stats">
                    <span>Score: <strong id="pacmanScore">0</strong></span> | 
                    <span>Lives: <strong id="pacmanLives">3</strong></span> | 
                    <span>Level: <strong id="pacmanLevel">1</strong></span>
                </div>
                <div class="pacman-container">
                    <canvas id="pacmanCanvas" class="pacman-canvas" width="600" height="600"></canvas>
                    <div class="pacman-controls">
                        <div class="pacman-info">
                            <h4>How to Play:</h4>
                            <p>Use Arrow Keys to move Pac-Man!</p>
                            <p>Collect all dots to advance levels</p>
                            <p>Avoid the ghosts or lose a life!</p>
                            <p>Power pellets let you eat ghosts!</p>
                        </div>
                    </div>
                </div>
                <div class="game-controls">
                    <button class="submit-btn" onclick="gameManager.resetPacMan()">New Game</button>
                    <button class="submit-btn secondary" onclick="gameManager.togglePacManPause()">Pause/Resume</button>
                </div>
            </div>
        `;
        
        this.pacmanPaused = false;
        this.resetPacMan();
        this.loadPacManStats();
    }

    resetPacMan() {
        const canvas = document.getElementById('pacmanCanvas');
        const ctx = canvas.getContext('2d');
        
        this.pacmanCtx = ctx;
        this.pacmanCanvas = canvas;
        this.pacmanGameOver = false;
        this.pacmanScore = 0;
        this.pacmanLives = 3;
        this.pacmanLevel = 1;
        
        // Game settings
        this.cellSize = 30;
        this.gridWidth = 20;
        this.gridHeight = 20;
        
        // Create maze
        this.createMaze();
        
        // Pac-Man
        this.pacman = {
            x: 9,
            y: 15,
            direction: 'right',
            nextDirection: null,
            animFrame: 0,
            mouthOpen: true,
            moveTimer: 0
        };
        
        // Ghosts
        this.ghosts = [];
        this.createGhosts();
        
        // Game state
        this.dotsEaten = 0;
        this.totalDots = 0;
        this.powerMode = false;
        this.powerTimer = 0;
        
        // Setup controls
        this.setupPacManControls();
        
        // Count total dots
        this.countTotalDots();
        
        // Update UI
        document.getElementById('pacmanScore').textContent = '0';
        document.getElementById('pacmanLives').textContent = '3';
        document.getElementById('pacmanLevel').textContent = '1';
        document.getElementById('pacmanMessage').textContent = 'Use arrow keys to start!';
        document.getElementById('pacmanMessage').className = 'game-message success';
        
        // Start game loop
        this.pacmanGameLoop();
    }

    loadPacManStats() {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        const highScore = accounts[this.currentUser]?.gameStats?.pacman?.highScore || 0;
        // Stats tracking would be implemented here
    }

    createMaze() {
        // Create a simple maze layout
        this.maze = [];
        for (let y = 0; y < this.gridHeight; y++) {
            this.maze[y] = [];
            for (let x = 0; x < this.gridWidth; x++) {
                // Create walls around the border
                if (x === 0 || x === this.gridWidth - 1 || y === 0 || y === this.gridHeight - 1) {
                    this.maze[y][x] = 'wall';
                } else {
                    this.maze[y][x] = 'empty';
                }
            }
        }
        
        // Add some internal walls for maze structure
        const walls = [
            // Horizontal walls
            {x: 2, y: 2, w: 5, h: 1},
            {x: 13, y: 2, w: 5, h: 1},
            {x: 2, y: 5, w: 3, h: 1},
            {x: 15, y: 5, w: 3, h: 1},
            {x: 5, y: 8, w: 10, h: 1},
            {x: 2, y: 11, w: 3, h: 1},
            {x: 15, y: 11, w: 3, h: 1},
            {x: 2, y: 14, w: 5, h: 1},
            {x: 13, y: 14, w: 5, h: 1},
            {x: 7, y: 17, w: 6, h: 1},
            
            // Vertical walls
            {x: 2, y: 2, w: 1, h: 3},
            {x: 6, y: 2, w: 1, h: 3},
            {x: 13, y: 2, w: 1, h: 3},
            {x: 17, y: 2, w: 1, h: 3},
            {x: 8, y: 5, w: 1, h: 3},
            {x: 11, y: 5, w: 1, h: 3},
            {x: 2, y: 11, w: 1, h: 3},
            {x: 17, y: 11, w: 1, h: 3},
            {x: 6, y: 14, w: 1, h: 3},
            {x: 13, y: 14, w: 1, h: 3},
        ];
        
        walls.forEach(wall => {
            for (let y = wall.y; y < wall.y + wall.h; y++) {
                for (let x = wall.x; x < wall.x + wall.w; x++) {
                    if (x < this.gridWidth && y < this.gridHeight) {
                        this.maze[y][x] = 'wall';
                    }
                }
            }
        });
        
        // Place dots and power pellets
        for (let y = 1; y < this.gridHeight - 1; y++) {
            for (let x = 1; x < this.gridWidth - 1; x++) {
                if (this.maze[y][x] === 'empty') {
                    // Place power pellets in corners
                    if ((x === 1 && y === 1) || (x === this.gridWidth - 2 && y === 1) ||
                        (x === 1 && y === this.gridHeight - 2) || (x === this.gridWidth - 2 && y === this.gridHeight - 2)) {
                        this.maze[y][x] = 'power';
                    } else {
                        this.maze[y][x] = 'dot';
                    }
                }
            }
        }
    }

    createGhosts() {
        const ghostColors = ['#FF0000', '#00FFFF', '#FFB8FF', '#FFB852'];
        const ghostNames = ['blinky', 'pinky', 'inky', 'clyde'];
        
        for (let i = 0; i < 4; i++) {
            this.ghosts.push({
                x: 9 + i * 0.5,
                y: 9,
                color: ghostColors[i],
                name: ghostNames[i],
                direction: 'up',
                speed: 0.05,
                scared: false,
                eaten: false,
                moveTimer: 0
            });
        }
    }

    countTotalDots() {
        this.totalDots = 0;
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                if (this.maze[y][x] === 'dot' || this.maze[y][x] === 'power') {
                    this.totalDots++;
                }
            }
        }
    }

    setupPacManControls() {
        if (this.handlePacManKeyDown) {
            document.removeEventListener('keydown', this.handlePacManKeyDown);
        }
        
        this.handlePacManKeyDown = (e) => {
            if (this.pacmanGameOver || this.pacmanPaused) return;
            
            switch(e.key) {
                case 'ArrowUp':
                    e.preventDefault();
                    this.pacman.nextDirection = 'up';
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    this.pacman.nextDirection = 'down';
                    break;
                case 'ArrowLeft':
                    e.preventDefault();
                    this.pacman.nextDirection = 'left';
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    this.pacman.nextDirection = 'right';
                    break;
            }
            
            // Start game on first key press
            if (this.pacmanScore === 0 && this.dotsEaten === 0) {
                document.getElementById('pacmanMessage').textContent = '';
                document.getElementById('pacmanMessage').className = 'game-message';
            }
        };
        
        document.addEventListener('keydown', this.handlePacManKeyDown);
    }

    updatePacMan() {
        if (this.pacmanGameOver || this.pacmanPaused) return;
        
        // Update Pac-Man
        this.updatePacmanMovement();
        
        // Update ghosts
        this.updateGhosts();
        
        // Update power mode
        if (this.powerMode) {
            this.powerTimer--;
            if (this.powerTimer <= 0) {
                this.powerMode = false;
                this.ghosts.forEach(ghost => {
                    ghost.scared = false;
                    ghost.speed = 0.05;
                });
            }
        }
        
        // Check collisions
        this.checkPacManCollisions();
        
        // Check win condition
        if (this.dotsEaten >= this.totalDots) {
            this.nextPacManLevel();
        }
    }

    updatePacmanMovement() {
        // Try to change direction
        if (this.pacman.nextDirection) {
            const nextPos = this.getNextPosition(this.pacman.x, this.pacman.y, this.pacman.nextDirection);
            if (this.maze[nextPos.y][nextPos.x] !== 'wall') {
                this.pacman.direction = this.pacman.nextDirection;
                this.pacman.nextDirection = null;
            }
        }
        
        // Move Pac-Man with proper timing
        this.pacman.moveTimer++;
        if (this.pacman.moveTimer >= 8) { // Move every 8 frames
            this.pacman.moveTimer = 0;
            
            const nextPos = this.getNextPosition(this.pacman.x, this.pacman.y, this.pacman.direction);
            if (this.maze[nextPos.y][nextPos.x] !== 'wall') {
                this.pacman.x = nextPos.x;
                this.pacman.y = nextPos.y;
                
                // Collect dots
                if (this.maze[nextPos.y][nextPos.x] === 'dot') {
                    this.maze[nextPos.y][nextPos.x] = 'empty';
                    this.pacmanScore += 10;
                    this.dotsEaten++;
                    document.getElementById('pacmanScore').textContent = this.pacmanScore;
                }
                
                // Collect power pellets
                if (this.maze[nextPos.y][nextPos.x] === 'power') {
                    this.maze[nextPos.y][nextPos.x] = 'empty';
                    this.pacmanScore += 50;
                    this.dotsEaten++;
                    this.powerMode = true;
                    this.powerTimer = 300; // 5 seconds at 60fps
                    
                    // Make ghosts scared
                    this.ghosts.forEach(ghost => {
                        ghost.scared = true;
                        ghost.speed = 0.02;
                    });
                    
                    document.getElementById('pacmanScore').textContent = this.pacmanScore;
                }
            }
        }
        
        // Update animation
        this.pacman.animFrame = (this.pacman.animFrame + 1) % 10;
        this.pacman.mouthOpen = this.pacman.animFrame < 5;
    }

    updateGhosts() {
        this.ghosts.forEach(ghost => {
            if (ghost.eaten) return;
            
            // Simple AI: move randomly towards Pac-Man
            if (Math.random() < 0.1) {
                const directions = ['up', 'down', 'left', 'right'];
                const validDirs = directions.filter(dir => {
                    const nextPos = this.getNextPosition(ghost.x, ghost.y, dir);
                    return this.maze[nextPos.y][nextPos.x] !== 'wall';
                });
                
                if (validDirs.length > 0) {
                    // Prefer direction towards Pac-Man if not scared
                    if (!ghost.scared && Math.random() < 0.7) {
                        const dx = this.pacman.x - ghost.x;
                        const dy = this.pacman.y - ghost.y;
                        
                        if (Math.abs(dx) > Math.abs(dy)) {
                            ghost.direction = dx > 0 ? 'right' : 'left';
                        } else {
                            ghost.direction = dy > 0 ? 'down' : 'up';
                        }
                    } else {
                        ghost.direction = validDirs[Math.floor(Math.random() * validDirs.length)];
                    }
                }
            }
            
            // Move ghost with proper timing
            ghost.moveTimer++;
            if (ghost.moveTimer >= 15) { // Move every 15 frames
                ghost.moveTimer = 0;
                
                const nextPos = this.getNextPosition(ghost.x, ghost.y, ghost.direction);
                if (this.maze[nextPos.y][nextPos.x] !== 'wall') {
                    ghost.x = nextPos.x;
                    ghost.y = nextPos.y;
                } else {
                    // Change direction if hit wall
                    const directions = ['up', 'down', 'left', 'right'];
                    const validDirs = directions.filter(dir => {
                        const nextPos = this.getNextPosition(ghost.x, ghost.y, dir);
                        return this.maze[nextPos.y][nextPos.x] !== 'wall';
                    });
                    if (validDirs.length > 0) {
                        ghost.direction = validDirs[Math.floor(Math.random() * validDirs.length)];
                    }
                }
            }
            
            // Reset eaten ghosts
            if (ghost.eaten && this.powerTimer < 250) {
                ghost.eaten = false;
                ghost.x = 9;
                ghost.y = 9;
            }
        });
    }

    getNextPosition(x, y, direction) {
        switch(direction) {
            case 'up': return {x, y: y - 1};
            case 'down': return {x, y: y + 1};
            case 'left': return {x: x - 1, y};
            case 'right': return {x: x + 1, y};
            default: return {x, y};
        }
    }

    checkPacManCollisions() {
        this.ghosts.forEach(ghost => {
            if (!ghost.eaten && ghost.x === this.pacman.x && ghost.y === this.pacman.y) {
                if (this.powerMode) {
                    // Eat ghost
                    ghost.eaten = true;
                    this.pacmanScore += 200;
                    document.getElementById('pacmanScore').textContent = this.pacmanScore;
                } else {
                    // Lose life
                    this.pacmanLives--;
                    document.getElementById('pacmanLives').textContent = this.pacmanLives;
                    
                    if (this.pacmanLives <= 0) {
                        this.endPacManGame();
                    } else {
                        // Reset positions
                        this.pacman.x = 9;
                        this.pacman.y = 15;
                        this.pacman.direction = 'right';
                        this.ghosts.forEach((ghost, i) => {
                            ghost.x = 9 + i * 0.5;
                            ghost.y = 9;
                            ghost.scared = false;
                            ghost.eaten = false;
                        });
                        this.powerMode = false;
                        this.powerTimer = 0;
                    }
                }
            }
        });
    }

    nextPacManLevel() {
        this.pacmanLevel++;
        document.getElementById('pacmanLevel').textContent = this.pacmanLevel;
        
        // Reset maze
        this.createMaze();
        this.countTotalDots();
        
        // Reset positions
        this.pacman.x = 9;
        this.pacman.y = 15;
        this.pacman.direction = 'right';
        this.dotsEaten = 0;
        this.powerMode = false;
        this.powerTimer = 0;
        
        // Reset ghosts
        this.ghosts.forEach(ghost => {
            ghost.x = 9;
            ghost.y = 9;
            ghost.scared = false;
            ghost.eaten = false;
            ghost.speed = Math.min(0.1, 0.05 + this.pacmanLevel * 0.01);
        });
        
        document.getElementById('pacmanMessage').textContent = `Level ${this.pacmanLevel} - Go!`;
        document.getElementById('pacmanMessage').className = 'game-message success';
    }

    endPacManGame() {
        this.pacmanGameOver = true;
        const message = document.getElementById('pacmanMessage');
        message.textContent = `Game Over! Final Score: ${this.pacmanScore}`;
        message.className = 'game-message error';
        
        // Update high score
        this.updateGameStats('pacman', this.pacmanScore);
    }

    drawPacMan() {
        const ctx = this.pacmanCtx;
        const canvas = this.pacmanCanvas;
        
        // Clear canvas
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw maze
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                const cell = this.maze[y][x];
                const pixelX = x * this.cellSize;
                const pixelY = y * this.cellSize;
                
                if (cell === 'wall') {
                    ctx.fillStyle = '#0000FF';
                    ctx.fillRect(pixelX, pixelY, this.cellSize, this.cellSize);
                } else if (cell === 'dot') {
                    ctx.fillStyle = '#FFF';
                    ctx.beginPath();
                    ctx.arc(pixelX + this.cellSize/2, pixelY + this.cellSize/2, 3, 0, Math.PI * 2);
                    ctx.fill();
                } else if (cell === 'power') {
                    ctx.fillStyle = '#FFF';
                    ctx.beginPath();
                    ctx.arc(pixelX + this.cellSize/2, pixelY + this.cellSize/2, 8, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
        
        // Draw ghosts
        this.ghosts.forEach(ghost => {
            if (!ghost.eaten) {
                const pixelX = ghost.x * this.cellSize + this.cellSize/2;
                const pixelY = ghost.y * this.cellSize + this.cellSize/2;
                
                ctx.fillStyle = ghost.scared ? '#0000FF' : ghost.color;
                
                // Ghost body
                ctx.beginPath();
                ctx.arc(pixelX, pixelY - 5, 12, Math.PI, 0);
                ctx.lineTo(pixelX + 12, pixelY + 5);
                ctx.lineTo(pixelX - 12, pixelY + 5);
                ctx.closePath();
                ctx.fill();
                
                // Ghost eyes
                ctx.fillStyle = '#FFF';
                ctx.beginPath();
                ctx.arc(pixelX - 5, pixelY - 3, 2, 0, Math.PI * 2);
                ctx.arc(pixelX + 5, pixelY - 3, 2, 0, Math.PI * 2);
                ctx.fill();
                
                // Ghost legs
                ctx.fillStyle = ghost.scared ? '#0000FF' : ghost.color;
                for (let i = 0; i < 4; i++) {
                    const legX = pixelX - 6 + i * 4;
                    ctx.fillRect(legX, pixelY + 5, 2, 3);
                }
            }
        });
        
        // Draw Pac-Man
        const pacmanPixelX = this.pacman.x * this.cellSize + this.cellSize/2;
        const pacmanPixelY = this.pacman.y * this.cellSize + this.cellSize/2;
        
        ctx.fillStyle = '#FFFF00';
        ctx.beginPath();
        
        if (this.pacman.mouthOpen) {
            // Draw Pac-Man with open mouth
            let startAngle = 0.2 * Math.PI;
            let endAngle = 1.8 * Math.PI;
            
            switch(this.pacman.direction) {
                case 'right':
                    startAngle = 0.2 * Math.PI;
                    endAngle = 1.8 * Math.PI;
                    break;
                case 'left':
                    startAngle = 1.2 * Math.PI;
                    endAngle = 0.8 * Math.PI;
                    break;
                case 'up':
                    startAngle = 1.7 * Math.PI;
                    endAngle = 1.3 * Math.PI;
                    break;
                case 'down':
                    startAngle = 0.7 * Math.PI;
                    endAngle = 0.3 * Math.PI;
                    break;
            }
            
            ctx.arc(pacmanPixelX, pacmanPixelY, 12, startAngle, endAngle);
            ctx.lineTo(pacmanPixelX, pacmanPixelY);
        } else {
            // Draw closed Pac-Man
            ctx.arc(pacmanPixelX, pacmanPixelY, 12, 0, Math.PI * 2);
        }
        
        ctx.closePath();
        ctx.fill();
        
        // Draw game over overlay
        if (this.pacmanGameOver) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 32px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);
            ctx.font = '20px Arial';
            ctx.fillText(`Final Score: ${this.pacmanScore}`, canvas.width / 2, canvas.height / 2 + 40);
        }
    }

    pacmanGameLoop() {
        this.updatePacMan();
        this.drawPacMan();
        
        if (!this.pacmanPaused) {
            requestAnimationFrame(() => this.pacmanGameLoop());
        }
    }

    togglePacManPause() {
        this.pacmanPaused = !this.pacmanPaused;
        const message = document.getElementById('pacmanMessage');
        
        if (this.pacmanPaused) {
            message.textContent = 'Game Paused';
            message.className = 'game-message';
        } else {
            message.textContent = 'Game Resumed';
            message.className = 'game-message';
            this.pacmanGameLoop();
        }
    }

    // Game Statistics
    updateGameStats(game, result) {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        const account = accounts[this.currentUser];
        
        if (!account) return;
        
        switch(game) {
            case 'tictactoe':
                if (result === 'win') account.gameStats.tictactoe.wins++;
                else if (result === 'loss') account.gameStats.tictactoe.losses++;
                break;
            case 'snake':
                if (typeof result === 'number' && result > account.gameStats.snake.highScore) {
                    account.gameStats.snake.highScore = result;
                }
                break;
            case 'clicker':
                if (typeof result === 'number' && result > account.gameStats.clicker.highScore) {
                    account.gameStats.clicker.highScore = result;
                }
                break;
        }
        
        this.saveData('accounts', accounts);
    }

    // Profile Management Functions
    loadProfile() {
        if (!this.currentUser) return;
        
        const accounts = this.loadData('accounts') || {};
        const account = accounts[this.currentUser];
        
        if (account) {
            // Load current username
            document.getElementById('profileUsername').value = this.currentUser;
            
            // Load bio
            document.getElementById('profileBio').value = account.bio || '';
            
            // Load friends and requests
            this.loadFriends();
            this.loadFriendRequests();
        }
    }

    changeUsername() {
        const newUsername = document.getElementById('profileUsername').value.trim();
        
        if (!newUsername) {
            this.showMessage('Please enter a username', 'error', 'friendError');
            return;
        }
        
        if (newUsername === this.currentUser) {
            this.showMessage('Username is the same', 'error', 'friendError');
            return;
        }
        
        const accounts = this.loadData('accounts') || {};
        
        if (accounts[newUsername]) {
            this.showMessage('Username already exists', 'error', 'friendError');
            return;
        }
        
        // Update account data
        const account = accounts[this.currentUser];
        accounts[newUsername] = account;
        delete accounts[this.currentUser];
        
        // Update friends lists
        this.updateUsernameInFriends(this.currentUser, newUsername);
        
        // Save and update current user
        this.saveData('accounts', accounts);
        this.currentUser = newUsername;
        this.saveData('currentUser', newUsername);
        
        // Update UI
        this.updateUI();
        this.showMessage('Username changed successfully!', 'success', 'friendSuccess');
    }

    saveBio() {
        const bio = document.getElementById('profileBio').value.trim();
        
        const accounts = this.loadData('accounts') || {};
        if (accounts[this.currentUser]) {
            accounts[this.currentUser].bio = bio;
            this.saveData('accounts', accounts);
            this.showMessage('Bio saved successfully!', 'success', 'friendSuccess');
        }
    }

    changePassword() {
        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmNewPassword').value;
        
        const errorElement = document.getElementById('passwordError');
        const successElement = document.getElementById('passwordSuccess');
        
        // Clear messages
        errorElement.textContent = '';
        successElement.textContent = '';
        
        if (!currentPassword || !newPassword || !confirmPassword) {
            errorElement.textContent = 'Please fill in all password fields';
            return;
        }
        
        if (newPassword.length < 4) {
            errorElement.textContent = 'New password must be at least 4 characters';
            return;
        }
        
        if (newPassword !== confirmPassword) {
            errorElement.textContent = 'New passwords do not match';
            return;
        }
        
        const accounts = this.loadData('accounts') || {};
        const account = accounts[this.currentUser];
        
        if (account.password !== currentPassword) {
            errorElement.textContent = 'Current password is incorrect';
            return;
        }
        
        // Update password
        account.password = newPassword;
        this.saveData('accounts', accounts);
        
        // Clear form and show success
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmNewPassword').value = '';
        
        successElement.textContent = 'Password changed successfully!';
    }

    sendFriendRequest() {
        const friendUsername = document.getElementById('friendUsername').value.trim();
        
        if (!friendUsername) {
            this.showMessage('Please enter a username', 'error', 'friendError');
            return;
        }
        
        if (friendUsername === this.currentUser) {
            this.showMessage('You cannot add yourself as a friend', 'error', 'friendError');
            return;
        }
        
        const accounts = this.loadData('accounts') || {};
        
        if (!accounts[friendUsername]) {
            this.showMessage('User does not exist', 'error', 'friendError');
            return;
        }
        
        const friendRequests = this.loadData('friendRequests') || {};
        const friends = this.loadData('friends') || {};
        
        // Check if already friends
        const userFriends = friends[this.currentUser] || [];
        if (userFriends.includes(friendUsername)) {
            this.showMessage('Already friends with this user', 'error', 'friendError');
            return;
        }
        
        // Check if request already sent
        const outgoingRequests = friendRequests.outgoing[this.currentUser] || [];
        if (outgoingRequests.includes(friendUsername)) {
            this.showMessage('Friend request already sent', 'error', 'friendError');
            return;
        }
        
        // Add request
        if (!friendRequests.outgoing) friendRequests.outgoing = {};
        if (!friendRequests.outgoing[this.currentUser]) friendRequests.outgoing[this.currentUser] = [];
        
        friendRequests.outgoing[this.currentUser].push(friendUsername);
        
        if (!friendRequests.incoming) friendRequests.incoming = {};
        if (!friendRequests.incoming[friendUsername]) friendRequests.incoming[friendUsername] = [];
        
        friendRequests.incoming[friendUsername].push(this.currentUser);
        
        this.saveData('friendRequests', friendRequests);
        
        // Clear input and show success
        document.getElementById('friendUsername').value = '';
        this.showMessage('Friend request sent!', 'success', 'friendSuccess');
    }

    loadFriends() {
        const friends = this.loadData('friends') || {};
        const userFriends = friends[this.currentUser] || [];
        const accounts = this.loadData('accounts') || {};
        
        const friendsList = document.getElementById('friendsList');
        const friendsCount = document.getElementById('friendsCount');
        
        friendsCount.textContent = userFriends.length;
        
        if (userFriends.length === 0) {
            friendsList.innerHTML = '<div class="empty-state">No friends yet. Add some friends to see them here!</div>';
            return;
        }
        
        friendsList.innerHTML = userFriends.map(friend => {
            const account = accounts[friend];
            return `
                <div class="friend-card">
                    <h5>${friend}</h5>
                    <p>${account?.bio || 'No bio available'}</p>
                    <div class="friend-actions">
                        <button class="remove-btn" onclick="gameManager.removeFriend('${friend}')">Remove</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    loadFriendRequests() {
        const friendRequests = this.loadData('friendRequests') || {};
        const incomingRequests = friendRequests.incoming[this.currentUser] || [];
        
        const requestsList = document.getElementById('requestsList');
        const requestsCount = document.getElementById('requestsCount');
        
        requestsCount.textContent = incomingRequests.length;
        
        if (incomingRequests.length === 0) {
            requestsList.innerHTML = '<div class="empty-state">No friend requests</div>';
            return;
        }
        
        requestsList.innerHTML = incomingRequests.map(requester => `
            <div class="request-card">
                <h5>${requester}</h5>
                <p>Wants to be your friend</p>
                <div class="request-actions">
                    <button class="accept-btn" onclick="gameManager.acceptFriendRequest('${requester}')">Accept</button>
                    <button class="reject-btn" onclick="gameManager.rejectFriendRequest('${requester}')">Reject</button>
                </div>
            </div>
        `).join('');
    }

    acceptFriendRequest(requester) {
        const friendRequests = this.loadData('friendRequests') || {};
        const friends = this.loadData('friends') || {};
        
        // Remove from incoming requests
        const incomingRequests = friendRequests.incoming[this.currentUser] || [];
        const requestIndex = incomingRequests.indexOf(requester);
        if (requestIndex > -1) {
            incomingRequests.splice(requestIndex, 1);
        }
        
        // Remove from outgoing requests
        const outgoingRequests = friendRequests.outgoing[requester] || [];
        const outgoingIndex = outgoingRequests.indexOf(this.currentUser);
        if (outgoingIndex > -1) {
            outgoingRequests.splice(outgoingIndex, 1);
        }
        
        // Add to friends list (both users)
        if (!friends[this.currentUser]) friends[this.currentUser] = [];
        if (!friends[requester]) friends[requester] = [];
        
        friends[this.currentUser].push(requester);
        friends[requester].push(this.currentUser);
        
        this.saveData('friendRequests', friendRequests);
        this.saveData('friends', friends);
        
        // Reload friends and requests
        this.loadFriends();
        this.loadFriendRequests();
    }

    rejectFriendRequest(requester) {
        const friendRequests = this.loadData('friendRequests') || {};
        
        // Remove from incoming requests
        const incomingRequests = friendRequests.incoming[this.currentUser] || [];
        const requestIndex = incomingRequests.indexOf(requester);
        if (requestIndex > -1) {
            incomingRequests.splice(requestIndex, 1);
        }
        
        // Remove from outgoing requests
        const outgoingRequests = friendRequests.outgoing[requester] || [];
        const outgoingIndex = outgoingRequests.indexOf(this.currentUser);
        if (outgoingIndex > -1) {
            outgoingRequests.splice(outgoingIndex, 1);
        }
        
        this.saveData('friendRequests', friendRequests);
        
        // Reload requests
        this.loadFriendRequests();
    }

    removeFriend(friend) {
        if (!confirm(`Are you sure you want to remove ${friend} as a friend?`)) {
            return;
        }
        
        const friends = this.loadData('friends') || {};
        
        // Remove from both users' friend lists
        const userFriends = friends[this.currentUser] || [];
        const friendFriends = friends[friend] || [];
        
        const userIndex = userFriends.indexOf(friend);
        if (userIndex > -1) {
            userFriends.splice(userIndex, 1);
        }
        
        const friendIndex = friendFriends.indexOf(this.currentUser);
        if (friendIndex > -1) {
            friendFriends.splice(friendIndex, 1);
        }
        
        friends[this.currentUser] = userFriends;
        friends[friend] = friendFriends;
        
        this.saveData('friends', friends);
        
        // Reload friends list
        this.loadFriends();
    }

    updateUsernameInFriends(oldUsername, newUsername) {
        const friends = this.loadData('friends') || {};
        const friendRequests = this.loadData('friendRequests') || {};
        
        // Update in friends lists
        for (const username in friends) {
            const friendList = friends[username];
            const index = friendList.indexOf(oldUsername);
            if (index > -1) {
                friendList[index] = newUsername;
            }
        }
        
        // Update in friend requests
        for (const username in friendRequests.incoming) {
            const requests = friendRequests.incoming[username];
            const index = requests.indexOf(oldUsername);
            if (index > -1) {
                requests[index] = newUsername;
            }
        }
        
        for (const username in friendRequests.outgoing) {
            const requests = friendRequests.outgoing[username];
            const index = requests.indexOf(oldUsername);
            if (index > -1) {
                requests[index] = newUsername;
            }
        }
        
        this.saveData('friends', friends);
        this.saveData('friendRequests', friendRequests);
    }

    showMessage(message, type, elementId) {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = message;
            element.className = type === 'error' ? 'error-message' : 'success-message';
            
            // Clear message after 3 seconds
            setTimeout(() => {
                element.textContent = '';
                element.className = '';
            }, 3000);
        }
    }

    // GitHub Storage Functions
    exportAccount() {
        // Check if user is logged in
        if (!this.currentUser) {
            this.showMessage('No user logged in', 'error', 'friendError');
            return;
        }

        // Get account data with error checking
        const accounts = this.loadData('accounts') || {};
        const account = accounts[this.currentUser];
        
        if (!account) {
            this.showMessage(`Account data not found for user: ${this.currentUser}`, 'error', 'friendError');
            return;
        }

        // Get friends data safely
        const friends = this.loadData('friends') || {};
        const userFriends = friends[this.currentUser] || [];

        const data = {
            username: this.currentUser,
            account: account,
            friends: userFriends,
            timestamp: new Date().toISOString(),
            version: '1.0'
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `arcade_account_${this.currentUser}_${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        
        this.showMessage('Account exported successfully!', 'success', 'friendSuccess');
    }

    async syncAccountToGitHub() {
        const syncStatus = document.getElementById('syncStatus');
        syncStatus.textContent = 'Syncing to GitHub...';
        syncStatus.style.color = '#f39c12';

        try {
            // Check if user is logged in
            if (!this.currentUser) {
                throw new Error('No user logged in');
            }

            // Get account data with error checking
            const accounts = this.loadData('accounts') || {};
            const account = accounts[this.currentUser];
            
            if (!account) {
                throw new Error(`Account data not found for user: ${this.currentUser}`);
            }

            // Get friends data safely
            const friends = this.loadData('friends') || {};
            const userFriends = friends[this.currentUser] || [];

            const data = {
                username: this.currentUser,
                account: account,
                friends: userFriends,
                timestamp: new Date().toISOString(),
                version: '1.0'
            };

            // Check if token is configured
            if (GITHUB_CONFIG.token === 'YOUR_GITHUB_TOKEN_HERE') {
                // Fallback to manual sync
                const gistData = {
                    description: `Arcade Hub Account - ${this.currentUser}`,
                    public: false,
                    files: {
                        [`account_${this.currentUser}.json`]: {
                            content: JSON.stringify(data, null, 2)
                        }
                    }
                };

                const blob = new Blob([JSON.stringify(gistData, null, 2)], {type: 'application/json'});
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `github_sync_${this.currentUser}.json`;
                a.click();
                URL.revokeObjectURL(url);

                syncStatus.textContent = 'Manual sync: Upload to GitHub manually';
                syncStatus.style.color = '#f39c12';
                
                this.showMessage('Download sync file. Upload to GitHub as a private gist.', 'success', 'friendSuccess');
                return;
            }

            // Automatic GitHub sync
            const gistData = {
                description: `Arcade Hub Account - ${this.currentUser}`,
                public: false,
                files: {
                    [`account_${this.currentUser}.json`]: {
                        content: JSON.stringify(data, null, 2)
                    }
                }
            };

            const result = await this.createGitHubGist(gistData, GITHUB_CONFIG.token);
            
            syncStatus.textContent = `Synced! Gist ID: ${result.id}`;
            syncStatus.style.color = '#27ae60';
            
            // Save gist ID for future reference
            const gistIds = this.loadData('githubGistIds') || {};
            gistIds[this.currentUser] = result.id;
            this.saveData('githubGistIds', gistIds);
            
            this.showMessage('Account synced to GitHub successfully!', 'success', 'friendSuccess');
            
        } catch (error) {
            console.error('GitHub sync error:', error);
            syncStatus.textContent = 'Sync failed - check token';
            syncStatus.style.color = '#e74c3c';
            this.showMessage('GitHub sync failed. Check your token configuration.', 'error', 'friendError');
        }
    }

    importAccount() {
        const fileInput = document.getElementById('importAccount');
        const file = fileInput.files[0];
        
        if (!file) {
            alert('Please select a file to import');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const content = e.target.result;
                
                // Handle both direct account data and GitHub gist format
                let data;
                if (content.includes('"description"')) {
                    // GitHub gist format
                    const gistData = JSON.parse(content);
                    const fileName = Object.keys(gistData.files)[0];
                    data = JSON.parse(gistData.files[fileName].content);
                } else {
                    // Direct account format
                    data = JSON.parse(content);
                }

                // Validate data
                if (!data.username || !data.account) {
                    throw new Error('Invalid account file format');
                }

                // Import to localStorage
                const accounts = this.loadData('accounts') || {};
                const friends = this.loadData('friends') || {};
                
                accounts[data.username] = data.account;
                if (data.friends) {
                    friends[data.username] = data.friends;
                }
                
                this.saveData('accounts', accounts);
                this.saveData('friends', friends);
                
                alert(`Account "${data.username}" imported successfully!`);
                this.viewAllAccounts(); // Refresh admin view
                
            } catch (error) {
                console.error('Import error:', error);
                alert(`Import failed: ${error.message}`);
            }
        };
        
        reader.readAsText(file);
        fileInput.value = ''; // Clear input
    }

    // GitHub API Helper (for future implementation)
    async createGitHubGist(data, token) {
        const response = await fetch('https://api.github.com/gists', {
            method: 'POST',
            headers: {
                'Authorization': `token ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
        
        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status}`);
        }
        
        return response.json();
    }

    async getGitHubGist(gistId, token) {
        const response = await fetch(`https://api.github.com/gists/${gistId}`, {
            headers: {
                'Authorization': `token ${token}`
            }
        });
        
        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status}`);
        }
        
        return response.json();
    }
}

// Initialize the game manager
const gameManager = new GameManager();
