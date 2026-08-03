import type { DyLiveInfo } from '@/core/dycast';
import {
  DIRECT_DOUYIN_REQUEST_OPTIONS,
  fetchImInfo,
  getLiveInfo
} from '@/core/request';
import { decodeResponse } from '@/core/model';
import { getSignature } from '@/core/signature';
import type { NetworkStageState } from '@/extension/shared/protocol';

const checking = (code: NetworkStageState['code'], message: string): NetworkStageState => ({
  code,
  status: 'checking',
  message
});

const passed = (code: NetworkStageState['code'], message: string): NetworkStageState => ({
  code,
  status: 'passed',
  message
});

export interface NetworkProbeResult {
  liveInfo: DyLiveInfo;
}

export const runNetworkProbe = async (
  roomNum: string,
  report: (stage: NetworkStageState) => void
): Promise<NetworkProbeResult> => {
  report(checking('live-http', '正在读取直播间信息'));
  const liveInfo = await getLiveInfo(roomNum, DIRECT_DOUYIN_REQUEST_OPTIONS);
  report(passed('live-http', '直播间信息读取成功'));

  report(checking('sdk-csp', '正在验证本地签名 SDK'));
  const signature = getSignature(liveInfo.roomId, liveInfo.uniqueId);
  if (!signature) throw new Error('签名 SDK 未返回有效结果');
  report(passed('sdk-csp', '签名 SDK 可用'));

  report(checking('im-fetch', '正在获取弹幕连接参数'));
  const buffer = await fetchImInfo(
    liveInfo.roomId,
    liveInfo.uniqueId,
    DIRECT_DOUYIN_REQUEST_OPTIONS
  );
  const response = decodeResponse(new Uint8Array(buffer));
  if (!response.cursor && !response.internalExt) {
    throw new Error('弹幕连接参数为空');
  }
  report(passed('im-fetch', '弹幕连接参数获取成功'));

  return { liveInfo };
};
