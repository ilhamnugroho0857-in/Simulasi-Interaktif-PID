// --- Variabel State (Fisika & PID) ---
        let systemOn = false;
        let simSpeed = 1;
        const AMBIENT_TEMP = 30.0;
        let actualTemp = AMBIENT_TEMP;
        let setpoint = 100.0;
        let heaterPower = 0.0;

        // Parameter Fisika FOPDT
        const dt = 0.1;
        const PROCESS_GAIN = 1.8;
        const TIME_CONSTANT = 8.0;
        const DEAD_TIME = 2.0;
        const DEAD_TIME_STEPS = Math.max(1, Math.round(DEAD_TIME / dt));
        let powerHistory = Array(DEAD_TIME_STEPS).fill(0);

        // Parameter PID
        let kp = 1.5;
        let ti = 5.0;
        let td = 0.5;

        const DERIVATIVE_FILTER_COEFF = 0.2;

        let integralSum = 0;
        let lastPV = AMBIENT_TEMP;
        let lastDTerm = 0;

        // Metrik Performa
        let maxOvershoot = 0;

        // Variabel Data History untuk Grafik
        const MAX_HISTORY = 100;
        let timeData = [];
        let tempData = [];
        let setpointData = [];
        let currentTimeStep = 0;

        // Variabel Data History Khusus CSV
        let sessionLog = [];
        let logStep = 0;
        let logTick = 0;
        let simTimeMs = Date.now();

        let isHovering = false;
        let hoverIndex = -1;

        // --- DOM Elements ---
        const uiActualTemp = document.getElementById('actual-temp-display');
        const uiPowerDisplay = document.getElementById('power-display');
        const uiHeaterFlame = document.getElementById('heater-flame');
        const uiThermometer = document.getElementById('thermometer-bar');
        const uiDrumContainer = document.getElementById('drum-container');
        const uiStatusIndicator = document.getElementById('status-indicator');
        const uiHeatFlow = document.getElementById('heat-flow');
        const uiWheel1 = document.getElementById('wheel1');
        const uiWheel2 = document.getElementById('wheel2');

        const uiGaugeNeedle = document.getElementById('gauge-needle');
        const uiConveyorIn = document.getElementById('conveyor-in');
        const uiConveyorOut = document.getElementById('conveyor-out');
        const uiExhaustSteam = document.getElementById('exhaust-steam');
        const uiMainCard = document.getElementById('main-plant-card');
        const uiPlantTitle = document.getElementById('plant-title');
        const uiPlantHeaderLine = document.getElementById('plant-header-line');

        const localSetpointInput = document.getElementById('local-setpoint');
        const webSetpointInput = document.getElementById('web-setpoint');

        const pSlider = document.getElementById('p-slider');
        const iSlider = document.getElementById('i-slider');
        const dSlider = document.getElementById('d-slider');
        const pInput = document.getElementById('p-input');
        const iInput = document.getElementById('i-input');
        const dInput = document.getElementById('d-input');

        const uiMetricError = document.getElementById('metric-error');
        const uiMetricOvershoot = document.getElementById('metric-overshoot');

        const canvas = document.getElementById('tempChart');
        const ctx = canvas.getContext('2d');
        const uiHistTime = document.getElementById('historian-time');
        const uiHistTemp = document.getElementById('historian-temp');
        const uiHistSetpoint = document.getElementById('historian-setpoint');

        // --- Event Log Variables ---
        const uiEventLog = document.getElementById('event-log');
        const MAX_LOGS = 50;
        let alarmActive = false;

        function logEvent(msg, type = 'text-slate-400') {
            if (!uiEventLog) return;
            const now = new Date();
            const pad = (n) => n.toString().padStart(2, '0');
            const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
            
            const li = document.createElement('li');
            li.className = type;
            li.innerText = `[${timeStr}] ${msg}`;
            
            uiEventLog.prepend(li);
            if (uiEventLog.children.length > MAX_LOGS) {
                uiEventLog.removeChild(uiEventLog.lastChild);
            }
        }

        // --- Event Listeners & Interactions ---

        window.setSimSpeed = function (speed) {
            simSpeed = speed;
            [1, 2, 5].forEach(s => {
                const btn = document.getElementById('btn-speed-' + s);
                if (s === speed) {
                    btn.className = "px-2 py-0.5 text-xs font-bold rounded bg-cyan-600 text-white border border-cyan-400 shadow-[0_0_8px_rgba(8,145,178,0.5)] transition-colors";
                } else {
                    btn.className = "px-2 py-0.5 text-xs font-bold rounded bg-slate-900 text-slate-400 border border-slate-700 hover:text-white transition-colors";
                }
            });
        };

        window.injectDisturbance = function () {
            if (!systemOn) return;
            actualTemp -= 15.0;
            if (actualTemp < AMBIENT_TEMP) actualTemp = AMBIENT_TEMP;

            uiDrumContainer.classList.add('translate-x-1', '-translate-y-1');
            setTimeout(() => {
                uiDrumContainer.classList.remove('translate-x-1', '-translate-y-1');
            }, 150);

            logEvent('Disturbance injected (-15°C)', 'text-orange-400');
        };

        window.togglePower = function () {
            systemOn = !systemOn;
            const toggle = document.getElementById('power-toggle');
            const btn = document.getElementById('power-btn');
            const exportBtn = document.getElementById('export-btn');

            if (systemOn) {
                toggle.style.transform = window.innerWidth < 768 ? 'translateX(28px)' : 'translateX(32px)';
                toggle.classList.remove('bg-red-500', 'shadow-[0_0_10px_rgba(239,68,68,0.8)]');
                toggle.classList.add('bg-green-400', 'shadow-[0_0_15px_rgba(74,222,128,0.9)]');
                btn.classList.remove('bg-red-900', 'border-red-500');
                btn.classList.add('bg-green-900', 'border-green-500');

                uiStatusIndicator.innerText = "ONLINE";
                uiStatusIndicator.className = "text-[10px] md:text-xs font-bold text-green-400 bg-green-950 px-2 py-1 rounded border border-green-800 neon-text-green";

                uiDrumContainer.classList.add('drum-active');
                uiWheel1.classList.add('wheel-spin');
                uiWheel2.classList.add('wheel-spin');
                uiConveyorIn.classList.add('conveyor-active');
                uiConveyorOut.classList.add('conveyor-active');

                sessionLog = [];
                logStep = 0;
                logTick = 0;
                simTimeMs = Date.now();
                maxOvershoot = 0;

                exportBtn.disabled = false;
                exportBtn.className = "text-xs font-bold bg-slate-800 hover:bg-emerald-900 hover:border-emerald-500 text-emerald-400 border border-slate-700 py-3 px-6 lg:py-2 lg:px-4 rounded transition-colors flex items-center";
                
                logEvent('SYSTEM ONLINE - PID Active', 'text-green-400');
            } else {
                toggle.style.transform = 'translateX(0)';
                toggle.classList.remove('bg-green-400', 'shadow-[0_0_15px_rgba(74,222,128,0.9)]');
                toggle.classList.add('bg-red-500', 'shadow-[0_0_10px_rgba(239,68,68,0.8)]');
                btn.classList.remove('bg-green-900', 'border-green-500');
                btn.classList.add('bg-red-900', 'border-red-500');

                uiDrumContainer.classList.remove('drum-active');
                uiWheel1.classList.remove('wheel-spin');
                uiWheel2.classList.remove('wheel-spin');
                uiConveyorIn.classList.remove('conveyor-active');
                uiConveyorOut.classList.remove('conveyor-active');
                uiExhaustSteam.style.opacity = "0";

                exportBtn.disabled = true;
                exportBtn.className = "text-xs font-bold bg-slate-800 text-slate-500 border border-slate-700 py-3 px-6 lg:py-2 lg:px-4 rounded transition-colors flex items-center cursor-not-allowed opacity-50";

                heaterPower = 0;

                logEvent('SYSTEM OFFLINE', 'text-red-400');
            }
        };

        window.applySetpoint = function (source, btnElement) {
            let inputEl = source === 'local' ? localSetpointInput : webSetpointInput;
            let otherInputEl = source === 'local' ? webSetpointInput : localSetpointInput;

            let parsedVal = parseFloat(inputEl.value);
            if (!isNaN(parsedVal) && inputEl.value.trim() !== "") {
                setpoint = parsedVal;
                otherInputEl.value = parsedVal;
                maxOvershoot = 0;

                let originalText = btnElement.innerText;
                let originalClasses = btnElement.className;
                btnElement.innerText = "OK!";
                btnElement.className = "w-full sm:w-auto bg-green-500 text-white font-bold py-3 sm:py-2 px-6 rounded transition-all duration-300 border border-green-400 shadow-[0_0_15px_rgba(34,197,94,0.8)] tracking-wider";

                logEvent(`Setpoint changed to ${parsedVal}°C via ${source === 'local' ? 'Local HMI' : 'Web Dashboard'}`, 'text-cyan-400');

                setTimeout(() => {
                    btnElement.innerText = originalText;
                    btnElement.className = originalClasses;
                }, 800);
            } else {
                inputEl.classList.add('border-red-500', 'animate-shake');
                logEvent(`WARNING: Invalid setpoint input!`, 'text-red-500 font-bold');
                setTimeout(() => inputEl.classList.remove('border-red-500', 'animate-shake'), 800);
            }
        };

        function syncPIDVisuals(source, type, value) {
            let val = parseFloat(value.toString().replace(',', '.'));
            if (isNaN(val)) return;

            if (type === 'kp') {
                if (source === 'slider') pInput.value = val.toFixed(2);
                else pSlider.value = val;
            } else if (type === 'ti') {
                if (source === 'slider') iInput.value = val.toFixed(2);
                else iSlider.value = val;
            } else if (type === 'td') {
                if (source === 'slider') dInput.value = val.toFixed(2);
                else dSlider.value = val;
            }
        }

        pSlider.addEventListener('input', (e) => syncPIDVisuals('slider', 'kp', e.target.value));
        pInput.addEventListener('input', (e) => syncPIDVisuals('input', 'kp', e.target.value));
        pInput.addEventListener('change', (e) => {
            let val = parseFloat(e.target.value.toString().replace(',', '.'));
            if (!isNaN(val)) e.target.value = val.toFixed(2);
        });

        iSlider.addEventListener('input', (e) => syncPIDVisuals('slider', 'ti', e.target.value));
        iInput.addEventListener('input', (e) => syncPIDVisuals('input', 'ti', e.target.value));
        iInput.addEventListener('change', (e) => {
            let val = parseFloat(e.target.value.toString().replace(',', '.'));
            if (!isNaN(val)) e.target.value = val.toFixed(2);
        });

        dSlider.addEventListener('input', (e) => syncPIDVisuals('slider', 'td', e.target.value));
        dInput.addEventListener('input', (e) => syncPIDVisuals('input', 'td', e.target.value));
        dInput.addEventListener('change', (e) => {
            let val = parseFloat(e.target.value.toString().replace(',', '.'));
            if (!isNaN(val)) e.target.value = val.toFixed(2);
        });

        window.applyPIDTuning = function (btnElement) {
            let pVal = parseFloat(pInput.value.toString().replace(',', '.'));
            let iVal = parseFloat(iInput.value.toString().replace(',', '.'));
            let dVal = parseFloat(dInput.value.toString().replace(',', '.'));

            if (!isNaN(pVal) && !isNaN(iVal) && !isNaN(dVal)) {
                kp = pVal;
                ti = iVal;
                td = dVal;

                let originalText = btnElement.innerText;
                let originalClasses = btnElement.className;
                btnElement.innerText = "TUNING APPLIED!";
                btnElement.className = "w-full mt-4 bg-green-500 text-white font-bold py-3 px-4 rounded transition-all duration-300 border border-green-400 shadow-[0_0_15px_rgba(34,197,94,0.8)] tracking-wide";

                logEvent(`PID Tuned: Kp=${kp}, Ti=${ti}, Td=${td}`, 'text-indigo-400');

                setTimeout(() => {
                    btnElement.innerText = originalText;
                    btnElement.className = originalClasses;
                }, 1000);
            }
        };

        canvas.addEventListener('mousemove', (e) => {
            if (tempData.length < 2) return;
            const rect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const width = canvas.width;

            let visualIdx = Math.round((mouseX / width) * (MAX_HISTORY - 1));
            let dataIdx = visualIdx - (MAX_HISTORY - tempData.length);

            if (dataIdx >= 0 && dataIdx < tempData.length) {
                hoverIndex = dataIdx;
                isHovering = true;
            } else {
                isHovering = false;
            }
            drawChart();
        });
        canvas.addEventListener('mouseleave', () => {
            isHovering = false;
            drawChart();
        });

        // --- Fungsi Utama Simulasi ---

        function updatePhysics() {
            if (!systemOn) heaterPower = 0;

            powerHistory.push(heaterPower);
            let delayedPower = powerHistory.shift();

            let targetTemp = AMBIENT_TEMP + (delayedPower * PROCESS_GAIN);
            let rate = dt / TIME_CONSTANT;
            let coolingFactor = systemOn ? 1 : 1.5;

            const noise = (Math.random() - 0.5) * 0.2;

            actualTemp = actualTemp + rate * coolingFactor * (targetTemp - actualTemp) + noise;

            if (actualTemp < AMBIENT_TEMP) actualTemp = AMBIENT_TEMP;
        }

        function calculatePID() {
            if (!systemOn) {
                heaterPower = 0;
                integralSum = 0;
                lastPV = actualTemp;
                lastDTerm = 0;
                return;
            }

            let error = setpoint - actualTemp;

            let pTerm = kp * error;

            if (ti > 0) {
                integralSum += kp * (dt / ti) * error;
            } else {
                integralSum = 0;
            }

            if (integralSum > 100) integralSum = 100;
            if (integralSum < 0) integralSum = 0;

            let rawDTerm = 0;
            if (td > 0) {
                rawDTerm = -kp * td * ((actualTemp - lastPV) / dt);
            }
            lastPV = actualTemp;
            let filteredDTerm = (DERIVATIVE_FILTER_COEFF * rawDTerm) + ((1 - DERIVATIVE_FILTER_COEFF) * lastDTerm);
            lastDTerm = filteredDTerm;

            let output = pTerm + integralSum + filteredDTerm;
            heaterPower = Math.max(0, Math.min(100, output));
        }

        function updateUI() {
            uiActualTemp.innerText = actualTemp.toFixed(1);
            uiPowerDisplay.innerText = Math.round(heaterPower);

            uiHeaterFlame.style.height = `${heaterPower}%`;
            if (heaterPower > 2) {
                uiHeaterFlame.style.opacity = (0.5 + (heaterPower / 200)).toString();
                uiHeaterFlame.classList.add('flame-active');
                uiHeatFlow.style.opacity = (heaterPower / 100).toString();
            } else {
                uiHeaterFlame.style.opacity = "0";
                uiHeaterFlame.classList.remove('flame-active');
                uiHeatFlow.style.opacity = "0";
            }

            let tempRatio = Math.max(0, Math.min(1, actualTemp / 250));
            let angle = (tempRatio * 180) - 90;
            uiGaugeNeedle.style.transform = `translateX(-50%) rotate(${angle}deg)`;

            const now = new Date();
            const pad = (n) => n.toString().padStart(2, '0');
            uiHistTime.innerText = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
            uiHistTemp.innerText = `${actualTemp.toFixed(2)} °C`;
            uiHistSetpoint.innerText = `${setpoint.toFixed(2)} °C`;

            let err = setpoint - actualTemp;
            uiMetricError.innerText = (err > 0 ? "+" : "") + err.toFixed(2) + " °C";
            if (systemOn && actualTemp > setpoint) {
                let overshoot = actualTemp - setpoint;
                if (overshoot > maxOvershoot) maxOvershoot = overshoot;
            }
            uiMetricOvershoot.innerText = maxOvershoot.toFixed(2) + " °C";

            const thermoWidth = Math.min(100, Math.max(0, (actualTemp / 250) * 100));
            uiThermometer.style.width = `${thermoWidth}%`;

            if (systemOn && actualTemp > 60) {
                let steamOpacity = Math.min(0.8, (actualTemp - 60) / 90);
                uiExhaustSteam.style.opacity = steamOpacity.toString();
            } else {
                uiExhaustSteam.style.opacity = "0";
            }

            if (actualTemp > 150.0) {
                 if (!alarmActive) {
                    alarmActive = true;
                    logEvent('ALARM: OVERHEAT! Temp > 150°C', 'text-red-500 font-bold animate-pulse');
                 }
                uiMainCard.classList.add('alarm-state', 'border-red-600');
                if (systemOn) {
                    uiStatusIndicator.innerText = "DANGER";
                    uiStatusIndicator.className = "text-[10px] md:text-xs font-bold text-white bg-red-600 px-2 py-1 rounded border border-red-800 animate-pulse shadow-[0_0_10px_red]";
                    uiPlantTitle.innerHTML = '⚠️ ALARM - OVERHEAT ⚠️';
                    uiPlantTitle.classList.replace('text-cyan-500', 'text-red-500');
                    uiPlantHeaderLine.className = "absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-red-600 to-transparent opacity-100";
                } else {
                    uiStatusIndicator.innerText = "OFFLINE (HOT)";
                    uiStatusIndicator.className = "text-[10px] md:text-xs font-bold text-red-500 bg-red-950 px-2 py-1 rounded border border-red-800 neon-text-red";
                    uiPlantTitle.innerHTML = '⚠️ COOLING DOWN ⚠️';
                    uiPlantTitle.classList.replace('text-cyan-500', 'text-orange-500');
                    uiPlantTitle.classList.replace('text-red-500', 'text-orange-500');
                    uiPlantHeaderLine.className = "absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-orange-500 to-transparent opacity-100";
                }
            } else {
                 if (alarmActive) {
                    alarmActive = false;
                    logEvent('ALARM CLEARED: Temp normal', 'text-green-500 font-bold');
                 }
                uiMainCard.classList.remove('alarm-state', 'border-red-600');
                if (systemOn) {
                    uiStatusIndicator.innerText = "ONLINE";
                    uiStatusIndicator.className = "text-[10px] md:text-xs font-bold text-green-400 bg-green-950 px-2 py-1 rounded border border-green-800 neon-text-green";
                    uiPlantTitle.innerHTML = '<svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg> Plant Area';
                    uiPlantTitle.classList.replace('text-red-500', 'text-cyan-500');
                    uiPlantTitle.classList.replace('text-orange-500', 'text-cyan-500');
                    uiPlantHeaderLine.className = "absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-cyan-500 to-transparent opacity-50";
                } else {
                    uiStatusIndicator.innerText = "OFFLINE";
                    uiStatusIndicator.className = "text-[10px] md:text-xs font-bold text-red-500 bg-red-950 px-2 py-1 rounded border border-red-800 neon-text-red";
                    uiPlantTitle.innerHTML = '<svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg> Plant Area';
                    uiPlantTitle.classList.replace('text-red-500', 'text-cyan-500');
                    uiPlantTitle.classList.replace('text-orange-500', 'text-cyan-500');
                    uiPlantHeaderLine.className = "absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-cyan-500 to-transparent opacity-50";
                }
            }
        }

        function drawChart() {
            const width = canvas.width;
            const height = canvas.height;
            const paddingX = 0;
            const paddingY = 20;

            ctx.clearRect(0, 0, width, height);
            if (timeData.length < 2) return;

            const maxTemp = Math.max(200, ...tempData, ...setpointData) + 20;
            const minTemp = 0;

            const mapX = (i) => paddingX + (i / (MAX_HISTORY - 1)) * (width - paddingX * 2);
            const mapY = (val) => height - paddingY - ((val - minTemp) / (maxTemp - minTemp)) * (height - paddingY * 2);

            ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
            ctx.lineWidth = 1;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            for (let i = 0; i < setpointData.length; i++) {
                const x = mapX(i + (MAX_HISTORY - setpointData.length));
                const y = mapY(setpointData[i]);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            let gradient = ctx.createLinearGradient(0, 0, 0, height);
            gradient.addColorStop(0, 'rgba(34, 211, 238, 0.2)');
            gradient.addColorStop(1, 'rgba(34, 211, 238, 0)');

            ctx.beginPath();
            ctx.moveTo(mapX(MAX_HISTORY - tempData.length), height);
            for (let i = 0; i < tempData.length; i++) {
                const x = mapX(i + (MAX_HISTORY - tempData.length));
                const y = mapY(tempData[i]);
                ctx.lineTo(x, y);
            }
            ctx.lineTo(width, height);
            ctx.fillStyle = gradient;
            ctx.fill();

            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 2.5;
            ctx.lineJoin = 'round';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#06b6d4';
            ctx.beginPath();
            for (let i = 0; i < tempData.length; i++) {
                const x = mapX(i + (MAX_HISTORY - tempData.length));
                const y = mapY(tempData[i]);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.shadowBlur = 0;

            if (isHovering && hoverIndex >= 0 && hoverIndex < tempData.length) {
                let x = mapX(hoverIndex + (MAX_HISTORY - tempData.length));
                let t = tempData[hoverIndex];
                let sp = setpointData[hoverIndex];
                let yTemp = mapY(t);

                ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
                ctx.lineWidth = 1;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, height);
                ctx.stroke();
                ctx.setLineDash([]);

                ctx.fillStyle = '#22d3ee';
                ctx.beginPath();
                ctx.arc(x, yTemp, 4, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 1;
                let boxWidth = 120;
                let boxHeight = 54;
                let boxX = x + 10;
                let boxY = Math.min(yTemp, height - boxHeight - 10);
                if (boxX + boxWidth > width) boxX = x - boxWidth - 10;

                ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
                ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);

                ctx.font = '10px monospace';
                ctx.fillStyle = '#94a3b8';
                ctx.fillText(`SimTime: ${(hoverIndex * dt).toFixed(1)}s`, boxX + 8, boxY + 16);
                ctx.fillStyle = '#22d3ee';
                ctx.fillText(`PV: ${t.toFixed(2)} °C`, boxX + 8, boxY + 30);
                ctx.fillStyle = '#94a3b8';
                ctx.fillText(`SP: ${sp.toFixed(2)} °C`, boxX + 8, boxY + 44);
            }
        }

        function recordData() {
            currentTimeStep++;
            timeData.push(currentTimeStep);
            tempData.push(actualTemp);
            setpointData.push(setpoint);

            if (timeData.length > MAX_HISTORY) {
                timeData.shift();
                tempData.shift();
                setpointData.shift();
            }

            if (!systemOn) return;

            logTick++;
            if (logTick >= 50) {
                logTick = 0;
                simTimeMs += 5000;
                const logDate = new Date(simTimeMs);

                const dateStr = `${logDate.getDate()}/${logDate.getMonth() + 1}/${logDate.getFullYear()}`;
                const pad = (n) => n.toString().padStart(2, '0');
                const timeStr = `${pad(logDate.getHours())}:${pad(logDate.getMinutes())}:${pad(logDate.getSeconds())}`;
                const dutyVal = (heaterPower / 100).toFixed(3);
                const tempVal = actualTemp.toFixed(8);

                sessionLog.push({
                    k: logStep,
                    date: dateStr,
                    time: timeStr,
                    duty: dutyVal,
                    temp: tempVal
                });
                logStep++;
            }
        }

        window.downloadCSV = function () {
            if (!systemOn || sessionLog.length === 0) return;
            let csvContent = "data:text/csv;charset=utf-8,k,date,time,duty,temperature\n";
            for (let i = 0; i < sessionLog.length; i++) {
                let row = sessionLog[i];
                csvContent += `${row.k},${row.date},${row.time},${row.duty},${row.temp}\n`;
            }
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", "plc_suhu_simulasi.csv");
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        };

        // Main Game Loop
        setInterval(() => {
            for (let i = 0; i < simSpeed; i++) {
                calculatePID();
                updatePhysics();
                recordData();
            }
            updateUI();
            drawChart();
        }, 100);

        // Responsive chart
        window.addEventListener('resize', () => {
            const container = canvas.parentElement;
            canvas.width = container.clientWidth;
            canvas.height = container.clientHeight;
            drawChart();
        });
        canvas.width = canvas.parentElement.clientWidth;
        canvas.height = canvas.parentElement.clientHeight;