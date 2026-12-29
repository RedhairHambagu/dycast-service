<template>
  <div class="index-view">
    <div class="view-left">
      <LiveInfo
        :cover="cover"
        :title="title"
        :avatar="avatar"
        :nickname="nickname"
        :follow-count="followCount"
        :member-count="memberCount"
        :user-count="userCount"
        :like-count="likeCount" />
      <div class="view-left-bottom">
        <div class="view-left-tools">
          <div class="view-left-tool" title="保存弹幕" @click.stop="saveCastToFile">
            <i class="ice-save"></i>
          </div>
          <div class="view-left-tool" title="加载弹幕" @click.stop="loadCastFromFile">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
              <polyline points="15 9 12 12 9 9"/>
            </svg>
          </div>
          <div class="view-left-tool" title="分析存档" @click.stop="showAnalyzer = true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="20" x2="18" y2="10"/>
              <line x1="12" y1="20" x2="12" y2="4"/>
              <line x1="6" y1="20" x2="6" y2="14"/>
            </svg>
          </div>
          <div
            class="view-left-tool"
            :class="{ 'tool-active': showDebugger }"
            title="调试开关"
            @click.stop="toggleDebugger"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 22h8"/>
              <path d="M12 2a10 10 0 0 1 10 10v4a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10v-4a10 10 0 0 1 10-10z"/>
              <path d="M12 2v8"/>
              <circle cx="12" cy="14" r="2"/>
            </svg>
          </div>
        </div>
        <hr class="hr" />
        <LiveStatusPanel ref="panel" :status="connectStatus" />
      </div>
    </div>
    <div class="view-center">
      <!-- 主要弹幕：聊天、礼物、房间消息 -->
      <CastList :types="['chat', 'gift', 'room']" :gift-threshold="giftThreshold" :highlight="highlightMessage" ref="castEl" />
    </div>
    <div class="view-right">
      <div class="view-input">
        <ConnectInput
          ref="roomInput"
          label="房间号"
          placeholder="请输入房间号"
          v-model:value="roomNum"
          :test="verifyRoomNumber"
          @confirm="connectLive"
          @cancel="disconnectLive" />
        <ConnectInput
          ref="relayInput"
          label="WS地址"
          placeholder="请输入转发地址"
          confirm-text="转发"
          cancel-text="停止"
          v-model:value="relayUrl"
          :test="verifyWssUrl"
          @confirm="relayCast"
          @cancel="stopRelayCast" />
        <ConnectInput
          ref="streamRecInput"
          label="开播推送"
          placeholder="stream-rec WS 地址，如 ws://host:12555/live/update"
          confirm-text="监听"
          cancel-text="停止"
          v-model:value="streamRecUrl"
          :test="verifyWssUrl"
          @confirm="connectStreamRec"
          @cancel="disconnectStreamRec" />
        <div class="gift-threshold-input">
          <label class="threshold-label">高价值礼物阈值</label>
          <input 
            type="number" 
            v-model.number="giftThreshold" 
            placeholder="1000"
            min="0"
            class="threshold-input" />
        </div>
        <div class="cookie-panel">
          <div class="cookie-header">
            <span class="cookie-label">抖音 Cookie 设置</span>
            <span class="cookie-status" :class="cookieStatusClass">{{ cookieStatusText }}</span>
          </div>
          <textarea
            v-if="!isCookieSet"
            v-model="cookieInput"
            class="cookie-textarea"
            placeholder="粘贴含 sessionid 等字段的 Cookie"
            rows="2"
          ></textarea>
          <div v-else class="cookie-preview">
            {{ cookiePreview }}
          </div>
          <div class="cookie-actions">
            <button v-if="!isCookieSet" class="cookie-btn save" @click="saveCookie" :disabled="!cookieInput">保存生效</button>
            <button v-if="isCookieSet" class="cookie-btn clear" @click="clearCookie">清空恢复自动</button>
            <button v-if="!isCookieSet" class="cookie-btn test" @click="testCookie" :disabled="!cookieInput">测试格式</button>
          </div>
        </div>
        <details class="blacklist-panel">
          <summary class="blacklist-summary">
            <span class="blacklist-label">黑名单高亮</span>
            <span class="blacklist-status" :class="blacklistStatusClass">{{ blacklistLabel }}</span>
          </summary>
          <div class="blacklist-body">
            <label class="blacklist-toggle">
              <input
                type="checkbox"
                :checked="blacklist.enabled"
                :disabled="blacklist.ids.length === 0"
                @change="handleBlacklistToggle" />
              <span>启用高亮（{{ blacklist.ids.length }} 个 ID）</span>
            </label>
            <textarea
              v-model="blacklistInput"
              rows="3"
              class="blacklist-textarea"
              placeholder="一行一个 ID，支持 sec_uid / id_str / displayId"
              spellcheck="false"></textarea>
            <div class="blacklist-actions">
              <button class="blacklist-btn save" :disabled="blacklistInput.trim().length === 0" @click="handleSaveBlacklist">保存</button>
              <button class="blacklist-btn clear" :disabled="blacklist.ids.length === 0" @click="handleClearBlacklist">清空</button>
            </div>
            <p class="blacklist-hint">命中 user.id 或 user.displayId 的进入/弹幕/礼物会显示红色高亮</p>
          </div>
        </details>
      </div>
      <div class="view-other">
        <!-- 其它弹幕：关注、点赞、进入、控制台等 -->
        <CastList ref="otherEl" :types="['social', 'like', 'member', 'exhibition']" pos="left" no-prefix theme="dark" :highlight="highlightMessage" />
      </div>
      <div class="view-all">
        <!-- 所有消息：包括特效、房间消息等 -->
        <CastList ref="allEl" :types="['all']" pos="left" no-prefix theme="dark" :highlight="highlightMessage" />
      </div>
    </div>
    
    <!-- 分析器弹窗 -->
    <div v-if="showAnalyzer" class="analyzer-modal" @click.self="showAnalyzer = false">
      <div class="analyzer-content">
        <AnalyzerView />
        <button class="close-btn" @click="showAnalyzer = false">关闭</button>
      </div>
    </div>

    <!-- 调试面板 -->
    <div v-if="debuggerPanelVisible" class="debugger-panel">
      <div class="debugger-header">
        <span>消息存档</span>
        <button class="close-btn" @click="closeDebugger">×</button>
      </div>
      <div class="debugger-content">
        <div class="debugger-stats">
          <div class="stat-item">
            <span class="stat-label">消息数:</span>
            <span class="stat-value">{{ debuggerStats.totalTypes }}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">状态:</span>
            <span class="stat-value">{{ showDebugger ? '记录中' : '已停止' }}</span>
          </div>
        </div>
        <div class="debugger-actions">
          <button class="action-btn" @click="refreshDebuggerStats">刷新</button>
          <button class="action-btn" @click="exportDebugger">导出文件</button>
          <button class="action-btn" @click="clearDebugger">清空</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ConnectInput from '@/components/ConnectInput.vue';
import LiveInfo from '@/components/LiveInfo.vue';
import LiveStatusPanel from '@/components/LiveStatusPanel.vue';
import CastList from '@/components/CastList.vue';
import AnalyzerView from './AnalyzerView.vue';
import {
  CastMethod,
  DyCast,
  DyCastCloseCode,
  RoomStatus,
  type ConnectStatus,
  type DyLiveInfo,
  type DyMessage,
  type LiveRoom
} from '@/core/dycast';
import { verifyRoomNum, verifyWsUrl } from '@/utils/verifyUtil';
import { ref, useTemplateRef, onMounted, onUnmounted, computed, watch } from 'vue';
import { cookieService } from '@/services/cookieService';
import { CLog } from '@/utils/logUtil';
import { getId } from '@/utils/idUtil';
import { RelayCast } from '@/core/relay';
import SkMessage from '@/components/Message';
import { formatDate } from '@/utils/commonUtil';
import { useBlacklist } from '@/hooks/useBlacklist';

const showAnalyzer = ref(false);

// 调试开关
const showDebugger = ref(false);
// 调试面板可见性
const debuggerPanelVisible = ref(false);

import FileSaver from '@/utils/fileUtil';

// 高价值礼物阈值
const giftThreshold = ref(1000);

// 黑名单（网页版用 useBlacklist，持久化在 localStorage；扩展侧用 useExtensionBridge）
const { blacklist, setBlacklist, setBlacklistEnabled, isBlacklisted } = useBlacklist();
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
const blacklistStatusClass = computed(() => ({
  enabled: blacklist.value.enabled,
  configured: !blacklist.value.enabled && blacklist.value.ids.length > 0
}));
const highlightMessage = (msg: { user?: { id?: string; displayId?: string } }): boolean =>
  isBlacklisted(msg.user);
const handleSaveBlacklist = () => setBlacklist(blacklistInput.value);
const handleClearBlacklist = () => {
  blacklistInput.value = '';
  setBlacklist('');
};
const handleBlacklistToggle = (event: Event) =>
  setBlacklistEnabled((event.target as HTMLInputElement).checked);

// 连接状态
const connectStatus = ref<ConnectStatus>(0);
// 转发状态
const relayStatus = ref<ConnectStatus>(0);
// 房间号（从环境变量读取默认值）
const roomNum = ref<string>(import.meta.env.VITE_DEFAULT_ROOM || '');
// 房间号输入框状态
const roomInputRef = useTemplateRef('roomInput');
// 转发地址
const relayUrl = ref<string>('');
const relayInputRef = useTemplateRef('relayInput');
// 状态面板
const statusPanelRef = useTemplateRef('panel');

// Cookie 状态管理
const cookieInput = ref('');
const isCookieSet = ref(false);
const cookiePreview = ref('');
const cookieFormatError = ref(false);

const cookieStatusText = computed(() => {
  if (cookieFormatError.value) return '格式错误';
  if (isCookieSet.value) return '已生效 (手动)';
  return '未设置 (自动)';
});

const cookieStatusClass = computed(() => {
  if (cookieFormatError.value) return 'status-error';
  if (isCookieSet.value) return 'status-success';
  return 'status-normal';
});

const loadCookie = () => {
  const state = cookieService.getCookie();
  if (state) {
    isCookieSet.value = true;
    cookiePreview.value = state.maskedPreview;
    cookieFormatError.value = false;
  } else {
    isCookieSet.value = false;
    cookieInput.value = '';
    cookieFormatError.value = false;
  }
};

const saveCookie = () => {
  if (!cookieInput.value) return;
  const state = cookieService.setCookie(cookieInput.value);
  if (state) {
    loadCookie();
    SkMessage.success('Cookie 已保存并准备生效');
  } else {
    cookieFormatError.value = true;
    SkMessage.error('Cookie 格式校验失败，请检查并包含 "=" 等正确键值对');
  }
};

const clearCookie = () => {
  cookieService.clearCookie();
  loadCookie();
  SkMessage.info('已清空手动 Cookie，恢复自动模式');
};

const testCookie = () => {
  if (!cookieInput.value) return;
  if (cookieService.validate(cookieInput.value)) {
    cookieFormatError.value = false;
    SkMessage.success('格式校验通过，可以保存');
  } else {
    cookieFormatError.value = true;
    SkMessage.error('Cookie 格式有误');
  }
};

onMounted(() => {
  loadCookie();
  if (localStorage.getItem('dycast_stream_rec_enabled') === 'true' && verifyWsUrl(streamRecUrl.value)) {
    connectStreamRec();
  }
});

/** 直播间信息 */
const cover = ref<string>('');
const title = ref<string>('*****');
const avatar = ref<string>('');
const nickname = ref<string>('***');
const followCount = ref<string | number>('*****');
const memberCount = ref<string | number>('*****');
const userCount = ref<string | number>('*****');
const likeCount = ref<string | number>('*****');

// 主要弹幕
const castRef = useTemplateRef('castEl');
// 其它弹幕
const otherRef = useTemplateRef('otherEl');
// 所有其他消息
const allRef = useTemplateRef('allEl');
// 所有弹幕
const allCasts: DyMessage[] = [];
// 记录弹幕
const castSet = new Set<string>();
// 弹幕客户端
let castWs: DyCast | undefined;
// 转发客户端
let relayWs: RelayCast | undefined;
// stream-rec 开播推送 WS 客户端
let streamRecWs: WebSocket | undefined;
// stream-rec 连接状态（0=未连接 1=已连接 2=错误）
const streamRecStatus = ref<ConnectStatus>(0);
// 优先使用上次连接的地址，否则使用本机默认地址
const streamRecUrl = ref<string>(localStorage.getItem('dycast_stream_rec_url') || 'ws://localhost:12555/live/update');
let streamRecEnabled = false;
// stream-rec 输入框 ref
const streamRecInputRef = useTemplateRef('streamRecInput');
// 是否正在自动重连
let streamRecReconnectTimer: ReturnType<typeof setTimeout> | undefined;
// stream-rec 心跳定时器（每 25 秒维持连接，防止服务端 55 秒超时关闭）
let streamRecHeartbeatTimer: ReturnType<typeof setInterval> | undefined;

type LiveAutoRetry = {
  room: string;
  deadline: number;
  timer?: ReturnType<typeof setTimeout>;
  attempt?: DyCast;
  cancelled: boolean;
};
let liveAutoRetry: LiveAutoRetry | undefined;
const LIVE_RETRY_INTERVAL_MS = 10_000;
const LIVE_RETRY_WINDOW_MS = 120_000;

/**
 * 验证房间号
 * @param value
 * @returns
 */
function verifyRoomNumber(value: string) {
  const flag = verifyRoomNum(value);
  if (flag) return { flag, message: '' };
  else {
    return { flag, message: '房间号错误' };
  }
}

/**
 * 验证转发地址 WsUrl
 * @param value
 * @returns
 */
function verifyWssUrl(value: string) {
  const flag = verifyWsUrl(value);
  if (flag) return { flag, message: '' };
  else {
    return { flag, message: '转发地址错误' };
  }
}

/** 设置房间号输入框状态 */
const setRoomInputStatus = function (flag?: boolean) {
  if (roomInputRef.value) roomInputRef.value.setStatus(flag);
};

/** 设置转发地址输入框状态 */
const setRelayInputStatus = function (flag?: boolean) {
  if (relayInputRef.value) relayInputRef.value.setStatus(flag);
};

/**
 * 设置房间统计信息
 * @param room
 * @returns
 */
const setRoomCount = function (room?: LiveRoom) {
  if (!room) return;
  if (room.audienceCount) memberCount.value = `${room.audienceCount}`;
  if (room.followCount) followCount.value = `${room.followCount}`;
  if (room.likeCount) likeCount.value = `${room.likeCount}`;
  if (room.totalUserCount) userCount.value = `${room.totalUserCount}`;
};

/**
 * 从弹幕数组中提取最后的直播间状态数据
 * @param messages 所有弹幕消息数组（已按时间从旧到新排序）
 * @returns 最后的直播间状态
 */
function extractLastRoomStatus(messages: DyMessage[]): LiveRoom {
  const result: LiveRoom = {};

  // 从前往后遍历，让后面的消息覆盖前面的（弹幕文件本身已按时间排序）
  for (const msg of messages) {
    if (!msg.room) continue;

    // 合并数据（后面的消息覆盖前面的）
    Object.assign(result, msg.room);
  }

  return result;
}

/**
 * 设置直播间信息
 * @param info
 */
const setRoomInfo = function (info?: DyLiveInfo) {
  if (!info) return;
  if (info.cover) cover.value = info.cover;
  if (info.title) title.value = info.title;
  if (info.avatar) avatar.value = info.avatar;
  if (info.nickname) nickname.value = info.nickname;
};

/**
 * 处理消息列表
 */
const handleMessages = function (msgs: DyMessage[]) {
  const newCasts: DyMessage[] = [];
  const mainCasts: DyMessage[] = [];
  const otherCasts: DyMessage[] = [];
  const allCastsNew: DyMessage[] = [];
  try {
    for (const msg of msgs) {
      if (!msg.id) continue;
      if (castSet.has(msg.id)) continue;
      castSet.add(msg.id);
      switch (msg.method) {
        case CastMethod.CHAT:
          newCasts.push(msg);
          mainCasts.push(msg);
          break;
        case CastMethod.GIFT:
          if (!msg?.gift?.repeatEnd) {
            newCasts.push(msg);
            mainCasts.push(msg);
          }
          break;
        case CastMethod.LIKE:
          newCasts.push(msg);
          otherCasts.push(msg);
          setRoomCount(msg.room);
          break;
        case CastMethod.MEMBER:
          newCasts.push(msg);
          otherCasts.push(msg);
          setRoomCount(msg.room);
          break;
        case CastMethod.SOCIAL:
          newCasts.push(msg);
          otherCasts.push(msg);
          setRoomCount(msg.room);
          break;
        case CastMethod.EXHIBITION_CHAT:
          newCasts.push(msg);
          mainCasts.push(msg);
          break;
        case CastMethod.EMOJI_CHAT:
          newCasts.push(msg);
          mainCasts.push(msg);
          break;
        case CastMethod.ROOM_USER_SEQ:
          setRoomCount(msg.room);
          break;
        case CastMethod.ROOM_STATS:
          setRoomCount(msg.room);
          break;
        case CastMethod.CONTROL:
          // 显示状态变化消息
          if (msg?.room?.status) {
            const statusText = ['', '准备中', '直播中', '暂时离开', '已下播'][msg.room.status] || '未知';
            addConsoleMessage(`直播状态变更: ${statusText}`);
            
            // 只有在非直播状态时才断开连接
            if (msg.room.status !== RoomStatus.LIVING && msg.room.status !== RoomStatus.PREPARE) {
              newCasts.push(msg);
              otherCasts.push(msg);
              // 延迟断开，让状态消息先显示
              setTimeout(() => {
                disconnectLive();
              }, 500);
            }
          }
          break;
        case CastMethod.ROOM_MESSAGE:
          // 只有特定 bizScene 的 RoomMessage 显示在主列表
          // 注意：msg.content 已经在 dycast.ts 中被格式化过了
          newCasts.push(msg);
          allCastsNew.push(msg);
          // 只有这三种类型才添加到主列表
          if (msg.bizScene === 'star_guard_activate_text' || msg.bizScene === 'subscribe_anchor_mvp_v2' || msg.bizScene === 'pk_draw_prop_card_tip') {
            mainCasts.push(msg);
          }
          break;
        case CastMethod.NOTIFY_EFFECT:
        case CastMethod.FANSCLUB:
        case CastMethod.IN_ROOM_BANNER:
        case CastMethod.ROOM_DATA_SYNC:
        case CastMethod.ACTIVITY_EMOJI_GROUPS:
        case CastMethod.GIFT_SORT:
        case CastMethod.UPDATE_FAN_TICKET:
        case CastMethod.INTERACT_EFFECT:
        case CastMethod.RANKLIST_HOUR_ENTRANCE:
        case CastMethod.CHAT_LIKE:
        case CastMethod.ROOM_STREAM_ADAPTATION:
        case CastMethod.TOP_EFFECT:
        case CastMethod.ROOM_INTRO:
        case CastMethod.SANDWICH_BORDER:
        case CastMethod.NOTIFY:
        case CastMethod.ROOM_NOTIFY:
        case CastMethod.QUIZ_AUDIENCE_STATUS:
        case CastMethod.TEMP_STATE_AREA_REACH:
        case CastMethod.CORNER_REACH:
          // 其他消息类型显示在 all 列表
          newCasts.push(msg);
          allCastsNew.push(msg);
          break;
      }
    }
  } catch (err) {}
  // 记录
  allCasts.push(...newCasts);
  if (castRef.value) castRef.value.appendCasts(mainCasts);
  if (otherRef.value) otherRef.value.appendCasts(otherCasts);
  if (allRef.value) allRef.value.appendCasts(allCastsNew);
  if (relayWs && relayWs.isConnected()) {
    relayWs.send(JSON.stringify(msgs));
  }
};

/**
 * 添加控制台消息
 * @param msg
 */
const addConsoleMessage = function (content: string) {
  if (otherRef.value)
    otherRef.value.appendCasts([
      {
        id: getId(),
        method: CastMethod.CUSTOM,
        content,
        user: { name: '控制台' }
      }
    ]);
};

/**
 * 清理列表
 */
function clearMessageList() {
  castSet.clear();
  allCasts.length = 0;
  if (castRef.value) castRef.value.clearCasts();
  if (otherRef.value) otherRef.value.clearCasts();
}

function cancelLiveAutoRetry(message?: string) {
  const retry = liveAutoRetry;
  if (!retry) return;
  retry.cancelled = true;
  if (retry.timer) clearTimeout(retry.timer);
  liveAutoRetry = undefined;
  retry.attempt?.close(1000, '取消自动连接');
  if (!castWs || castWs === retry.attempt) setRoomInputStatus(false);
  if (message) addConsoleMessage(message);
}

function scheduleLiveAutoRetry(retry: LiveAutoRetry) {
  if (liveAutoRetry !== retry || retry.cancelled) return;
  retry.attempt = undefined;
  if (Date.now() + LIVE_RETRY_INTERVAL_MS > retry.deadline) {
    cancelLiveAutoRetry(`[stream-rec] 房间 ${retry.room} 自动连接超时，请手动连接`);
    SkMessage.warning('自动连接超时，请检查直播间状态后手动连接');
    return;
  }
  setRoomInputStatus(true);
  addConsoleMessage(`[stream-rec] 房间 ${retry.room} 暂未连接，${LIVE_RETRY_INTERVAL_MS / 1000} 秒后重试`);
  retry.timer = setTimeout(() => {
    retry.timer = undefined;
    if (liveAutoRetry !== retry || retry.cancelled) return;
    if (Date.now() > retry.deadline) {
      cancelLiveAutoRetry(`[stream-rec] 房间 ${retry.room} 自动连接超时，请手动连接`);
      return;
    }
    if (castWs) {
      cancelLiveAutoRetry('[stream-rec] 已有其他聊天室连接，停止自动重试');
      return;
    }
    roomNum.value = retry.room;
    connectLive();
  }, LIVE_RETRY_INTERVAL_MS);
}

/**
 * 连接房间
 */
const connectLive = function () {
  if (castWs) {
    SkMessage.warning('当前已有直播间正在连接或已连接，请先断开');
    setRoomInputStatus(true);
    return;
  }
  try {
    // 清空上一次连接的消息
    clearMessageList();
    CLog.debug('正在连接:', roomNum.value);
    SkMessage.info(`正在连接：${roomNum.value}`);
    const cast = new DyCast(roomNum.value);
    const retry = liveAutoRetry?.room === roomNum.value ? liveAutoRetry : undefined;
    if (retry) retry.attempt = cast;
    let opened = false;

    // 可选：启用存档功能用于调试
    // cast.enableArchive({
    //   autoExport: false,
    //   includeDecoded: false,
    //   maxMessages: 10000
    // });
    
    cast.on('open', (ev, info) => {
      if (retry?.cancelled) {
        cast.close(1000, '取消自动连接');
        return;
      }
      opened = true;
      if (retry && liveAutoRetry === retry) {
        retry.attempt = undefined;
        liveAutoRetry = undefined;
      }
      CLog.info('DyCast 房间连接成功');
      SkMessage.success(`房间连接成功[${roomNum.value}]`);
      setRoomInputStatus(true);
      connectStatus.value = 1;
      setRoomInfo(info);
      addConsoleMessage('直播间已连接');
    });
    cast.on('error', err => {
      if (retry && (!opened && (retry.cancelled || castWs !== cast))) return;
      CLog.error('DyCast 连接出错 =>', err);
      SkMessage.error(`连接出错: ${err}`);
      connectStatus.value = 2;
      setRoomInputStatus(Boolean(retry && !opened && !retry.cancelled));
    });
    cast.on('close', (code, reason) => {
      if (castWs === cast) castWs = undefined;
      CLog.info(`DyCast 房间已关闭[${code}] => ${reason}`);
      if (retry && !opened) {
        if (retry.cancelled) return;
        if (code === DyCastCloseCode.LIVE_END || code === DyCastCloseCode.CONNECTING_ERROR) {
          connectStatus.value = 0;
          scheduleLiveAutoRetry(retry);
          return;
        }
        cancelLiveAutoRetry();
      }

      connectStatus.value = 3;
      setRoomInputStatus(false);

      // 断开连接时关闭调试，避免后台继续存档
      if (showDebugger.value) {
        closeDebugger();
      }
      
      // 断开连接后自动保存弹幕
      if (allCasts.length > 0) {
        const date = formatDate(new Date(), 'yyyy-MM-dd_HHmmss');
        const fileName = `[${roomNum.value}]${date}(${allCasts.length})`;
        const data = JSON.stringify(allCasts, null, 2);
        FileSaver.save(data, {
          name: fileName,
          ext: '.json',
          mimeType: 'application/json',
          description: '弹幕数据',
          existStrategy: 'new',
          forceFallback: true
        })
          .then(res => {
            if (res.success) {
              SkMessage.success(`弹幕已自动保存 (${allCasts.length} 条)`);
              CLog.info('弹幕自动保存成功');
            } else {
              SkMessage.error('弹幕自动保存失败');
              CLog.error('弹幕自动保存失败 =>', res.message);
            }
          })
          .catch(err => {
            SkMessage.error('弹幕自动保存出错');
            CLog.error('弹幕自动保存出错 =>', err);
          });
      }
      
      switch (code) {
        case DyCastCloseCode.NORMAL:
          SkMessage.success('断开成功');
          break;
        case DyCastCloseCode.LIVE_END:
          SkMessage.info('主播已下播');
          break;
        case DyCastCloseCode.CANNOT_RECEIVE:
          SkMessage.error('无法正常接收信息，已关闭');
          break;
        default:
          SkMessage.info('房间已关闭');
      }
      if (code === DyCastCloseCode.LIVE_END) {
        addConsoleMessage(reason || '主播尚未开播或已下播');
      } else {
        if (statusPanelRef.value) addConsoleMessage(`连接已关闭，共持续: ${statusPanelRef.value.getDuration()}`);
        else addConsoleMessage('连接已关闭');
      }
    });
    cast.on('message', msgs => {
      handleMessages(msgs);
    });
    cast.on('reconnecting', (count, code, reason) => {
      const maxCount = 5; // 与 dycast.ts 中的 maxReconnectCount 保持一致
      let statusMsg = '';
      
      // 获取当前直播间状态
      const liveInfo = cast.getLiveInfo();
      if (liveInfo.status === 2) {
        statusMsg = '直播中';
      } else if (liveInfo.status === 3) {
        statusMsg = '暂时离开';
      }
      
      switch (code) {
        case DyCastCloseCode.CANNOT_RECEIVE:
          SkMessage.warning(`无法正常接收弹幕(${statusMsg})，正在重连: ${count}/${maxCount}`);
          addConsoleMessage(`连接异常，正在尝试第 ${count} 次重连...`);
          break;
        case DyCastCloseCode.RECONNECTING:
          SkMessage.warning(`连接断开(${statusMsg})，正在重连: ${count}/${maxCount}`);
          addConsoleMessage(`连接断开，正在尝试第 ${count} 次重连...`);
          break;
        default:
          CLog.warn('DyCast 重连中 =>', count, reason);
          SkMessage.warning(`正在重连中(${statusMsg}): ${count}/${maxCount}`);
          addConsoleMessage(`正在尝试第 ${count} 次重连...`);
      }
    });
    cast.on('reconnect', ev => {
      CLog.info('DyCast 重连成功');
      SkMessage.success('房间重连完成');
      addConsoleMessage('重连成功，继续接收弹幕');
    });
    castWs = cast;
    cast.connect();
  } catch (err) {
    CLog.error('房间连接过程出错:', err);
    SkMessage.error('房间连接过程出错');
    setRoomInputStatus(false);
    castWs = void 0;
    if (liveAutoRetry) scheduleLiveAutoRetry(liveAutoRetry);
  }
};
/** 断开连接 */
const disconnectLive = function () {
  cancelLiveAutoRetry('[stream-rec] 已取消自动连接');
  if (castWs) castWs.close(1000, '断开连接');
};

/** 连接转发房间 */
const relayCast = function () {
  try {
    CLog.info('正在连接转发中 =>', relayUrl.value);
    SkMessage.info(`转发连接中: ${relayUrl.value}`);
    const cast = new RelayCast(relayUrl.value);
    cast.on('open', () => {
      CLog.info(`DyCast 转发连接成功`);
      SkMessage.success(`已开始转发`);
      setRelayInputStatus(true);
      relayStatus.value = 1;
      addConsoleMessage('转发客户端已连接');
      if (castWs) {
        // 发送直播间信息给转发地址
        cast.send(JSON.stringify(castWs.getLiveInfo()));
      }
    });
    cast.on('close', (code, msg) => {
      CLog.info(`(${code})dycast 转发已关闭: ${msg || '未知原因'}`);
      if (code === 1000) SkMessage.info(`已停止转发`);
      else SkMessage.warning(`转发已停止: ${msg || '未知原因'}`);
      setRelayInputStatus(false);
      relayStatus.value = 0;
      addConsoleMessage('转发已关闭');
    });
    cast.on('error', ev => {
      CLog.warn(`dycast 转发出错: ${ev.message}`);
      SkMessage.error(`转发出错了: ${ev.message}`);
      setRelayInputStatus(false);
      relayStatus.value = 2;
    });
    cast.connect();
    relayWs = cast;
  } catch (err) {
    CLog.error('弹幕转发出错:', err);
    SkMessage.error('转发出错: ${err.message}');
    setRelayInputStatus(false);
    relayStatus.value = 2;
    relayWs = void 0;
  }
};
/** 暂停转发 */
const stopRelayCast = function () {
  if (relayWs) relayWs.close(1000);
};

// ─── stream-rec 开播自动连接 ───────────────────────────────────────────

/**
 * 从抖音直播 URL 提取房间号（8-12 位数字路径段）
 * 例：https://live.douyin.com/123456789  →  "123456789"
 */
function extractRoomNumFromUrl(url: string): string | null {
  try {
    const path = new URL(url).pathname;
    const match = path.match(/\/(\d{8,12})(?:\/|$)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/** 设置 stream-rec 输入框状态 */
function setStreamRecInputStatus(connected: boolean) {
  if (streamRecInputRef.value) streamRecInputRef.value.setStatus(connected);
}

/** 连接 stream-rec /live/update WS */
const connectStreamRec = function () {
  if (streamRecWs && (streamRecWs.readyState === WebSocket.OPEN || streamRecWs.readyState === WebSocket.CONNECTING)) {
    return;
  }
  if (streamRecReconnectTimer) {
    clearTimeout(streamRecReconnectTimer);
    streamRecReconnectTimer = undefined;
  }
  const url = streamRecUrl.value.trim();
  if (!verifyWsUrl(url)) {
    setStreamRecInputStatus(false);
    return;
  }
  streamRecEnabled = true;
  localStorage.setItem('dycast_stream_rec_url', url);
  localStorage.setItem('dycast_stream_rec_enabled', 'true');

  CLog.info('正在连接 stream-rec =>', url);
  SkMessage.info(`正在连接 stream-rec: ${url}`);

  try {
    const ws = new WebSocket(url);

    ws.addEventListener('open', () => {
      if (streamRecWs !== ws) return;
      streamRecHeartbeatTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send(new Uint8Array([0x88, 0x88, 0x88, 0x88]));
      }, 25000);
      CLog.info('stream-rec WS 已连接');
      SkMessage.success('stream-rec 开播推送已连接');
      streamRecStatus.value = 1;
      setStreamRecInputStatus(true);
      addConsoleMessage('stream-rec 开播推送已连接');
    });

    ws.addEventListener('message', (ev) => {
      if (streamRecWs !== ws || typeof ev.data !== 'string') return;
      try {
        const event = JSON.parse(ev.data);
        if (!event || typeof event !== 'object') return;

        const type: string = event.type ?? '';

        // StreamerOnline：主播上线 → 自动连接聊天室
        if (type.endsWith('StreamerOnline')) {
          const streamerUrl: string = event.streamerUrl ?? '';
          const platform: string = (event.streamerPlatform ?? '').toUpperCase();
          const streamerName: string = event.streamer ?? '未知主播';
          const streamTitle: string = event.streamTitle ?? '';

          CLog.info(`[stream-rec] 收到开播事件: ${streamerName} (${platform}) - ${streamTitle}`);

          // 仅处理抖音平台
          if (platform !== 'DOUYIN') {
            addConsoleMessage(`[stream-rec] ${streamerName} 开播（${platform}），非抖音，跳过自动连接`);
            return;
          }

          const room = extractRoomNumFromUrl(streamerUrl);
          if (!room) {
            CLog.warn('[stream-rec] 无法从 URL 提取房间号:', streamerUrl);
            addConsoleMessage(`[stream-rec] ${streamerName} 开播，但无法解析房间号: ${streamerUrl}`);
            return;
          }

          addConsoleMessage(`[stream-rec] ${streamerName} 开播（${streamTitle}），房间号: ${room}`);

          if (castWs || liveAutoRetry) {
            const currentRoom = liveAutoRetry?.room || roomNum.value;
            addConsoleMessage(room === currentRoom
              ? `[stream-rec] 房间 ${room} 正在连接或等待重试，跳过`
              : `[stream-rec] 当前已有房间 ${currentRoom}，跳过房间 ${room}`);
            return;
          }

          roomNum.value = room;
          liveAutoRetry = { room, deadline: Date.now() + LIVE_RETRY_WINDOW_MS, cancelled: false };
          setRoomInputStatus(true);
          connectLive();
        }

        if ((type.endsWith('StreamerRecordStop') || type.endsWith('StreamerOffline')) && liveAutoRetry) {
          const room = typeof event.streamerUrl === 'string' ? extractRoomNumFromUrl(event.streamerUrl) : null;
          if (room && room === liveAutoRetry.room && String(event.streamerPlatform).toUpperCase() === 'DOUYIN') {
            cancelLiveAutoRetry(`[stream-rec] 房间 ${room} 已停止录制，取消自动重试`);
          }
        }
      } catch (err) {
        CLog.warn('[stream-rec] 解析事件失败', err);
      }
    });

    ws.addEventListener('close', (ev) => {
      if (streamRecWs !== ws) return;
      if (streamRecHeartbeatTimer) clearInterval(streamRecHeartbeatTimer);
      streamRecHeartbeatTimer = undefined;
      CLog.info(`stream-rec WS 已关闭: ${ev.code}`);
      streamRecStatus.value = 0;
      setStreamRecInputStatus(streamRecEnabled);
      streamRecWs = undefined;
      if (streamRecEnabled) {
        // 非主动断开时自动重连
        addConsoleMessage('stream-rec 连接断开，5 秒后重连...');
        streamRecReconnectTimer = setTimeout(() => {
          if (streamRecEnabled) connectStreamRec();
        }, 5000);
      } else {
        addConsoleMessage('stream-rec 开播推送已断开');
      }
    });

    ws.addEventListener('error', () => {
      if (streamRecWs !== ws) return;
      CLog.warn('stream-rec WS 出错');
      streamRecStatus.value = 2;
    });

    streamRecWs = ws;
  } catch (err) {
    CLog.error('stream-rec 连接异常:', err);
    SkMessage.error('stream-rec 连接异常');
    streamRecStatus.value = 2;
  }
};

function closeStreamRec() {
  cancelLiveAutoRetry();
  streamRecEnabled = false;
  if (streamRecHeartbeatTimer) clearInterval(streamRecHeartbeatTimer);
  streamRecHeartbeatTimer = undefined;
  if (streamRecReconnectTimer) {
    clearTimeout(streamRecReconnectTimer);
    streamRecReconnectTimer = undefined;
  }
  if (streamRecWs) {
    streamRecWs.close(1000, '手动断开');
    streamRecWs = undefined;
  }
  streamRecStatus.value = 0;
  setStreamRecInputStatus(false);
}

const disconnectStreamRec = function () {
  localStorage.removeItem('dycast_stream_rec_enabled');
  closeStreamRec();
  addConsoleMessage('stream-rec 开播推送已断开');
};

const debuggerStats = ref({
  totalTypes: 0,
  unprocessedCount: 0,
  unprocessed: [] as { type: string; count: number }[]
});

// 切换调试开关
const toggleDebugger = function () {
  showDebugger.value = !showDebugger.value;
  if (castWs) {
    if (showDebugger.value) {
      // 启用存档
      castWs.enableArchive({
        maxMessages: 50,
        autoExport: false,
        includeDecoded: false
      });
      debuggerPanelVisible.value = true;
    } else {
      // 禁用存档
      castWs.disableArchive();
    }
  } else {
    SkMessage.warning('请先连接直播间');
    showDebugger.value = false;
  }
};

// 刷新调试统计
const refreshDebuggerStats = function () {
  if (castWs && castWs.archiver) {
    const stats = castWs.archiver.getStats();
    debuggerStats.value = {
      totalTypes: stats.messageCount,
      unprocessedCount: 0,
      unprocessed: []
    };
  }
};

// 显示调试样本
const showDebugSample = function (item: { type: string; count: number }) {
  // archive 不支持查看单个样本，直接导出全部
  SkMessage.info('请使用导出功能查看完整数据');
};

// 导出调试数据
const exportDebugger = function () {
  if (castWs && castWs.archiver) {
    castWs.archiver.exportToFile();
    SkMessage.success('导出成功');
  }
};

// 清空调试数据
const clearDebugger = function () {
  if (castWs && castWs.archiver) {
    castWs.archiver.clear();
    debuggerStats.value = { totalTypes: 0, unprocessedCount: 0, unprocessed: [] };
    SkMessage.success('已清空');
  }
};

// 关闭调试（面板关闭时调用）
const closeDebugger = function () {
  debuggerPanelVisible.value = false;
  // 关闭存档
  if (castWs) {
    castWs.disableArchive();
  }
  // 同步调试状态
  showDebugger.value = false;
};

// 监听调试开关变化，自动刷新统计
watch(showDebugger, (val) => {
  if (val && castWs) {
    refreshDebuggerStats();
  }
});

/** 将弹幕保存到本地文件（手动保存） */
const saveCastToFile = function () {
  const len = allCasts.length;
  if (len <= 0) {
    SkMessage.warning('暂无弹幕需要保存');
    return;
  }
  const date = formatDate(new Date(), 'yyyy-MM-dd_HHmmss');
  const fileName = `[${roomNum.value}]${date}(${len})`;
  const data = JSON.stringify(allCasts, null, 2);
  FileSaver.save(data, {
    name: fileName,
    ext: '.json',
    mimeType: 'application/json',
    description: '弹幕数据',
    existStrategy: 'new'
  })
    .then(res => {
      if (res.success) {
        SkMessage.success('弹幕保存成功');
      } else {
        SkMessage.error('弹幕保存失败');
        CLog.error('弹幕保存失败 =>', res.message);
      }
    })
    .catch(err => {
      SkMessage.error('弹幕保存出错了');
      CLog.error('弹幕保存出错了 =>', err);
    });
};

/** 加载弹幕文件 */
const loadCastFromFile = async function () {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';

  input.onchange = async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data: DyMessage[] = JSON.parse(text);

      // 清空现有数据
      allCasts.length = 0;
      castSet.clear();

      // 添加新数据
      for (const msg of data) {
        if (msg.id && !castSet.has(msg.id)) {
          castSet.add(msg.id);
          allCasts.push(msg);
        }
      }

      // 【关键修改点】提取并设置最后的直播间状态
      const lastRoomStatus = extractLastRoomStatus(allCasts);
      if (lastRoomStatus && Object.keys(lastRoomStatus).length > 0) {
        setRoomCount(lastRoomStatus);
        SkMessage.info(`已恢复直播间状态：观众${lastRoomStatus.audienceCount || 'N/A'}人，点赞${lastRoomStatus.likeCount || 'N/A'}`);
      }

      // 重新分类显示
      if (castRef.value) {
        castRef.value.clearCasts();
        castRef.value.appendCasts(allCasts);
      }
      if (otherRef.value) {
        otherRef.value.clearCasts();
        otherRef.value.appendCasts(allCasts); // 【修复】otherRef也应该加载数据
      }
      if (allRef.value) {
        allRef.value.clearCasts();
        allRef.value.appendCasts(allCasts);
      }

      SkMessage.success(`加载成功，共 ${allCasts.length} 条弹幕`);
    } catch (err) {
      SkMessage.error('加载失败');
      CLog.error('加载失败 =>', err);
    }
  };

  input.click();
};

onUnmounted(() => {
  closeStreamRec();
});
</script>

<style lang="scss" scoped>
$bg: #f7f6f5;
$bd: #b2bfc3;
$theme: #68be8d;
$tool: #8b968d;

.index-view {
  position: relative;
  background-color: $bg;
  display: flex;
  width: 100%;
  height: 100%;
  .view-left,
  .view-center,
  .view-right {
    display: flex;
    flex-direction: column;
    height: 100%;
    box-sizing: border-box;
    width: 0;
    flex-shrink: 0;
  }
  .view-left {
    flex-grow: 2.5;
    border-right: 1px solid $bd;
    justify-content: space-between;
  }
  .view-left-bottom {
    width: 100%;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    padding: 12px 0;
    .hr {
      height: 0;
      border: 0;
      border-top: 1px solid $bd;
      margin: 5px 0;
    }
  }
  .view-left-tools {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    box-sizing: border-box;
    padding: 0 12px;
  }
  .view-left-tool {
    font-size: 21px;
    width: 1.2em;
    height: 1.2em;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: $tool;
    transition: color 0.2s ease-in-out, background-color 0.3s ease-in-out, opacity 0.2s ease;
    background-color: transparent;
    border-radius: 0.4em;
    i {
      font-size: 1em;
    }
    &:hover {
      color: #fff;
      background-color: $theme;
    }
    &:active {
      opacity: 0.8;
    }
  }
  .view-center {
    flex-grow: 4.5;
    padding: 18px 12px;
  }
  .view-right {
    flex-grow: 3;
    border-left: 1px solid $bd;
    padding: 18px 12px;
    gap: 12px;
  }
  .view-input {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .gift-threshold-input {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: #fff;
    border-radius: 4px;
    border: 1px solid $bd;
    .threshold-label {
      font-family: 'mkwxy';
      font-size: 0.9rem;
      color: #666;
      white-space: nowrap;
    }
    .threshold-input {
      flex: 1;
      border: 1px solid #ddd;
      border-radius: 3px;
      padding: 4px 8px;
      font-size: 0.9rem;
      font-family: 'mkwxy';
      outline: none;
      transition: border-color 0.2s;
      &:focus {
        border-color: $theme;
      }
      &::placeholder {
        color: #ccc;
      }
    }
  }
  .cookie-panel {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px 12px;
    background: #fff;
    border-radius: 4px;
    border: 1px solid $bd;
    .cookie-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      .cookie-label {
        font-family: 'mkwxy';
        font-size: 0.9rem;
        color: #666;
      }
      .cookie-status {
        font-size: 0.8rem;
        &.status-normal { color: #888; }
        &.status-success { color: $theme; font-weight: bold; }
        &.status-error { color: #f56c6c; font-weight: bold; }
      }
    }
    .cookie-textarea {
      width: 100%;
      border: 1px solid #ddd;
      border-radius: 3px;
      padding: 6px;
      font-size: 0.85rem;
      resize: vertical;
      box-sizing: border-box;
      outline: none;
      &:focus { border-color: $theme; }
      &::placeholder { color: #ccc; }
    }
    .cookie-preview {
      font-size: 0.85rem;
      color: #999;
      background: #f5f5f5;
      padding: 6px;
      border-radius: 3px;
      word-break: break-all;
    }
    .cookie-actions {
      display: flex;
      gap: 8px;
      .cookie-btn {
        flex: 1;
        padding: 4px 0;
        font-size: 0.85rem;
        border: none;
        border-radius: 3px;
        cursor: pointer;
        color: #fff;
        &.save { background: $theme; }
        &.save:disabled { background: #a8d5ba; cursor: not-allowed; }
        &.test { background: #e6a23c; }
        &.test:disabled { background: #f3d19e; cursor: not-allowed; }
        &.clear { background: #f56c6c; }
        &:hover:not(:disabled) { opacity: 0.9; }
      }
    }
  }
  .blacklist-panel {
    background: #fff;
    border: 1px solid $bd;
    border-radius: 4px;
    padding: 8px 12px;
    .blacklist-summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      list-style: none;
      cursor: pointer;
      user-select: none;
      &::-webkit-details-marker { display: none; }
      .blacklist-label {
        font-family: 'mkwxy';
        font-size: 0.9rem;
        color: #666;
      }
      .blacklist-status {
        font-size: 0.8rem;
        &.enabled { color: #c94a4a; font-weight: bold; }
        &.configured { color: #888; }
      }
    }
    .blacklist-body {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px dashed $bd;
    }
    .blacklist-toggle {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.85rem;
      color: #444;
      input { accent-color: #c94a4a; }
      input:disabled + span { color: #bbb; }
    }
    .blacklist-textarea {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #ddd;
      border-radius: 3px;
      padding: 6px;
      font-size: 0.85rem;
      resize: vertical;
      outline: none;
      font-family: ui-monospace, 'SF Mono', Menlo, monospace;
      &:focus { border-color: #c94a4a; }
    }
    .blacklist-actions {
      display: flex;
      gap: 8px;
      .blacklist-btn {
        flex: 1;
        padding: 4px 0;
        font-size: 0.85rem;
        border: none;
        border-radius: 3px;
        cursor: pointer;
        color: #fff;
        &:disabled { cursor: not-allowed; opacity: 0.55; }
        &.save { background: $theme; }
        &.clear { background: #f56c6c; }
        &:hover:not(:disabled) { opacity: 0.9; }
      }
    }
    .blacklist-hint {
      margin: 0;
      font-size: 0.78rem;
      color: #888;
      line-height: 1.4;
    }
  }
  .view-other {
    display: flex;
    width: 100%;
    height: 0;
    flex-grow: 1;
    box-sizing: border-box;
  }
  .view-all {
    display: flex;
    width: 100%;
    height: 0;
    flex-grow: 1;
    box-sizing: border-box;
    margin-top: 5px;
  }
}

@media (max-width: 768px) {
  .index-view {
    flex-direction: column;
    height: auto;
    .view-left,
    .view-center,
    .view-right {
      width: 100%;
      flex-grow: 0;
      border: none;
    }
    .view-left {
      margin-top: 250px;
      justify-content: flex-start;
    }
    .view-center {
      height: 100vh;
    }
    .view-right {
      height: 80vh;
    }
    .view-input {
      position: absolute;
      top: 0;
      left: 0;
      box-sizing: border-box;
      padding: 18px 12px;
    }
    .view-left-bottom {
      position: absolute;
      top: 150px;
      left: 0;
    }
  }
}

.analyzer-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.analyzer-content {
  background: white;
  border-radius: 8px;
  width: 90%;
  max-width: 1200px;
  max-height: 90vh;
  overflow: auto;
  position: relative;
}

.close-btn {
  position: sticky;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 30px;
  background: #409eff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  margin: 20px auto;
  display: block;
}

.close-btn:hover {
  background: #66b1ff;
}

/* 调试面板样式 */
.tool-active {
  color: #e6a23c;
  background: rgba(230, 162, 60, 0.1);
  border-radius: 4px;
}

.debugger-panel {
  position: fixed;
  top: 80px;
  right: 20px;
  width: 320px;
  max-height: 60vh;
  background: #1e1e1e;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
  z-index: 9998;
  overflow: hidden;
}

.debugger-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 15px;
  background: #2d2d2d;
  color: #fff;
  font-size: 14px;
}

.debugger-header .close-btn {
  position: static;
  transform: none;
  padding: 2px 8px;
  margin: 0;
  background: #444;
  font-size: 16px;
}

.debugger-content {
  padding: 15px;
  color: #ccc;
  font-size: 13px;
  overflow-y: auto;
  max-height: calc(60vh - 40px);
}

.debugger-stats {
  display: flex;
  gap: 15px;
  margin-bottom: 15px;
}

.stat-item {
  display: flex;
  gap: 5px;
}

.stat-label {
  color: #888;
}

.stat-value {
  color: #4ade80;
}

.stat-error {
  color: #f87171;
}

.unprocessed-list {
  margin-bottom: 15px;
}

.unprocessed-title {
  color: #f87171;
  margin-bottom: 8px;
}

.unprocessed-item {
  display: flex;
  justify-content: space-between;
  padding: 5px 8px;
  background: #2d2d2d;
  border-radius: 4px;
  margin-bottom: 4px;
  cursor: pointer;
}

.unprocessed-item:hover {
  background: #3d3d3d;
}

.type-name {
  color: #f87171;
  font-size: 12px;
  word-break: break-all;
}

.type-count {
  color: #888;
  font-size: 12px;
}

.debugger-actions {
  display: flex;
  gap: 8px;
}

.action-btn {
  flex: 1;
  padding: 6px;
  background: #3d3d3d;
  color: #ccc;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}

.action-btn:hover {
  background: #4d4d4d;
}
</style>
