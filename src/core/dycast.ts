import { CLog } from '@/utils/logUtil';
import { Emitter, type EventMap } from './emitter';
import pako from 'pako';
import {
  decodeActivityEmojiGroupsMessage,
  decodeChatLikeMessage,
  decodeChatMessage,
  decodeControlMessage,
  decodeCornerReachMessage,
  decodeEmojiChatMessage,
  decodeExhibitionChatMessage,
  decodeWebcastExhibitionChatMessage,
  decodeFansclubMessage,
  decodeLuckyBoxMessage,
  decodeGiftMessage,
  decodeGiftSortMessage,
  decodeGrowthTaskMessage,
  decodeInRoomBannerMessage,
  decodeInteractEffectMessage,
  decodeLinkerContributeMessage,
  decodeLinkMessage,
  decodeLinkMicMethod,
  decodeLinkmicPlayModeUpdateScoreMessage,
  decodeLinkSettingNotifyMessage,
  decodeAudioBGImgMessage,
  decodeRoomIndicatorMessage,
  decodeLikeMessage,
  decodeMemberMessage,
  decodeNotifyEffectMessage,
  decodeNotifyMessage,
  decodePushFrame,
  decodeQuizAudienceStatusMessage,
  decodeRanklistHourEntranceMessage,
  decodeResponse,
  decodeRoomDataSyncMessage,
  decodeRoomIntroMessage,
  decodeRoomMessage,
  decodeRoomNotifyMessage,
  decodeRoomRankMessage,
  decodeRoomStatsMessage,
  decodeRoomStreamAdaptationMessage,
  decodeRoomUserSeqMessage,
  decodeSandwichBorderMessage,
  decodeSocialMessage,
  decodeTempStateAreaReachMessage,
  decodeTopEffectMessage,
  decodeUpdateFanTicketMessage,
  encodePushFrame
} from './model';
import type {
  GiftStruct,
  Message,
  RoomRankMessage_RoomRank,
  RoomUserSeqMessage_Contributor,
  Text,
  User
} from './model';
import {
  DIRECT_DOUYIN_REQUEST_OPTIONS,
  getImInfo,
  getLiveInfo,
  type DyCastRequestOptions
} from './request';
import { getSignature } from './signature';
import { logUserCast } from '@/utils/debugUtil';
import { MessageDebugger } from '@/utils/messageDebugger';
import { MessageArchiver } from '@/utils/messageArchiver';
import { cookieService } from '@/services/cookieService';

/**
 * 连接状态
 *  - 0 - 未连接
 *  - 1 - 连接中(连接完成)
 *  - 2 - 连接失败
 *  - 3 - 已断开
 */
export type ConnectStatus = 0 | 1 | 2 | 3;

/** 直播间信息 */
export interface LiveRoom {
  /**
   * 在线观众数
   */
  audienceCount?: number | string;
  /**
   * 本场点赞数
   */
  likeCount?: number | string;
  /**
   * 主播粉丝数
   */
  followCount?: number | string;
  /**
   * 累计观看人数
   */
  totalUserCount?: number | string;
  /** 房间状态 */
  status?: number;
}

/** 直播间信息-连接信息 */
export interface DyLiveInfo {
  roomNum?: string;
  roomId: string;
  uniqueId: string;
  avatar: string;
  cover: string;
  nickname: string;
  title: string;
  status: number;
}
/** 直播间信息-初次连接信息 */
export interface DyImInfo {
  cursor?: string;
  fetchInterval?: string;
  now?: string;
  internalExt?: string;
  fetchType?: number;
  pushServer?: string;
  liveCursor?: string;
}

/**
 * 送礼点赞榜
 */
export interface LiveRankItem {
  nickname: string;
  avatar: string;
  rank: number | string;
}

export interface CastUser {
  // user.sec_uid | user.id_str
  id?: string;
  // user.display_id
  displayId?: string;
  // user.nickname
  name?: string;
  // user.avatar_thumb.url_list.0
  avatar?: string;
  // 性别 0 | 1 | 2 => 未知 | 男 | 女
  gender?: number;
}

export interface CastGift {
  id?: string;
  name?: string;
  // 抖音币 diamond_count
  price?: number;
  type?: number;
  // 描述
  desc?: string;
  // 图片
  icon?: string;
  // 数量 repeat_count | combo_count
  count?: number | string;
  // 礼物消息可能重复发送，0 表示第一次，未重复
  repeatEnd?: number;
}

/**
 * 富文本类型
 *  1 - 普通文本
 *  2 - 合并表情
 */
export enum CastRtfContentType {
  TEXT = 1,
  EMOJI = 2,
  USER = 3
}

// 富文本
export interface CastRtfContent {
  type?: CastRtfContentType;
  text?: string;
  url?: string;
  user?: CastUser;
}

export interface DyMessage {
  id?: string;
  method?: CastMethod;
  user?: CastUser;
  gift?: CastGift;
  content?: string;
  rtfContent?: CastRtfContent[];
  room?: LiveRoom;
  rank?: LiveRankItem[];
  bizScene?: string;
  timestamp?: number; // 消息创建时间，来自 common.createTime
}

export enum CastMethod {
  CHAT = 'WebcastChatMessage',
  SCREEN_CHAT = 'WebcastScreenChatMessage',
  PRIVILEGE_SCREEN_CHAT = 'WebcastPrivilegeScreenChatMessage',
  GIFT = 'WebcastGiftMessage',
  LIKE = 'WebcastLikeMessage',
  MEMBER = 'WebcastMemberMessage',
  SOCIAL = 'WebcastSocialMessage',
  ROOM_USER_SEQ = 'WebcastRoomUserSeqMessage',
  CONTROL = 'WebcastControlMessage',
  ROOM_RANK = 'WebcastRoomRankMessage',
  ROOM_STATS = 'WebcastRoomStatsMessage',
  EMOJI_CHAT = 'WebcastEmojiChatMessage',
  FANSCLUB = 'WebcastFansclubMessage',
  ROOM_MESSAGE = 'WebcastRoomMessage',
  ROOM_DATA_SYNC = 'WebcastRoomDataSyncMessage',
  ACTIVITY_EMOJI_GROUPS = 'WebcastActivityEmojiGroupsMessage',
  GIFT_SORT = 'WebcastGiftSortMessage',
  UPDATE_FAN_TICKET = 'WebcastUpdateFanTicketMessage',
  INTERACT_EFFECT = 'WebcastInteractEffectMessage',
  RANKLIST_HOUR_ENTRANCE = 'WebcastRanklistHourEntranceMessage',
  CHAT_LIKE = 'WebcastChatLikeMessage',
  // ROOM_STREAM_ADAPTATION = 'WebcastRoomStreamAdaptationMessage',
  TOP_EFFECT = 'WebcastTopEffectMessage',
  ROOM_INTRO = 'WebcastRoomIntroMessage',
  SANDWICH_BORDER = 'WebcastSandwichBorderMessage',
  NOTIFY_EFFECT = 'WebcastNotifyEffectMessage',
  NOTIFY = 'WebcastNotifyMessage',
  ROOM_NOTIFY = 'WebcastRoomNotifyMessage',
  ROOM_INDICATOR = 'WebcastRoomIndicatorMessage',
  // 164: WebcastInRoomBannerMessage - 直播间横幅/活动消息
  // content_type: 26v_3_ad(广告), 25v_11_ai_gift(AI礼物), cube_xxx(魔方/嘉年华),
  //   24v_10_fanspk(粉丝PK), gift_flower(鲜花), exhibition_section(展览)
  //   24v_x_flash_z(闪购), 25v_7ac_warm(暖场), 25v_7_voice(语音互动),
  //   23v_8_anchor_flow(主播引流), 25v_11_company(商家), giftwall_mission(礼物墙), giftwall_mission_linkmic(礼物墙连麦)
  IN_ROOM_BANNER = 'WebcastInRoomBannerMessage',
  QUIZ_AUDIENCE_STATUS = 'WebcastQuizAudienceStatusMessage',
  TEMP_STATE_AREA_REACH = 'WebcastTempStateAreaReachMessage',
  CORNER_REACH = 'WebcastCornerReachMessage',
  EXHIBITION_CHAT = 'WebcastExhibitionChatMessage',
  GROWTH_TASK = 'WebcastGrowthTaskMessage',
  LUCKY_BOX = 'WebcastLuckyBoxMessage',
  LINKER_CONTRIBUTE = 'WebcastLinkerContributeMessage',
  LINK_MESSAGE = 'WebcastLinkMessage',
  LINK_MIC_METHOD = 'WebcastLinkMicMethod',
  LINKMIC_PLAY_MODE_UPDATE_SCORE = 'WebcastLinkmicPlayModeUpdateScoreMessage',
  LINK_SETTING_NOTIFY = 'WebcastLinkSettingNotifyMessage',
  AUDIO_BG_IMG = 'WebcastAudioBGImgMessage',
  // 消息类型记录（来自 protobuf 解析分析）
  // GrowthTask: 成长任务消息 (10条) - 展览馆经典礼物点亮任务等
  // AudioChat: 音频聊天消息 (7条) - 音频互动
  // LuckyBoxEnd: 幸运盒子结束 (1条)
  // LuckyBoxReward: 幸运盒子奖励 (1条)
  // LuckyBoxTempStatus: 幸运盒子临时状态 (1条)
  // PrizeNotice: 奖励公告 (1条)
  // PullStreamUpdate: 拉流更新 (1条)
  // CommonBubble: 通用气泡 (1条)
  // AssetEffectUtil: 资产特效工具 (2条)
  // LinkerContribute: 连麦贡献消息 (82条) - Field 2=user_id, Field 4=贡献数据, Field 7/8=值"1"
  // LinkMessage: 连麦消息 (27条) - Field 3=roomId, Field 9=连麦详情数据
  // LinkMicMethod: 连麦方式配置 (10条) - Field 17="chat", Field 0/24=配置数据
  // LinkmicPlayModeUpdateScore: 连麦分数更新 (4条) - Field 5=user_id, Field 6=linker_id, Field 10/14=连麦标识
  // LinkSettingNotify: 连麦设置通知 (2条) - Field 2=\b> \x01 (二进制)
  // AudioBGImg: 音频背景图 (1条) - Field 2=背景图数据, Field 3/4=值1/3
  /** 自定义消息 */
  CUSTOM = 'CustomMessage'
}

/**
 * 直播间直播状态
 */
export enum RoomStatus {
  PREPARE = 1,
  LIVING = 2,
  PAUSE = 3,
  END = 4
}
/** 客户端状态 */
enum WSRoomStatus {
  /** 未连接 */
  UNCONNECTED = 1,
  /** 正在连接 */
  CONNECTING = 2,
  /** 连接中|已连接 */
  CONNECTED = 3,
  /** 重连中 */
  RECONNECTING = 4,
  /** 已关闭 */
  CLOSED = 5
}

/**
 * DyCast Event
 */
interface DyCastEvent extends EventMap {
  /**
   * 监听ws打开
   * @param ev
   * @returns
   */
  open: (ev?: Event, info?: DyLiveInfo) => void;
  /**
   * 监听关闭
   * @param code
   * @param reason
   * @returns
   */
  close: (code: number, reason: string) => void;
  /**
   * 监听错误
   * @param e
   * @returns
   */
  error: (e: Error) => void;
  /**
   * 监听弹幕
   * @param messages
   * @returns
   */
  message: (messages: DyMessage[]) => void;
  /** 重连中 */
  reconnecting: (count?: number, code?: DyCastCloseCode, reason?: string) => void;
  /** 重连完成 */
  reconnect: (ev?: Event) => void;
}

/**
 * 自定义关闭码
 */
export enum DyCastCloseCode {
  /** 正常关闭 */
  NORMAL = 1000,
  /** 终端离开，可能因为服务端错误，也可能因为浏览器正从打开连接的页面跳转离开 */
  GOING_AWAY = 1001,
  /** 由于协议错误而中断连接 */
  PROTOCOL_ERROR = 1002,
  /** 接收到不允许的数据类型而断开连接 */
  UNSUPPORTED = 1003,
  /** 没有收到预期的状态码 */
  NO_STATUS = 1005,
  /** 没有处理关闭帧 */
  ABNORMAL = 1006,
  /** 应用自定义状态码 */
  /** 主播未开播 */
  LIVE_END = 4001,
  /** 连接过程错误 */
  CONNECTING_ERROR = 4002,
  /** 无法正常接收信息 */
  CANNOT_RECEIVE = 4003,
  /** 因重连关闭 */
  RECONNECTING = 4004
}

// 配置
interface DyCastOptions {
  aid?: string;
  app_name?: string;
  browser_language?: string;
  browser_name?: string;
  browser_online?: boolean;
  browser_platform?: string;
  browser_version?: string;
  compress?: string;
  cookie_enabled?: boolean;
  cursor: string;
  device_platform?: string;
  did_rule?: number;
  endpoint?: string;
  heartbeatDuration?: string;
  host?: string;
  identity?: string;
  im_path?: string;
  insert_task_id?: string;
  internal_ext: string;
  live_id?: number;
  live_reason?: string;
  need_persist_msg_count?: string;
  room_id: string;
  screen_height?: number;
  screen_width?: number;
  signature: string;
  support_wrds?: number;
  tz_name?: string;
  update_version_code?: string;
  user_unique_id: string;
  version_code?: string;
  webcast_sdk_version?: string;
}

interface DyCastCursor {
  cursor?: string;
  firstCursor?: string;
  internalExt?: string;
}

/**
 * dycast 自定义关闭信息
 */
interface DyCastCloseEvent {
  code: number;
  msg: string;
}

// 消息体类型
enum PayloadType {
  Ack = 'ack',
  Close = 'close',
  Hb = 'hb',
  Msg = 'msg'
}

/** API */
const getDefaultSocketBaseUrl = () => `${location.origin.replace(/^http/, 'ws')}/socket/webcast/im/push/v2/`;
const DIRECT_SOCKET_BASE_URL = 'wss://webcast5-ws-web-lf.douyin.com/webcast/im/push/v2/';

export interface DyCastRuntimeOptions {
  request?: DyCastRequestOptions;
  socketBaseUrl?: string;
  useManualCookieProxy?: boolean;
}

interface ResolvedDyCastRuntimeOptions {
  request: DyCastRequestOptions;
  socketBaseUrl: string;
  useManualCookieProxy: boolean;
}

export const DIRECT_DOUYIN_RUNTIME_OPTIONS: Readonly<DyCastRuntimeOptions> = Object.freeze({
  request: DIRECT_DOUYIN_REQUEST_OPTIONS,
  socketBaseUrl: DIRECT_SOCKET_BASE_URL,
  useManualCookieProxy: false
});

/** SDK 版本 */
const VERSION = '1.0.14-beta.0';

/**
 * 默认配置
 */
const defaultOpts: Partial<DyCastOptions> = {
  aid: '6383',
  app_name: 'douyin_web',
  browser_language: 'zh-CN',
  browser_name: 'Mozilla',
  browser_online: true,
  browser_platform: 'Win32',
  browser_version:
    '5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
  compress: 'gzip',
  cookie_enabled: true,
  device_platform: 'web',
  did_rule: 3,
  endpoint: 'live_pc',
  heartbeatDuration: '0',
  host: 'https://live.douyin.com',
  identity: 'audience',
  im_path: '/webcast/im/fetch/',
  insert_task_id: '',
  live_id: 1,
  live_reason: '',
  need_persist_msg_count: '15',
  screen_height: 1080,
  screen_width: 1920,
  support_wrds: 1,
  tz_name: 'Asia/Shanghai',
  update_version_code: VERSION,
  version_code: '180800',
  webcast_sdk_version: VERSION
};

export class DyCast {
  /** 房间号 */
  private roomNum: string;

  /** 房间信息 */
  private info: DyLiveInfo;

  // 初次连接信息
  private imInfo: DyImInfo;

  /** WS客户端 */
  private ws: WebSocket | undefined;

  /** 连接 url */
  private url: string | undefined;

  // 连接状态
  private state: boolean;

  /** 客户端状态 */
  private wsRoomStatus: WSRoomStatus;

  /** 直播间直播状态 */
  private status: RoomStatus;

  /** 连接配置 */
  private options: DyCastOptions | undefined;

  /** 运行时网络配置 */
  private runtime: ResolvedDyCastRuntimeOptions;

  // 心跳
  // 主要用于检查消息接收是否正常
  private heartbeatDuration: number = 10000;
  // 心跳次数
  private pingCount: number = 0;
  // 心跳阈值
  // 如果 heartbeatDuration ms 内心跳次数大于等于该值，证明消息接收出错
  // 即 如果 10000 ms 内都没接收到新消息，证明消息接收出错
  private downgradePingCount: number = 2;

  private pingTimer: number | undefined = void 0;

  // 上次接收时间
  private lastReceiveTime: number;

  private cursor: DyCastCursor;

  /**
   * 自定义实现的 错误信息提示
   *  - 由于 dycast 的服务端并不会正确处理关闭帧
   *  - 调用 websocket close 后，关闭监听返回 1006
   */
  private closeEvent: DyCastCloseEvent;

  /** 当前重连次数 */
  private reconnectCount: number;
  /** 最大重连尝试次数 */
  private maxReconnectCount: number;
  // 是否需要重连
  private shouldReconnect: boolean;
  // 正在重连中
  private isReconnecting: boolean;
  // 重连延迟定时器
  private reconnectTimer: number | undefined;

  // 订阅者
  private emitter: Emitter<DyCastEvent>;

  // 消息调试器
  public debugger: MessageDebugger;

  // 消息存档器
  public archiver: MessageArchiver | null;

  constructor(roomNum: string, runtime: DyCastRuntimeOptions = {}) {
    // 初始化
    this.roomNum = roomNum;
    this.runtime = {
      request: runtime.request || {},
      socketBaseUrl: runtime.socketBaseUrl || getDefaultSocketBaseUrl(),
      useManualCookieProxy: runtime.useManualCookieProxy ?? true
    };
    this.state = !1;
    // 10秒心跳
    this.heartbeatDuration = 10000;
    this.pingCount = 0;
    this.downgradePingCount = 2;
    this.cursor = {
      cursor: '',
      firstCursor: '',
      internalExt: ''
    };
    // 当前重连次数
    this.reconnectCount = 0;
    // 最大重连次数（增加到5次）
    this.maxReconnectCount = 5;
    // 上一次接收消息时间
    this.lastReceiveTime = Date.now();
    // 当前客户端状态
    this.wsRoomStatus = WSRoomStatus.UNCONNECTED;
    this.shouldReconnect = !1;
    /**
     * 默认情况
     *  - 即未收到预期的状态码
     */
    this.closeEvent = { code: 1005, msg: 'CLOSE_NO_STATUS' };
    this.info = {
      roomId: '',
      uniqueId: '',
      avatar: '',
      cover: '',
      nickname: '',
      title: '',
      status: 4
    };
    this.imInfo = {};
    this.status = RoomStatus.END;
    this.emitter = new Emitter<DyCastEvent>();
    this.isReconnecting = false;
    this.debugger = new MessageDebugger(false, 20);
    this.archiver = null; // 默认不启用，需要手动创建
  }

  /**
   * 监听
   * @param event
   * @param listener
   */
  public on<K extends keyof DyCastEvent>(event: K, listener: DyCastEvent[K]) {
    this.emitter.on(event, listener);
  }

  /**
   * 取消监听
   * @param event
   * @param listener
   */
  public off<K extends keyof DyCastEvent>(event: K, listener: DyCastEvent[K]) {
    this.emitter.off(event, listener);
  }

  /**
   * 一次性监听
   *  - 如监听打开关闭
   * @param event
   * @param listener
   */
  public once<K extends keyof DyCastEvent>(event: K, listener: DyCastEvent[K]) {
    this.emitter.once(event, listener);
  }

  /**
   * 连接
   * @returns
   */
  public async connect() {
    try {
      if (this.state) {
        this.emitter.emit('error', Error('已连接，请勿重复连接'));
        return;
      }
      await this.fetchConnectInfo(this.roomNum);
      const params = this.getWssParam();
      if (this.isLiving()) {
        // 连接中
        this.wsRoomStatus = WSRoomStatus.CONNECTING;
        this._connect(params);
      } else {
        // 主播未开播
        const liveStatus = this.getLiveStatus();
        this.wsRoomStatus = WSRoomStatus.CLOSED;
        this.emitter.emit('close', DyCastCloseCode.LIVE_END, liveStatus.msg);
      }
    } catch (err) {
      // 过程错误
      CLog.error('房间连接前错误 =>', err);
      // 关闭
      this.emitter.emit('close', DyCastCloseCode.CONNECTING_ERROR, '房间连接前出错');
      this._afterClose();
      // 报错
      this.emitter.emit('error', err as Error);
    }
  }

  /**
   * 获取当前连接状态
   */
  public getRoomStatus() {
    return this.wsRoomStatus;
  }

  /**
   * 实际连接逻辑
   * @param opts
   */
  private _connect(opts: DyCastOptions) {
    // 连接前的初始化
    this.options = opts;
    this.url = this._getSocketUrl(opts);
    this.cursor = {
      cursor: '',
      firstCursor: opts.cursor,
      internalExt: opts.internal_ext
    };
    this.lastReceiveTime = Date.now();
    this.pingCount = 0;
    try {
      this.ws = new WebSocket(this.url);
      this.ws.binaryType = 'arraybuffer';
      this.ws.addEventListener('open', (ev: Event) => {
        // 可能初次打开，也可能是重连打开
        if (this.reconnectCount > 0) {
          // 重连成功
          this.reconnectCount = 0;
          this.emitter.emit('reconnect', ev);
        } else {
          // 初次连接
          this.emitter.emit('open', ev, this.info);
        }
        this.ping();
        this._afterOpen();
      });
      this.ws.addEventListener('close', (ev: CloseEvent) => {
        this.handleClose(ev);
      });
      this.ws.addEventListener('error', (ev: Event) => {
        this.emitter.emit('error', Error(ev.type || 'Unknown Error'));
      });
      this.ws.addEventListener('message', (ev: MessageEvent) => {
        this.handleMessage(ev.data);
      });
    } catch (err) {
      CLog.error('房间连接过程错误 =>', err);
      // 可能原因为 WebSocket 不可用
      // 关闭
      this.emitter.emit('close', DyCastCloseCode.CONNECTING_ERROR, '房间连接过程出错');
      this._afterClose();
      // 报错
      this.emitter.emit('error', err as Error);
    }
  }

  /** 处理关闭 */
  private handleClose(ev: CloseEvent) {
    let { code, reason } = ev;
    let msg: string = reason.toString();
    
    CLog.info(`WebSocket 关闭事件: code=${code}, reason=${reason}, closeEvent.code=${this.closeEvent.code}`);
    
    switch (code) {
      case DyCastCloseCode.NO_STATUS:
      case DyCastCloseCode.ABNORMAL:
        code = this.closeEvent.code || code;
        msg = this.closeEvent.msg || msg || 'closed';
        break;
    }
    
    // 判断是否为正常关闭（用户主动断开）
    const isNormalClose = code === DyCastCloseCode.NORMAL;
    
    CLog.info(`关闭分析: isNormalClose=${isNormalClose}, shouldReconnect=${this.shouldReconnect}, reconnectCount=${this.reconnectCount}, status=${this.status}`);
    
    this._afterClose();
    
    // 智能判断是否需要重连
    // 1. 如果是正常关闭（用户主动断开），不重连
    // 2. 如果已经在重连过程中，继续重连
    // 3. 如果是异常断开，检查直播间状态决定是否重连
    if (isNormalClose) {
      // 用户主动断开，不重连
      CLog.info('用户主动断开连接，不进行重连');
      this.emitter.emit('close', code, msg);
    } else if (this.shouldReconnect || this.reconnectCount > 0) {
      // 已经在重连过程中，继续重连
      CLog.info('检测到重连标志，检查直播间状态...');
      if (this.shouldKeepConnection()) {
        CLog.info(`直播间状态: ${this.getLiveStatus().msg}，继续重连`);
        this.reconnectWithDelay();
      } else {
        CLog.info(`直播间状态为 ${this.getLiveStatus().msg}，停止重连`);
        this.emitter.emit('close', code, msg);
      }
    } else {
      // 首次异常断开，检查是否需要重连
      CLog.info('首次异常断开，检查是否需要重连...');
      if (this.shouldKeepConnection()) {
        CLog.info(`连接异常断开，直播间状态: ${this.getLiveStatus().msg}，准备重连`);
        this.reconnectWithDelay();
      } else {
        CLog.info(`连接断开，直播间状态为 ${this.getLiveStatus().msg}，不进行重连`);
        this.emitter.emit('close', code, msg);
      }
    }
  }

  /**
   * 处理消息
   */
  private async handleMessage(data: ArrayBuffer) {
    this.pingCount = 0;
    this.lastReceiveTime = Date.now();
    let res;
    try {
      res = await this._decodeFrame(new Uint8Array(data));
    } catch (err) {
      res = null;
    }
    if (!res) return;
    const { response, frame, cursor, needAck, internalExt } = res;
    if (needAck) {
      // 发送 ack
      const ack = this._ack(internalExt, frame?.logId);
      this.setCursor(cursor, internalExt);
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(ack);
      } else {
        // 重连
        CLog.error(`ACK发送异常 => 直播间[${this.roomNum}]已关闭`);
        this._afterClose();
        // this.reconnect();
      }
    }
    // 处理消息体
    if (frame) {
      // 判断消息体类型
      if (frame.payloadType === PayloadType.Msg) {
        this._dealMessages(response.messages);
      }
      if (frame.payloadType === PayloadType.Close) {
        // 关闭连接
        this.close(DyCastCloseCode.NORMAL, 'Close By PayloadType');
      }
    }
  }

  /**
   * 带延迟的重连
   */
  private reconnectWithDelay() {
    this.reconnectCount++;
    if (this.reconnectCount > this.maxReconnectCount) {
      CLog.error('已超过最大重连次数，请稍后重试');
      this.emitter.emit('error', Error('已超过最大重连次数，请稍后重试'));
      this.emitter.emit('close', DyCastCloseCode.CONNECTING_ERROR, '重连失败');
      return;
    }
    
    // 计算重连延迟（指数退避）
    const delay = this.getReconnectDelay();
    CLog.info(`将在 ${delay}ms 后进行第 ${this.reconnectCount} 次重连`);
    
    this.wsRoomStatus = WSRoomStatus.RECONNECTING;
    this.emitter.emit('reconnecting', this.reconnectCount, this.closeEvent.code, this.closeEvent.msg);
    
    // 延迟后重连
    this.reconnectTimer = setTimeout(() => {
      this.reconnectWithStatusCheck();
    }, delay);
  }

  /**
   * 重连前检查状态
   */
  private async reconnectWithStatusCheck() {
    try {
      // 重连前先获取最新的直播间状态
      await this.fetchConnectInfo(this.roomNum);
      
      if (this.shouldKeepConnection()) {
        // 状态仍为直播中或暂时离开，执行重连
        CLog.info(`直播间状态: ${this.getLiveStatus().msg}，开始重连`);
        this.reconnect();
      } else {
        // 状态已变化（准备中或已下播），取消重连
        CLog.info(`直播间状态已变为 ${this.getLiveStatus().msg}，取消重连`);
        this.reconnectCount = 0;
        this.emitter.emit('close', DyCastCloseCode.LIVE_END, this.getLiveStatus().msg);
      }
    } catch (err) {
      // 获取状态失败，仍尝试重连（可能是网络问题）
      CLog.warn('获取直播间状态失败，仍尝试重连', err);
      this.reconnect();
    }
  }

  /**
   * 重连
   */
  private reconnect() {
    // 还未关闭
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.close(DyCastCloseCode.RECONNECTING, '因重连而关闭');
    }
    this.shouldReconnect = !1;
    const opts: DyCastOptions = Object.assign({}, this.options, {
      cursor: this.cursor.cursor,
      internal_ext: this.cursor.internalExt
    });
    
    this.wsRoomStatus = WSRoomStatus.RECONNECTING;
    this.isReconnecting = true;
    this._connect(opts);
  }

  /**
   * 计算重连延迟（指数退避策略）
   */
  private getReconnectDelay(): number {
    // 1s, 2s, 4s, 8s, 16s
    return Math.min(1000 * Math.pow(2, this.reconnectCount - 1), 16000);
  }

  /**
   * 判断是否应该保持连接
   * LIVING 和 PAUSE 状态需要保持连接
   */
  private shouldKeepConnection(): boolean {
    return this.status === RoomStatus.LIVING || this.status === RoomStatus.PAUSE;
  }

  /**
   * 关闭
   */
  public close(code: number = 1005, reason: string = 'close') {
    if (this.ws) {
      this.state = !1;
      this.closeEvent = { code, msg: reason };
      // 清除重连标志（手动关闭时不应重连）
      if (code === DyCastCloseCode.NORMAL) {
        this.shouldReconnect = !1;
        this.reconnectCount = 0;
      }
      // 无需传 code，因为抖音弹幕ws服务端并不会处理关闭帧
      this.ws.close();
      this.ws = void 0;
    }
  }

  /**
   * 发送心跳帧
   */
  private ping() {
    try {
      let dur = Math.max(10000, Number(this.heartbeatDuration));
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        // 连接正常
        // 发送心跳 => hb
        this.ws.send(this._ping());
        this.pingCount++;
        if (this.pingCount >= this.downgradePingCount) {
          return this.cannotReceiveMessage();
        }
      }
      // 心跳：大概每 10 秒发送一次
      this.pingTimer = setTimeout(() => {
        this.state && this.ping();
      }, dur);
    } catch (err) {
      // 发送过程出错
      CLog.error('DyCast Ping Error =>', err);
    }
  }

  /**
   * 无法正常接收消息
   *  - 长时间未接收到消息
   */
  private cannotReceiveMessage() {
    let tmp = Date.now() - this.lastReceiveTime;
    CLog.error(`DyCast Cannot Receive Message => after ${tmp} ms`);
    
    // 检查是否应该重连
    if (this.shouldKeepConnection()) {
      // 直播中或暂时离开，需要重连
      this.close(DyCastCloseCode.CANNOT_RECEIVE, '客户端无法正常接收信息');
      this.shouldReconnect = !0;
    } else {
      // 直播已结束，正常关闭
      CLog.info(`直播间状态为 ${this.getLiveStatus().msg}，不进行重连`);
      this.close(DyCastCloseCode.LIVE_END, this.getLiveStatus().msg);
    }
  }

  /**
   * 设置 cursor
   * @param cur
   * @param ext
   */
  private setCursor(cur: string, ext: string) {
    this.cursor.cursor = cur;
    this.cursor.internalExt = ext;
    if (!this.cursor.firstCursor) {
      this.cursor.firstCursor = cur;
    }
  }

  /**
   * 处理一次接收的消息集
   */
  private async _dealMessages(msgs?: Message[]) {
    if (!msgs || msgs.length < 1) return;
    const messages: DyMessage[] = [];
    try {
      for (const msg of msgs) {
        const message = await this._dealMessage(msg);
        if (message) messages.push(message);
      }
    } catch (err) {}
    if (!messages.length) return;
    this.emitter.emit('message', messages);
  }

  /**
   * 处理一条消息
   * @param msg
   */
  private async _dealMessage(msg: Message) {
    const method = msg.method;
    const data: DyMessage | null = {};
    data.id = msg.msgId;
    let message = null;
    let payload = msg.payload;
    if (!payload) return null;
    
    let processed = false;
    
    try {
      // 处理消息
      switch (method) {
        case CastMethod.CHAT:
          message = decodeChatMessage(payload);
          data.method = CastMethod.CHAT;
          data.user = this._getCastUser(message.user);
          data.content = message.content;
          data.timestamp = message.common?.createTime;
          // 获取富文本：包含合并表情
          data.rtfContent = this._getCastRtfContent(message.rtfContentV2);
          processed = true;
          break;
        case CastMethod.SCREEN_CHAT:
          // 飘屏消息，结构和普通聊天消息一样，使用相同的解码器
          message = decodeChatMessage(payload);
          data.method = CastMethod.SCREEN_CHAT;
          data.user = this._getCastUser(message.user);
          // 在内容前添加飘屏标识
          data.content = `[飘屏] ${message.content}`;
          data.timestamp = message.common?.createTime;
          // 获取富文本：包含合并表情
          data.rtfContent = this._getCastRtfContent(message.rtfContentV2);
          processed = true;
          break;
        case CastMethod.PRIVILEGE_SCREEN_CHAT:
          // 特权飘屏消息（会员专属），结构和普通聊天消息一样
          message = decodeChatMessage(payload);
          data.method = CastMethod.PRIVILEGE_SCREEN_CHAT;
          data.user = this._getCastUser(message.user);
          // 直接显示内容，不添加前缀（通过样式区分）
          data.content = message.content;
          data.timestamp = message.common?.createTime;
          // 获取富文本：包含合并表情
          data.rtfContent = this._getCastRtfContent(message.rtfContentV2);
          processed = true;
          break;
        case CastMethod.GIFT:
          message = decodeGiftMessage(payload);
          data.method = CastMethod.GIFT;
          data.user = this._getCastUser(message.user);
          data.timestamp = message.common?.createTime;
          data.gift = this._getCastGift(message.gift, message.repeatCount || message.comboCount, message.repeatEnd);
          processed = true;
          break;
        case CastMethod.LIKE:
          message = decodeLikeMessage(payload);
          data.method = CastMethod.LIKE;
          data.user = this._getCastUser(message.user);
          data.timestamp = message.common?.createTime;
          data.content = `为主播点赞了(${message.count})`;
          data.room = { likeCount: message.total };
          processed = true;
          break;
        case CastMethod.MEMBER:
          message = decodeMemberMessage(payload);
          data.method = CastMethod.MEMBER;
          data.user = this._getCastUser(message.user);
          data.timestamp = message.common?.createTime;
          data.content = '进入直播间';
          data.room = { audienceCount: message.memberCount };
          processed = true;
          break;
        case CastMethod.SOCIAL:
          message = decodeSocialMessage(payload);
          data.method = CastMethod.SOCIAL;
          data.user = this._getCastUser(message.user);
          data.timestamp = message.common?.createTime;
          data.content = '关注了主播';
          data.room = { followCount: message.followCount };
          processed = true;
          break;
        case CastMethod.EMOJI_CHAT:
          message = decodeEmojiChatMessage(payload);
          data.method = CastMethod.EMOJI_CHAT;
          data.user = this._getCastUser(message.user);
          data.timestamp = message.common?.createTime;
          data.content = this._getCastEmoji(message.emojiContent);
          processed = true;
          break;
        case CastMethod.ROOM_USER_SEQ:
          message = decodeRoomUserSeqMessage(payload);
          data.method = CastMethod.ROOM_USER_SEQ;
          data.timestamp = message.common?.createTime;
          data.rank = this._getCastRanksA(message.ranks);
          data.room = { audienceCount: message.total, totalUserCount: message.totalUser };
          processed = true;
          break;
        case CastMethod.CONTROL:
          message = decodeControlMessage(payload);
          data.method = CastMethod.CONTROL;
          data.timestamp = message.common?.createTime;
          data.content = message.common?.describe;
          const newStatus = parseInt(message.action || '') || void 0;
          data.room = { status: newStatus };

          // 更新本地状态
          if (newStatus) {
            const oldStatus = this.status;
            this.status = newStatus;
            CLog.info(`直播间状态变更: ${oldStatus} -> ${newStatus} (${this.getLiveStatus().msg})`);
          }

          processed = true;
          break;
        case CastMethod.ROOM_RANK:
          message = decodeRoomRankMessage(payload);
          data.method = CastMethod.ROOM_RANK;
          data.timestamp = message.common?.createTime;
          data.rank = this._getCastRanksB(message.ranks);
          processed = true;
          break;
        case CastMethod.ROOM_STATS:
          message = decodeRoomStatsMessage(payload);
          data.method = CastMethod.ROOM_STATS;
          data.timestamp = message.common?.createTime;
          data.room = { audienceCount: message.displayMiddle };
          processed = true;
          break;
        case CastMethod.NOTIFY_EFFECT:
          message = decodeNotifyEffectMessage(payload);
          data.method = CastMethod.NOTIFY_EFFECT;
          data.timestamp = message.common?.createTime;

          // 提取文本内容
          // 优先级：textV2.displayItems[displayItemType=2].textItem.text > text > 默认值
          let notifyContent = '';
          
          if (message.textV2?.displayItems && message.textV2.displayItems.length > 0) {
            // 查找 displayItemType 为 2 的项（textItem）
            const textDisplayItem = message.textV2.displayItems.find(
              item => item.displayItemType === 2 || item.textItem
            );
            
            if (textDisplayItem?.textItem?.text) {
              const formatted = this._formatDisplayText(textDisplayItem.textItem.text);
              if (formatted) {
                notifyContent = formatted;
              }
            }
          }
          
          // 如果没有从 textV2 提取到，尝试从 text 提取
          if (!notifyContent && message.text) {
            notifyContent = this._getCastRtfContent(message.text)?.map(p => p.text).join('') || '';
          }
          
          // 最后的默认值
          data.content = notifyContent || '特效通知';
          processed = true;
          break;
        case CastMethod.ROOM_MESSAGE:
          message = decodeRoomMessage(payload);
          data.method = CastMethod.ROOM_MESSAGE;
          data.bizScene = message.bizScene;

          // 格式化消息内容（优先级：displayText > content > bizScene）
          const displayText = message.common?.displayText;

          // 仅对星守护/会员订阅这两类消息,补 user 和 timestamp
          // 这两类消息历史上一直缺这两个字段:user 在 displayText.pieces[].userValue.user,
          // timestamp 在 common.createTime
          const isTargetRoomBizScene =
            message.bizScene === 'star_guard_activate_text' ||
            message.bizScene === 'subscribe_anchor_mvp_v2';

          if (isTargetRoomBizScene) {
            // timestamp:多源回退,common.createTime 是主路径
            data.timestamp = message.common?.createTime;

            // user:从 displayText.pieces 里第一个带 userValue.user 的 piece 取
            if (displayText && !data.user && displayText.pieces?.length) {
              const userPiece = displayText.pieces.find((p) => p?.userValue?.user);
              if (userPiece?.userValue?.user) {
                data.user = this._getCastUser(userPiece.userValue.user);
              }
            }
          } else {
            // 其他 bizScene 保持原有 timestamp 行为
            data.timestamp = message.common?.createTime;
          }

          if (displayText) {
            data.content = this._formatDisplayText(displayText);
          }
          if (!data.content) {
            data.content = message.content;
          }
          if (!data.content) {
            data.content = message.bizScene || '房间消息';
          }

          processed = true;
          break;
        case CastMethod.FANSCLUB:
          message = decodeFansclubMessage(payload);
          
          // 检查 displayText.key 是否为 fansclub_participate_v2
          const fansclubDisplayText = message.commonInfo?.displayText;
          const shouldShow = fansclubDisplayText?.key === 'fansclub_participate_v2';
          
          if (!shouldShow) {
            // 不推送到主区域，直接返回 null
            processed = true;
            return null;
          }
          
          data.method = CastMethod.FANSCLUB;
          data.timestamp = message.commonInfo?.createTime;
          data.user = this._getCastUser(message.user);
          
          // 尝试从 commonInfo.displayText 获取格式化内容
          if (fansclubDisplayText) {
            const formatted = this._formatDisplayText(fansclubDisplayText);
            if (formatted) {
              data.content = formatted;
            }
          }
          if (!data.content) {
            data.content = '加入粉丝团';
          }
          
          processed = true;
          break;
        case CastMethod.IN_ROOM_BANNER:
          // content_type: 广告,AI礼物,魔方,粉丝PK,鲜花,展览,闪购,暖场,语音互动,引流,商家,礼物墙,礼物墙连麦
          message = decodeInRoomBannerMessage(payload);
          // 过滤心愿单消息（wishList 在 data 字段的 JSON 里）
          if (message.data) {
            const dataStr = new TextDecoder().decode(message.data);
            if (dataStr.includes('wishList')) {
              processed = true;
              return null;
            }
          }
          data.method = CastMethod.IN_ROOM_BANNER;
          data.timestamp = message.common?.createTime;
          data.content = message.contentType;
          processed = true;
          break;
        case CastMethod.ROOM_DATA_SYNC:
          message = decodeRoomDataSyncMessage(payload);
          data.method = CastMethod.ROOM_DATA_SYNC;
          data.timestamp = message.common?.createTime;
          data.content = '数据同步';
          processed = true;
          break;
        case CastMethod.ACTIVITY_EMOJI_GROUPS:
          message = decodeActivityEmojiGroupsMessage(payload);
          data.method = CastMethod.ACTIVITY_EMOJI_GROUPS;
          data.timestamp = message.common?.createTime;
          data.content = '活动表情';
          processed = true;
          break;
        case CastMethod.GIFT_SORT:
          message = decodeGiftSortMessage(payload);
          data.method = CastMethod.GIFT_SORT;
          data.timestamp = message.common?.createTime;
          data.content = '礼物排序';
          processed = true;
          break;
        case CastMethod.UPDATE_FAN_TICKET:
          message = decodeUpdateFanTicketMessage(payload);
          data.method = CastMethod.UPDATE_FAN_TICKET;
          data.timestamp = message.common?.createTime;
          data.content = '粉丝票更新';
          processed = true;
          break;
        case CastMethod.INTERACT_EFFECT:
          message = decodeInteractEffectMessage(payload);
          data.method = CastMethod.INTERACT_EFFECT;
          data.timestamp = message.common?.createTime;
          data.content = '互动特效';
          processed = true;
          break;
        case CastMethod.RANKLIST_HOUR_ENTRANCE:
          message = decodeRanklistHourEntranceMessage(payload);
          data.method = CastMethod.RANKLIST_HOUR_ENTRANCE;
          data.timestamp = message.common?.createTime;
          data.content = '小时榜入口';
          processed = true;
          break;
        case CastMethod.CHAT_LIKE:
          message = decodeChatLikeMessage(payload);
          data.method = CastMethod.CHAT_LIKE;
          data.timestamp = message.common?.createTime;
          data.content = '聊天点赞';
          processed = true;
          break;
        // case CastMethod.ROOM_STREAM_ADAPTATION:
        //   message = decodeRoomStreamAdaptationMessage(payload);
        //   data.method = CastMethod.ROOM_STREAM_ADAPTATION;
        //   data.content = '流适配';
        //   processed = true;
        //   break;
        case CastMethod.TOP_EFFECT:
          message = decodeTopEffectMessage(payload);
          data.method = CastMethod.TOP_EFFECT;
          data.timestamp = message.common?.createTime;
          data.content = '顶部特效';
          processed = true;
          break;
        case CastMethod.ROOM_INTRO:
          message = decodeRoomIntroMessage(payload);
          data.method = CastMethod.ROOM_INTRO;
          data.timestamp = message.common?.createTime;
          data.content = '房间介绍';
          processed = true;
          break;
        case CastMethod.SANDWICH_BORDER:
          message = decodeSandwichBorderMessage(payload);
          data.method = CastMethod.SANDWICH_BORDER;
          data.timestamp = message.common?.createTime;
          data.content = '边框消息';
          processed = true;
          break;
        case CastMethod.NOTIFY:
          message = decodeNotifyMessage(payload);
          data.method = CastMethod.NOTIFY;
          data.timestamp = message.common?.createTime;
          data.content = '通知';
          processed = true;
          break;
        case CastMethod.ROOM_NOTIFY:
          message = decodeRoomNotifyMessage(payload);
          data.method = CastMethod.ROOM_NOTIFY;
          data.timestamp = message.common?.createTime;

          // 尝试从 common.displayText 获取格式化内容
          const roomNotifyDisplayText = message.common?.displayText;
          if (roomNotifyDisplayText) {
            const formatted = this._formatDisplayText(roomNotifyDisplayText);
            if (formatted) {
              data.content = formatted;
            }
          }
          
          // 如果没有格式化内容，使用 content 字段
          if (!data.content && message.content) {
            data.content = message.content;
          }
          
          // 最后的默认值
          if (!data.content) {
            data.content = '房间通知';
          }
          
          // 获取用户信息（如果有）
          if (message.user) {
            data.user = this._getCastUser(message.user);
          }
          
          processed = true;
          break;
        case CastMethod.QUIZ_AUDIENCE_STATUS:
          message = decodeQuizAudienceStatusMessage(payload);
          data.method = CastMethod.QUIZ_AUDIENCE_STATUS;
          data.timestamp = message.common?.createTime;
          data.content = '问答状态';
          processed = true;
          break;
        case CastMethod.TEMP_STATE_AREA_REACH:
          message = decodeTempStateAreaReachMessage(payload);
          data.method = CastMethod.TEMP_STATE_AREA_REACH;
          data.timestamp = message.common?.createTime;
          data.content = '临时状态';
          processed = true;
          break;
        case CastMethod.CORNER_REACH:
          message = decodeCornerReachMessage(payload);
          data.method = CastMethod.CORNER_REACH;
          data.timestamp = message.common?.createTime;
          data.content = '角落到达';
          processed = true;
          break;
        case CastMethod.GROWTH_TASK:
          // task_name: 展览馆经典礼物点亮任务 - 24款
          // task_desc: 经典礼物指示器进度展示（绑定指示器）
          message = decodeGrowthTaskMessage(payload);
          data.method = CastMethod.GROWTH_TASK;
          data.timestamp = message.common?.createTime;
          data.content = message.taskName || '成长任务';
          processed = true;
          break;
        case CastMethod.EXHIBITION_CHAT:
          // msgType: exhibition_naming_chat_message_v2(冠名), exhibition_lighten_chat_message_v2(点亮)
          // payload 是 WebcastExhibitionChatMessage，需要先解码外层，再取 exhibition 字段
          // Field 6: template, Field 4[0].userContent.nickname, Field 4[1].text
          const webcastExhibition = decodeWebcastExhibitionChatMessage(payload);
          const exhibition = webcastExhibition.exhibition || {} as any;
          data.method = CastMethod.EXHIBITION_CHAT;
          data.timestamp = webcastExhibition.common?.createTime;
          const exTemplate = exhibition.template || '';
          if (exhibition.msgType === 'exhibition_naming_chat_message_v2') {
            // 冠名：{0:user} 成功冠名了{1:string}{2:image}
            const exUserName = exhibition.contents?.[0]?.userContent?.nickname || '用户';
            const exGiftName = exhibition.contents?.[1]?.text || '';
            data.content = exTemplate
              .replace('{0:user}', exUserName)
              .replace('{1:string}', exGiftName)
              .replace('{2:image}', '');
          } else if (exhibition.msgType === 'exhibition_lighten_chat_message_v2') {
            // 点亮：{0:string}{1:image} -> contents[0].text 是礼物名称
            const exGiftName = exhibition.contents?.[0]?.text || '';
            data.content = exTemplate
              .replace('{0:string}', exGiftName)
              .replace('{1:image}', '');
          } else {
            data.content = exTemplate || '展馆消息';
          }
          processed = true;
          break;
        case CastMethod.LUCKY_BOX:
          message = decodeLuckyBoxMessage(payload);
          data.method = CastMethod.LUCKY_BOX;
          data.timestamp = message.common?.createTime;
          data.user = this._getCastUser(message.user);
          // 模板: "{0:user} 送出{1:string}{2:image}x1，价值{3:string}"
          if (message.luckyBox?.template) {
            const template = message.luckyBox.template;
            const userName = message.user?.nickname || '用户';
            const giftName = message.luckyBox.giftName || message.boxName || '福袋';
            const price = message.luckyBox.price || '';
            data.content = template
              .replace('{0:user}', userName)
              .replace('{1:string}', giftName)
              .replace('{2:image}', '')
              .replace('{3:string}', price);
          } else {
            data.content = `送出了${message.boxName || '福袋'}`;
          }
          processed = true;
          break;
        case CastMethod.LINKER_CONTRIBUTE:
          // 连麦贡献消息: Field 2=user_id, Field 7/8=值"1"
          message = decodeLinkerContributeMessage(payload);
          data.method = CastMethod.LINKER_CONTRIBUTE;
          data.timestamp = message.timestamp; // LinkerContributeMessage 有自己的 timestamp 字段
          data.content = `连麦贡献: ${message.userId || ''}`;
          processed = true;
          break;
        case CastMethod.LINK_MESSAGE:
          // 连麦消息: Field 3=roomId
          message = decodeLinkMessage(payload);
          data.method = CastMethod.LINK_MESSAGE;
          data.timestamp = message.common?.createTime;
          data.content = `连麦消息`;
          processed = true;
          break;
        case CastMethod.LINK_MIC_METHOD:
          // 连麦方式: Field 17="chat"
          message = decodeLinkMicMethod(payload);
          data.method = CastMethod.LINK_MIC_METHOD;
          data.timestamp = message.common?.createTime;
          data.content = `连麦方式`;
          processed = true;
          break;
        case CastMethod.LINKMIC_PLAY_MODE_UPDATE_SCORE:
          // 连麦分数更新: Field 5=user_id, Field 6=linker_id
          message = decodeLinkmicPlayModeUpdateScoreMessage(payload);
          data.method = CastMethod.LINKMIC_PLAY_MODE_UPDATE_SCORE;
          data.timestamp = message.common?.createTime;
          data.content = `连麦分数更新`;
          processed = true;
          break;
        case CastMethod.LINK_SETTING_NOTIFY:
          // 连麦设置通知
          message = decodeLinkSettingNotifyMessage(payload);
          data.method = CastMethod.LINK_SETTING_NOTIFY;
          data.timestamp = message.common?.createTime;
          data.content = `连麦设置`;
          processed = true;
          break;
        case CastMethod.AUDIO_BG_IMG:
          // 音频背景图
          message = decodeAudioBGImgMessage(payload);
          data.method = CastMethod.AUDIO_BG_IMG;
          data.timestamp = message.common?.createTime;
          data.content = `音频背景`;
          processed = true;
          break;
        case CastMethod.ROOM_INDICATOR:
          // data.status.text(加热值), data.status.statusText(状态)
          message = decodeRoomIndicatorMessage(payload);
          data.method = CastMethod.ROOM_INDICATOR;
          data.timestamp = message.common?.createTime;
          data.content = message.data?.status?.statusText || message.data?.status?.text || '';
          processed = true;
          break;
        default:
          // 未处理的消息类型
          if (method) {
            // 尝试解码以获取原始数据用于调试
            try {
              // 这里可以根据 method 动态解码，但为了简单，我们只记录类型
              this.debugger.record(method, { method, msgId: msg.msgId }, false, payload);
            } catch (e) {
              // 解码失败也记录
              this.debugger.record(method || 'UNKNOWN', { error: 'decode failed' }, false);
            }
          }
          break;
      }
      
      // 记录已处理的消息
      if (processed && method) {
        this.debugger.record(method, message, true, payload);
      }

      // 存档占位符消息（如"横幅消息"）的原始 payload
      if (processed && method && msg.msgId && this.archiver && data.content === '横幅消息') {
        this.archiver.archive(method, msg.msgId, payload, message);
      }
      
      if (!data.method) return null;
    } catch (err) {
      // MLog.error('DyCast Message Decode Error =>', method);
      return null;
    }
    return data;
  }

  /**
   * 获取当前的送礼榜单
   * @param data
   */
  private _getCastRanksA(data?: RoomUserSeqMessage_Contributor[]): LiveRankItem[] | undefined {
    if (!data || !data.length) return void 0;
    const list: LiveRankItem[] = [];
    for (let i = 0; i < data.length; i++) {
      const item = data[i];
      list.push({
        avatar: item.user?.avatarThumb?.urlList?.[0] || '',
        nickname: item.user?.nickname || '',
        rank: item.rank || i + 1
      });
    }
    return list;
  }

  /**
   * 获取当前的送礼榜单
   * @param data
   */
  private _getCastRanksB(data?: RoomRankMessage_RoomRank[]): LiveRankItem[] | undefined {
    if (!data || !data.length) return void 0;
    const list: LiveRankItem[] = [];
    for (let i = 0; i < data.length; i++) {
      const item = data[i];
      list.push({
        avatar: item.user?.avatarThumb?.urlList?.[0] || '',
        nickname: item.user?.nickname || '',
        rank: item.scoreStr || i + 1
      });
    }
    return list;
  }

  /**
   * 获取弹幕用户
   * @param data
   * @returns
   */
  private _getCastUser(data?: User): CastUser | undefined {
    if (!data) return void 0;
    return {
      id: data.secUid,
      displayId: data.displayId,
      name: data.nickname,
      gender: data.gender,
      avatar: data.avatarThumb?.urlList?.[0]
    };
  }

  /**
   * 获取弹幕礼物
   * @param data
   * @returns
   */
  private _getCastGift(data?: GiftStruct, count?: string, end?: number): CastGift | undefined {
    if (!data) return void 0;
    return {
      id: data.id,
      name: data.name,
      price: data.diamondCount,
      type: data.type,
      desc: data.describe,
      icon: data.image?.urlList?.[0],
      count: count,
      repeatEnd: end
    };
  }

  /**
   * 获取会员表情
   * @param data
   * @returns
   */
  private _getCastEmoji(data?: Text): string | undefined {
    if (!data) return void 0;
    return data.pieces?.[0]?.imageValue?.image?.urlList?.[0];
  }

  /**
   * 格式化 displayText，将模板中的占位符替换为实际值
   * 例如: "{0:user} 开通了守护" -> "用户名 开通了守护"
   * @param displayText
   * @returns
   */
  private _formatDisplayText(displayText?: Text): string | undefined {
    if (!displayText) return void 0;
    
    const pattern = displayText.defaultPattern;
    const pieces = displayText.pieces;
    
    if (!pattern) {
      // 如果没有模板，尝试直接拼接 pieces
      if (pieces && pieces.length > 0) {
        return pieces.map(piece => {
          if (piece.stringValue) return piece.stringValue;
          if (piece.userValue?.user?.nickname) return piece.userValue.user.nickname;
          return '';
        }).join('');
      }
      return void 0;
    }
    
    if (!pieces || pieces.length === 0) {
      // 如果没有 pieces，直接返回模板
      return pattern;
    }
    
    // 替换模板中的占位符
    let result = pattern;
    pieces.forEach((piece, index) => {
      let value = '';
      
      // 根据 piece 类型提取值
      if (piece.stringValue) {
        value = piece.stringValue;
      } else if (piece.userValue?.user?.nickname) {
        value = piece.userValue.user.nickname;
      } else if (piece.giftValue) {
        // 礼物相关
        value = piece.giftValue.nameRef?.defaultPattern || '';
      } else if (piece.imageValue) {
        // 图片/表情
        value = '[表情]';
      }
      
      // 替换占位符，支持多种格式
      // {0:user}, {1:string}, {0}, {1} 等
      const patterns = [
        new RegExp(`\\{${index}:user\\}`, 'g'),
        new RegExp(`\\{${index}:string\\}`, 'g'),
        new RegExp(`\\{${index}\\}`, 'g')
      ];
      
      patterns.forEach(p => {
        result = result.replace(p, value);
      });
    });
    
    return result;
  }

  /**
   * 获取弹幕富文本内容
   * @param data
   * @returns
   */
  private _getCastRtfContent(data?: Text): CastRtfContent[] | undefined {
    if (!data) return void 0;
    if (!data.pieces) return void 0;
    const pieces = data.pieces;
    const list: CastRtfContent[] = [];
    /**
     * pieces 类型
     *  - type = 1  : 普通的聊天文本 : 关键字段(stringValue)
     *  - type = 11 : @ 用户 : 关键字段(userValue.user)
     *  - type = 15 : 合成表情 : 关键字段(imageValue)
     */
    for (let i = 0; i < pieces.length; i++) {
      if (pieces[i].imageValue) {
        // 合成表情
        let url = pieces[i].imageValue?.image?.urlList?.[0];
        let name = pieces[i].imageValue?.image?.content?.name;
        list.push({
          type: CastRtfContentType.EMOJI,
          text: name,
          url
        });
      } else if (pieces[i].userValue) {
        // 艾特用户
        let toUser = pieces[i].userValue?.user;
        list.push({
          type: CastRtfContentType.USER,
          text: `@${toUser?.nickname}`,
          user: this._getCastUser(toUser)
        });
      } else {
        // 假定为普通文本类型
        // 实际还可能是 giftValue 之类的
        list.push({
          type: CastRtfContentType.TEXT,
          text: pieces[i].stringValue || ''
        });
      }
    }
    return list;
  }

  /**
   * 处理接收的二进制消息
   * @param data
   */
  private async _decodeFrame(data: Uint8Array) {
    const frame = decodePushFrame(data);
    let payload = frame.payload;
    const headers = frame.headersList;
    let cursor = '';
    let internalExt = '';
    let needAck = !1;
    if (!payload) return null;
    if (headers) {
      if (headers['compress_type'] && headers['compress_type'] === 'gzip') {
        payload = pako.ungzip(payload);
      }
      if (headers['im-cursor']) {
        cursor = headers['im-cursor'];
      }
      if (headers['im-internal_ext']) {
        internalExt = headers['im-internal_ext'];
      }
    }
    const res = decodeResponse(payload);
    if (!cursor && res.cursor) cursor = res.cursor;
    if (!internalExt && res.internalExt) internalExt = res.internalExt;
    if (res.needAck) needAck = res.needAck;
    return {
      response: res,
      frame,
      cursor,
      needAck,
      internalExt
    };
  }

  /** 心跳数据 */
  private _ping() {
    return encodePushFrame({
      payloadType: PayloadType.Hb
    });
  }

  /**
   * Ack 数据
   * @param ext Frame im-internal_ext | Response internalExt
   * @param logId
   */
  private _ack(ext: string = '', logId?: string) {
    const getPayload = function (_ext: string) {
      let arr = [];
      for (let s of _ext) {
        let index = s.charCodeAt(0);
        index < 128
          ? arr.push(index)
          : index < 2048
          ? (arr.push(192 + (index >> 6)), arr.push(128 + (63 & index)))
          : index < 65536 &&
            (arr.push(224 + (index >> 12)), arr.push(128 + ((index >> 6) & 63)), arr.push(128 + (63 & index)));
      }
      return new Uint8Array(arr);
    };
    return encodePushFrame({
      payloadType: PayloadType.Ack,
      payload: getPayload(ext),
      logId
    });
  }

  /** 关闭后 */
  private _afterClose() {
    this.state = !1;
    if (this.pingTimer) {
      clearTimeout(this.pingTimer);
      this.pingTimer = void 0;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = void 0;
    }
    this.cursor = {
      cursor: '',
      firstCursor: '',
      internalExt: ''
    };
    this.wsRoomStatus = WSRoomStatus.CLOSED;
    this.closeEvent = { code: DyCastCloseCode.NO_STATUS, msg: 'CLOSE_NO_STATUS' };
    this.ws = void 0;
    this.isReconnecting = false;
  }

  /** 打开后 */
  private _afterOpen() {
    this.state = !0;
    this.wsRoomStatus = WSRoomStatus.CONNECTED;
    this.isReconnecting = false;
    this.reconnectCount = 0;
  }

  /**
   * 获取完整的 wss 地址
   * @param opts
   * @returns
   */
  private _getSocketUrl(opts: DyCastOptions) {
    const fullOpt = Object.assign({}, defaultOpts, opts);
    let url = `${this.runtime.socketBaseUrl}?${this._mergeOptions(fullOpt)}`;

    // 网页版代理模式可通过 URL 参数把手动 Cookie 交给代理注入。
    if (this.runtime.useManualCookieProxy) {
      const manualCookie = cookieService.getCookie();
      if (manualCookie?.rawCookie) {
        // 使用 _dc 参数传递 Cookie，代理会识别并转换
        // nginx $arg_* 不自动 URL 解码，只编码会破坏 URL 结构的字符（&、#、%）
        // 去除 "; " 中的空格：避免浏览器将空格编码为 %20，nginx 拿到原始有效 cookie 字符串
        const safeCookie = manualCookie.rawCookie
          .replace(/;\s+/g, ';')
          .trim();
        url += `&_dc=${safeCookie.replace(/[%&#]/g, c => encodeURIComponent(c))}`;
      }
    }

    return url;
  }

  /**
   * 将配置转换为 url 参数字符串
   *  - 如：item1=value1&item2=value2&...
   * @param opts
   * @returns
   */
  private _mergeOptions(opts: any): string {
    return Object.keys(opts).reduce((t, n) => {
      let r;
      return `${t}${t ? '&' : ''}${n}=${null != (r = opts[n]) ? r : ''}`;
    }, '');
  }

  /**
   * 获取连接信息
   * @param roomNum
   * @returns
   */
  private async fetchConnectInfo(roomNum: string) {
    try {
      const info = await getLiveInfo(roomNum, this.runtime.request);
      this.info = info;
      this.status = info.status;
      const res = await getImInfo(info.roomId, info.uniqueId, this.runtime.request);
      this.imInfo = res;
    } catch (err) {
      // CLog.error('DyCast LiveInfo Request Error =>', err);
      return Promise.reject(err);
    }
  }

  /**
   * 整理连接参数对象
   */
  private getWssParam(): DyCastOptions {
    const { roomId, uniqueId } = this.info;
    const sign = getSignature(roomId, uniqueId);
    return {
      room_id: roomId,
      user_unique_id: uniqueId,
      cursor: this.imInfo.cursor || '',
      internal_ext: this.imInfo.internalExt || '',
      signature: sign
    };
  }

  /**
   * 是否已经直播
   */
  private isLiving() {
    return this.status === RoomStatus.LIVING;
  }

  /** 获取直播状态 */
  private getLiveStatus() {
    let type = 'Unknown';
    let code = 0;
    let msg = '未知状态';
    switch (this.status) {
      case RoomStatus.PREPARE:
        type = 'PREPARE';
        code = RoomStatus.PREPARE;
        msg = '主播正在准备中';
        break;
      case RoomStatus.LIVING:
        type = 'LIVING';
        code = RoomStatus.LIVING;
        msg = '主播正在直播中';
        break;
      case RoomStatus.PAUSE:
        type = 'PAUSE';
        code = RoomStatus.PAUSE;
        msg = '主播暂时离开了';
        break;
      case RoomStatus.END:
        type = 'END';
        code = RoomStatus.END;
        msg = '主播已下播';
        break;
    }
    return {
      type,
      code,
      msg
    };
  }

  /**
   * 获取直播间信息
   */
  public getLiveInfo(): DyLiveInfo {
    return {
      ...this.info,
      roomNum: this.roomNum
    };
  }

  /**
   * 启用消息存档
   * @param options 存档选项
   */
  public enableArchive(options?: {
    maxMessages?: number;
    autoExport?: boolean;
    includeDecoded?: boolean;
    exportInterval?: number;
  }) {
    // 每次启用时都创建新的 archiver，确保配置生效
    // 先禁用旧的（如果有）
    if (this.archiver) {
      this.archiver.disable();
    }
    this.archiver = new MessageArchiver(
      this.roomNum,
      this.info.roomId || '',
      {
        enabled: true,
        ...options
      }
    );
    return this.archiver;
  }

  /**
   * 禁用消息存档
   */
  public disableArchive() {
    if (this.archiver) {
      this.archiver.disable();
    }
  }

  /**
   * 导出存档
   */
  public exportArchive(filename?: string) {
    if (this.archiver) {
      this.archiver.exportToFile(filename);
    } else {
      console.warn('存档器未启用');
    }
  }
}
