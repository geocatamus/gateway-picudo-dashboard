// Importar Firebase SDK modular
import { initializeApp } from "firebase/app";
import { getDatabase, ref, onValue, set, update, get, child } from "firebase/database";

// Tu configuración completa
const firebaseConfig = {
    apiKey: "AIzaSyB8VOrOMxLeojFOXQe-0AzyJYdxLn3k7C8",
    authDomain: "deteccion-picudo-cauca.firebaseapp.com",
    databaseURL: "https://deteccion-picudo-cauca-default-rtdb.firebaseio.com",
    projectId: "deteccion-picudo-cauca",
    storageBucket: "deteccion-picudo-cauca.firebasestorage.app",
    messagingSenderId: "534583178595",
    appId: "1:534583178595:web:aa31c39dc637f6dd15cf56",
    measurementId: "G-SBBF2KLSP0"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

// Variables globales
export let currentData = {
    picudo1: {},
    picudo2: {},
    ambiental: {},
    alerts: []
};

// Función para obtener los últimos datos de un nodo
export function getLatestData(data) {
    if (!data) return null;
    const timestamps = Object.keys(data).sort((a, b) => parseInt(b) - parseInt(a));
    if (timestamps.length === 0) return null;
    return data[timestamps[0]];
}

// Función para obtener historial de datos
export function getDataHistory(data, hours = 24) {
    if (!data) return [];
    const now = Date.now();
    const cutoff = now - (hours * 60 * 60 * 1000);
    
    const history = [];
    for (const [timestamp, values] of Object.entries(data)) {
        const ts = parseInt(timestamp);
        if (ts >= cutoff) {
            history.push({
                timestamp: ts,
                ...values
            });
        }
    }
    
    return history.sort((a, b) => a.timestamp - b.timestamp);
}

// Función para actualizar estado de conexión
export function updateConnectionStatus(connected) {
    const statusEl = document.getElementById('connectionStatus');
    if (statusEl) {
        if (connected) {
            statusEl.className = 'connection-status connected';
            statusEl.innerHTML = '<i class="fas fa-circle"></i><span>Conectado a Firebase</span>';
        } else {
            statusEl.className = 'connection-status disconnected';
            statusEl.innerHTML = '<i class="fas fa-circle"></i><span>Desconectado</span>';
        }
    }
}

// Función para marcar alerta como leída
export async function markAlertAsRead(alertId) {
    try {
        const alertRef = ref(database, `sistema_picudo/alertas/${alertId}/leida`);
        await set(alertRef, true);
        console.log('Alerta marcada como leída');
    } catch (error) {
        console.error('Error al marcar alerta:', error);
    }
}

// Función para marcar todas las alertas como leídas
export async function markAllAlertsAsRead(alerts) {
    try {
        const updates = {};
        alerts.forEach(alert => {
            if (!alert.leida && alert.id) {
                updates[`sistema_picudo/alertas/${alert.id}/leida`] = true;
            }
        });
        
        if (Object.keys(updates).length > 0) {
            const dbRef = ref(database);
            await update(dbRef, updates);
            return true;
        }
        return false;
    } catch (error) {
        console.error('Error:', error);
        return false;
    }
}

// Inicializar listeners en tiempo real
export function initRealtimeListeners(callbacks) {
    // Escuchar nodo picudo1
    const picudo1Ref = ref(database, 'sistema_picudo/nodos/picudo1/datos');
    onValue(picudo1Ref, (snapshot) => {
        const data = snapshot.val();
        if (data && callbacks.onPicudoData) {
            callbacks.onPicudoData('picudo1', data);
        }
    });
    
    // Escuchar nodo picudo2
    const picudo2Ref = ref(database, 'sistema_picudo/nodos/picudo2/datos');
    onValue(picudo2Ref, (snapshot) => {
        const data = snapshot.val();
        if (data && callbacks.onPicudoData) {
            callbacks.onPicudoData('picudo2', data);
        }
    });
    
    // Escuchar nodo ambiental
    const ambientalRef = ref(database, 'sistema_picudo/nodos/ambiental1/datos');
    onValue(ambientalRef, (snapshot) => {
        const data = snapshot.val();
        if (data && callbacks.onAmbientalData) {
            callbacks.onAmbientalData(data);
        }
    });
    
    // Escuchar alertas
    const alertsRef = ref(database, 'sistema_picudo/alertas');
    onValue(alertsRef, (snapshot) => {
        const alerts = snapshot.val();
        if (alerts && callbacks.onAlertsData) {
            callbacks.onAlertsData(alerts);
        }
    });
    
    // Escuchar metadata de nodos
    const nodesRef = ref(database, 'sistema_picudo/nodos');
    onValue(nodesRef, (snapshot) => {
        const nodes = snapshot.val();
        if (nodes && callbacks.onNodesData) {
            callbacks.onNodesData(nodes);
        }
    });
    
    // Monitorear estado de conexión
    const connectedRef = ref(database, '.info/connected');
    onValue(connectedRef, (snap) => {
        updateConnectionStatus(snap.val());
    });
    
    updateConnectionStatus(true);
}

// Función para exportar datos (usada por export-data.js)
export async function fetchNodeData(nodePath) {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, nodePath));
        return snapshot.val();
    } catch (error) {
        console.error('Error al obtener datos:', error);
        return null;
    }
}

export { database, ref, onValue, set, update, get };