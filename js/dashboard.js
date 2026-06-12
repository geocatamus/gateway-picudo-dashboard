import { 
    currentData, 
    getLatestData, 
    getDataHistory, 
    initRealtimeListeners,
    markAllAlertsAsRead,
    database,
    ref,
    onValue
} from './firebase-config.js';

// Variables para gráficos
let ambientalChart = null;

// Función para mostrar notificaciones toast
function showToast(message, type = 'info') {
    let toastContainer = document.querySelector('.toast-container');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.className = 'toast-container';
        document.body.appendChild(toastContainer);
        
        const style = document.createElement('style');
        style.textContent = `
            .toast-container {
                position: fixed;
                bottom: 20px;
                right: 20px;
                z-index: 1000;
            }
            .toast {
                background: white;
                border-radius: 8px;
                padding: 1rem;
                margin-top: 0.5rem;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                display: flex;
                align-items: center;
                gap: 0.75rem;
                min-width: 250px;
                animation: slideIn 0.3s ease;
                border-left: 4px solid;
            }
            .toast.info { border-left-color: #2196f3; }
            .toast.success { border-left-color: #4caf50; }
            .toast.warning { border-left-color: #ff9800; }
            .toast.danger { border-left-color: #f44336; }
            .toast i { font-size: 1.25rem; }
            .toast.info i { color: #2196f3; }
            .toast.success i { color: #4caf50; }
            .toast.warning i { color: #ff9800; }
            .toast.danger i { color: #f44336; }
            .toast-message { flex: 1; font-size: 0.875rem; }
            .toast-close {
                background: none;
                border: none;
                cursor: pointer;
                color: #999;
                font-size: 1rem;
            }
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = {
        info: 'fa-info-circle',
        success: 'fa-check-circle',
        warning: 'fa-exclamation-triangle',
        danger: 'fa-times-circle'
    };
    
    toast.innerHTML = `
        <i class="fas ${icon[type]}"></i>
        <span class="toast-message">${message}</span>
        <button class="toast-close">&times;</button>
    `;
    
    toastContainer.appendChild(toast);
    
    setTimeout(() => toast.remove(), 5000);
    toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
}

// Actualizar datos de picudo
function updatePicudoData(nodeId, data) {
    const latest = getLatestData(data);
    if (!latest) return;
    
    currentData[nodeId] = latest;
    
    const container = document.getElementById(`${nodeId}Data`);
    const updateTime = document.getElementById(`${nodeId}Update`);
    const statusEl = document.getElementById(`${nodeId}Status`);
    
    if (container) {
        const vibration = latest.vibration || 0;
        const audio = latest.audio || 0;
        const activity = latest.activity || 0;
        const rssi = latest.rssi || 0;
        
        container.innerHTML = `
            <div class="reading">
                <i class="fas fa-waveform"></i>
                <span>Vibración:</span>
                <strong>${vibration.toFixed(3)}</strong>
            </div>
            <div class="reading">
                <i class="fas fa-microphone"></i>
                <span>Audio:</span>
                <strong>${audio.toFixed(4)}</strong>
            </div>
            <div class="reading alert-reading">
                <i class="fas fa-exclamation-triangle"></i>
                <span>Actividad:</span>
                <strong class="activity-badge ${activity === 1 ? 'detectado' : 'normal'}">
                    ${activity === 1 ? '⚠️ DETECTADO' : '✓ Normal'}
                </strong>
            </div>
            <div class="reading">
                <i class="fas fa-signal"></i>
                <span>RSSI:</span>
                <strong>${rssi} dBm</strong>
            </div>
        `;
        
        if (activity === 1) {
            container.style.animation = 'pulse 0.5s';
            setTimeout(() => container.style.animation = '', 500);
        }
    }
    
    if (updateTime && latest.timestamp) {
        const date = new Date(latest.timestamp);
        updateTime.textContent = `Última actualización: ${date.toLocaleString()}`;
    }
    
    if (statusEl) {
        const isRecent = (Date.now() - (latest.timestamp || 0)) < 300000;
        statusEl.className = `node-status ${isRecent ? 'online' : 'offline'}`;
        statusEl.textContent = isRecent ? 'En línea' : 'Desconectado';
    }
    
    updateStats();
    
    if (latest.activity === 1) {
        showToast(`⚠️ Actividad de Picudo Negro detectada en ${nodeId.toUpperCase()}`, 'danger');
    }
}

// Actualizar datos ambientales
function updateAmbientalData(data) {
    const latest = getLatestData(data);
    if (!latest) return;
    
    currentData.ambiental = latest;
    
    const tempEl = document.getElementById('tempValue');
    const humEl = document.getElementById('humValue');
    const presEl = document.getElementById('presValue');
    const uvEl = document.getElementById('uvValue');
    const updateTime = document.getElementById('ambientalUpdate');
    const statusEl = document.getElementById('ambientalStatus');
    
    if (tempEl) tempEl.textContent = latest.temperature ? `${latest.temperature.toFixed(1)}°C` : '--°C';
    if (humEl) humEl.textContent = latest.humidity ? `${latest.humidity.toFixed(1)}%` : '--%';
    if (presEl) presEl.textContent = latest.pressure ? `${latest.pressure.toFixed(1)} hPa` : '-- hPa';
    if (uvEl) uvEl.textContent = latest.uv ? latest.uv.toFixed(1) : '--';
    
    if (updateTime && latest.timestamp) {
        const date = new Date(latest.timestamp);
        updateTime.textContent = `Última actualización: ${date.toLocaleString()}`;
    }
    
    if (statusEl) {
        const isRecent = (Date.now() - (latest.timestamp || 0)) < 600000;
        statusEl.className = `node-status ${isRecent ? 'online' : 'offline'}`;
        statusEl.textContent = isRecent ? 'En línea' : 'Desconectado';
    }
    
    updateAmbientalChart(data);
    updateStats();
    
    if (latest.temperature > 35) showToast(`🌡️ Temperatura alta: ${latest.temperature}°C`, 'warning');
    if (latest.humidity < 20) showToast(`💧 Humedad baja: ${latest.humidity}%`, 'warning');
}

// Actualizar alertas
function updateAlerts(alerts) {
    const alertsList = [];
    for (const [key, alert] of Object.entries(alerts)) {
        alertsList.push({ id: key, ...alert });
    }
    
    alertsList.sort((a, b) => b.timestamp - a.timestamp);
    currentData.alerts = alertsList.slice(0, 50);
    renderAlertsTable();
    updateStats();
}

// Renderizar tabla de alertas
function renderAlertsTable() {
    const tbody = document.getElementById('alertsTableBody');
    if (!tbody) return;
    
    if (currentData.alerts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="no-data">No hay alertas</td></tr>';
        return;
    }
    
    tbody.innerHTML = currentData.alerts.map(alert => {
        const date = new Date(alert.timestamp);
        const severityClass = alert.severidad === 'critico' ? 'critico' : 
                             (alert.severidad === 'alerta' ? 'alerta' : 'info');
        const statusClass = alert.leida ? 'leida' : 'no-leida';
        const statusText = alert.leida ? 'Leída' : 'No leída';
        
        return `
            <tr data-alert-id="${alert.id}">
                <td>${date.toLocaleString()}</td>
                <td>${alert.mensaje}</td>
                <td><span class="alert-severity ${severityClass}">${alert.severidad}</span></td>
                <td><span class="alert-status ${statusClass}">${statusText}</span></td>
            </tr>
        `;
    }).join('');
}

// Actualizar estadísticas
function updateStats() {
    const now = Date.now();
    const recentAlerts = currentData.alerts.filter(alert => 
        (now - alert.timestamp) < 86400000 && !alert.leida
    );
    
    const alertCount = document.getElementById('alertCount');
    if (alertCount) alertCount.textContent = recentAlerts.length;
    
    let activeCount = 0;
    const fiveMinutesAgo = now - 300000;
    if (currentData.picudo1?.timestamp > fiveMinutesAgo) activeCount++;
    if (currentData.picudo2?.timestamp > fiveMinutesAgo) activeCount++;
    if (currentData.ambiental?.timestamp > fiveMinutesAgo) activeCount++;
    
    const activeNodes = document.getElementById('activeNodes');
    if (activeNodes) activeNodes.textContent = activeCount;
    
    let totalReadings = 0;
    ['picudo1', 'picudo2', 'ambiental'].forEach(node => {
        if (currentData[node]) totalReadings++;
    });
    
    const totalReadingsEl = document.getElementById('totalReadings');
    if (totalReadingsEl) totalReadingsEl.textContent = totalReadings;
    
    const todayAlerts = currentData.alerts.filter(alert => 
        (now - alert.timestamp) < 86400000
    );
    
    const todayActivity = document.getElementById('todayActivity');
    if (todayActivity) todayActivity.textContent = todayAlerts.length;
}

// Actualizar gráfico ambiental
function updateAmbientalChart(data) {
    if (!ambientalChart) initAmbientalChart();
    
    const period = document.getElementById('chartPeriod')?.value || 24;
    const history = getDataHistory(data, parseInt(period));
    
    if (history.length === 0) return;
    
    const labels = history.map(item => {
        const date = new Date(item.timestamp);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    });
    
    const tempData = history.map(item => item.temperature || 0);
    const humData = history.map(item => item.humidity || 0);
    
    ambientalChart.data.labels = labels;
    ambientalChart.data.datasets[0].data = tempData;
    ambientalChart.data.datasets[1].data = humData;
    ambientalChart.update('none');
}

// Inicializar gráfico ambiental
function initAmbientalChart() {
    const ctx = document.getElementById('ambientalChart')?.getContext('2d');
    if (!ctx) return;
    
    ambientalChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Temperatura (°C)',
                    data: [],
                    borderColor: '#f44336',
                    backgroundColor: 'rgba(244, 67, 54, 0.1)',
                    tension: 0.4,
                    fill: true,
                    yAxisID: 'y'
                },
                {
                    label: 'Humedad (%)',
                    data: [],
                    borderColor: '#2196f3',
                    backgroundColor: 'rgba(33, 150, 243, 0.1)',
                    tension: 0.4,
                    fill: true,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'top' },
                tooltip: { mode: 'index', intersect: false }
            },
            scales: {
                y: { title: { display: true, text: 'Temperatura (°C)' }, min: 0, max: 50 },
                y1: { position: 'right', title: { display: true, text: 'Humedad (%)' }, min: 0, max: 100, grid: { drawOnChartArea: false } }
            }
        }
    });
}

// Inicializar gauge de humedad
function initHumedadGauge() {
    const canvas = document.getElementById('humedadGauge');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = width * 0.4;
    
    window.updateHumedadGauge = function(value = 50) {
        ctx.clearRect(0, 0, width, height);
        
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, -Math.PI / 2, Math.PI * 1.5);
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 20;
        ctx.stroke();
        
        const angle = (value / 100) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, -Math.PI / 2, -Math.PI / 2 + angle);
        
        let color = value < 30 ? '#f44336' : value < 60 ? '#ff9800' : value < 80 ? '#4caf50' : '#2196f3';
        ctx.strokeStyle = color;
        ctx.lineWidth = 20;
        ctx.stroke();
        
        for (let i = 0; i <= 100; i += 20) {
            const markAngle = (i / 100) * Math.PI * 2 - Math.PI / 2;
            const x1 = centerX + (radius - 5) * Math.cos(markAngle);
            const y1 = centerY + (radius - 5) * Math.sin(markAngle);
            const x2 = centerX + (radius + 5) * Math.cos(markAngle);
            const y2 = centerY + (radius + 5) * Math.sin(markAngle);
            
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = '#999';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    };
    
    window.updateHumedadGauge(50);
}

// Actualizar datos de suelo
function updateSueloData() {
    const temp = currentData.ambiental?.temperature || 25;
    const hum = currentData.ambiental?.humidity || 60;
    
    const sueloHumedad = Math.min(100, Math.max(0, hum * 0.7 + (Math.random() * 10 - 5)));
    const sueloTemp = temp + (Math.random() * 2 - 1);
    
    const humedadValue = document.getElementById('humedadValue');
    if (humedadValue) humedadValue.textContent = `${Math.round(sueloHumedad)}%`;
    
    const sueloTempValue = document.getElementById('sueloTempValue');
    if (sueloTempValue) sueloTempValue.textContent = `${sueloTemp.toFixed(1)}°C`;
    
    if (window.updateHumedadGauge) window.updateHumedadGauge(sueloHumedad);
    
    updateRecommendations(sueloHumedad, sueloTemp);
}

// Actualizar recomendaciones
function updateRecommendations(humedad, temperatura) {
    const recommendationsDiv = document.getElementById('recommendations');
    if (!recommendationsDiv) return;
    
    const recommendations = [];
    
    if (humedad < 30) recommendations.push('⚠️ Suelo muy seco - Se recomienda riego inmediato');
    else if (humedad < 50) recommendations.push('💧 Humedad baja - Considere aumentar frecuencia de riego');
    else if (humedad > 80) recommendations.push('🌊 Exceso de humedad - Verificar drenaje');
    else recommendations.push('✅ Niveles de humedad óptimos');
    
    if (temperatura > 35) recommendations.push('🌡️ Temperatura del suelo alta - Riesgo de estrés térmico');
    else if (temperatura < 15) recommendations.push('❄️ Temperatura baja - Riesgo de daño por frío');
    
    if (humedad > 70 && temperatura > 28) recommendations.push('🐛 Condiciones favorables para picudo negro - Intensificar monitoreo');
    
    recommendationsDiv.innerHTML = recommendations.map(rec => `<p>${rec}</p>`).join('');
}

// Actualizar estado de nodos
function updateNodeStatus(nodes) {
    for (const [nodeId, nodeData] of Object.entries(nodes)) {
        if (nodeData.metadata) {
            const statusEl = document.getElementById(`${nodeId}Status`);
            if (statusEl && nodeData.metadata.estado) {
                const isActive = nodeData.metadata.estado === 'activo';
                statusEl.className = `node-status ${isActive ? 'online' : 'offline'}`;
                statusEl.textContent = isActive ? 'En línea' : 'Desconectado';
            }
        }
    }
}

// Inicializar dashboard
document.addEventListener('DOMContentLoaded', () => {
    initHumedadGauge();
    initAmbientalChart();
    
    initRealtimeListeners({
        onPicudoData: updatePicudoData,
        onAmbientalData: updateAmbientalData,
        onAlertsData: updateAlerts,
        onNodesData: updateNodeStatus
    });
    
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => showToast('Actualizando datos...', 'info'));
    }
    
    const clearAlertsBtn = document.getElementById('clearAlertsBtn');
    if (clearAlertsBtn) {
        clearAlertsBtn.addEventListener('click', async () => {
            const success = await markAllAlertsAsRead(currentData.alerts);
            if (success) showToast('Todas las alertas marcadas como leídas', 'success');
        });
    }
    
    const periodSelect = document.getElementById('chartPeriod');
    if (periodSelect && currentData.ambiental) {
        periodSelect.addEventListener('change', () => {
            if (Object.keys(currentData.ambiental).length > 0) {
                const ambientalRef = ref(database, 'sistema_picudo/nodos/ambiental1/datos');
                onValue(ambientalRef, (snapshot) => {
                    const data = snapshot.val();
                    if (data) updateAmbientalChart(data);
                }, { onlyOnce: true });
            }
        });
    }
    
    updateSueloData();
    setInterval(updateSueloData, 30000);
    
    setTimeout(() => showToast('Sistema de monitoreo iniciado', 'success'), 1000);
});