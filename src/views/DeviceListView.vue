<template>
  <div class="device-list-container">
    <div class="list-header">
      <h2>设备管理</h2>
      <div class="filter-group">
        <span class="filter-item" :class="{ active: filter === 'all' }" tabindex="0" @click="filter = 'all'" @keydown.enter.prevent="filter = 'all'">全部</span>
        <span class="filter-item" :class="{ active: filter === 'online' }" tabindex="0" @click="filter = 'online'" @keydown.enter.prevent="filter = 'online'">在线</span>
        <span class="filter-item" :class="{ active: filter === 'offline' }" tabindex="0" @click="filter = 'offline'" @keydown.enter.prevent="filter = 'offline'">离线</span>
      </div>
    </div>
    <div class="toolbar">
      <button class="refresh-btn" @click="refreshDevices" :disabled="loading">
        {{ loading ? '刷新中...' : '刷新设备列表' }}
      </button>
      <span class="error" v-if="errorText">{{ errorText }}</span>
    </div>
    <div class="dashboard-list">
      <div v-for="device in filteredDevices" :key="device.id" class="device-item" tabindex="0" @click="takeControl(device)" @keydown.enter.prevent="takeControl(device)">
        <div class="device-icon">
            <i v-if="isAirDevice(device.type)" class="ri-flight-takeoff-line"></i>
            <i v-else-if="isGroundDevice(device.type)" class="ri-car-line"></i>
            <i v-else class="ri-robot-line"></i>
        </div>
        <div class="device-info">
          <h3>{{ device.name }}</h3>
          <p class="device-id">ID: {{ device.id }}</p>
          <div class="tags">
            <span class="tag">IPON节点</span>
            <span v-if="device.status === 'online'" class="tag active">在线</span>
          </div>
        </div>
        <div class="device-status">
          <div class="battery-indicator" :class="getBatteryClass(resolveDeviceBattery(device))">
            <span class="icon">🔋</span> {{ formatBattery(resolveDeviceBattery(device)) }}
          </div>
          <span class="status-text" :class="device.status">{{ device.status === 'online' ? '就绪' : '离线' }}</span>
        </div>
        <div class="arrow-icon">❯</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useUranStore } from '../stores/uran';


const uranStore = useUranStore();
const { devices, lastError } = storeToRefs(uranStore);

const router = useRouter();
const filter = ref('all');
const loading = ref(false);

// 前端过滤不会再请求后端，便于快速切换在线/离线视图。
const filteredDevices = computed(() => {
  if (filter.value === 'online') {
    return devices.value.filter((d) => d.status === 'online');
  }
  if (filter.value === 'offline') {
    return devices.value.filter((d) => d.status !== 'online');
  }
  return devices.value;
});

const errorText = computed(() => lastError.value || '');

const refreshDevices = async () => {
  // 防止应用尚未初始化时误触发请求。
  if (!uranStore.initialized) return;
  loading.value = true;
  try {
    // 实际会调用后端设备列表接口（带 Bearer token）。
    await uranStore.refreshDevices();
  } finally {
    loading.value = false;
  }
};

const takeControl = (device) => {
  const id = String(device?.id || '').trim();
  if (!id) {
    return;
  }

  // 跳转到控制页并带 deviceId，控制页据此建立控制 WS。
  router.push({
    name: 'Control',
    query: {
      deviceId: id,
    },
  });
};

const normalizeDeviceType = (type) => String(type || '').trim().toLowerCase();

const isAirDevice = (type) => {
  const text = normalizeDeviceType(type);
  return text.includes('uav') || text.includes('drone') || text.includes('air');
};

const isGroundDevice = (type) => {
  const text = normalizeDeviceType(type);
  return text.includes('ugv') || text.includes('robot') || text.includes('dog') || text.includes('cyberdog');
};

const resolveDeviceBattery = (device) => {
  if (!device || typeof device !== 'object') {
    return NaN;
  }

  return Number(
    device.battery
    ?? device.batteryLevel
    ?? device.battery_level,
  );
};

const formatBattery = (level) => {
  const n = Number(level);
  if (!Number.isFinite(n)) return '--';
  return `${Math.max(0, Math.min(100, Math.round(n)))}%`;
};

const getBatteryClass = (level) => {
    const n = Number(level);
    if (!Number.isFinite(n)) return '';
    if (n > 60) return 'high';
    if (n > 20) return 'medium';
    return 'low';
};

onMounted(async () => {
  // 首次进入设备页时，确保通信初始化完成。
  if (!uranStore.initialized) {
    await uranStore.initialize();
  }
  // 初始化后立即拉一次设备列表。
  await refreshDevices();
});
</script>

<style scoped>
.device-list-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f5f6fa;
}

.list-header {
  padding: 14px 14px 8px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.list-header h2 { margin: 0; color: #2c3e50; font-size: 1.2em; }

.filter-group {
  display: flex;
  background: #dfe6e9;
  border-radius: 20px;
  padding: 4px;
}
.filter-item {
  padding: 4px 12px;
  border-radius: 16px;
  font-size: 0.9em;
  color: #636e72;
  cursor: pointer;
}
.filter-item.active {
  background: white;
  color: #2c3e50;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  font-weight: bold;
}

.toolbar {
  padding: 0 14px 6px 14px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.refresh-btn {
  border: none;
  border-radius: 8px;
  padding: 6px 12px;
  background: #2f7ee6;
  color: white;
  cursor: pointer;
}

.refresh-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.error {
  color: #b03a2e;
  font-size: 0.85em;
}

.dashboard-list { 
  flex-grow: 1;
  overflow-y: auto;
  padding: 8px 14px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.device-item {
  background: white;
  padding: 12px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  box-shadow: 0 2px 5px rgba(0,0,0,0.03);
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.2s;
}
.device-item:active { transform: scale(0.98); background: #f8f9fa; }
.device-item:hover { transform: translateY(-2px); box-shadow: 0 4px 8px rgba(0,0,0,0.1); }

.device-item:focus,
.device-item:focus-visible,
.filter-item:focus,
.filter-item:focus-visible,
.refresh-btn:focus,
.refresh-btn:focus-visible,
.device-item.uart-focus-active,
.device-item.uart-focus-target,
.filter-item.uart-focus-active,
.filter-item.uart-focus-target,
.refresh-btn.uart-focus-active,
.refresh-btn.uart-focus-target {
  outline: none;
  border-color: var(--focus-border-strong, #56b7ff);
  background: var(--focus-bg, linear-gradient(180deg, rgba(229, 245, 255, 0.98) 0%, rgba(196, 227, 249, 0.98) 100%));
  box-shadow: var(--focus-shadow, 0 0 0 2px rgba(86, 183, 255, 0.62), 0 0 0 5px rgba(59, 130, 246, 0.2), 0 10px 20px rgba(15, 49, 80, 0.3));
  color: var(--focus-text, #17314a);
  transform: translateY(-1px);
}

.device-icon { font-size: 1.7em; margin-right: 12px; width: 44px; text-align: center; background: #ecf0f1; border-radius: 50%; height: 44px; line-height: 44px; }
.device-info { flex-grow: 1; }
.device-info h3 { margin: 0 0 3px 0; color: #2c3e50; font-size: 1em; }
.device-info .device-id { margin: 0 0 6px 0; color: #95a5a6; font-size: 0.78em; font-family: monospace; }
.tags { display: flex; gap: 5px; }
.tag { font-size: 0.75em; padding: 2px 6px; background: #ecf0f1; color: #7f8c8d; border-radius: 4px; }
.tag.active { background: #e8f8f5; color: #2ecc71; }

.device-status { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; min-width: 70px; }
.battery-indicator { font-weight: bold; font-size: 0.82em; display: flex; align-items: center; }
.battery-indicator.high { color: #27ae60; }
.battery-indicator.medium { color: #f39c12; }
.battery-indicator.low { color: #c0392b; }
.status-text { font-size: 0.75em; }
.status-text.online { color: #2ecc71; }
.status-text.offline { color: #95a5a6; }

.arrow-icon { color: #bdc3c7; font-size: 1.2em; margin-left: 15px; }
</style>
