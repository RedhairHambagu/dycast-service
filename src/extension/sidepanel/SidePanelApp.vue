<template>
  <main class="panel-shell">
    <header class="panel-header">
      <div class="brand-block">
        <span class="brand-mark" aria-hidden="true"></span>
        <div>
          <strong>Dycast</strong>
          <span>{{ roomLabel }}</span>
        </div>
      </div>
      <button v-if="isConnected" class="disconnect-button" type="button" @click="disconnect">断开</button>
      <span v-else class="status-label" :class="statusClass">{{ statusText }}</span>
    </header>

    <section class="status-strip" :class="networkStage.status" aria-live="polite">
      <div>
        <span class="stage-dot" aria-hidden="true"></span>
        <strong>{{ networkStage.message }}</strong>
      </div>
      <span>{{ messageCount }} 条</span>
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
    </label>

    <details class="blacklist-card">
      <summary>
        <span class="blacklist-summary">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 6h12v12H6V6Zm3 3 6 6m0-6-6 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <strong>黑名单高亮</strong>
          <span>{{ blacklistLabel }}</span>
        </span>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m8 10 4 4 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </summary>
      <div class="blacklist-body">
        <label class="blacklist-toggle">
          <input
            type="checkbox"
            :checked="blacklist.enabled"
            :disabled="blacklist.ids.length === 0"
            @change="handleBlacklistToggle" />
          <span>启用黑名单高亮（{{ blacklist.ids.length }} 个 ID）</span>
        </label>
        <textarea
          v-model="blacklistInput"
          rows="3"
          placeholder="一行一个 ID，支持 sec_uid / id_str / displayId，逗号/空格也可"
          spellcheck="false"></textarea>
        <div class="blacklist-actions">
          <button type="button" class="ghost-button" :disabled="blacklistInput.trim().length === 0" @click="handleSaveBlacklist">保存</button>
          <button type="button" class="ghost-button danger" :disabled="blacklist.ids.length === 0" @click="handleClearBlacklist">清空</button>
        </div>
        <p>命中 user.id 或 user.displayId 的进入/弹幕/礼物消息会显示红色高亮。</p>
      </div>
    </details>

    <details v-if="liveInfo" class="room-details">
      <summary>
        <span class="room-summary">
          <img v-if="liveInfo.avatar" :src="liveInfo.avatar" alt="" />
          <span v-else class="avatar-placeholder" aria-hidden="true"></span>
          <span>
            <strong>{{ liveInfo.nickname || '直播间信息' }}</strong>
            <small>{{ liveInfo.title || '点击展开详情' }}</small>
          </span>
        </span>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m8 10 4 4 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </summary>
      <LiveInfo
        :cover="liveInfo.cover"
        :title="liveInfo.title"
        :avatar="liveInfo.avatar"
        :nickname="liveInfo.nickname"
        :follow-count="roomStats.followCount"
        :member-count="roomStats.audienceCount"
        :user-count="roomStats.totalUserCount"
        :like-count="roomStats.likeCount" />
    </details>

    <section class="status-panel-wrap">
      <LiveStatusPanel :status="connectionStatus" />
    </section>

    <section class="message-area">
      <CastList
        ref="castListRef"
        :types="castTypes"
        pos="left"
        theme="light"
        :gift-threshold="giftThreshold"
        :highlight="highlightMessage" />
      <div v-if="messageCount === 0" class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 5h14v11H9l-4 3V5Zm4 4h6M9 12h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <strong>{{ emptyTitle }}</strong>
        <span>{{ emptyDescription }}</span>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import CastList from '@/components/CastList.vue';
import LiveInfo from '@/components/LiveInfo.vue';
import LiveStatusPanel from '@/components/LiveStatusPanel.vue';
import type { CastType } from '@/components/CastTypeBtn/type';
import type { ConnectStatus } from '@/core/dycast';
import { useExtensionBridge } from '@/extension/shared/useExtensionBridge';

const {
  snapshot,
  candidate,
  networkStage,
  error,
  giftThreshold,
  blacklist,
  initialize,
  disconnect,
  setGiftThreshold,
  setBlacklist,
  setBlacklistEnabled,
  isBlacklisted,
  onMessageBatch,
  onSnapshot
} = useExtensionBridge();

const castListRef = ref<InstanceType<typeof CastList>>();
const castTypes: CastType[] = ['chat', 'gift', 'like', 'member', 'social', 'room', 'all'];
const blacklistInput = ref('');

watch(
  blacklist,
  value => {
    blacklistInput.value = value.ids.join('\n');
  },
  { immediate: true }
);

const blacklistLabel = computed(() =>
  blacklist.value.enabled ? '已启用' : blacklist.value.ids.length ? '已关闭' : '未配置'
);

const connectionStatus = computed<ConnectStatus>(() => snapshot.value?.connectionStatus || 0);
const isConnected = computed(() => connectionStatus.value === 1);
const liveInfo = computed(() => snapshot.value?.liveInfo);
const roomStats = computed(() => snapshot.value?.roomStats || {});
const messageCount = computed(() => snapshot.value?.messages.length || 0);
const roomLabel = computed(() => snapshot.value?.roomNum || candidate.value?.roomNum || '等待直播页');

const statusText = computed(() => ({
  0: '未连接',
  1: '已连接',
  2: '连接失败',
  3: '已断开'
}[connectionStatus.value]));

const statusClass = computed(() => ({
  connected: connectionStatus.value === 1,
  failed: connectionStatus.value === 2
}));

const emptyTitle = computed(() => isConnected.value ? '等待新消息' : '尚未连接直播间');
const emptyDescription = computed(() => isConnected.value
  ? '收到弹幕后会在这里实时显示'
  : '请从工具栏 Popup 选择房间并连接');

const removeBatchListener = onMessageBatch(messages => castListRef.value?.appendCasts(messages));
const removeSnapshotListener = onSnapshot(value => {
  castListRef.value?.clearCasts();
  castListRef.value?.appendCasts(value.messages);
});

const handleThresholdChange = (event: Event) => {
  const target = event.target as HTMLInputElement;
  void setGiftThreshold(Number(target.value));
};

const handleSaveBlacklist = () => {
  void setBlacklist(blacklistInput.value);
};

const handleClearBlacklist = () => {
  blacklistInput.value = '';
  void setBlacklist('');
};

const handleBlacklistToggle = (event: Event) => {
  const target = event.target as HTMLInputElement;
  void setBlacklistEnabled(target.checked);
};

const highlightMessage = (msg: { user?: { id?: string; displayId?: string } }): boolean =>
  isBlacklisted(msg.user);

void initialize();

onBeforeUnmount(() => {
  removeBatchListener();
  removeSnapshotListener();
});
</script>

<style lang="scss" scoped>
$ink: #24303a;
$muted: #61707c;
$line: #dfe5e2;
$canvas: #f4f6f4;
$surface: #fff;
$green: #3d8c67;
$orange: #c97824;
$red: #c74452;

:global(body) { min-width: 320px; background: $canvas; color: $ink; overflow: hidden; }
:global(*) { box-sizing: border-box; }

.panel-shell {
  height: 100vh;
  min-width: 320px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', sans-serif;
}

.panel-header { display: flex; align-items: center; justify-content: space-between; min-height: 42px; }
.brand-block { display: flex; align-items: center; gap: 9px; min-width: 0; }
.brand-mark { width: 12px; height: 24px; border-radius: 4px; background: linear-gradient(180deg, #78a48c 0 48%, #8a789e 48% 100%); }
.brand-block > div { display: flex; flex-direction: column; min-width: 0; }
.brand-block strong { font-size: 17px; letter-spacing: -.2px; }
.brand-block span { max-width: 200px; color: $muted; font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.disconnect-button, .status-label {
  min-height: 30px; padding: 5px 10px; border-radius: 999px; font-size: 11px; font-weight: 700;
}
.disconnect-button {
  border: 1px solid #efc2c8; background: #fdecee; color: $red; cursor: pointer;
  transition: background-color 180ms;
  &:hover { background: #f9dde1; }
  &:focus-visible { outline: 3px solid rgba(199,68,82,.2); outline-offset: 2px; }
}
.status-label { display: inline-flex; align-items: center; border: 1px solid $line; background: $surface; color: $muted; }
.status-label.failed { color: $red; border-color: #efc2c8; }

.status-strip {
  min-height: 38px; padding: 8px 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  border: 1px solid $line; border-radius: 10px; background: $surface; color: $muted; font-size: 11px;
  > div { min-width: 0; display: flex; align-items: center; gap: 7px; }
  strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  > span { flex: 0 0 auto; font-variant-numeric: tabular-nums; }
  .stage-dot { width: 8px; height: 8px; flex: 0 0 8px; border-radius: 50%; background: #a9b2ad; }
  &.checking .stage-dot { background: $orange; animation: pulse 1.5s ease-in-out infinite; }
  &.passed .stage-dot { background: $green; }
  &.failed .stage-dot { background: $red; }
}

.error-banner { margin: 0; padding: 8px 10px; border: 1px solid #efc2c8; border-radius: 9px; background: #fdecee; color: #9f3340; font-size: 11px; line-height: 1.4; }

.threshold-field {
  display: flex; align-items: center; gap: 8px;
  min-height: 38px; padding: 6px 10px;
  border: 1px solid $line; border-radius: 9px; background: $surface; color: $muted; font-size: 11px;
  > span:first-child { font-weight: 600; color: $ink; white-space: nowrap; }
  .threshold-input-wrap {
    margin-left: auto; display: flex; align-items: center; gap: 5px;
    padding: 4px 8px; border: 1px solid #cdd6d1; border-radius: 8px; background: #fbfcfb;
    input { width: 70px; border: 0; outline: 0; background: transparent; font: inherit; color: $ink; font-variant-numeric: tabular-nums; }
    input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { display: none; }
    input:focus { color: $green; }
    .threshold-unit { font-size: 10px; color: $muted; }
  }
}

.blacklist-card { border: 1px solid $line; border-radius: 12px; background: $surface; overflow: hidden; }
.blacklist-card summary {
  min-height: 42px; padding: 6px 10px; display: flex; align-items: center; justify-content: space-between;
  list-style: none; cursor: pointer; user-select: none;
  &::-webkit-details-marker { display: none; }
  > svg { width: 18px; height: 18px; color: $muted; transition: transform 180ms; }
  &:focus-visible { outline: 3px solid rgba(220,38,38,.2); outline-offset: -3px; }
}
.blacklist-card[open] summary > svg { transform: rotate(180deg); }
.blacklist-summary { display: flex; align-items: center; gap: 7px; font-size: 12px; color: $ink; min-width: 0; }
.blacklist-summary svg { width: 16px; height: 16px; color: #c94a4a; }
.blacklist-summary strong { font-weight: 700; }
.blacklist-summary span { color: $muted; font-size: 10px; }

.blacklist-body { padding: 9px 11px 12px; display: flex; flex-direction: column; gap: 8px; border-top: 1px solid $line; background: #fbfcfb; }
.blacklist-toggle { display: flex; align-items: center; gap: 6px; font-size: 11px; color: $ink; }
.blacklist-toggle input { accent-color: #c94a4a; }
.blacklist-toggle input:disabled + span { color: #aab2ad; }
.blacklist-body textarea {
  resize: vertical; min-height: 60px; padding: 6px 8px; border: 1px solid #cdd6d1; border-radius: 8px;
  background: $surface; font: inherit; font-size: 11px; line-height: 1.4; color: $ink;
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
  &:focus { outline: 0; border-color: #c94a4a; box-shadow: 0 0 0 3px rgba(220,38,38,.12); }
}
.blacklist-actions { display: flex; gap: 6px; }
.ghost-button {
  min-height: 30px; padding: 5px 11px; border: 1px solid #d6dcd9; border-radius: 8px;
  background: $surface; color: $ink; font: inherit; font-size: 11px; cursor: pointer;
  transition: background-color 180ms, border-color 180ms;
  &:hover:not(:disabled) { background: #eef3ef; }
  &:focus-visible { outline: 3px solid rgba(117,104,154,.32); outline-offset: 2px; }
  &:disabled { opacity: .55; cursor: not-allowed; }
}
.ghost-button.danger { border-color: #efc2c8; color: #b91c1c; }
.ghost-button.danger:hover:not(:disabled) { background: #fdecee; }
.blacklist-body p { margin: 0; color: $muted; font-size: 10px; line-height: 1.4; }

.room-details { flex: 0 0 auto; border: 1px solid $line; border-radius: 12px; background: $surface; overflow: hidden; }
.room-details summary {
  min-height: 48px; padding: 7px 10px; display: flex; align-items: center; justify-content: space-between;
  list-style: none; cursor: pointer;
  &::-webkit-details-marker { display: none; }
  > svg { width: 18px; height: 18px; color: $muted; transition: transform 180ms; }
  &:focus-visible { outline: 3px solid rgba(61,140,103,.2); outline-offset: -3px; }
}
.room-details[open] summary > svg { transform: rotate(180deg); }
.room-summary { display: flex; align-items: center; gap: 9px; min-width: 0; }
.room-summary img, .avatar-placeholder { width: 32px; height: 32px; flex: 0 0 32px; border-radius: 50%; object-fit: cover; background: #e7ece9; }
.room-summary > span:last-child { min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.room-summary strong, .room-summary small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.room-summary strong { font-size: 12px; }
.room-summary small { max-width: 240px; color: $muted; font-size: 10px; }
.room-details :deep(.live-info) { padding: 8px 12px 12px; gap: 8px; }
.room-details :deep(.live-info-cover_main) { max-height: 160px; }

.status-panel-wrap {
  flex: 0 0 auto; padding: 7px 10px; border: 1px solid $line; border-radius: 10px; background: $surface;
}
.status-panel-wrap :deep(.live-status-panel) { flex-direction: row; justify-content: space-between; gap: 8px; }
.status-panel-wrap :deep(.panel-dur) { font-size: 1rem; }

.message-area { position: relative; flex: 1 1 auto; min-height: 180px; overflow: hidden; }
.message-area :deep(.cast-list) { border-radius: 12px; }
.message-area :deep(.cast-list-header) { min-height: 44px; }
.empty-state {
  position: absolute; inset: 58px 14px 14px; display: flex; flex-direction: column; align-items: center; justify-content: center;
  border-radius: 10px; background: rgba(255,255,255,.9); color: $muted; text-align: center; pointer-events: none;
  svg { width: 34px; height: 34px; margin-bottom: 8px; color: #8aa295; }
  strong { color: $ink; font-size: 13px; }
  span { margin-top: 3px; font-size: 10px; }
}

@keyframes pulse { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
</style>
