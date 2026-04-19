<template>
  <div class="dashboard-container">
    <!-- 上半部分：全屏地图 -->
    <div class="map-section">
      <div id="dashboard-map" class="map-view"></div>
      
      <!-- 地图层切换按钮 -->
      <button class="map-layer-toggle" @click="toggleMapLayer">
        <i :class="isSatellite ? 'ri-map-2-line' : 'ri-road-map-line'"></i>
        <span>{{ isSatellite ? '普通地图' : '卫星地图' }}</span>
      </button>

      <!-- 悬浮的总数统计卡片 -->
      <div class="stats-card">
        <div class="stat-item">
          <span class="label">在线设备</span>
          <span class="value online">03</span>
        </div>
        <div class="divider"></div>
        <div class="stat-item">
          <span class="label">全部设备</span>
          <span class="value">04</span>
        </div>
        <div class="divider"></div>
        <div class="stat-item">
          <span class="label">告警</span>
          <span class="value alert">00</span>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

const map = ref(null);
const isSatellite = ref(false);
let baseLayer = null;
let roadLayer = null;

const devices = [
  { id: 'uran-001', name: '巡检机器人 Alpha', lat: 38.88641, lng: 115.510265, status: 'online' },
  { id: 'uran-002', name: '重载运输车 Bravo', lat: 38.886796, lng: 115.510334, status: 'offline' },
  { id: 'uran-003', name: '高空无人机 Charlie', lat: 38.890413, lng: 115.516657, status: 'online' },
];

const toggleMapLayer = () => {
  isSatellite.value = !isSatellite.value;
  if (isSatellite.value) {
    // 切换至卫星图
    baseLayer.setUrl('https://webst0{s}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}');
    roadLayer.addTo(map.value);
  } else {
    // 切换至普通矢量图
    baseLayer.setUrl('https://webst0{s}.is.autonavi.com/appmaptile?style=7&x={x}&y={y}&z={z}');
    map.value.removeLayer(roadLayer);
  }
};

onMounted(() => {
  // 初始化地图
  map.value = L.map('dashboard-map', {
    zoomControl: false, 
    attributionControl: false 
  }).setView([39.9042, 116.4074], 13);
  
  // 初始化矢量地图图层
  baseLayer = L.tileLayer('https://webst0{s}.is.autonavi.com/appmaptile?style=7&x={x}&y={y}&z={z}', {
    subdomains: ['1', '2', '3', '4'],
    maxZoom: 18,
    attribution: '© 高德地图'
  }).addTo(map.value);

  // 初始化路网图层
  roadLayer = L.tileLayer('https://webst0{s}.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}', {
    subdomains: ['1', '2', '3', '4'],
    maxZoom: 18
  });

  devices.forEach(d => {
      // 简单标记
      const marker = L.marker([d.lat, d.lng]).addTo(map.value);
      marker.bindPopup(`<b>${d.name}</b><br>状态: ${d.status}`);
  });
  
  // 强制重绘
  setTimeout(() => {
      map.value.invalidateSize();
  }, 100);
});
</script>

<style scoped>
.dashboard-container {
  height: 100%;
  width: 100%;
  position: relative;
  background: #ecf0f1;
}

.map-section {
  width: 100%;
  height: 100%;
  position: relative;
}

.map-view {
  width: 100%;
  height: 100%;
  z-index: 1;
}

.map-layer-toggle {
  position: absolute;
  top: 12px;
  right: 12px;
  background: white;
  border: 1px solid #d7dee6;
  padding: 6px 10px;
  border-radius: 7px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  z-index: 1000;
  transition: all 0.2s;
  font-size: 0.82em;
  color: #2c3e50;
  font-weight: 500;
}
.map-layer-toggle:hover {
  background: #f8f9fa;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
}

.map-layer-toggle:focus,
.map-layer-toggle:focus-visible,
.map-layer-toggle.uart-focus-active,
.map-layer-toggle.uart-focus-target {
  outline: none;
  border-color: #7ed3ff;
  background: linear-gradient(180deg, rgba(240, 248, 255, 0.96) 0%, rgba(219, 236, 252, 0.96) 100%);
  box-shadow: 0 0 0 2px rgba(126, 211, 255, 0.4), 0 8px 14px rgba(67, 114, 160, 0.2);
}
.map-layer-toggle i {
  font-size: 1.2em;
  color: #3498db;
}

.stats-card {
  position: absolute;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  padding: 10px 18px;
  border-radius: 12px;
  box-shadow: 0 10px 25px rgba(0,0,0,0.1);
  display: flex;
  gap: 18px;
  z-index: 1000; /* 保证在地图之上 */
  border: 1px solid rgba(255,255,255,0.5);
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 60px;
}

.stat-item .label {
  font-size: 0.8em;
  color: #7f8c8d;
  margin-bottom: 4px;
}

.stat-item .value {
  font-size: 1.4em;
  font-weight: bold;
  color: #2c3e50;
  font-family: monospace;
  line-height: 1;
}

.stat-item .value.online { color: #2ecc71; }
.stat-item .value.alert { color: #e74c3c; }

.divider {
  width: 1px;
  background: #e0e0e0;
  align-self: stretch;
}
</style>
