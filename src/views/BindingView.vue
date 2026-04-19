<template>
  <div class="binding-page">
    <section class="card">
      <h2>终端激活</h2>
      <p class="hint">
        设备每次上线会生成一次性登录密钥并上报管理系统。请在管理系统查看该密钥后输入，完成终端激活。
      </p>

      <div class="field-row">
        <label>输入密钥</label>
        <input
          v-model.trim="secretInput"
          class="input"
          placeholder="例如 ABCD-EFGH-JKLM"
          @keyup.enter="submitSecret"
        />
      </div>

      <div class="actions">
        <button class="btn primary" @click="submitSecret" :disabled="secretVerified">
          {{ secretVerified ? '已激活' : '验证密钥' }}
        </button>
      </div>
      <p v-if="secretVerified" class="ok">密钥验证通过，可以继续企业绑定。</p>
    </section>

    <section class="card">
      <h2>企业绑定</h2>
      <p class="hint">
        由管理系统先发起绑定请求。手持终端可先生成匹配码交给管理员，然后在此确认或拒绝绑定。
      </p>

      <div class="status-grid">
        <div class="status-item">
          <span class="label">当前状态</span>
          <span class="value" :class="bindingStatus">{{ bindingStatusText }}</span>
        </div>
        <div class="status-item" v-if="bindingInfo">
          <span class="label">企业</span>
          <span class="value">{{ bindingInfo.enterpriseName || bindingInfo.enterpriseId || '未知' }}</span>
        </div>
      </div>

      <div class="pair-box" v-if="pairingSession?.pairCode">
        <div class="pair-title">当前匹配码</div>
        <div class="pair-code">{{ pairingSession.pairCode }}</div>
        <div class="pair-expire" v-if="pairingSession.expiresAt">
          过期时间：{{ formatTime(pairingSession.expiresAt) }}
        </div>
      </div>

      <div class="request-box" v-if="pendingBindingRequest">
        <div class="request-title">待处理绑定请求</div>
        <div class="request-line">企业名称：{{ pendingBindingRequest.enterpriseName || '未知企业' }}</div>
        <div class="request-line">企业ID：{{ pendingBindingRequest.enterpriseId || '-' }}</div>
        <div class="request-line" v-if="pendingBindingRequest.expiresAt">
          请求过期：{{ formatTime(pendingBindingRequest.expiresAt) }}
        </div>
        <div class="actions">
          <button class="btn primary" @click="approveBinding">确认绑定</button>
          <button class="btn danger" @click="rejectBinding">拒绝</button>
        </div>
      </div>

      <div class="actions wrap">
        <button class="btn" @click="refreshStatus" :disabled="!secretVerified || loading">
          刷新绑定状态
        </button>
        <button class="btn" @click="generatePairCode" :disabled="!secretVerified || loading || isBound">
          生成匹配码
        </button>
        <button class="btn" @click="checkPending" :disabled="!secretVerified || loading || isBound">
          拉取待处理请求
        </button>
        <button class="btn danger" @click="unbind" :disabled="!canSelfUnbind || loading || !isBound">
          主动解绑
        </button>
      </div>

      <p class="error" v-if="errorText">{{ errorText }}</p>
      <p class="ok" v-if="successText">{{ successText }}</p>
    </section>

    <section class="card compact" v-if="canOperate">
      <h3>终端可用</h3>
      <p class="hint">已完成激活和绑定，业务页面已开放。</p>
      <button class="btn primary" @click="goDevices">进入设备列表</button>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useUranStore } from '../stores/uran';

const router = useRouter();
const route = useRoute();
const uranStore = useUranStore();

const {
  secretVerified,
  bindingStatus,
  bindingInfo,
  pendingBindingRequest,
  pairingSession,
  canSelfUnbind,
  canOperate,
  lastError,
} = storeToRefs(uranStore);

const secretInput = ref('');
const loading = ref(false);
const successText = ref('');
let pendingPollTimer = null;

const errorText = computed(() => lastError.value || '');
const isBound = computed(() => bindingStatus.value === 'bound');
const bindingStatusText = computed(() => {
  if (bindingStatus.value === 'bound') return '已绑定';
  if (bindingStatus.value === 'pending') return '待确认';
  return '未绑定';
});

const clearSuccess = () => {
  successText.value = '';
};

const formatTime = (timestamp) => {
  const time = Number(timestamp);
  if (!Number.isFinite(time) || time <= 0) return '-';
  return new Date(time).toLocaleString();
};

const submitSecret = async () => {
  clearSuccess();
  try {
    uranStore.verifySecretLoginKey(secretInput.value);
    successText.value = '终端激活成功';
    await refreshStatus();
  } catch (error) {
    console.error('[BindingView] verify secret failed', error);
  }
};

const refreshStatus = async () => {
  if (!secretVerified.value) return;
  loading.value = true;
  clearSuccess();
  try {
    await uranStore.refreshBindingStatus();
    successText.value = '绑定状态已刷新';
  } catch (error) {
    console.error('[BindingView] refresh status failed', error);
  } finally {
    loading.value = false;
  }
};

const generatePairCode = async () => {
  loading.value = true;
  clearSuccess();
  try {
    await uranStore.createPairingSession();
    successText.value = '匹配码已生成，请在管理系统发起绑定';
  } catch (error) {
    console.error('[BindingView] generate pair code failed', error);
  } finally {
    loading.value = false;
  }
};

const checkPending = async () => {
  loading.value = true;
  clearSuccess();
  try {
    await uranStore.fetchPendingBindingRequest();
    successText.value = '已更新待处理请求';
  } catch (error) {
    console.error('[BindingView] fetch pending request failed', error);
  } finally {
    loading.value = false;
  }
};

const approveBinding = async () => {
  loading.value = true;
  clearSuccess();
  try {
    await uranStore.approvePendingBinding();
    successText.value = '绑定已确认';
    if (route.query.redirect) {
      router.push(String(route.query.redirect));
    }
  } catch (error) {
    console.error('[BindingView] approve binding failed', error);
  } finally {
    loading.value = false;
  }
};

const rejectBinding = async () => {
  loading.value = true;
  clearSuccess();
  try {
    await uranStore.rejectPendingBinding();
    successText.value = '绑定请求已拒绝';
  } catch (error) {
    console.error('[BindingView] reject binding failed', error);
  } finally {
    loading.value = false;
  }
};

const unbind = async () => {
  loading.value = true;
  clearSuccess();
  try {
    await uranStore.unbindCurrentTerminal('terminal_user_request');
    successText.value = '已解除绑定';
  } catch (error) {
    console.error('[BindingView] unbind failed', error);
  } finally {
    loading.value = false;
  }
};

const goDevices = () => {
  router.push({ name: 'Devices' });
};

onMounted(async () => {
  if (!uranStore.initialized) {
    await uranStore.initialize();
  }

  // 绑定阶段每 5 秒轮询一次待处理请求，提升管理端发起后终端感知速度。
  pendingPollTimer = setInterval(() => {
    if (!secretVerified.value || isBound.value) return;
    uranStore.fetchPendingBindingRequest().catch(() => {
      // 轮询失败交由下一次重试，不阻断页面。
    });
  }, 5000);
});

onUnmounted(() => {
  if (pendingPollTimer) {
    clearInterval(pendingPollTimer);
    pendingPollTimer = null;
  }
});
</script>

<style scoped>
.binding-page {
  height: 100%;
  overflow-y: auto;
  padding: 12px;
  background: #eef2f7;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card {
  background: #fff;
  border-radius: 12px;
  padding: 12px;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
}

.card.compact {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

h2,
h3 {
  margin: 0 0 10px 0;
  color: #1e293b;
}

.hint {
  margin: 0;
  color: #475569;
  font-size: 12px;
}

.field-row {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field-row label {
  color: #334155;
  font-size: 13px;
}

.input {
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
  outline: none;
}

.input:focus {
  border-color: #3b82f6;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.15);
}

.actions {
  margin-top: 12px;
  display: flex;
  gap: 10px;
}

.actions.wrap {
  flex-wrap: wrap;
}

.btn {
  border: none;
  border-radius: 8px;
  padding: 7px 12px;
  background: #e2e8f0;
  color: #1f2937;
  cursor: pointer;
}

.btn:focus,
.btn:focus-visible,
.input:focus,
.input:focus-visible,
.btn.uart-focus-active,
.btn.uart-focus-target,
.input.uart-focus-active,
.input.uart-focus-target {
  outline: none;
  border-color: var(--focus-border-strong, #56b7ff);
  background: var(--focus-bg, linear-gradient(180deg, rgba(229, 245, 255, 0.98) 0%, rgba(196, 227, 249, 0.98) 100%));
  box-shadow: var(--focus-shadow, 0 0 0 2px rgba(86, 183, 255, 0.62), 0 0 0 5px rgba(59, 130, 246, 0.2), 0 10px 20px rgba(15, 49, 80, 0.3));
  color: var(--focus-text, #17314a);
}

.btn.danger:focus,
.btn.danger:focus-visible,
.btn.danger.uart-focus-active,
.btn.danger.uart-focus-target {
  border-color: #ff9ea0;
  background: linear-gradient(180deg, rgba(178, 36, 36, 0.98) 0%, rgba(139, 24, 24, 0.98) 100%);
  box-shadow: 0 0 0 2px rgba(255, 126, 126, 0.38), 0 10px 16px rgba(83, 10, 10, 0.45);
  color: #fff5f5;
}

.btn:disabled {
  opacity: 0.55;
  cursor: default;
}

.btn.primary {
  background: #2563eb;
  color: #fff;
}

.btn.danger {
  background: #dc2626;
  color: #fff;
}

.status-grid {
  margin-top: 10px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 10px;
}

.status-item {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 10px;
}

.status-item .label {
  display: block;
  color: #64748b;
  font-size: 12px;
}

.status-item .value {
  color: #0f172a;
  font-weight: 600;
}

.status-item .value.bound {
  color: #0f766e;
}

.status-item .value.pending {
  color: #a16207;
}

.status-item .value.unbound {
  color: #b91c1c;
}

.pair-box,
.request-box {
  margin-top: 12px;
  border: 1px dashed #94a3b8;
  border-radius: 10px;
  padding: 12px;
  background: #f8fafc;
}

.pair-title,
.request-title {
  font-weight: 600;
  color: #0f172a;
  margin-bottom: 6px;
}

.pair-code {
  font-size: 26px;
  letter-spacing: 2px;
  color: #1d4ed8;
  font-weight: 700;
}

.pair-expire,
.request-line {
  color: #475569;
  font-size: 13px;
  margin-top: 4px;
}

.ok {
  margin-top: 10px;
  color: #15803d;
  font-size: 13px;
}

.error {
  margin-top: 10px;
  color: #b91c1c;
  font-size: 13px;
}
</style>
