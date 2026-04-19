const { contextBridge, ipcRenderer } = require('electron');

// 仅暴露白名单 API 给渲染层，避免直接暴露 Node 能力。
contextBridge.exposeInMainWorld('uranApi', {
  // MQTT 调用：渲染层 -> 主进程 -> mqtt.js
  connectMqtt: (config) => ipcRenderer.invoke('mqtt-connect', config),
  publishMqtt: (topic, message, options) => ipcRenderer.invoke('mqtt-publish', { topic, message, options }),
  subscribeMqtt: (topic) => ipcRenderer.invoke('mqtt-subscribe', topic),
  unsubscribeMqtt: (topic) => ipcRenderer.invoke('mqtt-unsubscribe', topic),
  disconnectMqtt: () => ipcRenderer.invoke('mqtt-disconnect'),
  
  // MQTT 消息事件订阅，返回取消监听函数。
  onMqttMessage: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('mqtt-message', subscription);
    return () => ipcRenderer.removeListener('mqtt-message', subscription);
  },
  // MQTT 状态事件（connected/error/disconnected）。
  onMqttStatus: (callback) => {
    const subscription = (event, status, error) => callback(status, error);
    ipcRenderer.on('mqtt-status', subscription);
    return () => ipcRenderer.removeListener('mqtt-status', subscription);
  },

  // 仅用于调试展示 Electron/Node 版本。
  getVersions: () => process.versions,

  // UART 串口后台进程控制：列串口、启动读取、停止读取、查询状态。
  listUartPorts: () => ipcRenderer.invoke('uart-list-ports'),
  startUart: (config) => ipcRenderer.invoke('uart-start', config),
  stopUart: () => ipcRenderer.invoke('uart-stop'),
  getUartStatus: () => ipcRenderer.invoke('uart-status'),
  getButtonMapping: () => ipcRenderer.invoke('uart-get-button-mapping'),
  setButtonMapping: (payload) => ipcRenderer.invoke('uart-set-button-mapping', payload),
  resetButtonMapping: () => ipcRenderer.invoke('uart-reset-button-mapping'),
  getButtonPresets: () => ipcRenderer.invoke('uart-get-button-presets'),
  applyButtonPreset: (presetId) => ipcRenderer.invoke('uart-apply-button-preset', presetId),
  saveButtonMapping: (mapping) => ipcRenderer.invoke('uart-save-button-mapping', mapping),
  restartApp: () => ipcRenderer.invoke('app-restart'),
  toggleAppFullscreen: () => ipcRenderer.invoke('app-toggle-fullscreen'),

  onUartData: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('uart-data', subscription);
    return () => ipcRenderer.removeListener('uart-data', subscription);
  },
  onUartStatus: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('uart-status', subscription);
    return () => ipcRenderer.removeListener('uart-status', subscription);
  },
  onUartError: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('uart-error', subscription);
    return () => ipcRenderer.removeListener('uart-error', subscription);
  },
  onUartButtonAction: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('uart-button-action', subscription);
    return () => ipcRenderer.removeListener('uart-button-action', subscription);
  }
});
