// Remote Camera Control System JavaScript
class RemoteCameraController {
    constructor() {
        // Initialize state from provided data
        this.state = {
            isRecording: false,
            batteryLevel: 85,
            temperature: 72,
            isConnected: true,
            recordingDuration: 0,
            zoom: 1.0,
            flashMode: "off",
            cameraPosition: "back",
            exposureValue: 0,
            focusMode: "auto",
            whiteBalance: "auto",
            qualitySettings: "HD",
            frameRate: 30,
            batteryVoltage: 3.7,
            cpuTemperature: 72,
            memoryUsage: 45,
            networkStrength: 85,
            storageAvailable: "32GB",
            bitrateKbps: 5000,
            gridVisible: false
        };

        this.recordingStartTime = null;
        this.recordingTimer = null;
        this.telemetryTimer = null;
        this.batteryDecayTimer = null;
        
        this.init();
    }

    init() {
        this.bindEvents();
        this.updateUI();
        this.startTelemetryUpdates();
        this.updateTime();
        setInterval(() => this.updateTime(), 1000);
    }

    bindEvents() {
        // iOS Camera Controls
        const recordButton = document.getElementById('recordButton');
        const flashBtn = document.getElementById('flashBtn');
        const gridBtn = document.getElementById('gridBtn');
        const cameraFlipBtn = document.getElementById('cameraFlipBtn');
        const zoomIn = document.getElementById('zoomIn');
        const zoomOut = document.getElementById('zoomOut');

        // Web Control Panel
        const mainRecordBtn = document.getElementById('mainRecordBtn');
        const qualitySelect = document.getElementById('qualitySelect');
        const framerateSelect = document.getElementById('framerateSelect');
        const focusSelect = document.getElementById('focusSelect');
        const whiteBalanceSelect = document.getElementById('whiteBalanceSelect');

        // Recording controls
        recordButton?.addEventListener('click', () => this.toggleRecording());
        mainRecordBtn?.addEventListener('click', () => this.toggleRecording());

        // Camera controls
        flashBtn?.addEventListener('click', () => this.toggleFlash());
        gridBtn?.addEventListener('click', () => this.toggleGrid());
        cameraFlipBtn?.addEventListener('click', () => this.flipCamera());
        zoomIn?.addEventListener('click', () => this.adjustZoom(0.1));
        zoomOut?.addEventListener('click', () => this.adjustZoom(-0.1));

        // Settings controls - set initial values and bind events
        if (qualitySelect) {
            qualitySelect.value = this.state.qualitySettings;
            qualitySelect.addEventListener('change', (e) => this.updateSetting('qualitySettings', e.target.value));
        }
        
        if (framerateSelect) {
            framerateSelect.value = this.state.frameRate.toString();
            framerateSelect.addEventListener('change', (e) => this.updateSetting('frameRate', parseInt(e.target.value)));
        }
        
        if (focusSelect) {
            focusSelect.value = this.state.focusMode;
            focusSelect.addEventListener('change', (e) => this.updateSetting('focusMode', e.target.value));
        }
        
        if (whiteBalanceSelect) {
            whiteBalanceSelect.value = this.state.whiteBalance;
            whiteBalanceSelect.addEventListener('change', (e) => this.updateSetting('whiteBalance', e.target.value));
        }

        // Camera preview tap for focus
        const cameraPreview = document.querySelector('.camera-preview');
        cameraPreview?.addEventListener('click', (e) => this.handleFocusTap(e));
    }

    toggleRecording() {
        this.state.isRecording = !this.state.isRecording;
        
        if (this.state.isRecording) {
            this.startRecording();
        } else {
            this.stopRecording();
        }
        
        // Update UI immediately for both interfaces
        this.updateRecordingState();
        this.simulateWebSocketSync();
    }

    startRecording() {
        this.recordingStartTime = Date.now();
        this.state.recordingDuration = 0;
        
        // Start recording timer
        this.recordingTimer = setInterval(() => {
            this.state.recordingDuration = Math.floor((Date.now() - this.recordingStartTime) / 1000);
            this.updateRecordingDuration();
        }, 1000);

        // Start battery decay during recording
        this.batteryDecayTimer = setInterval(() => {
            if (this.state.batteryLevel > 0) {
                this.state.batteryLevel = Math.max(0, this.state.batteryLevel - 0.1);
                this.state.batteryVoltage = Math.max(3.0, this.state.batteryVoltage - 0.001);
                this.updateBatteryDisplay();
            }
        }, 5000);

        console.log('Recording started');
    }

    stopRecording() {
        if (this.recordingTimer) {
            clearInterval(this.recordingTimer);
            this.recordingTimer = null;
        }

        if (this.batteryDecayTimer) {
            clearInterval(this.batteryDecayTimer);
            this.batteryDecayTimer = null;
        }

        console.log(`Recording stopped. Duration: ${this.formatDuration(this.state.recordingDuration)}`);
    }

    toggleFlash() {
        const modes = ['off', 'on', 'auto'];
        const currentIndex = modes.indexOf(this.state.flashMode);
        this.state.flashMode = modes[(currentIndex + 1) % modes.length];
        
        const flashBtn = document.getElementById('flashBtn');
        if (flashBtn) {
            flashBtn.classList.toggle('active', this.state.flashMode !== 'off');
        }
        
        console.log(`Flash mode: ${this.state.flashMode}`);
    }

    toggleGrid() {
        this.state.gridVisible = !this.state.gridVisible;
        
        const gridBtn = document.getElementById('gridBtn');
        const cameraGrid = document.getElementById('cameraGrid');
        
        if (gridBtn) gridBtn.classList.toggle('active', this.state.gridVisible);
        if (cameraGrid) cameraGrid.classList.toggle('active', this.state.gridVisible);
    }

    flipCamera() {
        this.state.cameraPosition = this.state.cameraPosition === 'back' ? 'front' : 'back';
        console.log(`Camera flipped to: ${this.state.cameraPosition}`);
    }

    adjustZoom(delta) {
        this.state.zoom = Math.max(1.0, Math.min(5.0, this.state.zoom + delta));
        const zoomValue = document.getElementById('zoomValue');
        if (zoomValue) {
            zoomValue.textContent = `${this.state.zoom.toFixed(1)}x`;
        }
    }

    updateSetting(key, value) {
        this.state[key] = value;
        console.log(`Setting updated: ${key} = ${value}`);
        this.simulateWebSocketSync();
        
        // Update bitrate based on quality and framerate
        this.updateBitrate();
    }

    updateBitrate() {
        let baseBitrate = 2000; // Base bitrate in Kbps
        
        // Adjust for quality
        switch (this.state.qualitySettings) {
            case 'HD':
                baseBitrate = 3000;
                break;
            case 'FHD':
                baseBitrate = 5000;
                break;
            case '4K':
                baseBitrate = 15000;
                break;
        }
        
        // Adjust for framerate
        baseBitrate = baseBitrate * (this.state.frameRate / 30);
        
        this.state.bitrateKbps = Math.round(baseBitrate);
        this.updateTelemetryData();
    }

    handleFocusTap(e) {
        const focusIndicator = document.getElementById('focusIndicator');
        if (!focusIndicator) return;

        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        focusIndicator.style.left = `${x}px`;
        focusIndicator.style.top = `${y}px`;
        focusIndicator.style.transform = 'translate(-50%, -50%)';
        focusIndicator.style.opacity = '1';

        setTimeout(() => {
            focusIndicator.style.opacity = '0';
        }, 1000);
    }

    updateUI() {
        this.updateRecordingState();
        this.updateBatteryDisplay();
        this.updateTemperatureDisplay();
        this.updateConnectionStatus();
        this.updateRecordingDuration();
        this.updateTelemetryData();
    }

    updateRecordingState() {
        // iOS interface
        const recordButton = document.getElementById('recordButton');
        const recordingIndicator = document.getElementById('recordingIndicator');
        
        // Web interface
        const mainRecordBtn = document.getElementById('mainRecordBtn');
        const recordBtnText = document.getElementById('recordBtnText');
        const recordingInfo = document.getElementById('recordingInfo');

        if (recordButton) {
            recordButton.classList.toggle('recording', this.state.isRecording);
        }

        if (recordingIndicator) {
            recordingIndicator.classList.toggle('active', this.state.isRecording);
        }

        if (mainRecordBtn) {
            mainRecordBtn.classList.toggle('recording', this.state.isRecording);
        }

        if (recordBtnText) {
            recordBtnText.textContent = this.state.isRecording ? 'Stop Recording' : 'Start Recording';
        }

        if (recordingInfo) {
            recordingInfo.classList.toggle('active', this.state.isRecording);
        }
    }

    updateBatteryDisplay() {
        // iOS interface
        const batteryLevel = document.getElementById('batteryLevel');
        const batteryPercentage = document.getElementById('batteryPercentage');
        
        // Web interface
        const batteryFill = document.getElementById('batteryFill');
        const webBatteryText = document.getElementById('webBatteryText');
        const batteryVoltage = document.getElementById('batteryVoltage');

        const percentage = Math.round(this.state.batteryLevel);
        
        if (batteryLevel) {
            batteryLevel.style.width = `${(percentage / 100) * 20}px`;
            // Change color based on battery level
            if (percentage < 20) {
                batteryLevel.style.background = 'var(--color-red-400)';
            } else if (percentage < 50) {
                batteryLevel.style.background = 'var(--color-orange-400)';
            } else {
                batteryLevel.style.background = 'var(--color-teal-300)';
            }
        }

        if (batteryPercentage) {
            batteryPercentage.textContent = `${percentage}%`;
        }

        if (batteryFill) {
            batteryFill.style.width = `${percentage}%`;
            // Update battery fill color
            if (percentage < 20) {
                batteryFill.style.background = 'var(--color-red-400)';
            } else if (percentage < 50) {
                batteryFill.style.background = 'var(--color-orange-400)';
            } else {
                batteryFill.style.background = 'var(--color-teal-500)';
            }
        }

        if (webBatteryText) {
            webBatteryText.textContent = `${percentage}%`;
        }

        if (batteryVoltage) {
            batteryVoltage.textContent = `${this.state.batteryVoltage.toFixed(1)}V`;
        }
    }

    updateTemperatureDisplay() {
        // iOS interface
        const temperatureValue = document.getElementById('temperatureValue');
        
        // Web interface
        const webTemperatureValue = document.getElementById('webTemperatureValue');
        const tempStatus = document.getElementById('tempStatus');
        const temperatureGauge = document.getElementById('temperatureGauge');

        const temp = Math.round(this.state.temperature);
        const tempText = `${temp}°F`;

        if (temperatureValue) {
            temperatureValue.textContent = tempText;
        }

        if (webTemperatureValue) {
            webTemperatureValue.textContent = tempText;
        }

        // Update temperature status and color
        let status = 'Normal';
        let statusColor = 'var(--color-teal-500)';
        
        if (temp > 85) {
            status = 'Hot';
            statusColor = 'var(--color-red-500)';
        } else if (temp > 75) {
            status = 'Warm';
            statusColor = 'var(--color-orange-500)';
        }

        if (tempStatus) {
            tempStatus.textContent = status;
            tempStatus.style.color = statusColor;
        }

        // Update gauge rotation based on temperature (assuming range 60-100°F)
        if (temperatureGauge) {
            const gaugeRotation = ((temp - 60) / 40) * 180; // 0-180 degrees
            temperatureGauge.style.transform = `rotate(${Math.max(0, Math.min(180, gaugeRotation))}deg)`;
        }
    }

    updateConnectionStatus() {
        const connectionStatus = document.getElementById('connectionStatus');
        const webConnectionStatus = document.getElementById('webConnectionStatus');

        if (connectionStatus) {
            connectionStatus.style.opacity = this.state.isConnected ? '1' : '0.5';
        }

        if (webConnectionStatus) {
            const statusText = webConnectionStatus.querySelector('span');
            if (statusText) {
                statusText.textContent = this.state.isConnected ? 'Connected' : 'Disconnected';
            }
            webConnectionStatus.style.opacity = this.state.isConnected ? '1' : '0.5';
        }
    }

    updateRecordingDuration() {
        const recordingDuration = document.getElementById('recordingDuration');
        const webRecordingDuration = document.getElementById('webRecordingDuration');

        const formattedDuration = this.formatDuration(this.state.recordingDuration);

        if (recordingDuration) {
            recordingDuration.textContent = formattedDuration;
        }

        if (webRecordingDuration) {
            webRecordingDuration.textContent = formattedDuration;
        }
    }

    updateTelemetryData() {
        const memoryUsage = document.getElementById('memoryUsage');
        const networkStrength = document.getElementById('networkStrength');
        const storageAvailable = document.getElementById('storageAvailable');
        const bitrate = document.getElementById('bitrate');

        if (memoryUsage) {
            memoryUsage.textContent = `${Math.round(this.state.memoryUsage)}%`;
        }

        if (networkStrength) {
            networkStrength.textContent = `${Math.round(this.state.networkStrength)}%`;
        }

        if (storageAvailable) {
            storageAvailable.textContent = this.state.storageAvailable;
        }

        if (bitrate) {
            bitrate.textContent = `${this.state.bitrateKbps} Kbps`;
        }
    }

    updateTime() {
        const currentTime = document.getElementById('currentTime');
        if (currentTime) {
            const now = new Date();
            const timeString = now.toLocaleTimeString('en-US', { 
                hour: 'numeric', 
                minute: '2-digit',
                hour12: false 
            });
            currentTime.textContent = timeString;
        }
    }

    formatDuration(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    startTelemetryUpdates() {
        this.telemetryTimer = setInterval(() => {
            // Simulate realistic telemetry fluctuations
            this.state.temperature += (Math.random() - 0.5) * 1.5;
            this.state.temperature = Math.max(68, Math.min(90, this.state.temperature));
            
            this.state.memoryUsage += (Math.random() - 0.5) * 3;
            this.state.memoryUsage = Math.max(35, Math.min(75, this.state.memoryUsage));
            
            this.state.networkStrength += (Math.random() - 0.5) * 8;
            this.state.networkStrength = Math.max(60, Math.min(100, this.state.networkStrength));

            // During recording, increase temperature and memory usage
            if (this.state.isRecording) {
                this.state.temperature += 0.2;
                this.state.memoryUsage += 0.5;
                
                // Reduce storage available slowly
                const storage = parseInt(this.state.storageAvailable);
                if (storage > 10) {
                    this.state.storageAvailable = `${storage - 1}GB`;
                }
            }

            // Update displays
            this.updateTemperatureDisplay();
            this.updateTelemetryData();
        }, 3000);
    }

    simulateWebSocketSync() {
        // Simulate WebSocket/WebRTC communication delay
        console.log('Syncing state between interfaces...', this.state);
        
        // Add a subtle visual feedback for sync
        const indicators = document.querySelectorAll('.connection-dot, .status-dot');
        indicators.forEach(dot => {
            dot.style.animation = 'none';
            dot.offsetHeight; // Trigger reflow
            dot.style.animation = 'pulse 0.5s ease-in-out';
        });
    }

    // Public API methods for external control
    setRecording(isRecording) {
        if (this.state.isRecording !== isRecording) {
            this.toggleRecording();
        }
    }

    setBatteryLevel(level) {
        this.state.batteryLevel = Math.max(0, Math.min(100, level));
        this.updateBatteryDisplay();
    }

    setTemperature(temp) {
        this.state.temperature = temp;
        this.updateTemperatureDisplay();
    }

    getState() {
        return { ...this.state };
    }

    destroy() {
        // Cleanup timers
        if (this.recordingTimer) {
            clearInterval(this.recordingTimer);
        }
        if (this.telemetryTimer) {
            clearInterval(this.telemetryTimer);
        }
        if (this.batteryDecayTimer) {
            clearInterval(this.batteryDecayTimer);
        }
    }
}

// Initialize the application
let cameraController;

document.addEventListener('DOMContentLoaded', () => {
    cameraController = new RemoteCameraController();
    
    // Expose controller to global scope for debugging
    window.cameraController = cameraController;
    
    console.log('Remote Camera Control System initialized');
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (cameraController) {
        cameraController.destroy();
    }
});

// Additional utility functions for enhanced UX
function showNotification(message, type = 'info') {
    // Create a simple notification system
    const notification = document.createElement('div');
    notification.className = `notification notification--${type}`;
    notification.textContent = message;
    
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 20px;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-lg);
        z-index: 1000;
        font-size: var(--font-size-sm);
        font-weight: var(--font-weight-medium);
        max-width: 300px;
        transform: translateX(100%);
        transition: transform var(--duration-normal) var(--ease-standard);
    `;
    
    if (type === 'success') {
        notification.style.borderColor = 'var(--color-success)';
        notification.style.color = 'var(--color-success)';
    } else if (type === 'error') {
        notification.style.borderColor = 'var(--color-error)';
        notification.style.color = 'var(--color-error)';
    } else if (type === 'warning') {
        notification.style.borderColor = 'var(--color-warning)';
        notification.style.color = 'var(--color-warning)';
    }
    
    document.body.appendChild(notification);
    
    // Animate in
    requestAnimationFrame(() => {
        notification.style.transform = 'translateX(0)';
    });
    
    // Auto remove after 3 seconds
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 300);
}

// Enhanced error handling
window.addEventListener('error', (e) => {
    console.error('Application error:', e.error);
    showNotification('An error occurred. Please refresh the page.', 'error');
});

// Demo mode - simulate various scenarios
function startDemo() {
    if (!cameraController) return;
    
    let demoStep = 0;
    const demoSteps = [
        () => {
            showNotification('Starting recording demo...', 'info');
            cameraController.setRecording(true);
        },
        () => {
            showNotification('Simulating battery drain...', 'warning');
            cameraController.setBatteryLevel(45);
        },
        () => {
            showNotification('Temperature rising...', 'warning');
            cameraController.setTemperature(85);
        },
        () => {
            showNotification('Stopping recording...', 'info');
            cameraController.setRecording(false);
        },
        () => {
            showNotification('Demo complete!', 'success');
            // Reset to normal values
            cameraController.setBatteryLevel(85);
            cameraController.setTemperature(72);
        }
    ];
    
    const runDemoStep = () => {
        if (demoStep < demoSteps.length) {
            demoSteps[demoStep]();
            demoStep++;
            setTimeout(runDemoStep, 3000);
        }
    };
    
    runDemoStep();
}

// Expose demo function globally
window.startDemo = startDemo;