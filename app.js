/**
 * Aviation Redox Corrosion Simulator - app.js (Korean Mode Switch Version)
 * Core Simulation Engine, Chemistry Physics Models, and Canvas/SVG Visualizations
 */

// --- STATE MANAGEMENT ---
const state = {
    activeScenario: 'wing-joint',
    isRunning: false,
    speed: 1.0,
    simTime: 0.0,
    health: 100.0,
    corrosionRate: 0.0,
    potentialDifference: 0.0,
    ionizationSpeed: 1.0,
    
    // Inputs (Independent Variables)
    variables: {
        // Wing Joint
        wingBoltMetal: 'carbon-steel',
        wingSalinity: 0, // 0: Freshwater, 1: Low, 2: High
        wingMoisture: 50, // %
        wingSealant: false,
        wingAlodine: false,
        
        // Landing Gear
        gearPlating: 'none', // none, cadmium, zinc-nickel
        gearEnvironment: 'clean', // clean, coastal, deicing-salt
        gearMoisture: 60, // %
        gearCPC: false,
        
        // Engine Exhaust
        engineMetal: 'stainless-steel', // stainless-steel, inconel
        engineTemp: 600, // °C
        engineTBC: false
    },
    
    // Internal Maintenance Timers & Lifespan
    maint: {
        cpcActiveTime: 0,     // Remaining hours of CPC protection
        platingThickness: 0,   // Current plating thickness (microns)
        maxPlatingThickness: 15,
        tbcIntegrity: 100     // % integrity of Thermal Barrier Coating
    },
    
    // UI elements cache
    ui: {}
};

// --- SCENARIO DATA DEFINITIONS ---
const scenarios = {
    'wing-joint': {
        title: '날개-동체 접합부 갈바닉 부식 (Wing-Fuselage Joint)',
        airframe: 'F-35 기체 날개 접합 마운트 (알루미늄-볼트 접촉면)',
        baseLifespan: 2000,
        equations: {
            anode: {
                label: '산화전극 (Anode - 알루미늄 외판 기체): 전자를 잃고 산화됨',
                eq: 'Al  →  Al³⁺  +  3e⁻  (E° = -1.66 V)'
            },
            cathode: {
                label: '환원전극 (Cathode - 체결 볼트): 산소와 물이 전자를 받아 환원됨',
                eq: 'O₂  +  2H₂O  +  4e⁻  →  4OH⁻  (E° = +0.40 V)'
            },
            total: {
                label: '전체 침전 반응 (수산화 알루미늄 백색 가루 부식물 형성)',
                eq: 'Al³⁺  +  3OH⁻  →  Al(OH)₃ (White Powder)'
            }
        }
    },
    'landing-gear': {
        title: '랜딩기어 스트러트 환경 부식 및 도금 보호 (Landing Gear)',
        airframe: 'C-130 수송기 메인 랜딩기어 완충 실린더 축',
        baseLifespan: 1500,
        equations: {
            anode: {
                label: '산화전극 (Anode - 고장력강 또는 도금층): 전자를 방출함',
                eq: 'Fe  →  Fe²⁺  +  2e⁻  (E° = -0.44 V) [도금층 없을 때]'
            },
            cathode: {
                label: '환원전극 (Cathode - 물속 산소 환원반응)',
                eq: 'O₂  +  2H₂O  +  4e⁻  →  4OH⁻  (E° = +0.40 V)'
            },
            total: {
                label: '전체 녹 형성 반응 (수산화철의 탈수 산화로 붉은 녹 형성)',
                eq: 'Fe²⁺  +  2OH⁻  →  Fe(OH)₂  →  Fe₂O₃·H₂O (Red Rust)'
            }
        }
    },
    'engine-exhaust': {
        title: '엔진 가스터빈 날개 고온 건식 산화 (Turbine Blade)',
        airframe: 'F110-GE-129 전투기 엔진 배기 터빈 블레이드',
        baseLifespan: 1000,
        equations: {
            anode: {
                label: '금속의 고온 산화 반응 (Metal Dry Oxidation)',
                eq: '2Ni  +  O₂  →  2NiO  (니켈 합금 표면 고온 산화 피막 형성)'
            },
            cathode: {
                label: '극고온 산화막 파열 및 박리 (Oxide Scale Spalling)',
                eq: 'NiO 피막  →  열응력 균열 및 박리 탈락 (산화 가속)'
            },
            total: {
                label: '전체 열화 반응 (지속적인 표면 스케일 형성으로 금속 두께 손실)',
                eq: 'Scale growth & peeling causes core metal degradation'
            }
        }
    }
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    cacheUIElements();
    setupEventListeners();
    setupModeToggle();
    switchScenario('wing-joint');
    
    // Start animation loop
    requestAnimationFrame(animationLoop);
});

function cacheUIElements() {
    state.ui = {
        appWrapper: document.getElementById('app-wrapper'),
        modeSimpleBtn: document.getElementById('mode-simple-btn'),
        modeAdvBtn: document.getElementById('mode-adv-btn'),
        tabs: document.querySelectorAll('.tab-btn'),
        activeAirframe: document.getElementById('active-airframe-val'),
        simTime: document.getElementById('sim-time-val'),
        systemStatus: document.getElementById('system-status-val'),
        playPauseBtn: document.getElementById('play-pause-btn'),
        resetBtn: document.getElementById('reset-btn'),
        speedSlider: document.getElementById('speed-slider'),
        speedDisplay: document.getElementById('speed-display'),
        dynamicControls: document.getElementById('dynamic-controls'),
        equationsContainer: document.getElementById('equations-container'),
        macroRenderArea: document.getElementById('macro-render-area'),
        canvas: document.getElementById('micro-canvas'),
        anodeLabel: document.getElementById('anode-label'),
        cathodeLabel: document.getElementById('cathode-label'),
        gaugeFill: document.getElementById('gauge-fill'),
        healthPercentage: document.getElementById('health-percentage'),
        healthAlertBar: document.getElementById('health-alert-bar'),
        corrosionRateVal: document.getElementById('corrosion-rate-val'),
        potentialVal: document.getElementById('potential-val'),
        ionSpeedVal: document.getElementById('ion-speed-val'),
        lifespanVal: document.getElementById('lifespan-val'),
        maintenanceContainer: document.getElementById('maintenance-actions-container'),
        logConsole: document.getElementById('log-console')
    };
    
    // Setup Canvas
    state.ui.ctx = state.ui.canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
}

function resizeCanvas() {
    const rect = state.ui.canvas.parentElement.getBoundingClientRect();
    state.ui.canvas.width = rect.width;
    state.ui.canvas.height = rect.height || 220; // Default fallback height
}

function setupEventListeners() {
    // Scenario tabs
    state.ui.tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            const btn = e.currentTarget;
            state.ui.tabs.forEach(t => {
                t.classList.remove('active');
                t.setAttribute('aria-selected', 'false');
            });
            btn.classList.add('active');
            btn.setAttribute('aria-selected', 'true');
            switchScenario(btn.dataset.scenario);
        });
    });

    // Play / Pause
    state.ui.playPauseBtn.addEventListener('click', () => {
        state.isRunning = !state.isRunning;
        if (state.isRunning) {
            state.ui.playPauseBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg> 일시정지 (PAUSE)`;
            state.ui.playPauseBtn.classList.replace('btn-primary', 'btn-warning');
            logToConsole("시뮬레이션을 시작합니다.", "info");
        } else {
            state.ui.playPauseBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg> 가동 (RUN)`;
            state.ui.playPauseBtn.classList.replace('btn-warning', 'btn-primary');
            logToConsole("시뮬레이션을 일시 정지합니다.", "info");
        }
    });

    // Reset
    state.ui.resetBtn.addEventListener('click', resetSimulation);

    // Speed Slider
    state.ui.speedSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        state.speed = val / 10;
        state.ui.speedDisplay.innerText = `${state.speed.toFixed(1)}배속`;
    });
}

// --- SETUP SIMPLE / ADVANCED MODE TOGGLES ---
function setupModeToggle() {
    state.ui.modeSimpleBtn.addEventListener('click', () => {
        state.ui.modeSimpleBtn.classList.add('active');
        state.ui.modeAdvBtn.classList.remove('active');
        state.ui.appWrapper.classList.remove('advanced-mode-active');
        
        logToConsole("일반 정비 모드로 대시보드 화면을 간소화했습니다.", "info");
        // Reflow elements
        setTimeout(resizeCanvas, 100);
    });

    state.ui.modeAdvBtn.addEventListener('click', () => {
        state.ui.modeSimpleBtn.classList.remove('active');
        state.ui.modeAdvBtn.classList.add('active');
        state.ui.appWrapper.classList.add('advanced-mode-active');
        
        logToConsole("정밀 분석 모드로 정밀 계측기 및 분자 수준 반응창을 확장했습니다.", "info");
        // Reflow & re-init canvas particles
        setTimeout(() => {
            resizeCanvas();
            initMicroParticles();
        }, 100);
    });
}

// --- SIMULATION RESET & SCENARIO SWITCHING ---
function resetSimulation() {
    state.simTime = 0.0;
    state.health = 100.0;
    
    // Reset Plating Thickness if applicable
    if (state.activeScenario === 'landing-gear') {
        if (state.variables.gearPlating === 'cadmium') {
            state.maint.platingThickness = state.maint.maxPlatingThickness;
        } else if (state.variables.gearPlating === 'zinc-nickel') {
            state.maint.platingThickness = state.maint.maxPlatingThickness * 1.2;
        } else {
            state.maint.platingThickness = 0;
        }
        state.maint.cpcActiveTime = 0;
    }
    
    if (state.activeScenario === 'engine-exhaust') {
        state.maint.tbcIntegrity = state.variables.engineTBC ? 100 : 0;
    }
    
    logToConsole("시뮬레이션 데이터를 처음 상태로 초기화했습니다.", "info");
    updateUIReadouts();
    updateMacroVisuals();
    initMicroParticles();
}

function switchScenario(scenarioId) {
    state.activeScenario = scenarioId;
    state.isRunning = false;
    state.ui.playPauseBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg> 가동 (RUN)`;
    state.ui.playPauseBtn.classList.replace('btn-warning', 'btn-primary');
    
    // Load scenario title & active airframe
    const data = scenarios[scenarioId];
    state.ui.activeAirframe.innerText = data.airframe;
    
    // Generate dynamic variables control DOM
    generateControls(scenarioId);
    
    // Generate maintenance buttons DOM
    generateMaintenanceActions(scenarioId);
    
    // Reset state & simulation
    resetSimulation();
    
    // Load equations UI
    updateEquationsPanel(scenarioId);
    
    logToConsole(`시나리오 전환 완료: ${data.title}`, "info");
}

function updateEquationsPanel(scenarioId) {
    const data = scenarios[scenarioId];
    let html = '';
    
    if (scenarioId === 'wing-joint') {
        html = `
            <div class="eq-row anode-eq">
                <span class="eq-lbl">${data.equations.anode.label}</span>
                <span class="eq-val">${data.equations.anode.eq}</span>
            </div>
            <div class="eq-row cathode-eq">
                <span class="eq-lbl">${data.equations.cathode.label}</span>
                <span class="eq-val">${data.equations.cathode.eq}</span>
            </div>
            <div class="eq-row total-eq">
                <span class="eq-lbl">${data.equations.total.label}</span>
                <span class="eq-val">${data.equations.total.eq}</span>
            </div>
        `;
    } else if (scenarioId === 'landing-gear') {
        let anodeEq = 'Fe  →  Fe²⁺  +  2e⁻  (E° = -0.44 V)';
        let anodeLbl = '산화반응 (Anode - 철강 기판 모재 산화)';
        
        if (state.maint.platingThickness > 0) {
            if (state.variables.gearPlating === 'cadmium') {
                anodeLbl = '산화반응 (Anode - 카드뮴 도금층의 희생양극 산화)';
                anodeEq = 'Cd  →  Cd²⁺  +  2e⁻  (E° = -0.40 V)';
            } else if (state.variables.gearPlating === 'zinc-nickel') {
                anodeLbl = '산화반응 (Anode - 아연-니켈 도금층의 희생양극 산화)';
                anodeEq = 'Zn  →  Zn²⁺  +  2e⁻  (E° = -0.76 V)';
            }
        }
        
        html = `
            <div class="eq-row anode-eq">
                <span class="eq-lbl">${anodeLbl}</span>
                <span class="eq-val">${anodeEq}</span>
            </div>
            <div class="eq-row cathode-eq">
                <span class="eq-lbl">${data.equations.cathode.label}</span>
                <span class="eq-val">${data.equations.cathode.eq}</span>
            </div>
            <div class="eq-row total-eq">
                <span class="eq-lbl">${data.equations.total.label}</span>
                <span class="eq-val">${data.equations.total.eq}</span>
            </div>
        `;
    } else if (scenarioId === 'engine-exhaust') {
        let oxidEq = '2Ni  +  O₂  →  2NiO  (E° : 고온 니켈 산화)';
        if (state.variables.engineMetal === 'stainless-steel') {
            oxidEq = '4Cr  +  3O₂  →  2Cr₂O₃  (크롬 산화 피막 형성)';
        }
        
        html = `
            <div class="eq-row anode-eq">
                <span class="eq-lbl">${data.equations.anode.label}</span>
                <span class="eq-val">${oxidEq}</span>
            </div>
            <div class="eq-row cathode-eq">
                <span class="eq-lbl">${data.equations.cathode.label}</span>
                <span class="eq-val">${data.equations.cathode.eq}</span>
            </div>
            <div class="eq-row total-eq">
                <span class="eq-lbl">${data.equations.total.label}</span>
                <span class="eq-val">${data.equations.total.eq}</span>
            </div>
        `;
    }
    
    state.ui.equationsContainer.innerHTML = html;
}

// --- DYNAMIC CONTROL GENERATORS ---
function generateControls(scenarioId) {
    let html = '';
    
    if (scenarioId === 'wing-joint') {
        html = `
            <div class="variable-item">
                <div class="variable-header">
                    <span>Fastener Bolt Metal (체결용 볼트 금속)</span>
                    <span id="bolt-val" style="font-weight:700; color:var(--color-hud-cyan);">탄소강 (Carbon Steel)</span>
                </div>
                <select id="wingBoltMetal">
                    <option value="carbon-steel" selected>Carbon Steel (탄소강: E° = -0.44V)</option>
                    <option value="stainless-steel">Stainless Steel (스테인리스강: E° ≈ -0.05V)</option>
                    <option value="titanium">Titanium (티타늄: E° ≈ +0.10V)</option>
                </select>
            </div>
            <div class="variable-item">
                <div class="variable-header">
                    <span>Atmospheric Salinity (염분 강도)</span>
                    <span id="salinity-val" style="font-weight:700;">담수 환경 (0%)</span>
                </div>
                <select id="wingSalinity">
                    <option value="0" selected>담수 환경 (빗물, 대기 결로 - 전도도 낮음)</option>
                    <option value="1">해안가 비행 대기 (저염분 - 전도도 보통)</option>
                    <option value="2">해상 작전 환경 (고염분 해수 미스트 - 전도도 높음)</option>
                </select>
            </div>
            
            <!-- ADVANCED ONLY INPUTS -->
            <div class="variable-item advanced-only">
                <div class="variable-header">
                    <span>Relative Humidity / Moisture (대기 중 습도)</span>
                    <span id="humidity-val" style="font-weight:700;">50%</span>
                </div>
                <div class="slider-wrapper">
                    <input type="range" id="wingMoisture" min="0" max="100" value="50">
                </div>
            </div>
            <div class="variable-item advanced-only">
                <div class="toggle-wrapper">
                    <span class="toggle-label">Polysulfide Joint Sealant (접합면 실란트 코팅 도포)</span>
                    <label class="switch">
                        <input type="checkbox" id="wingSealant">
                        <span class="slider"></span>
                    </label>
                </div>
            </div>
            <div class="variable-item advanced-only">
                <div class="toggle-wrapper">
                    <span class="toggle-label">Alodine Chemical Film (알루미늄 표면 알로다인 화학 피막)</span>
                    <label class="switch">
                        <input type="checkbox" id="wingAlodine">
                        <span class="slider"></span>
                    </label>
                </div>
            </div>
        `;
    } else if (scenarioId === 'landing-gear') {
        html = `
            <div class="variable-item">
                <div class="variable-header">
                    <span>Protective Plating Type (표면 방청 도금 종류)</span>
                    <span id="plating-val" style="font-weight:700; color:var(--color-hud-cyan);">Bare Steel (도금 없음)</span>
                </div>
                <select id="gearPlating">
                    <option value="none" selected>Bare Steel (도금 없음 - 강철 직접 노출)</option>
                    <option value="cadmium">Cadmium Plating (전통적 카드뮴 도금: E° = -0.40V)</option>
                    <option value="zinc-nickel">Zinc-Nickel Plating (친환경 아연-니켈 도금: E° = -0.76V)</option>
                </select>
            </div>
            <div class="variable-item">
                <div class="variable-header">
                    <span>Corrosive Environment (활주로 노면 환경 요인)</span>
                    <span id="env-val" style="font-weight:700;">일반 노면 습기 (Clean)</span>
                </div>
                <select id="gearEnvironment">
                    <option value="clean" selected>일반 노면 (맑은 수분 노출)</option>
                    <option value="coastal">해안 정비창 대기 (바다 염수 입자 분무)</option>
                    <option value="deicing-salt">겨울철 활주로 제설제 화학액 (De-icing Salt 노출)</option>
                </select>
            </div>
            
            <!-- ADVANCED ONLY INPUTS -->
            <div class="variable-item advanced-only">
                <div class="variable-header">
                    <span>Exposure Level / Moisture (노면 수분 노출량)</span>
                    <span id="moisture-val" style="font-weight:700;">60%</span>
                </div>
                <div class="slider-wrapper">
                    <input type="range" id="gearMoisture" min="0" max="100" value="60">
                </div>
            </div>
            <div class="variable-item advanced-only">
                <div class="toggle-wrapper">
                    <span class="toggle-label">CPC (Corrosion Preventive Compound) 방청 스프레이</span>
                    <label class="switch">
                        <input type="checkbox" id="gearCPC">
                        <span class="slider"></span>
                    </label>
                </div>
            </div>
        `;
    } else if (scenarioId === 'engine-exhaust') {
        html = `
            <div class="variable-item">
                <div class="variable-header">
                    <span>Blade Base Metal (블레이드 모재 합금 재질)</span>
                    <span id="metal-val" style="font-weight:700; color:var(--color-hud-cyan);">내열 스테인리스강</span>
                </div>
                <select id="engineMetal">
                    <option value="stainless-steel" selected>Stainless Steel 310 (고온 내열 스테인리스강)</option>
                    <option value="inconel">Inconel 718 (니켈계 인코넬 초내열합금)</option>
                </select>
            </div>
            <div class="variable-item">
                <div class="variable-header">
                    <span>Operating Temperature (가스터빈 연소 가스 온도)</span>
                    <span id="temp-val" style="font-weight:700; color:var(--color-hud-orange);">600°C</span>
                </div>
                <div class="slider-wrapper">
                    <input type="range" id="engineTemp" min="400" max="1300" value="600" step="50">
                </div>
            </div>
            
            <!-- ADVANCED ONLY INPUTS -->
            <div class="variable-item advanced-only">
                <div class="toggle-wrapper">
                    <span class="toggle-label">Thermal Barrier Coating (YSZ 세라믹 열차단 피막 코팅)</span>
                    <label class="switch">
                        <input type="checkbox" id="engineTBC">
                        <span class="slider"></span>
                    </label>
                </div>
            </div>
        `;
    }
    
    state.ui.dynamicControls.innerHTML = html;
    
    // Add event listeners to the new dynamic controls
    const inputs = state.ui.dynamicControls.querySelectorAll('input, select');
    inputs.forEach(input => {
        input.addEventListener('change', handleVariableChange);
        input.addEventListener('input', handleVariableChange);
    });
    
    // Initial sync of local variable state
    inputs.forEach(input => {
        state.variables[input.id] = input.type === 'checkbox' ? input.checked : input.value;
    });
}

function handleVariableChange(e) {
    const target = e.target;
    const val = target.type === 'checkbox' ? target.checked : target.value;
    
    // Update local variable state
    state.variables[target.id] = val;
    
    // Update display values in text
    if (target.id === 'wingBoltMetal') {
        const textMap = {
            'carbon-steel': '탄소강 (Carbon Steel)',
            'stainless-steel': '스테인리스강 (Stainless Steel)',
            'titanium': '티타늄 (Titanium)'
        };
        document.getElementById('bolt-val').innerText = textMap[val];
    } else if (target.id === 'wingSalinity') {
        const textMap = ['담수 환경 (0%)', '해안가 비행 대기 (저염분)', '해상 작전 환경 (고염분)'];
        document.getElementById('salinity-val').innerText = textMap[val];
    } else if (target.id === 'wingMoisture') {
        document.getElementById('humidity-val').innerText = `${val}%`;
    } else if (target.id === 'gearPlating') {
        const textMap = {
            'none': 'Bare Steel (도금 없음)',
            'cadmium': 'Cadmium Plating (카드뮴 도금)',
            'zinc-nickel': 'Zinc-Nickel Plating (아연-니켈 도금)'
        };
        document.getElementById('plating-val').innerText = textMap[val];
        if (val === 'cadmium') state.maint.platingThickness = state.maint.maxPlatingThickness;
        else if (val === 'zinc-nickel') state.maint.platingThickness = state.maint.maxPlatingThickness * 1.2;
        else state.maint.platingThickness = 0;
    } else if (target.id === 'gearEnvironment') {
        const textMap = {
            'clean': '일반 노면 (Clean)',
            'coastal': '해안 정비창 대기 (Coastal)',
            'deicing-salt': '제설제 화학액 (De-icing Salt)'
        };
        document.getElementById('env-val').innerText = textMap[val];
    } else if (target.id === 'gearMoisture') {
        document.getElementById('moisture-val').innerText = `${val}%`;
    } else if (target.id === 'engineMetal') {
        const textMap = {
            'stainless-steel': '고온 내열 스테인리스강 310',
            'inconel': '인코넬 718 초내열합금'
        };
        document.getElementById('metal-val').innerText = textMap[val];
    } else if (target.id === 'engineTemp') {
        document.getElementById('temp-val').innerText = `${val}°C`;
        const color = val > 1000 ? 'var(--color-danger)' : (val > 800 ? 'var(--color-hud-orange)' : 'var(--color-warning)');
        document.getElementById('temp-val').style.color = color;
    } else if (target.id === 'engineTBC') {
        state.maint.tbcIntegrity = val ? 100 : 0;
    }

    // Refresh equations and physics models
    updateEquationsPanel(state.activeScenario);
    calculateCorrosionParameters();
    initMicroParticles();
    
    // Log the adjustment
    logToConsole(`사용자 조작 변수 변경: ${target.id} = ${val}`, "info");
}

// --- MAINTENANCE ACTIONS LOGIC ---
function generateMaintenanceActions(scenarioId) {
    let html = '';
    
    if (scenarioId === 'wing-joint') {
        html = `
            <button class="maint-btn" id="maint-cpc" onclick="runMaintenanceAction('cpc')">
                <div class="btn-text-wrapper">
                    <span class="btn-title">CPC 방청 스프레이 도포 작업</span>
                    <span class="btn-desc">접합면 수분을 밀어내고 발수막 형성 (일시적 수분 0% 효과)</span>
                </div>
                <span class="btn-shortcut">AMM 51-20</span>
                <div class="scan-progress" id="progress-cpc"></div>
            </button>
            <button class="maint-btn" id="maint-seal" onclick="runMaintenanceAction('sealant')">
                <div class="btn-text-wrapper">
                    <span class="btn-title">조인트 폴리설파이드 실란트 재시공</span>
                    <span class="btn-desc">이종 금속 접촉 차단 및 수분/전해질 침투 물리적 차단</span>
                </div>
                <span class="btn-shortcut">AMM 20-30</span>
                <div class="scan-progress" id="progress-sealant"></div>
            </button>
        `;
    } else if (scenarioId === 'landing-gear') {
        html = `
            <button class="maint-btn" id="maint-grease" onclick="runMaintenanceAction('grease')">
                <div class="btn-text-wrapper">
                    <span class="btn-title">먼지 세척 및 기계 그리스 그리스 도포</span>
                    <span class="btn-desc">염분 및 활주로 미세 분진을 청소하고 윤활 그리스 보호막 도공</span>
                </div>
                <span class="btn-shortcut">AMM 12-20</span>
                <div class="scan-progress" id="progress-grease"></div>
            </button>
            <button class="maint-btn" id="maint-replating" onclick="runMaintenanceAction('replating')">
                <div class="btn-text-wrapper">
                    <span class="btn-title">피스톤 축 전지 방청 도금 재생 작업</span>
                    <span class="btn-desc">부품 탈거 후 화학 희생금속(Cd / Zn-Ni) 전기도금층 재생 및 강화</span>
                </div>
                <span class="btn-shortcut">AMM 32-00</span>
                <div class="scan-progress" id="progress-replating"></div>
            </button>
        `;
    } else if (scenarioId === 'engine-exhaust') {
        html = `
            <button class="maint-btn" id="maint-tbc" onclick="runMaintenanceAction('tbc')">
                <div class="btn-text-wrapper">
                    <span class="btn-title">YSZ 세라믹 열차단 코팅(TBC) 보수 재생</span>
                    <span class="btn-desc">크랙이 가거나 파열된 부분의 이트리아 안정화 지르코니아 세라믹 코팅 복구</span>
                </div>
                <span class="btn-shortcut">AMM 72-50</span>
                <div class="scan-progress" id="progress-tbc"></div>
            </button>
            <button class="maint-btn" id="maint-wash" onclick="runMaintenanceAction('wash')">
                <div class="btn-text-wrapper">
                    <span class="btn-title">터빈 엔진 내부 세척 및 스케일 제진</span>
                    <span class="btn-desc">고온수 가스 유로 스프레이를 실시하여 블레이드 황산염/그을음 염제 제거</span>
                </div>
                <span class="btn-shortcut">AMM 05-50</span>
                <div class="scan-progress" id="progress-wash"></div>
            </button>
        `;
    }
    
    state.ui.maintenanceContainer.innerHTML = html;
}

window.runMaintenanceAction = function(actionType) {
    if (!state.isRunning) {
        logToConsole("정비 조치 경고: 시뮬레이션이 정지 중에는 정비 작업을 실행할 수 없습니다.", "warning");
        return;
    }
    
    const btn = document.getElementById(`maint-${actionType === 'sealant' ? 'seal' : actionType}`);
    const progressOverlay = document.getElementById(`progress-${actionType === 'sealant' ? 'sealant' : actionType}`);
    
    if (!btn || btn.disabled) return;
    
    // Disable all maintenance buttons during work
    const allBtns = state.ui.maintenanceContainer.querySelectorAll('.maint-btn');
    allBtns.forEach(b => b.disabled = true);
    
    logToConsole(`[정비 지시 가동] AMM 절차에 의거하여 부식 정비 작업을 개시합니다...`, "warning");
    
    let progress = 0;
    const duration = 2000; // 2 seconds scan animation
    const interval = 30;
    const step = (interval / duration) * 100;
    
    const timer = setInterval(() => {
        progress += step;
        if (progress >= 100) {
            progress = 100;
            clearInterval(timer);
            
            // Execute actual maintenance benefits
            applyMaintenanceEffect(actionType);
            
            // Re-enable buttons
            allBtns.forEach(b => b.disabled = false);
            progressOverlay.style.width = '0%';
            
            // Reset flashing alarms if health recovered
            if (state.health > 50) {
                btn.classList.remove('alert-flash');
            }
        } else {
            progressOverlay.style.width = `${progress}%`;
        }
    }, interval);
};

function applyMaintenanceEffect(actionType) {
    if (actionType === 'cpc') {
        state.maint.cpcActiveTime = 300.0; // 300 hours of 100% moisture barrier
        state.health = Math.min(100.0, state.health + 10.0); // Simple structure recovery (cleaning)
        logToConsole("[정비 완료 성공] CPC 방청 윤활막 살포 완료. 대기 습기 및 연안 염분을 완전히 추방했습니다. (300시간 유효)", "success");
    } else if (actionType === 'sealant') {
        state.variables.wingSealant = true;
        const check = document.getElementById('wingSealant');
        if (check) check.checked = true;
        state.health = Math.min(100.0, state.health + 15.0);
        logToConsole("[정비 완료 성공] 폴리설파이드 실란트 재도포 완료. 이종 금속 간의 갈바닉 도통 회로를 완전히 차단했습니다.", "success");
    } else if (actionType === 'grease') {
        state.maint.cpcActiveTime = 200.0; // Acts like a temporary barrier
        state.health = Math.min(100.0, state.health + 15.0);
        logToConsole("[정비 완료 성공] 노면 모래 세척 및 그리스 유성 보호막 도공 완료. 활주로 결빙 해소 염제로 인한 수분 접촉 차단.", "success");
    } else if (actionType === 'replating') {
        state.maint.platingThickness = state.maint.maxPlatingThickness;
        if (state.variables.gearPlating === 'none') {
            state.variables.gearPlating = 'cadmium';
            const sel = document.getElementById('gearPlating');
            if (sel) sel.value = 'cadmium';
            document.getElementById('plating-val').innerText = '카드뮴 도금 (Cadmium Plating)';
        }
        state.health = 100.0;
        logToConsole("[정비 완료 성공] 피스톤 금속 도금 레이어의 전착 복구를 성공했습니다. 희생양극에 의한 철 강재 방어선 정상화.", "success");
    } else if (actionType === 'tbc') {
        state.variables.engineTBC = true;
        const check = document.getElementById('engineTBC');
        if (check) check.checked = true;
        state.maint.tbcIntegrity = 100;
        state.health = Math.min(100.0, state.health + 25.0);
        logToConsole("[정비 완료 성공] YSZ 세라믹 열차단 코팅(TBC) 결함 메움 완료. 금속 합금 모재 도달 온도를 낮추고 산화 방지.", "success");
    } else if (actionType === 'wash') {
        state.health = Math.min(100.0, state.health + 10.0);
        logToConsole("[정비 완료 성공] 엔진 블레이드 터빈 수세척 작업 성공. 고온 연소 유황산화물 및 화산재 실리케이트 스케일을 제거함.", "success");
    }
    
    calculateCorrosionParameters();
    updateUIReadouts();
    updateMacroVisuals();
    updateEquationsPanel(state.activeScenario);
}

// --- PHYSICAL & CHEMICAL EQUATIONS MODEL ---
function calculateCorrosionParameters() {
    let CR = 0.0; // Corrosion Rate (% per sim-hour)
    let potentialDiff = 0.0; // Volts
    
    if (state.activeScenario === 'wing-joint') {
        const boltPotential = {
            'carbon-steel': -0.44,
            'stainless-steel': -0.05,
            'titanium': 0.10
        }[state.variables.wingBoltMetal];
        
        potentialDiff = Math.abs(-1.66 - boltPotential);
        state.potentialDifference = potentialDiff;
        
        let baseCR = potentialDiff * 0.015; 
        
        const salinityMod = [0.15, 1.0, 2.8][parseInt(state.variables.wingSalinity)];
        
        // In simple mode, moisture default is 60% (since slider is hidden)
        const moistureValue = state.ui.appWrapper && state.ui.appWrapper.classList.contains('advanced-mode-active') ? 
                             state.variables.wingMoisture : 60;
        const moistureMod = moistureValue / 100.0;
        
        const sealantMod = state.variables.wingSealant ? 0.08 : 1.0;
        const alodineMod = state.variables.wingAlodine ? 0.10 : 1.0;
        
        let cpcMod = 1.0;
        if (state.maint.cpcActiveTime > 0) {
            cpcMod = 0.02;
        }
        
        CR = baseCR * salinityMod * moistureMod * sealantMod * alodineMod * cpcMod;
        
    } else if (state.activeScenario === 'landing-gear') {
        let envMod = 1.0;
        
        if (state.variables.gearEnvironment === 'clean') envMod = 0.4;
        else if (state.variables.gearEnvironment === 'coastal') envMod = 1.8;
        else if (state.variables.gearEnvironment === 'deicing-salt') envMod = 3.2;
        
        const moistureValue = state.ui.appWrapper && state.ui.appWrapper.classList.contains('advanced-mode-active') ? 
                             state.variables.gearMoisture : 70;
        const moistureMod = moistureValue / 100.0;
        
        let cpcMod = 1.0;
        if (state.maint.cpcActiveTime > 0) {
            cpcMod = 0.05;
        }
        
        if (state.maint.platingThickness > 0) {
            potentialDiff = state.variables.gearPlating === 'cadmium' ? 0.80 : 1.16;
            
            let basePlatingDissolveRate = state.variables.gearPlating === 'cadmium' ? 0.02 : 0.012;
            let platingLoss = basePlatingDissolveRate * envMod * moistureMod * cpcMod;
            
            CR = 0.0001;
            state.platingLossThisFrame = platingLoss; 
        } else {
            potentialDiff = 0.84;
            CR = 0.045 * envMod * moistureMod * cpcMod;
            state.platingLossThisFrame = 0;
        }
        
        state.potentialDifference = potentialDiff;
        
    } else if (state.activeScenario === 'engine-exhaust') {
        potentialDiff = 0.0;
        
        const Kelvin = parseFloat(state.variables.engineTemp) + 273.15;
        
        let A = 0;
        let Q = 0;
        const R = 8.314;
        
        if (state.variables.engineMetal === 'stainless-steel') {
            A = 120000;
            Q = 105000;
        } else {
            A = 90000;
            Q = 135000;
        }
        
        let baseOxidationRate = A * Math.exp(-Q / (R * Kelvin));
        
        let spallingMod = 1.0;
        const tempC = parseFloat(state.variables.engineTemp);
        if (state.variables.engineMetal === 'stainless-steel' && tempC > 800) {
            spallingMod = 1.0 + Math.pow((tempC - 800) / 100, 2);
        } else if (state.variables.engineMetal === 'inconel' && tempC > 1000) {
            spallingMod = 1.0 + Math.pow((tempC - 1000) / 100, 1.5);
        }
        
        let tbcMod = 1.0;
        if (state.maint.tbcIntegrity > 0) {
            const TBCeffectiveness = state.maint.tbcIntegrity / 100.0;
            tbcMod = 1.0 - (TBCeffectiveness * 0.90);
        }
        
        CR = baseOxidationRate * spallingMod * tbcMod * 0.08;
        state.potentialDifference = 0;
    }
    
    state.corrosionRate = CR;
    state.ionizationSpeed = Math.min(10.0, CR * 150 + 0.1);
}

// --- CONSOLE LOGGER ---
function logToConsole(message, type = 'info') {
    const consoleBox = state.ui.logConsole;
    if (!consoleBox) return;
    
    const timeStr = formatSimTime(state.simTime);
    const line = document.createElement('div');
    line.className = `log-line text-${type}`;
    line.innerText = `[${timeStr}] ${message}`;
    
    consoleBox.appendChild(line);
    consoleBox.scrollTop = consoleBox.scrollHeight;
}

function formatSimTime(hours) {
    const hh = Math.floor(hours).toString().padStart(4, '0');
    const mm = Math.floor((hours % 1) * 60).toString().padStart(2, '0');
    return `${hh}:${mm}`;
}

// --- MAIN SIMULATION LOOP ---
let lastTime = 0;
function animationLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = timestamp - lastTime;
    lastTime = timestamp;
    
    if (state.isRunning) {
        const simDt = (dt / 1000) * 10 * state.speed;
        state.simTime += simDt;
        
        if (state.maint.cpcActiveTime > 0) {
            state.maint.cpcActiveTime = Math.max(0, state.maint.cpcActiveTime - simDt);
            if (state.maint.cpcActiveTime === 0) {
                logToConsole("[경보 상황] CPC 방청 차단 발수필름이 전부 휘발 소멸되었습니다. 수분 방어 상실.", "warning");
            }
        }
        
        if (state.activeScenario === 'landing-gear' && state.maint.platingThickness > 0) {
            const loss = state.platingLossThisFrame * simDt;
            state.maint.platingThickness = Math.max(0, state.maint.platingThickness - loss);
            
            if (state.maint.platingThickness === 0) {
                logToConsole("[위험 감지] 완충 지지축 도금 보호층이 완전 전착 해리 소실되었습니다! 모재 고장력강 산화 돌입.", "danger");
                updateEquationsPanel('landing-gear');
            }
        }
        
        if (state.activeScenario === 'engine-exhaust' && state.variables.engineTBC && state.maint.tbcIntegrity > 0) {
            const temp = parseFloat(state.variables.engineTemp);
            if (temp > 1000) {
                const tbcLoss = 0.005 * Math.pow((temp - 1000) / 100, 2) * simDt;
                state.maint.tbcIntegrity = Math.max(0, state.maint.tbcIntegrity - tbcLoss);
                
                if (state.maint.tbcIntegrity === 0) {
                    state.variables.engineTBC = false;
                    const check = document.getElementById('engineTBC');
                    if (check) check.checked = false;
                    logToConsole("[위험 감지] 세라믹 열차단 코팅(TBC)이 초고온을 견디지 못하고 박리 균열 파괴되었습니다. 열 장벽 해제.", "danger");
                }
            }
        }
        
        calculateCorrosionParameters();
        
        if (state.health > 0) {
            state.health = Math.max(0, state.health - state.corrosionRate * simDt);
        }
        
        updateUIReadouts();
        updateMacroVisuals();
    }
    
    updateMicroPhysics(dt);
    // Draw micro scale chemistry particles only if Advanced mode is active
    if (state.ui.appWrapper && state.ui.appWrapper.classList.contains('advanced-mode-active')) {
        renderMicroView();
    }
    
    requestAnimationFrame(animationLoop);
}

// --- UPDATE UI READOUTS ---
function updateUIReadouts() {
    state.ui.simTime.innerText = `${state.simTime.toFixed(1)} 시간`;
    
    let crDisplay = '';
    if (state.activeScenario === 'engine-exhaust') {
        crDisplay = `${(state.corrosionRate * 2.4).toFixed(3)} mg/cm²/h`;
    } else {
        crDisplay = `${(state.corrosionRate * 8.76).toFixed(2)} μm/년`;
    }
    state.ui.corrosionRateVal.innerText = crDisplay;
    
    if (state.activeScenario === 'engine-exhaust') {
        state.ui.potentialVal.innerText = '없음 (건식 가스 반응)';
    } else {
        state.ui.potentialVal.innerText = `${state.potentialDifference.toFixed(2)} V`;
    }
    
    state.ui.ionSpeedVal.innerText = `${state.ionizationSpeed.toFixed(1)}배속`;
    
    let lifespan = 0;
    if (state.corrosionRate > 0) {
        lifespan = Math.max(0, state.health / state.corrosionRate);
        state.ui.lifespanVal.innerText = `${Math.ceil(lifespan)} 시간`;
    } else {
        state.ui.lifespanVal.innerText = '무한대 (안정)';
    }
    
    state.ui.healthPercentage.innerText = `${Math.ceil(state.health)}%`;
    
    const offset = 125.6 - (state.health / 100) * 125.6;
    state.ui.gaugeFill.setAttribute('stroke-dashoffset', offset);
    
    state.ui.gaugeFill.className.baseVal = "gauge-fill";
    if (state.health > 70) {
        state.ui.gaugeFill.classList.add('text-success');
        state.ui.systemStatus.innerText = "정상 (NOMINAL)";
        state.ui.systemStatus.className = "value text-success";
        state.ui.healthAlertBar.innerText = "상태: 기체 구조 안전 (정상 동작 중)";
        state.ui.healthAlertBar.className = "health-alert-bar";
    } else if (state.health > 40) {
        state.ui.gaugeFill.classList.add('text-warning');
        state.ui.systemStatus.innerText = "점검 필요 (ATTN REQ)";
        state.ui.systemStatus.className = "value text-warning";
        state.ui.healthAlertBar.innerText = "상태: 경미한 부식 관찰됨 (방청 및 세척 정비 필요)";
        state.ui.healthAlertBar.className = "health-alert-bar warning";
        
        triggerMaintenanceFlash(true);
    } else {
        state.ui.gaugeFill.classList.add('text-danger');
        state.ui.systemStatus.innerText = "위험 상황 (DANGER)";
        state.ui.systemStatus.className = "value text-danger";
        state.ui.healthAlertBar.innerText = "상태: 한계 부식 발생 (정비 중단 및 즉각 교체)";
        state.ui.healthAlertBar.className = "health-alert-bar danger";
        
        triggerMaintenanceFlash(true);
    }
}

function triggerMaintenanceFlash(enable) {
    if (state.activeScenario === 'wing-joint') {
        const btn = document.getElementById('maint-cpc');
        if (btn) {
            if (enable && state.maint.cpcActiveTime === 0) btn.classList.add('alert-flash');
            else btn.classList.remove('alert-flash');
        }
    } else if (state.activeScenario === 'landing-gear') {
        const btn = document.getElementById('maint-replating');
        if (btn) {
            if (enable && state.maint.platingThickness === 0) btn.classList.add('alert-flash');
            else btn.classList.remove('alert-flash');
        }
    } else if (state.activeScenario === 'engine-exhaust') {
        const btn = document.getElementById('maint-tbc');
        if (btn) {
            if (enable && state.maint.tbcIntegrity < 50) btn.classList.add('alert-flash');
            else btn.classList.remove('alert-flash');
        }
    }
}

// --- MACRO VIEW SVG DRAWING ---
function updateMacroVisuals() {
    let svg = '';
    const h = state.health;
    const corrosionSeverity = (100.0 - h) / 100.0;
    
    if (state.activeScenario === 'wing-joint') {
        const AlColor = `rgb(${210 - corrosionSeverity*50}, ${215 - corrosionSeverity*50}, ${225 - corrosionSeverity*50})`;
        const boltColor = state.variables.wingBoltMetal === 'carbon-steel' ? '#556170' : 
                          (state.variables.wingBoltMetal === 'stainless-steel' ? '#9ab0c2' : '#73839c');
        const whitePowderOpacity = corrosionSeverity * 1.0;
        
        svg = `
            <svg class="macro-svg" viewBox="0 0 400 150">
                <defs>
                    <radialGradient id="corrosion-glow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.8"/>
                        <stop offset="100%" stop-color="#cccccc" stop-opacity="0"/>
                    </radialGradient>
                </defs>
                <rect x="20" y="50" width="160" height="30" fill="${AlColor}" stroke="#a2b0c4" stroke-width="2" class="anode-part"/>
                <rect x="220" y="50" width="160" height="30" fill="${AlColor}" stroke="#a2b0c4" stroke-width="2" class="anode-part"/>
                <rect x="100" y="80" width="200" height="15" fill="${AlColor}" stroke="#a2b0c4" stroke-width="1"/>
                
                ${state.variables.wingSealant ? `
                    <line x1="100" y1="80" x2="300" y2="80" stroke="#a855f7" stroke-width="3" stroke-linecap="round"/>
                ` : ''}
                
                <rect x="182" y="30" width="36" height="70" fill="${boltColor}" stroke="#2e3842" stroke-width="1.5"/>
                <path d="M 170 30 L 182 10 L 218 10 L 230 30 Z" fill="${boltColor}" stroke="#2e3842" stroke-width="1.5"/>
                <rect x="175" y="95" width="50" height="15" fill="${boltColor}" stroke="#2e3842" stroke-width="1.5"/>
                
                ${corrosionSeverity > 0.1 ? `
                    <path d="M 175 50 Q 170 65 178 80" stroke="#f0a500" stroke-width="2" fill="none" opacity="${corrosionSeverity}"/>
                    <path d="M 225 50 Q 230 65 222 80" stroke="#f0a500" stroke-width="2" fill="none" opacity="${corrosionSeverity}"/>
                    <ellipse cx="165" cy="50" rx="${15 * corrosionSeverity}" ry="${8 * corrosionSeverity}" fill="url(#corrosion-glow)" opacity="${whitePowderOpacity}"/>
                    <ellipse cx="235" cy="50" rx="${15 * corrosionSeverity}" ry="${8 * corrosionSeverity}" fill="url(#corrosion-glow)" opacity="${whitePowderOpacity}"/>
                    <circle cx="178" cy="78" r="${6 * corrosionSeverity}" fill="#ffffff" opacity="${whitePowderOpacity}" stroke="#e2e8f0" stroke-width="0.5"/>
                    <circle cx="222" cy="78" r="${6 * corrosionSeverity}" fill="#ffffff" opacity="${whitePowderOpacity}" stroke="#e2e8f0" stroke-width="0.5"/>
                ` : ''}
                
                <text x="50" y="140" font-family="Rajdhani" font-size="12" fill="#64748b" font-weight="600">Al 외판 (알루미늄 스킨)</text>
                <text x="310" y="140" font-family="Rajdhani" font-size="12" fill="#64748b" font-weight="600">Al 외판 (알루미늄 스킨)</text>
                <text x="235" y="25" font-family="Rajdhani" font-size="12" fill="${boltColor}" font-weight="600">${state.variables.wingBoltMetal.toUpperCase()} 재질 볼트</text>
            </svg>
        `;
    } else if (state.activeScenario === 'landing-gear') {
        let platingColor = '#cbd5e1';
        let platingLabel = '도금막 없음';
        
        if (state.maint.platingThickness > 0) {
            if (state.variables.gearPlating === 'cadmium') {
                platingColor = 'rgba(234, 179, 8, 0.8)';
                platingLabel = `카드뮴 도금 적용됨 (${state.maint.platingThickness.toFixed(1)}μm)`;
            } else if (state.variables.gearPlating === 'zinc-nickel') {
                platingColor = 'rgba(100, 149, 237, 0.8)';
                platingLabel = `아연-니켈 도금 적용됨 (${state.maint.platingThickness.toFixed(1)}μm)`;
            }
        }
        
        const steelColor = `rgb(${160 - corrosionSeverity*70}, ${100 - corrosionSeverity*90}, ${90 - corrosionSeverity*80})`;
        
        svg = `
            <svg class="macro-svg" viewBox="0 0 400 150">
                <rect x="30" y="40" width="140" height="70" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
                <rect x="25" y="35" width="10" height="80" fill="#94a3b8" stroke="#475569"/>
                <rect x="170" y="55" width="200" height="40" fill="${steelColor}" stroke="#334155" stroke-width="1.5"/>
                
                ${state.maint.platingThickness > 0 ? `
                    <rect x="170" y="52" width="200" height="3" fill="${platingColor}" opacity="1"/>
                    <rect x="170" y="95" width="200" height="3" fill="${platingColor}" opacity="1"/>
                ` : ''}
                
                ${state.maint.platingThickness === 0 && corrosionSeverity > 0.1 ? `
                    <ellipse cx="220" cy="65" rx="${20*corrosionSeverity}" ry="${5*corrosionSeverity}" fill="#b91c1c" opacity="${corrosionSeverity}"/>
                    <ellipse cx="300" cy="80" rx="${30*corrosionSeverity}" ry="${7*corrosionSeverity}" fill="#991b1b" opacity="${corrosionSeverity}"/>
                    <circle cx="250" cy="75" r="${4*corrosionSeverity}" fill="#781a1a"/>
                    <circle cx="340" cy="65" r="${8*corrosionSeverity}" fill="#991b1b" opacity="${corrosionSeverity}"/>
                ` : ''}
                
                ${state.maint.cpcActiveTime > 0 ? `
                    <rect x="168" y="50" width="204" height="50" fill="rgba(56, 189, 248, 0.15)" stroke="#0ea5e9" stroke-width="1" stroke-dasharray="4 2" rx="4"/>
                ` : ''}

                <text x="50" y="80" font-family="Rajdhani" font-size="12" fill="#475569" font-weight="600">실린더 하우징</text>
                <text x="230" y="125" font-family="Rajdhani" font-size="12" fill="#475569" font-weight="600">고장력강 피스톤 완충 축 (Steel)</text>
                <text x="210" y="25" font-family="Rajdhani" font-size="11" fill="var(--text-secondary)" font-weight="600">방청 보호막 상태: ${platingLabel}</text>
            </svg>
        `;
    } else if (state.activeScenario === 'engine-exhaust') {
        const temp = parseFloat(state.variables.engineTemp);
        let glowR = 0;
        let glowG = 0;
        if (temp > 700) {
            glowR = Math.min(255, (temp - 700) * 0.5);
            glowG = Math.min(120, (temp - 900) * 0.3);
            if (glowG < 0) glowG = 0;
        }
        
        let metalBaseColor = state.variables.engineMetal === 'stainless-steel' ? 'rgb(200, 205, 215)' : 'rgb(140, 150, 165)';
        if (glowR > 0) {
            metalBaseColor = `rgb(${Math.min(255, 140 + glowR)}, ${Math.max(0, 150 - glowR/2 + glowG)}, ${Math.max(0, 165 - glowR)})`;
        }
        
        let tbcShell = '';
        if (state.maint.tbcIntegrity > 0) {
            tbcShell = `stroke="rgba(217, 119, 6, ${state.maint.tbcIntegrity / 100}) " stroke-width="4"`;
        }
        
        let oxideScale = '';
        if (corrosionSeverity > 0.1) {
            const scaleColor = state.variables.engineMetal === 'stainless-steel' ? '#5c4d42' : '#2e3b2e';
            oxideScale = `
                <path d="M 180 20 C 200 40, 220 80, 210 130 C 170 120, 140 100, 160 20 Z" fill="${scaleColor}" opacity="${corrosionSeverity * 0.8}"/>
            `;
        }
        
        svg = `
            <svg class="macro-svg" viewBox="0 0 400 150">
                <defs>
                    <linearGradient id="gas-flow" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="#ef4444" stop-opacity="0.3"/>
                        <stop offset="50%" stop-color="#f59e0b" stop-opacity="0.1"/>
                        <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"/>
                    </linearGradient>
                </defs>
                <rect x="0" y="10" width="400" height="130" fill="url(#gas-flow)"/>
                
                <path d="M 180 20 C 200 40, 220 80, 210 130 C 170 120, 140 100, 160 20 Z" fill="${metalBaseColor}" stroke="#334155" stroke-width="1.5" ${tbcShell}/>
                <rect x="175" y="125" width="45" height="15" fill="#475569" stroke="#1e293b"/>
                
                ${oxideScale}
                
                ${corrosionSeverity > 0.4 ? `
                    <line x1="180" y1="50" x2="195" y2="55" stroke="#b91c1c" stroke-width="1.5"/>
                    <line x1="195" y1="55" x2="190" y2="70" stroke="#b91c1c" stroke-width="1.5"/>
                    <line x1="170" y1="90" x2="185" y2="85" stroke="#b91c1c" stroke-width="1.5"/>
                    <rect x="230" y="60" width="6" height="4" fill="#3f3f46" transform="rotate(25)" opacity="${corrosionSeverity}"/>
                    <rect x="220" y="90" width="4" height="4" fill="#3f3f46" opacity="${corrosionSeverity}"/>
                ` : ''}

                <text x="10" y="30" font-family="Rajdhani" font-size="12" fill="#ef4444" font-weight="600">초고온 배기 연소 가스 유동 (${temp}°C)</text>
                <text x="235" y="140" font-family="Rajdhani" font-size="12" fill="#475569" font-weight="600">터빈 블레이드 날개 깃</text>
                ${state.maint.tbcIntegrity > 0 ? `
                    <text x="235" y="120" font-family="Rajdhani" font-size="10" fill="#d97706" font-weight="600">세라믹 열막(TBC) 건전도: ${Math.ceil(state.maint.tbcIntegrity)}%</text>
                ` : ''}
            </svg>
        `;
    }
    
    state.ui.macroRenderArea.innerHTML = svg;
}

// --- MICRO VIEW PARTICLES & CANVAS ANIMATION ---
const particles = [];
let oxygenMolecules = [];
let hydroxideIons = [];
let metalIons = [];
let electrons = [];
let precipitates = [];

function initMicroParticles() {
    particles.length = 0;
    oxygenMolecules = [];
    hydroxideIons = [];
    metalIons = [];
    electrons = [];
    precipitates = [];
    
    const w = state.ui.canvas.width;
    const h = state.ui.canvas.height;
    
    if (state.activeScenario === 'wing-joint') {
        for (let i = 0; i < 15; i++) {
            oxygenMolecules.push({
                x: w/2 + (Math.random() - 0.5) * 80,
                y: Math.random() * h,
                vx: (Math.random() - 0.5) * 0.4,
                vy: (Math.random() - 0.5) * 0.4,
                r: 5
            });
        }
    } else if (state.activeScenario === 'landing-gear') {
        for (let i = 0; i < 15; i++) {
            oxygenMolecules.push({
                x: Math.random() * w,
                y: Math.random() * (h/2),
                vx: (Math.random() - 0.5) * 0.4,
                vy: (Math.random() - 0.5) * 0.4,
                r: 5
            });
        }
    } else if (state.activeScenario === 'engine-exhaust') {
        for (let i = 0; i < 20; i++) {
            oxygenMolecules.push({
                x: w/2 + Math.random() * (w/2),
                y: Math.random() * h,
                vx: - (Math.random() * 0.8 + 0.3),
                vy: (Math.random() - 0.5) * 0.6,
                r: 4
            });
        }
    }
}

function updateMicroPhysics(dt) {
    const w = state.ui.canvas.width;
    const h = state.ui.canvas.height;
    const isWorking = state.isRunning;
    const rateScale = state.ionizationSpeed;
    
    // --- SCENARIO 1: WING JOINT ---
    if (state.activeScenario === 'wing-joint') {
        const anodeBoundary = w * 0.25;
        const cathodeBoundary = w * 0.75;
        
        oxygenMolecules.forEach(o => {
            o.x += o.vx;
            o.y += o.vy;
            if (o.y < 5 || o.y > h - 5) o.vy *= -1;
            if (o.x < anodeBoundary + 5) { o.x = anodeBoundary + 5; o.vx *= -1; }
            
            if (o.x > cathodeBoundary - 5) {
                o.x = anodeBoundary + (Math.random() * 50);
                o.y = Math.random() * h;
                
                if (isWorking) {
                    for (let j = 0; j < 2; j++) {
                        hydroxideIons.push({
                            x: cathodeBoundary - 5,
                            y: o.y + (Math.random() - 0.5) * 15,
                            vx: - (Math.random() * 0.3 + 0.2),
                            vy: (Math.random() - 0.5) * 0.3,
                            r: 4
                        });
                    }
                }
            }
        });
        
        if (isWorking && Math.random() < 0.08 * rateScale) {
            metalIons.push({
                x: anodeBoundary + 2,
                y: Math.random() * h,
                vx: (Math.random() * 0.3 + 0.2),
                vy: (Math.random() - 0.5) * 0.3,
                r: 4
            });
            
            for(let j=0; j<3; j++) {
                electrons.push({
                    x: anodeBoundary - 10,
                    y: Math.random() * h,
                    pathStep: 0,
                    speed: Math.random() * 1.5 + 1.0
                });
            }
        }
        
        metalIons.forEach((m) => {
            m.x += m.vx;
            m.y += m.vy;
            if (m.y < 5 || m.y > h - 5) m.vy *= -1;
            if (m.x > cathodeBoundary) m.vx *= -1;
        });
        
        hydroxideIons.forEach((oh) => {
            oh.x += oh.vx;
            oh.y += oh.vy;
            if (oh.y < 5 || oh.y > h - 5) oh.vy *= -1;
            if (oh.x < anodeBoundary) oh.vx *= -1;
        });
        
        for (let i = metalIons.length - 1; i >= 0; i--) {
            const m = metalIons[i];
            for (let j = hydroxideIons.length - 1; j >= 0; j--) {
                const oh = hydroxideIons[j];
                const dx = m.x - oh.x;
                const dy = m.y - oh.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                
                if (dist < 8) {
                    precipitates.push({
                        x: (m.x + oh.x) / 2,
                        y: (m.y + oh.y) / 2,
                        vy: 0.15 + Math.random()*0.1,
                        vx: (Math.random() - 0.5) * 0.1,
                        opacity: 1.0,
                        r: 6
                    });
                    
                    metalIons.splice(i, 1);
                    hydroxideIons.splice(j, 1);
                    break;
                }
            }
        }
        
        precipitates.forEach((p) => {
            p.y += p.vy;
            p.x += p.vx;
            if (p.y > h - 10) {
                p.vy = 0;
                p.vx = 0;
                p.opacity -= 0.002;
            }
        });
        for (let i = precipitates.length - 1; i >= 0; i--) {
            if (precipitates[i].opacity <= 0) precipitates.splice(i, 1);
        }
        
        electrons.forEach((e) => {
            if (e.pathStep === 0) {
                e.y -= e.speed;
                if (e.y < 15) {
                    e.y = 15;
                    e.pathStep = 1;
                }
            } else if (e.pathStep === 1) {
                e.x += e.speed;
                if (e.x > cathodeBoundary + 10) {
                    e.x = cathodeBoundary + 10;
                    e.pathStep = 2;
                }
            } else if (e.pathStep === 2) {
                e.y += e.speed;
                if (e.y > h - 15) {
                    e.pathStep = 3;
                }
            }
        });
        for (let i = electrons.length - 1; i >= 0; i--) {
            if (electrons[i].pathStep === 3) electrons.splice(i, 1);
        }
    }
    
    // --- SCENARIO 2: LANDING GEAR ---
    else if (state.activeScenario === 'landing-gear') {
        const solutionLevel = h * 0.65;
        const platingLevel = state.maint.platingThickness > 0 ? solutionLevel + 12 : solutionLevel;
        
        oxygenMolecules.forEach(o => {
            o.x += o.vx;
            o.y += o.vy;
            
            if (o.x < 5 || o.x > w - 5) o.vx *= -1;
            if (o.y < 5) o.vy *= -1;
            
            if (o.y > solutionLevel - 5) {
                o.vy = Math.min(0.2, o.vy);
            }
            
            if (o.y > platingLevel - 5) {
                o.y = 5 + Math.random()*10;
                o.x = Math.random()*w;
                
                if (isWorking) {
                    hydroxideIons.push({
                        x: o.x,
                        y: platingLevel - 6,
                        vx: (Math.random() - 0.5) * 0.4,
                        vy: - (Math.random() * 0.2 + 0.1),
                        r: 4
                    });
                }
            }
        });
        
        if (isWorking && Math.random() < 0.1 * rateScale) {
            const spawnY = platingLevel;
            const spawnX = Math.random() * w;
            
            if (state.maint.platingThickness > 0) {
                metalIons.push({
                    x: spawnX,
                    y: spawnY,
                    vx: (Math.random() - 0.5) * 0.4,
                    vy: - (Math.random() * 0.3 + 0.1),
                    r: 4,
                    isPlatingIon: true
                });
            } else {
                metalIons.push({
                    x: spawnX,
                    y: spawnY,
                    vx: (Math.random() - 0.5) * 0.4,
                    vy: - (Math.random() * 0.3 + 0.1),
                    r: 4,
                    isPlatingIon: false
                });
            }
            
            electrons.push({
                x: spawnX,
                y: spawnY - 2,
                vy: -Math.random()*1,
                vx: (Math.random() - 0.5)*0.5,
                life: 30
            });
        }
        
        metalIons.forEach(m => {
            m.x += m.vx;
            m.y += m.vy;
            if (m.x < 5 || m.x > w - 5) m.vx *= -1;
            if (m.y < 5) m.vy = 0.1;
        });
        
        hydroxideIons.forEach(oh => {
            oh.x += oh.vx;
            oh.y += oh.vy;
            if (oh.x < 5 || oh.x > w - 5) oh.vx *= -1;
            if (oh.y < 5) oh.vy = 0.1;
        });
        
        for (let i = metalIons.length - 1; i >= 0; i--) {
            const m = metalIons[i];
            for (let j = hydroxideIons.length - 1; j >= 0; j--) {
                const oh = hydroxideIons[j];
                const dx = m.x - oh.x;
                const dy = m.y - oh.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                
                if (dist < 8) {
                    precipitates.push({
                        x: (m.x + oh.x) / 2,
                        y: (m.y + oh.y) / 2,
                        vy: 0.1,
                        vx: (Math.random() - 0.5) * 0.1,
                        opacity: 1.0,
                        r: 5,
                        isRedRust: !m.isPlatingIon
                    });
                    
                    metalIons.splice(i, 1);
                    hydroxideIons.splice(j, 1);
                    break;
                }
            }
        }
        
        precipitates.forEach(p => {
            p.y += p.vy;
            p.x += p.vx;
            if (p.y > platingLevel - 5) {
                p.vy = 0;
                p.vx = 0;
                p.opacity -= 0.003;
            }
        });
        for (let i = precipitates.length - 1; i >= 0; i--) {
            if (precipitates[i].opacity <= 0) precipitates.splice(i, 1);
        }
        
        electrons.forEach(e => {
            e.x += e.vx;
            e.y += e.vy;
            e.life--;
        });
        for (let i = electrons.length - 1; i >= 0; i--) {
            if (electrons[i].life <= 0) electrons.splice(i, 1);
        }
    }
    
    // --- SCENARIO 3: ENGINE EXHAUST ---
    else if (state.activeScenario === 'engine-exhaust') {
        const metalBoundary = w * 0.45;
        
        oxygenMolecules.forEach(o => {
            o.x += o.vx;
            o.y += o.vy;
            if (o.y < 5 || o.y > h - 5) o.vy *= -1;
            
            if (o.x < metalBoundary + 5) {
                o.x = w - 10 - Math.random() * 50;
                o.y = Math.random() * h;
                
                if (isWorking) {
                    precipitates.push({
                        x: metalBoundary + (Math.random() - 0.5)*10,
                        y: o.y,
                        vx: 0,
                        vy: 0,
                        life: 120,
                        r: 3
                    });
                }
            }
        });
        
        precipitates.forEach(p => {
            p.life--;
        });
        for (let i = precipitates.length - 1; i >= 0; i--) {
            if (precipitates[i].life <= 0) precipitates.splice(i, 1);
        }
    }
}

function renderMicroView() {
    const ctx = state.ui.ctx;
    const w = state.ui.canvas.width;
    const h = state.ui.canvas.height;
    
    ctx.clearRect(0, 0, w, h);
    
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 15) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
    }
    for (let y = 0; y < h; y += 15) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
    }
    
    if (state.activeScenario === 'wing-joint') {
        const anodeBoundary = w * 0.25;
        const cathodeBoundary = w * 0.75;
        
        ctx.fillStyle = 'rgba(235, 245, 255, 0.4)';
        ctx.fillRect(anodeBoundary, 0, cathodeBoundary - anodeBoundary, h);
        
        if (state.maint.cpcActiveTime > 0) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.fillRect(anodeBoundary, 0, 8, h);
            ctx.fillRect(cathodeBoundary - 8, 0, 8, h);
            
            ctx.strokeStyle = '#0ea5e9';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(anodeBoundary + 4, 0); ctx.lineTo(anodeBoundary + 4, h);
            ctx.moveTo(cathodeBoundary - 4, 0); ctx.lineTo(cathodeBoundary - 4, h);
            ctx.stroke();
            
            ctx.fillStyle = '#0ea5e9';
            ctx.font = '9px Rajdhani';
            ctx.fillText('CPC 수분 차단막 작동 중', anodeBoundary + 12, 15);
        }
        
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(0, 0, anodeBoundary, h);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, anodeBoundary, h);
        
        const boltColor = state.variables.wingBoltMetal === 'carbon-steel' ? '#94a3b8' : 
                          (state.variables.wingBoltMetal === 'stainless-steel' ? '#cbd5e1' : '#64748b');
        ctx.fillStyle = boltColor;
        ctx.fillRect(cathodeBoundary, 0, w - cathodeBoundary, h);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(cathodeBoundary, 0, w - cathodeBoundary, h);
        
        ctx.fillStyle = '#94a3b8';
        for (let x = 15; x < anodeBoundary - 10; x += 16) {
            for (let y = 15; y < h - 10; y += 16) {
                ctx.beginPath();
                ctx.arc(x, y, 5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        
        ctx.fillStyle = '#475569';
        for (let x = cathodeBoundary + 15; x < w - 10; x += 16) {
            for (let y = 15; y < h - 10; y += 16) {
                ctx.beginPath();
                ctx.arc(x, y, 5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(anodeBoundary - 10, 30);
        ctx.lineTo(anodeBoundary - 10, 15);
        ctx.lineTo(cathodeBoundary + 10, 15);
        ctx.lineTo(cathodeBoundary + 10, 30);
        ctx.stroke();
        
        ctx.fillStyle = '#2563eb';
        oxygenMolecules.forEach(o => {
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.r, 0, Math.PI*2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 7px Inter';
            ctx.fillText('O₂', o.x - 4, o.y + 3);
            ctx.fillStyle = '#2563eb';
        });
        
        metalIons.forEach(m => {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = 'rgba(0, 136, 204, 0.5)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r, 0, Math.PI*2);
            ctx.fill();
            ctx.stroke();
            
            ctx.fillStyle = '#0284c7';
            ctx.font = '6px Inter';
            ctx.fillText('Al³⁺', m.x - 5, m.y + 2);
        });
        
        ctx.fillStyle = '#059669';
        hydroxideIons.forEach(oh => {
            ctx.beginPath();
            ctx.arc(oh.x, oh.y, oh.r, 0, Math.PI*2);
            ctx.fill();
            
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 5px Inter';
            ctx.fillText('OH⁻', oh.x - 4, oh.y + 2);
            ctx.fillStyle = '#059669';
        });
        
        precipitates.forEach(p => {
            ctx.fillStyle = `rgba(240, 244, 248, ${p.opacity})`;
            ctx.strokeStyle = `rgba(180, 185, 200, ${p.opacity})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
            ctx.arc(p.x - 3, p.y + 2, p.r*0.7, 0, Math.PI*2);
            ctx.arc(p.x + 3, p.y + 2, p.r*0.7, 0, Math.PI*2);
            ctx.fill();
            ctx.stroke();
        });
        
        electrons.forEach(e => {
            ctx.fillStyle = '#fbbf24';
            ctx.shadowColor = '#fbbf24';
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.arc(e.x, e.y, 3, 0, Math.PI*2);
            ctx.fill();
            ctx.shadowBlur = 0;
        });
    }
    
    else if (state.activeScenario === 'landing-gear') {
        const solutionLevel = h * 0.55;
        
        ctx.fillStyle = 'rgba(224, 242, 254, 0.4)';
        ctx.fillRect(0, solutionLevel, w, h - solutionLevel);
        
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, h - 35, w, 35);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, h - 35); ctx.lineTo(w, h - 35);
        ctx.stroke();
        
        ctx.fillStyle = '#334155';
        for (let x = 10; x < w; x += 20) {
            for (let y = h - 25; y < h; y += 15) {
                ctx.beginPath();
                ctx.arc(x, y, 4, 0, Math.PI*2);
                ctx.fill();
            }
        }
        
        if (state.maint.platingThickness > 0) {
            const platingColor = state.variables.gearPlating === 'cadmium' ? 'rgba(234, 179, 8, 0.85)' : 'rgba(100, 149, 237, 0.85)';
            ctx.fillStyle = platingColor;
            ctx.fillRect(0, h - 45, w, 10);
            ctx.strokeStyle = 'rgba(0,0,0,0.1)';
            ctx.lineWidth = 1;
            ctx.strokeRect(0, h - 45, w, 10);
            
            ctx.fillStyle = state.variables.gearPlating === 'cadmium' ? '#ca8a04' : '#2563eb';
            for (let x = 8; x < w; x += 16) {
                ctx.beginPath();
                ctx.arc(x, h - 40, 3, 0, Math.PI*2);
                ctx.fill();
            }
        }
        
        if (state.maint.cpcActiveTime > 0) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.3)';
            ctx.fillRect(0, solutionLevel - 4, w, 8);
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, solutionLevel); ctx.lineTo(w, solutionLevel);
            ctx.stroke();
            
            ctx.fillStyle = '#ca8a04';
            ctx.font = '9px Rajdhani';
            ctx.fillText('그리스 방청 보호막 작동 중', 10, solutionLevel - 8);
        }
        
        ctx.fillStyle = '#2563eb';
        oxygenMolecules.forEach(o => {
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.r, 0, Math.PI*2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 7px Inter';
            ctx.fillText('O₂', o.x - 4, o.y + 3);
            ctx.fillStyle = '#2563eb';
        });
        
        ctx.fillStyle = '#059669';
        hydroxideIons.forEach(oh => {
            ctx.beginPath();
            ctx.arc(oh.x, oh.y, oh.r, 0, Math.PI*2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 5px Inter';
            ctx.fillText('OH⁻', oh.x - 4, oh.y + 2);
            ctx.fillStyle = '#059669';
        });
        
        metalIons.forEach(m => {
            if (m.isPlatingIon) {
                ctx.fillStyle = state.variables.gearPlating === 'cadmium' ? '#fef08a' : '#bfdbfe';
                ctx.strokeStyle = state.variables.gearPlating === 'cadmium' ? '#eab308' : '#3b82f6';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(m.x, m.y, m.r, 0, Math.PI*2);
                ctx.fill();
                ctx.stroke();
                
                ctx.fillStyle = '#854d0e';
                ctx.font = '5px Inter';
                ctx.fillText(state.variables.gearPlating === 'cadmium' ? 'Cd²⁺' : 'Zn²⁺', m.x - 5, m.y + 2);
            } else {
                ctx.fillStyle = '#ea580c';
                ctx.strokeStyle = '#9a3412';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(m.x, m.y, m.r, 0, Math.PI*2);
                ctx.fill();
                ctx.stroke();
                
                ctx.fillStyle = '#ffffff';
                ctx.font = '5px Inter';
                ctx.fillText('Fe²⁺', m.x - 5, m.y + 2);
            }
        });
        
        precipitates.forEach(p => {
            if (p.isRedRust) {
                ctx.fillStyle = `rgba(185, 28, 28, ${p.opacity})`;
                ctx.strokeStyle = `rgba(127, 29, 29, ${p.opacity})`;
            } else {
                ctx.fillStyle = `rgba(241, 245, 249, ${p.opacity})`;
                ctx.strokeStyle = `rgba(203, 213, 225, ${p.opacity})`;
            }
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
            ctx.fill();
            ctx.stroke();
        });
        
        electrons.forEach(e => {
            ctx.fillStyle = `rgba(251, 191, 36, ${e.life / 30})`;
            ctx.beginPath();
            ctx.arc(e.x, e.y, 2, 0, Math.PI*2);
            ctx.fill();
        });
    }
    
    else if (state.activeScenario === 'engine-exhaust') {
        const metalBoundary = w * 0.40;
        const gasGrad = ctx.createLinearGradient(metalBoundary, 0, w, 0);
        const temp = parseFloat(state.variables.engineTemp);
        let glowColor = 'rgba(239, 68, 68, 0.15)';
        if (temp > 1000) glowColor = 'rgba(239, 68, 68, 0.35)';
        else if (temp > 800) glowColor = 'rgba(245, 158, 11, 0.25)';
        
        gasGrad.addColorStop(0, glowColor);
        gasGrad.addColorStop(1, 'rgba(239, 68, 68, 0.0)');
        ctx.fillStyle = gasGrad;
        ctx.fillRect(metalBoundary, 0, w - metalBoundary, h);
        
        const metalColor = state.variables.engineMetal === 'stainless-steel' ? '#cbd5e1' : '#94a3b8';
        ctx.fillStyle = metalColor;
        ctx.fillRect(0, 0, metalBoundary, h);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, metalBoundary, h);
        
        ctx.fillStyle = '#475569';
        for (let x = 15; x < metalBoundary - 10; x += 18) {
            for (let y = 15; y < h - 10; y += 18) {
                ctx.beginPath();
                ctx.arc(x, y, 5, 0, Math.PI*2);
                ctx.fill();
            }
        }
        
        if (state.maint.tbcIntegrity > 0) {
            const opacity = state.maint.tbcIntegrity / 100;
            ctx.fillStyle = `rgba(217, 119, 6, ${opacity * 0.8})`;
            ctx.fillRect(metalBoundary, 0, 15, h);
            ctx.strokeStyle = `rgba(180, 83, 9, ${opacity})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(metalBoundary, 0, 15, h);
            
            ctx.strokeStyle = `rgba(255, 255, 255, ${opacity * 0.4})`;
            ctx.lineWidth = 1;
            for (let y = 10; y < h; y += 20) {
                ctx.beginPath();
                ctx.moveTo(metalBoundary, y);
                ctx.lineTo(metalBoundary + 15, y + 5);
                ctx.stroke();
            }
            
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 8px Rajdhani';
            ctx.fillText('YSZ 세라믹 열차단 코팅', metalBoundary + 2, h/2);
        }
        
        const scaleThickness = Math.min(25, (100.0 - state.health) * 0.3);
        if (scaleThickness > 1) {
            const scaleOffset = state.maint.tbcIntegrity > 0 ? 15 : 0;
            ctx.fillStyle = state.variables.engineMetal === 'stainless-steel' ? '#78350f' : '#064e3b';
            ctx.fillRect(metalBoundary + scaleOffset, 0, scaleThickness, h);
            
            ctx.fillStyle = 'rgba(0,0,0,0.15)';
            for (let y = 5; y < h; y += 12) {
                ctx.fillRect(metalBoundary + scaleOffset + Math.random()*scaleThickness, y, 3, 3);
            }
            
            ctx.fillStyle = '#ffffff';
            ctx.font = '6px Inter';
            ctx.fillText(state.variables.engineMetal === 'stainless-steel' ? 'Cr₂O₃ 보호 산화층' : 'NiO 보호 산화층', metalBoundary + scaleOffset + 2, 25);
        }
        
        ctx.fillStyle = '#ef4444';
        oxygenMolecules.forEach(o => {
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.r, 0, Math.PI*2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 6px Inter';
            ctx.fillText('O₂', o.x - 3, o.y + 2);
            ctx.fillStyle = '#ef4444';
        });
        
        precipitates.forEach(p => {
            ctx.fillStyle = '#fbbf24';
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r + Math.sin(p.life / 10)*1, 0, Math.PI*2);
            ctx.fill();
            ctx.shadowBlur = 0;
        });
    }
}
