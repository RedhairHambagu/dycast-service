<template>
  <main class="popup-shell">
    <header class="brand-row">
      <div>
        <p class="eyebrow">DOUYIN LIVE TOOL</p>
        <h1>Dycast</h1>
      </div>
      <span class="status-pill" :class="statusClass">
        <span class="status-dot" aria-hidden="true"></span>
        {{ statusText }}
      </span>
    </header>

    <section class="card login-card" aria-live="polite">
      <div class="card-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M7.5 11V8.5a4.5 4.5 0 0 1 9 0V11M6 11h12v9H6v-9Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </div>
      <div class="card-copy">
        <strong>{{ cookieTitle }}</strong>
        <span>{{ cookieDescription }}</span>
      </div>
    </section>

    <form class="connect-card" @submit.prevent="handleConnect">
      <label for="room-number">直播间房间号</label>
      <div class="input-wrap" :class="{ invalid: roomError }">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m15 10 4.5-2.5v9L15 14M4.5 6.5h10v11h-10v-11Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <input
          id="room-number"
          v-model.trim="roomInput"
          inputmode="numeric"
          autocomplete="off"
          :disabled="isConnected || isBusy"
          placeholder="输入 8–12 位房间号"
          @blur="touched = true" />
      </div>
      <p v-if="candidate" class="hint success-hint">已识别当前页面房间：{{ candidate.roomNum }}</p>
      <p v-else class="hint">打开抖音直播页后可自动识别</p>
      <p v-if="roomError" class="field-error">{{ roomError }}</p>

      <button v-if="!isConnected" class="primary-button" type="submit" :disabled="!!roomError || isBusy">
        <span v-if="isBusy" class="spinner" aria-hidden="true"></span>
        {{ isBusy ? '正在验证连接' : '连接直播间' }}
      </button>
      <button v-else class="danger-button" type="button" @click="disconnect">断开连接</button>
    </form>

    <section v-if="networkStage.code !== 'idle'" class="stage-card" :class="networkStage.status" aria-live="polite">
      <div class="stage-head">
        <span>{{ stageTitle }}</span>
        <strong>{{ stageStatusText }}</strong>
      </div>
      <p>{{ networkStage.message }}</p>
    </section>

    <p v-if="error" class="error-banner" role="alert">{{ error }}</p>

    <label class="threshold-field" for="gift-threshold">
      <span>高价值礼物阈值</span>
      <div class="threshold-input-wrap">
        <input
          id="gift-threshold"
          type="number"
          inputmode="numeric"
          min="0"
          step="50"
          :value="giftThreshold"
          @change="handleThresholdChange" />
        <span class="threshold-unit">抖币</span>
      </div>
      <p>≥ 阈值的礼物会高亮显示并可复制</p>
    </label>

    <button class="panel-button" type="button" @click="openSidePanel">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 5h16v14H4V5Zm10 0v14" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
      </svg>
      打开弹幕侧边栏
    </button>

    <footer>使用期间请保留当前抖音直播标签页</footer>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { verifyRoomNum } from '@/utils/verifyUtil';
import { useExtensionBridge } from '@/extension/shared/useExtensionBridge';

const {
  snapshot,
  candidate,
  cookieStatus,
  giftThreshold,
  networkStage,
  error,
  initialize,
  connect,
  disconnect,
  setGiftThreshold
} = useExtensionBridge();

const roomInput = ref('');
const touched = ref(false);

const isConnected = computed(() => snapshot.value?.connectionStatus === 1);
const isBusy = computed(() => networkStage.value.status === 'checking');
const roomError = computed(() => {
  if (!touched.value && !roomInput.value) return '';
  if (!roomInput.value) return '请输入房间号';
  return verifyRoomNum(roomInput.value) ? '' : '房间号应为 8 到 12 位数字';
});

const statusText = computed(() => {
  switch (snapshot.value?.connectionStatus) {
    case 1:
      return '已连接';
    case 2:
      return '连接失败';
    case 3:
      return '已断开';
    default:
      return isBusy.value ? '连接中' : '未连接';
  }
});

const statusClass = computed(() => ({
  connected: snapshot.value?.connectionStatus === 1,
  failed: snapshot.value?.connectionStatus === 2,
  busy: isBusy.value
}));

const cookieTitle = computed(() => {
  if (!cookieStatus.value) return '正在检测抖音登录态';
  return cookieStatus.value.authenticated ? '已检测到抖音登录态' : '未检测到完整登录态';
});

const cookieDescription = computed(() => {
  if (!cookieStatus.value) return '请稍候';
  if (cookieStatus.value.authenticated) return '网络请求将使用当前直播页的浏览器 Cookie';
  return cookieStatus.value.available ? '检测到部分 Cookie，部分房间可能不可用' : '请先在抖音直播页完成登录';
});

const stageTitle = computed(() => ({
  idle: '连接检测',
  'sdk-csp': '签名 SDK',
  'live-http': '直播间信息',
  'im-fetch': '连接参数',
  'ws-handshake': 'WebSocket',
  'ws-no-message': '弹幕数据',
  ready: '连接检测'
}[networkStage.value.code] || '连接检测'));

const stageStatusText = computed(() => ({
  checking: '检测中',
  passed: '通过',
  failed: '失败',
  idle: '等待'
}[networkStage.value.status]));

watch(candidate, value => {
  if (value?.roomNum && !isConnected.value) roomInput.value = value.roomNum;
});

const handleConnect = async () => {
  touched.value = true;
  if (roomError.value) return;
  await connect(roomInput.value);
};

const openSidePanel = async () => {
  const currentWindow = await chrome.windows.getCurrent();
  if (currentWindow.id) await chrome.sidePanel.open({ windowId: currentWindow.id });
};

const handleThresholdChange = (event: Event) => {
  const target = event.target as HTMLInputElement;
  void setGiftThreshold(Number(target.value));
};

onMounted(async () => {
  const lastRoom = await initialize();
  if (!roomInput.value && lastRoom) roomInput.value = lastRoom;
});
</script>

<style lang="scss" scoped>
$ink: #24303a;
$muted: #61707c;
$line: #dfe5e2;
$surface: #ffffff;
$canvas: #f4f6f4;
$green: #3d8c67;
$green-soft: #e7f3ec;
$orange: #c97824;
$orange-soft: #fff2df;
$red: #c74452;
$red-soft: #fdecee;
$purple: #75689a;

:global(body) {
  width: 380px;
  min-height: 540px;
  background: $canvas;
  color: $ink;
  overflow: hidden;
}

:global(*) { box-sizing: border-box; }

.popup-shell {
  min-height: 540px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', sans-serif;
}

.brand-row { display: flex; align-items: center; justify-content: space-between; }
.eyebrow { margin: 0 0 2px; font-size: 10px; letter-spacing: 1.8px; color: $muted; }
h1 { margin: 0; font-size: 26px; line-height: 1; letter-spacing: -0.5px; }

.status-pill {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 28px; padding: 5px 10px; border: 1px solid $line; border-radius: 999px;
  background: $surface; color: $muted; font-size: 12px; font-weight: 600;
  .status-dot { width: 8px; height: 8px; border-radius: 50%; background: #a9b2ad; }
  &.busy .status-dot { background: $orange; }
  &.connected { color: $green; border-color: #b9dac8; background: $green-soft; .status-dot { background: $green; } }
  &.failed { color: $red; border-color: #efc2c8; background: $red-soft; .status-dot { background: $red; } }
}

.card, .connect-card, .stage-card {
  border: 1px solid $line; border-radius: 14px; background: $surface;
  box-shadow: 0 6px 18px rgba(36, 48, 58, 0.05);
}
.login-card { display: flex; align-items: center; gap: 10px; padding: 11px 12px; }
.card-icon {
  flex: 0 0 34px; width: 34px; height: 34px; display: grid; place-items: center;
  border-radius: 10px; background: $green-soft; color: $green;
  svg { width: 19px; height: 19px; }
}
.card-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.card-copy strong { font-size: 13px; }
.card-copy span { color: $muted; font-size: 11px; line-height: 1.4; }

.connect-card { padding: 14px; display: flex; flex-direction: column; gap: 9px; }
.connect-card > label { font-size: 12px; font-weight: 700; color: $ink; }
.input-wrap {
  height: 44px; display: flex; align-items: center; gap: 9px; padding: 0 11px;
  border: 1px solid #cdd6d1; border-radius: 11px; background: #fbfcfb;
  transition: border-color 180ms, box-shadow 180ms;
  &:focus-within { border-color: $green; box-shadow: 0 0 0 3px rgba(61, 140, 103, 0.13); }
  &.invalid { border-color: $red; }
  svg { width: 19px; height: 19px; color: $muted; }
  input { width: 100%; border: 0; outline: 0; background: transparent; color: $ink; font-size: 15px; font-variant-numeric: tabular-nums; }
  input::placeholder { color: #98a39d; }
  input:disabled { color: $muted; cursor: not-allowed; }
}
.hint, .field-error { margin: -2px 1px 0; font-size: 11px; line-height: 1.4; color: $muted; }
.success-hint { color: $green; }
.field-error { color: $red; }

button {
  min-height: 42px; border: 0; border-radius: 11px; cursor: pointer;
  font: inherit; font-size: 13px; font-weight: 700;
  transition: background-color 180ms, border-color 180ms, opacity 180ms;
  &:focus-visible { outline: 3px solid rgba(117, 104, 154, 0.32); outline-offset: 2px; }
  &:disabled { cursor: not-allowed; opacity: 0.55; }
}
.primary-button { background: $green; color: #fff; &:hover:not(:disabled) { background: #337a59; } }
.danger-button { background: $red-soft; color: $red; border: 1px solid #efc2c8; &:hover { background: #f9dde1; } }
.spinner {
  display: inline-block; width: 13px; height: 13px; margin-right: 7px; vertical-align: -2px;
  border: 2px solid rgba(255,255,255,.45); border-top-color: #fff; border-radius: 50%; animation: spin .8s linear infinite;
}

.stage-card { padding: 11px 12px; }
.stage-head { display: flex; align-items: center; justify-content: space-between; font-size: 12px; }
.stage-head span { font-weight: 700; }
.stage-head strong { color: $orange; }
.stage-card.passed .stage-head strong { color: $green; }
.stage-card.failed .stage-head strong { color: $red; }
.stage-card p { margin: 5px 0 0; color: $muted; font-size: 11px; line-height: 1.45; }
.error-banner { margin: 0; padding: 9px 11px; border: 1px solid #efc2c8; border-radius: 10px; background: $red-soft; color: #9f3340; font-size: 11px; line-height: 1.45; }

.threshold-field {
  display: flex; flex-direction: column; gap: 6px; padding: 11px 12px;
  border: 1px solid $line; border-radius: 12px; background: $surface;
  box-shadow: 0 6px 18px rgba(36, 48, 58, 0.05);
  > span { font-size: 12px; font-weight: 700; color: $ink; }
  > p { margin: 0; color: $muted; font-size: 11px; line-height: 1.4; }
  .threshold-input-wrap {
    display: flex; align-items: center; gap: 6px; height: 36px; padding: 0 10px;
    border: 1px solid #cdd6d1; border-radius: 9px; background: #fbfcfb;
    input { flex: 1; border: 0; outline: 0; background: transparent; font: inherit; color: $ink; font-variant-numeric: tabular-nums; font-size: 14px; }
    input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { display: none; }
    input:focus { color: $green; }
    .threshold-unit { color: $muted; font-size: 11px; }
  }
}

.panel-button {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  background: #eeeaf7; color: $purple; border: 1px solid #d8d0e8;
  &:hover { background: #e6e0f2; }
  svg { width: 18px; height: 18px; }
}
footer { margin-top: auto; text-align: center; color: $muted; font-size: 10px; }

@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
</style>
