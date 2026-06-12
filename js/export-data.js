import { fetchNodeData, currentData } from './firebase-config.js';

// Función para exportar datos a CSV
async function exportToCSV(data, filename) {
    if (!data || data.length === 0) {
        showToast('No hay datos para exportar', 'warning');
        return;
    }
    
    const keys = new Set();
    data.forEach(item => {
        Object.keys(item).forEach(key => keys.add(key));
    });
    
    const headers = Array.from(keys);
    const csvRows = [headers.join(',')];
    
    for (const row of data) {
        const values = headers.map(header => {
            const value = row[header] || '';
            const escaped = String(value).replace(/"/g, '""');
            return `"${escaped}"`;
        });
        csvRows.push(values.join(','));
    }
    
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString()}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    showToast(`Exportados ${data.length} registros`, 'success');
}

// Función para mostrar toast (compatible con dashboard)
function showToast(message, type) {
    const event = new CustomEvent('showToast', { detail: { message, type } });
    document.dispatchEvent(event);
}

// Exportar datos de picudo
async function exportPicudoData(nodeId) {
    showToast('Preparando exportación de datos...', 'info');
    
    try {
        const data = await fetchNodeData(`sistema_picudo/nodos/${nodeId}/datos`);
        
        if (!data) {
            showToast('No hay datos para exportar', 'warning');
            return;
        }
        
        const exportData = [];
        for (const [timestamp, values] of Object.entries(data)) {
            exportData.push({
                timestamp: new Date(parseInt(timestamp)).toISOString(),
                ...values
            });
        }
        
        exportData.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        await exportToCSV(exportData, `picudo_${nodeId}`);
    } catch (error) {
        console.error('Error al exportar:', error);
        showToast('Error al exportar datos', 'danger');
    }
}

// Exportar datos ambientales
async function exportAmbientalData() {
    showToast('Preparando exportación de datos ambientales...', 'info');
    
    try {
        const data = await fetchNodeData('sistema_picudo/nodos/ambiental1/datos');
        
        if (!data) {
            showToast('No hay datos para exportar', 'warning');
            return;
        }
        
        const exportData = [];
        for (const [timestamp, values] of Object.entries(data)) {
            exportData.push({
                timestamp: new Date(parseInt(timestamp)).toISOString(),
                temperature: values.temperature,
                humidity: values.humidity,
                pressure: values.pressure,
                uv: values.uv,
                rssi: values.rssi,
                snr: values.snr
            });
        }
        
        exportData.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        await exportToCSV(exportData, 'datos_ambientales');
    } catch (error) {
        console.error('Error al exportar:', error);
        showToast('Error al exportar datos', 'danger');
    }
}

// Exportar alertas
async function exportAlerts() {
    showToast('Preparando exportación de alertas...', 'info');
    
    try {
        const data = await fetchNodeData('sistema_picudo/alertas');
        
        if (!data) {
            showToast('No hay alertas para exportar', 'warning');
            return;
        }
        
        const exportData = [];
        for (const [id, alert] of Object.entries(data)) {
            exportData.push({
                id: id,
                timestamp: new Date(alert.timestamp).toISOString(),
                mensaje: alert.mensaje,
                severidad: alert.severidad,
                leida: alert.leida,
                gateway: alert.gateway
            });
        }
        
        exportData.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        await exportToCSV(exportData, 'alertas_picudo');
    } catch (error) {
        console.error('Error al exportar:', error);
        showToast('Error al exportar alertas', 'danger');
    }
}

// Configurar botones de exportación
document.addEventListener('DOMContentLoaded', () => {
    const exportBtns = document.querySelectorAll('.export-btn');
    
    exportBtns.forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const section = btn.dataset.section;
            
            switch(section) {
                case 'picudo':
                    await exportPicudoData('picudo1');
                    await exportPicudoData('picudo2');
                    break;
                case 'ambiental':
                    await exportAmbientalData();
                    break;
                case 'suelo':
                    await exportAlerts();
                    break;
                default:
                    await exportAlerts();
            }
        });
    });
});

// Escuchar eventos de toast desde otros módulos
document.addEventListener('showToast', (e) => {
    if (typeof window.showToast === 'function') {
        window.showToast(e.detail.message, e.detail.type);
    } else {
        console.log(`Toast: ${e.detail.message} (${e.detail.type})`);
    }
});