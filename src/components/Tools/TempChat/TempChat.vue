<script setup lang="ts">
import { reactive, ref, onMounted, onUnmounted, nextTick, computed, watch } from "vue";
import { useRoute } from "vue-router";
import DetailHeader from "@/components/Layout/DetailHeader/DetailHeader.vue";
import ToolDetail from "@/components/Layout/ToolDetail/ToolDetail.vue";
import { ElMessage, ElImageViewer } from "element-plus";
import CopyDocument from '~icons/ep/copyDocument'
import Close from '~icons/ep/close'
import QuestionFilled from '~icons/ep/questionFilled'
import QrcodeVue3 from "qrcode-vue3";
import { supabase, chatDb } from "@/utils/supabase";

const info = reactive({
  title: "临时聊天室",
});

const route = useRoute();

// 聊天状态
const roomId = ref("");
const nickname = ref("");
const isJoined = ref(false);
const messages = ref<Array<{
  id: string;
  nickname: string;
  content: string;
  timestamp: number;
  isSelf: boolean;
  revoked?: boolean;
  mentioned?: boolean;
  replyTo?: {
    id: string;
    nickname: string;
    content: string;
  };
  images?: string[];
}>>([]);
const inputMessage = ref("");
const messagesContainer = ref<HTMLElement | null>(null);
const onlineUsers = ref<string[]>([]);
const isConnecting = ref(false);
const isSending = ref(false);
// 更改昵称 / 公告 / 房间名称 的独立 loading
const nicknameLoading = ref(false);
const announcementLoading = ref(false);
const roomNameLoading = ref(false);
const isConnected = ref(false);
const showQrcode = ref(false);
const showAllOnlineUsers = ref(false);
const showEmojiPicker = ref(false);
const recentEmojis = ref<string[]>([]);
const hasNewMessages = ref(false);
const emojiPickerRef = ref<HTMLElement | null>(null);
const showNicknameDialog = ref(false);
const editingNickname = ref("");

// @提及功能
const showMentionList = ref(false);
const mentionFilter = ref('');
const mentionListRef = ref<HTMLElement | null>(null);
const mentionStartIndex = ref(-1);
const mentionedUsers = ref<string[]>([]);
const selectedMentionIndex = ref(0);

// 历史昵称列表（用于判断 isSelf）
const myNicknames = ref<string[]>([]);

// 发送频率限制
const lastSendTime = ref(0);
const SEND_COOLDOWN = 1000; // 1秒冷却时间

// 消息撤回
const showRevokeDialog = ref(false);
const revokingMessageId = ref<string>('');
const REVOKE_TIME_LIMIT = 120000; // 2分钟内可撤回

// 正在输入提示
const typingUsers = ref<string[]>([]);
const typingTimeout = ref<any>(null);
const lastTypingTime = ref(0);
const isTyping = ref(false);

// 临时模式（消息不存储）
const ephemeralMode = ref(false);
const isUpdatingEphemeralMode = ref(false); // 防止循环广播
const showEphemeralModeInfo = ref(false);

// 房间信息
const roomName = ref('');
const roomAnnouncement = ref('');
const showAnnouncementDialog = ref(false);
const editingAnnouncement = ref('');
const showRoomNameDialog = ref(false);
const editingRoomName = ref('');

// 消息搜索
const showSearchDialog = ref(false);
const searchKeyword = ref('');
const searchResults = ref<Array<{
  id: string;
  nickname: string;
  content: string;
  timestamp: number;
  replyTo?: {
    id: string;
    nickname: string;
    content: string;
  };
}>>([]);
const currentSearchIndex = ref(0);

// 消息分页
const currentOffset = ref(0);
const PAGE_SIZE = 50;
const hasMoreMessages = ref(false);
const isLoadingMore = ref(false);

// 消息音效
const messageSoundEnabled = ref(true);
const audioContext = ref<AudioContext | null>(null);

// 表情分类
const emojiCategories = [
  { name: '笑脸', emojis: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰'] },
  { name: '爱心', emojis: ['😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳', '😏'] },
  { name: '手势', emojis: ['👋', '👍', '👎', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💪', '🦵', '🦶', '👂', '👃', '🧠'] },
  { name: '动物', emojis: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔'] },
  { name: '食物', emojis: ['🍎', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅'] },
  { name: '活动', emojis: ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🏒', '🏑', '🥍'] },
  { name: '物体', emojis: ['⭐', '🌟', '✨', '💫', '🔥', '💥', '💯', '🎉', '🎊', '🎈', '🎁', '🏆', '🥇', '🔔', '🔕', '📢'] },
  { name: '符号', emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💔', '💕', '💞', '💓', '💗', '💖', '💘', '💝'] },
];
const activeEmojiCategory = ref('笑脸');

// 网络重连
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;
const isReconnecting = ref(false);

// 消息引用
const replyingTo = ref<{
  id: string;
  nickname: string;
  content: string;
} | null>(null);

// 快捷键
const inputHistory = ref<string[]>([]);
const historyIndex = ref(-1);

// Supabase channel 实例
let messageChannel: any = null;
let presenceChannel: any = null;
let heartbeatInterval: any = null;

// 当前用户的唯一ID
const currentUserId = ref(`user-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`);

// 图片发送
const pendingImages = ref<string[]>([]);
const isCompressing = ref(false);
const imageInputRef = ref<HTMLInputElement | null>(null);
const isDragOver = ref(false);
const MAX_PENDING_IMAGES = 4;
const MAX_IMAGE_DIMENSION = 1200;
const JPEG_QUALITY = 0.7;
const MAX_IMAGE_BASE64_SIZE = 500 * 1024;

// 灯箱
const lightboxVisible = ref(false);
const lightboxImages = ref<string[]>([]);
const lightboxCurrentIndex = ref(0);

// 保存昵称到本地存储（仅用于历史记录，识别自己过去发送的消息）
const saveNickname = (nick: string) => {
  // 获取当前存储的历史昵称
  const saved = localStorage.getItem('tempchat-mynicknames');
  let nicknames: string[] = [];
  if (saved) {
    try {
      nicknames = JSON.parse(saved);
    } catch {
      nicknames = [];
    }
  }

  // 添加新昵称（如果不存在）
  if (!nicknames.includes(nick)) {
    nicknames.push(nick);
    // 最多保留20个历史昵称
    if (nicknames.length > 20) {
      nicknames = nicknames.slice(-20);
    }
    localStorage.setItem('tempchat-mynicknames', JSON.stringify(nicknames));
  }

  myNicknames.value = nicknames;
};

// 加载历史昵称（仅用于 isSelfMessage 识别，不自动恢复当前昵称）
const loadSavedNicknames = () => {
  const saved = localStorage.getItem('tempchat-mynicknames');
  if (saved) {
    try {
      myNicknames.value = JSON.parse(saved);
    } catch {
      myNicknames.value = [];
    }
  }
};

// 判断消息是否是自己发送的
const isMyMessage = (msgNickname: string) => {
  return myNicknames.value.includes(msgNickname);
};

// 生成随机房间ID
const generateRoomId = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  roomId.value = result;
};

// 生成随机昵称
// 英文风格（形容词 + 自然意象）+ 简短有意境中文 + 诗意中文昵称
const generateNickname = () => {
  // 英文昵称：形容词 + 名词
  const enAdjectives = [
    'Quiet', 'Brave', 'Gentle', 'Wild', 'Bright', 'Silver', 'Golden', 'Lucky', 'Hidden', 'Starlit',
    'Lonely', 'Ancient', 'Whispering', 'Wandering', 'Midnight', 'Sunny', 'Frosty', 'Velvet',
    'Crimson', 'Emerald', 'Sapphire', 'Misty', 'Roaming', 'Drifting', 'Sleeping', 'Restless',
    'Cozy', 'Drowsy', 'Echoing', 'Silent', 'Faraway', 'Twilight', 'Hollow', 'Endless',
    'Frozen', 'Woven', 'Patient', 'Noble', 'Dusty', 'Ivy', 'Jolly', 'Merry', 'Soft',
    'Willow', 'Linen', 'Flickering',
  ];
  const enNouns = [
    'River', 'Star', 'Moon', 'Owl', 'Fox', 'Deer', 'Rose', 'Maple', 'Breeze', 'Horizon',
    'Ocean', 'Forest', 'Mountain', 'Cloud', 'Falcon', 'Wolf', 'Pine', 'Willow',
    'Meadow', 'Lantern', 'Ember', 'Comet', 'Phoenix', 'Raven', 'Swan', 'Storm', 'Compass',
    'Echo', 'Cascade', 'Aurora', 'Thistle', 'Marigold', 'Cipher', 'Wisp', 'Wanderer',
    'Voyager', 'Drifter', 'Ridge', 'Sparrow', 'Heron', 'Badger', 'Otter', 'Lynx',
    'Acorn', 'Linden', 'Cedar', 'Magnolia', 'Harbor', 'Glade', 'Glimmer', 'Beacon',
    'Quill', 'Tide', 'Solstice', 'Gale', 'Zephyr', 'Sage', 'Bramble', 'Hearth',
    'Lark', 'Finch', 'Bough',
  ];

  // 简短有意境的中文昵称（两字）
  const cnSimple = [
    '清欢', '山月', '清风', '明月', '听雨', '闲云', '归雁', '拾光', '念安', '若溪',
    '鹿鸣', '竹隐', '松吟', '云深', '鹤归', '江雪', '寻舟', '流年', '半夏', '微凉',
    '无恙', '知秋', '向晚', '初晴', '如初', '知遇', '长歌', '远山', '近水', '归园',
    '寻梦', '听雪', '望月', '等风', '念远', '惜朝', '柔光', '暮云', '烟雨', '青衿',
    '白衣', '墨染', '书简', '拾蕊', '枕月', '栖云', '折枝', '解忧', '候月', '待雪',
    '寻隐', '望舒', '听泉', '浮云', '弄墨', '煮茶', '听蝉', '看花', '濯缨', '挂帆',
  ];

  // 诗意中文昵称（三字/四字）
  const cnPoetic = [
    '听风者', '拾光人', '追月者', '山间客', '林中鹿', '桃花仙', '踏雪客', '寻梅客',
    '听泉人', '青衫客', '白衣仙', '星河畔', '云深处', '半山人', '海上舟', '风雅客',
    '折枝人', '解忧铺', '陌上花', '山中月', '望舒人', '浮云客', '溪边客', '烟波客',
    '采菊人', '抚琴人', '弄墨人', '煮茶人', '听蝉人', '看花人', '候月人', '待雪人',
    '濯缨人', '寻隐者', '挂帆人', '横舟客', '一苇客', '望岳人', '过溪人', '踏青人',
    '枕月人', '栖云人', '拾蕊人', '寻舟人', '栖霞客', '观星客', '听雨人', '赏雪人',
    '候鸟人', '望海人', '寻路人', '归田客', '采薇人', '布衣客', '行吟者', '访客人',
    '看云人', '拾叶人', '听潮人', '望峰人', '远游客', '山行者', '解语人', '半亩翁',
  ];

  const r = Math.random();
  if (r < 0.5) {
    // 50% 英文风格
    const adj = enAdjectives[Math.floor(Math.random() * enAdjectives.length)];
    const noun = enNouns[Math.floor(Math.random() * enNouns.length)];
    nickname.value = adj + noun;
  } else if (r < 0.8) {
    // 30% 简短有意境的中文
    nickname.value = cnSimple[Math.floor(Math.random() * cnSimple.length)];
  } else {
    // 20% 诗意中文
    nickname.value = cnPoetic[Math.floor(Math.random() * cnPoetic.length)];
  }
};

// 获取房间链接
const getRoomLink = computed(() => {
  if (!roomId.value) return '';
  const baseUrl = window.location.origin + '/temp-chat';
  return `${baseUrl}?room=${roomId.value}`;
});

// 从 URL 参数中获取房间号
const loadRoomFromUrl = () => {
  const roomParam = route.query.room as string;
  if (roomParam) {
    roomId.value = roomParam.toUpperCase();
    return true;
  }
  return false;
};

// 检查 Supabase 是否已配置：配置已收敛到服务端（functions/sb/[[path]].js 同源代理，
// 凭据在 Cloudflare Pages 环境变量），前端恒视为已配置；连通性问题由代理请求报错
// 体现。下方"未配置"提示分支因此不会再渲染。
const isSupabaseConfigured = computed(() => true);

// 获取配置步骤说明
const configSteps = [
  '1. 访问 https://supabase.com 创建免费项目',
  '2. 在 SQL Editor 执行：CREATE TABLE chat_messages (id UUID DEFAULT gen_random_uuid() PRIMARY KEY, room_id TEXT NOT NULL, nickname TEXT NOT NULL, content TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW());',
  '3. 启用 Realtime：ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;',
  '4. 在 Cloudflare Pages 环境变量配置 SUPABASE_URL 与 SUPABASE_SERVICE_KEY',
];

// 初始化 Supabase 连接
const initSupabase = async () => {
  try {
    // 添加超时保护
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('连接超时')), 10000)
    );

    const connectPromise = supabase.from('chat_messages').select('id').limit(1);

    const { error } = await Promise.race([connectPromise, timeoutPromise]) as any;
    if (error && error.code !== 'PGRST116') {
      throw error;
    }
    isConnected.value = true;
    return true;
  } catch (error: any) {
    console.error("Supabase 连接失败:", error);

    // 根据错误类型显示不同的提示
    let errorMsg = "连接服务器失败";
    if (error.message === '连接超时') {
      errorMsg = "连接超时，请检查网络连接";
    } else if (error.message?.includes('Failed to fetch')) {
      errorMsg = "网络连接失败，请检查网络";
    } else if (error.code === 'PGRST301') {
      errorMsg = "API密钥错误，请联系管理员";
    }

    ElMessage.error(errorMsg);
    isConnected.value = false;
    return false;
  }
};

// 加入房间
const joinRoom = async () => {
  if (!roomId.value.trim()) {
    ElMessage.warning("请输入房间号");
    return;
  }
  if (!nickname.value.trim()) {
    ElMessage.warning("请输入昵称");
    return;
  }

  isConnecting.value = true;

  try {
    // 初始化连接
    const connected = await initSupabase();
    if (!connected) {
      isConnecting.value = false;
      ElMessage.error("连接服务器失败，请检查网络或稍后重试");
      return;
    }

    // 保存昵称到本地存储
    saveNickname(nickname.value);

    const normalizedRoomId = roomId.value.toUpperCase();
    roomId.value = normalizedRoomId;

    // 先尝试加载房间配置，判断是否为新房间
    let isNewRoom = false;
    try {
      const roomConfig = await chatDb.getRoomConfig(normalizedRoomId);
      if (!roomConfig) {
        isNewRoom = true;
      } else {
        ephemeralMode.value = roomConfig.ephemeral_mode || false;
        roomName.value = roomConfig.room_name || `房间${normalizedRoomId}`;
        roomAnnouncement.value = roomConfig.announcement || '';
      }
    } catch (e) {
      console.error('加载房间配置失败:', e);
      isNewRoom = true;
    }

    // 如果是新房间，创建房间记录
    if (isNewRoom) {
      try {
        const newRoomName = roomName.value || `房间${normalizedRoomId}`;
        await chatDb.createRoom(normalizedRoomId, newRoomName);
        ephemeralMode.value = false;
        roomName.value = newRoomName;
        roomAnnouncement.value = '';
        await chatDb.sendMessage(normalizedRoomId, '系统', `房间 ${normalizedRoomId} 已创建`);
        console.log('新房间创建成功:', normalizedRoomId);
      } catch (e: any) {
        console.error('创建房间失败:', e);
        ElMessage.error('创建房间失败: ' + (e.message || '未知错误'));
        isConnecting.value = false;
        return;
      }
    }

    // 加载历史消息
    try {
      currentOffset.value = 0;
      const historyData = await chatDb.getMessages(normalizedRoomId, PAGE_SIZE);
      if (!historyData || historyData.length === 0) {
        hasMoreMessages.value = false;
      } else {
        hasMoreMessages.value = historyData.length === PAGE_SIZE;
        currentOffset.value = historyData.length;
      }

      messages.value = (historyData || [])
        .map((msg: any) => {
          const amIMentioned = myNicknames.value.some(myName =>
            msg.content.includes(`@${myName}`) || msg.content.includes(`@${myName} `)
          );
          return {
            id: msg.id,
            nickname: msg.nickname,
            content: msg.content,
            timestamp: new Date(msg.created_at).getTime(),
            isSelf: isMyMessage(msg.nickname),
            revoked: msg.revoked || false,
            mentioned: amIMentioned,
            replyTo: msg.reply_to ? {
              id: msg.reply_to.id,
              nickname: msg.reply_to.nickname,
              content: msg.reply_to.content,
            } : undefined,
          };
        });

      nextTick(() => scrollToBottom());
    } catch (error: any) {
      hasMoreMessages.value = false;
      console.error("加载历史消息失败:", error);
    }

    // 清理旧的订阅通道与心跳定时器（重连或重复加入时防止泄漏）
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
    if (messageChannel) {
      messageChannel.unsubscribe();
      messageChannel = null;
    }
    if (presenceChannel) {
      presenceChannel.unsubscribe();
      presenceChannel = null;
    }

    // 订阅新消息
    messageChannel = chatDb.subscribeToRoom(normalizedRoomId, (payload: any) => {
      const newMsg = payload.new;
      const exists = messages.value.some(m => m.id === newMsg.id);
      if (exists) return;

      const isMyMsg = isMyMessage(newMsg.nickname);

      // 检查是否被@
      const amIMentioned = myNicknames.value.some(myName =>
        newMsg.content.includes(`@${myName}`) || newMsg.content.includes(`@${myName} `)
      );

      messages.value.push({
        id: newMsg.id,
        nickname: newMsg.nickname,
        content: newMsg.content,
        timestamp: new Date(newMsg.created_at).getTime(),
        isSelf: isMyMsg,
        revoked: newMsg.revoked || false,
        replyTo: newMsg.reply_to,
        mentioned: amIMentioned,
      });

      // 播放提示音（不是自己的消息时）
      if (!isMyMsg && !newMsg.revoked) {
        // 被@时使用特殊提示音
        if (amIMentioned) {
          playMentionSound();
        } else {
          playMessageSound();
        }
      }

      // 被@时显示特殊提示
      if (amIMentioned && !isMyMsg) {
        ElMessage.warning(`${newMsg.nickname} 在消息中提到了你！`);
      }

      // 如果用户不在底部，显示新消息提示
      if (!isAtBottom()) {
        hasNewMessages.value = true;
      } else {
        nextTick(() => scrollToBottom());
      }
    });

    // 订阅在线用户
    presenceChannel = supabase.channel(`chat-presence-${normalizedRoomId}`);

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        updateOnlineUsers();
        updateTypingUsers();
      })
      .on('presence', { event: 'join' }, () => {
        updateOnlineUsers();
        updateTypingUsers();
        // 如果当前用户开启了临时模式，广播给新加入的用户
        if (ephemeralMode.value) {
          presenceChannel.send({
            type: 'broadcast',
            event: 'ephemeral-mode-change',
            payload: {
              enabled: true,
              sender_id: currentUserId.value,
              sender_nickname: nickname.value,
            },
          });
        }
      })
      .on('presence', { event: 'leave' }, () => {
        updateOnlineUsers();
        updateTypingUsers();
      })
      // 订阅临时消息广播
      .on('broadcast', { event: 'ephemeral-message' }, (payload: any) => {
        const tempMsg = payload.payload;
        if (tempMsg.room_id !== normalizedRoomId) return;

        const isMyMsg = isMyMessage(tempMsg.nickname);
        const exists = messages.value.some(m => m.id === tempMsg.id);
        if (exists || isMyMsg) return;

        // 检查是否被@
        const amIMentioned = myNicknames.value.some(myName =>
          tempMsg.content.includes(`@${myName}`) || tempMsg.content.includes(`@${myName} `)
        );

        messages.value.push({
          id: tempMsg.id,
          nickname: tempMsg.nickname,
          content: tempMsg.content,
          timestamp: tempMsg.timestamp,
          isSelf: false,
          revoked: false,
          mentioned: amIMentioned,
          images: tempMsg.images || undefined,
        });

        // 播放提示音
        if (amIMentioned) {
          playMentionSound();
          ElMessage.warning(`${tempMsg.nickname} 在消息中提到了你！`);
        } else {
          playMessageSound();
        }

        nextTick(() => scrollToBottom());
      })
      // 订阅临时模式状态变化
      .on('broadcast', { event: 'ephemeral-mode-change' }, (payload: any) => {
        const data = payload.payload;
        // 忽略自己发送的状态变化
        if (data.sender_id === currentUserId.value) return;

        // 同步临时模式状态（标记为收到广播，避免再次广播）
        isUpdatingEphemeralMode.value = true;
        ephemeralMode.value = data.enabled;

        // 可选：显示提示
        // ElMessage.info(`${data.sender_nickname} 将临时模式${data.enabled ? '开启' : '关闭'}`);
      })
      // 订阅公告变化
      .on('broadcast', { event: 'announcement-change' }, (payload: any) => {
        const data = payload.payload;
        // 忽略自己发送的变化
        if (data.sender_id === currentUserId.value) return;

        // 同步公告
        roomAnnouncement.value = data.announcement;

        // 显示提示
        ElMessage.info(`${data.sender_nickname} 更新了房间公告`);
      })
      // 订阅房间名称变化
      .on('broadcast', { event: 'room-name-change' }, (payload: any) => {
        const data = payload.payload;
        // 忽略自己发送的变化
        if (data.sender_id === currentUserId.value) return;

        // 同步房间名称
        roomName.value = data.room_name;

        // 显示提示
        ElMessage.info(`${data.sender_nickname} 修改了房间名称`);
      })
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') {
          // 追踪当前用户
          presenceChannel.track({
            user_id: currentUserId.value,
            nickname: nickname.value,
            online_at: new Date().toISOString(),
            typing: false,
          });
          updateOnlineUsers();
        } else if (status === 'CHANNEL_ERROR') {
          handleDisconnect();
        }
      });

    // 心跳更新在线状态（改为20秒）
    heartbeatInterval = setInterval(() => {
      if (presenceChannel) {
        presenceChannel.track({
          user_id: currentUserId.value,
          nickname: nickname.value,
          online_at: new Date().toISOString(),
          typing: false,
        });
      }
    }, 20000);

    isJoined.value = true;
    isConnecting.value = false;
    showQrcode.value = false;

    // 更新 URL 添加房间号参数，刷新后可恢复状态
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set('room', normalizedRoomId);
    window.history.replaceState({}, '', newUrl.toString());

    // 等待 DOM 更新后滚动到底部
    nextTick(() => {
      scrollToBottom();
    });

    ElMessage.success("成功加入聊天室");
  } catch (error: any) {
    console.error("加入房间失败:", error);
    ElMessage.error("加入房间失败: " + (error.message || "未知错误"));
    isConnecting.value = false;
  }
};

// 更新在线用户列表
const updateOnlineUsers = () => {
  if (!presenceChannel) return;

  const state = presenceChannel.presenceState();
  const users: string[] = [];

  if (state) {
    Object.keys(state).forEach((key: string) => {
      const presences = state[key] as any[];
      presences.forEach((presence: any) => {
        if (presence.nickname && !users.includes(presence.nickname)) {
          users.push(presence.nickname);
        }
      });
    });
  }

  onlineUsers.value = users;
};

// 更新正在输入的用户列表
const updateTypingUsers = () => {
  if (!presenceChannel) return;

  const state = presenceChannel.presenceState();
  const typing: string[] = [];

  if (state) {
    Object.keys(state).forEach((key: string) => {
      const presences = state[key] as any[];
      presences.forEach((presence: any) => {
        // 排除自己
        if (presence.typing && presence.user_id !== currentUserId.value) {
          if (presence.nickname && !typing.includes(presence.nickname)) {
            typing.push(presence.nickname);
          }
        }
      });
    });
  }

  typingUsers.value = typing;
};

// 图片压缩
const compressImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
          const ratio = Math.min(MAX_IMAGE_DIMENSION / width, MAX_IMAGE_DIMENSION / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
        let quality = JPEG_QUALITY;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > MAX_IMAGE_BASE64_SIZE && quality > 0.1) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > MAX_IMAGE_BASE64_SIZE) {
          reject(new Error('图片过大，无法发送'));
          return;
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('图片加载失败'));
      img.src = e.target!.result as string;
    };
    reader.onerror = () => reject(new Error('图片读取失败'));
    reader.readAsDataURL(file);
  });
};

const processImageFile = async (file: File) => {
  if (!file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件');
    return;
  }
  if (pendingImages.value.length >= MAX_PENDING_IMAGES) {
    ElMessage.warning(`最多发送 ${MAX_PENDING_IMAGES} 张图片`);
    return;
  }
  isCompressing.value = true;
  try {
    const base64 = await compressImage(file);
    pendingImages.value.push(base64);
  } catch (err: any) {
    ElMessage.error(err.message || '图片处理失败');
  } finally {
    isCompressing.value = false;
  }
};

const removePendingImage = (index: number) => {
  pendingImages.value.splice(index, 1);
};

const handleImageFileSelect = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const files = target.files;
  if (!files) return;
  for (const file of Array.from(files)) {
    if (pendingImages.value.length >= MAX_PENDING_IMAGES) break;
    processImageFile(file);
  }
  target.value = '';
};

const handlePaste = (e: ClipboardEvent) => {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of Array.from(items)) {
    if (item.type.startsWith('image/')) {
      e.preventDefault();
      const file = item.getAsFile();
      if (file) processImageFile(file);
      return;
    }
  }
};

const handleDragOver = (e: DragEvent) => {
  if (e.dataTransfer?.types.includes('Files')) {
    isDragOver.value = true;
  }
};

const handleDragLeave = () => {
  isDragOver.value = false;
};

const handleDrop = (e: DragEvent) => {
  isDragOver.value = false;
  const files = e.dataTransfer?.files;
  if (!files) return;
  for (const file of Array.from(files)) {
    if (file.type.startsWith('image/') && pendingImages.value.length < MAX_PENDING_IMAGES) {
      processImageFile(file);
    }
  }
};

const openLightbox = (images: string[], index: number) => {
  lightboxImages.value = images;
  lightboxCurrentIndex.value = index;
  lightboxVisible.value = true;
};

// 发送消息
const sendMessage = async () => {
  const hasImages = pendingImages.value.length > 0;
  const hasText = inputMessage.value.trim().length > 0;

  if (!hasText && !hasImages) return;
  if (isSending.value) return;

  // 频率限制
  const now = Date.now();
  if (now - lastSendTime.value < SEND_COOLDOWN) {
    ElMessage.warning("发送太频繁，请稍后再试");
    return;
  }

  const content = inputMessage.value.trim();
  const images = [...pendingImages.value];

  // 保存到输入历史
  if (content) {
    inputHistory.value.push(content);
    if (inputHistory.value.length > 50) {
      inputHistory.value = inputHistory.value.slice(-50);
    }
  }
  historyIndex.value = -1;

  isSending.value = true;
  lastSendTime.value = now;

  const replyTo = replyingTo.value ? {
    id: replyingTo.value.id,
    nickname: replyingTo.value.nickname,
    content: replyingTo.value.content,
  } : undefined;

  try {
    if (hasImages) {
      // 含图片的消息始终通过广播发送（图片不持久化）
      if (!presenceChannel) {
        ElMessage.error("请先加入房间");
        isSending.value = false;
        return;
      }

      // 校验广播 payload 大小
      const totalImageSize = images.reduce((sum, img) => sum + img.length, 0);
      const textPayload = JSON.stringify({ content, replyTo }).length;
      if (totalImageSize + textPayload > 900 * 1024) {
        ElMessage.warning('图片总大小过大，请减少图片数量');
        isSending.value = false;
        return;
      }

      const tempMessage = {
        id: `temp-${Date.now()}-${Math.random()}`,
        nickname: nickname.value,
        content: content || '',
        timestamp: Date.now(),
        isSelf: true,
        revoked: false,
        replyTo: replyTo,
        images: images,
      };

      messages.value.push(tempMessage);
      nextTick(() => scrollToBottom());

      presenceChannel.send({
        type: 'broadcast',
        event: 'ephemeral-message',
        payload: {
          ...tempMessage,
          room_id: roomId.value,
        },
      });

      inputMessage.value = "";
      pendingImages.value = [];
      cancelReply();
    } else if (ephemeralMode.value) {
      // 临时模式（纯文字）：通过 presenceChannel 广播消息，不存储
      if (!presenceChannel) {
        ElMessage.error("请先加入房间");
        isSending.value = false;
        return;
      }

      const tempMessage = {
        id: `temp-${Date.now()}-${Math.random()}`,
        nickname: nickname.value,
        content: content,
        timestamp: Date.now(),
        isSelf: true,
        revoked: false,
        replyTo: replyTo,
      };

      messages.value.push(tempMessage);
      nextTick(() => scrollToBottom());

      presenceChannel.send({
        type: 'broadcast',
        event: 'ephemeral-message',
        payload: {
          ...tempMessage,
          room_id: roomId.value,
        },
      });

      inputMessage.value = "";
      cancelReply();
    } else {
      // 正常模式（纯文字）：存储到数据库
      await chatDb.sendMessage(roomId.value, nickname.value, content, replyTo);
      inputMessage.value = "";
      cancelReply();
    }
  } catch (error: any) {
    console.error("发送消息失败:", error);
    ElMessage.error("发送失败，请重试");
    // 恢复图片
    if (pendingImages.value.length === 0 && images.length > 0) {
      pendingImages.value = images;
    }
  } finally {
    isSending.value = false;

    // 发送消息后立即清除正在输入状态
    if (presenceChannel) {
      presenceChannel.track({
        user_id: currentUserId.value,
        nickname: nickname.value,
        online_at: new Date().toISOString(),
        typing: false,
      });
    }

    // 清除输入定时器
    if (typingTimeout.value) {
      clearTimeout(typingTimeout.value);
      typingTimeout.value = null;
    }
    isTyping.value = false;
  }
};

// 离开房间
const leaveRoom = () => {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }

  if (typingTimeout.value) {
    clearTimeout(typingTimeout.value);
    typingTimeout.value = null;
  }

  // 取消订阅
  if (messageChannel) {
    supabase.removeChannel(messageChannel);
    messageChannel = null;
  }

  if (presenceChannel) {
    supabase.removeChannel(presenceChannel);
    presenceChannel = null;
  }

  messages.value = [];
  onlineUsers.value = [];
  typingUsers.value = [];
  pendingImages.value = [];
  isJoined.value = false;
  hasNewMessages.value = false;
  replyingTo.value = null;
  searchResults.value = [];
  currentOffset.value = 0;
  hasMoreMessages.value = false;
  inputHistory.value = [];
  historyIndex.value = -1;

  // 清空房间信息
  roomName.value = '';
  roomAnnouncement.value = '';
  ephemeralMode.value = false;

  // 生成新的房间号和昵称
  generateRoomId();
  generateNickname();

  // 清除 URL 参数
  if (route.query.room) {
    window.history.pushState({}, '', '/temp-chat');
  }
};

// 滚动到底部
const scrollToBottom = () => {
  if (messagesContainer.value) {
    messagesContainer.value.scrollTo({
      top: messagesContainer.value.scrollHeight,
      behavior: 'smooth'
    });
  }
};

// 检查是否在底部
const isAtBottom = () => {
  if (!messagesContainer.value) return true;
  const container = messagesContainer.value;
  const threshold = 100; // 允许100px的误差
  return container.scrollHeight - container.scrollTop - container.clientHeight < threshold;
};

// 滚动到底部并清除新消息提示
const scrollToBottomAndClear = () => {
  hasNewMessages.value = false;
  scrollToBottom();
};

// 检查滚动位置
const handleScroll = () => {
  if (isAtBottom()) {
    hasNewMessages.value = false;
  }

  // 检测滚动到顶部，加载更多消息
  handleScrollTop();
};

// 复制房间号
const copyRoomId = async () => {
  try {
    await navigator.clipboard.writeText(roomId.value);
    ElMessage.success("房间号已复制");
  } catch {
    ElMessage.error("复制失败");
  }
};

// 复制房间链接
const copyRoomLink = async () => {
  try {
    await navigator.clipboard.writeText(getRoomLink.value);
    ElMessage.success("链接已复制，分享给好友即可加入");
  } catch {
    ElMessage.error("复制失败");
  }
};

// 复制消息
const copyMessage = async (content: string) => {
  try {
    await navigator.clipboard.writeText(content);
    ElMessage.success("消息已复制");
  } catch {
    ElMessage.error("复制失败");
  }
};

// 显示二维码
const toggleQrcode = () => {
  showQrcode.value = !showQrcode.value;
};

// 刷新页面
const refreshPage = () => {
  window.location.reload();
};

// 切换消息音效
const toggleMessageSound = () => {
  messageSoundEnabled.value = !messageSoundEnabled.value;
  localStorage.setItem('tempchat-sound-enabled', JSON.stringify(messageSoundEnabled.value));
};

// 全局键盘事件处理
const handleGlobalKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    if (showQrcode.value) {
      showQrcode.value = false;
    }
    if (showEmojiPicker.value) {
      showEmojiPicker.value = false;
    }
    if (showNicknameDialog.value) {
      showNicknameDialog.value = false;
    }
  }
};

// 点击外部区域关闭表情面板
const handleClickOutside = (e: MouseEvent) => {
  if (showEmojiPicker.value && emojiPickerRef.value) {
    const target = e.target as Node;
    if (!emojiPickerRef.value.contains(target)) {
      showEmojiPicker.value = false;
    }
  }

  // 关闭提及列表
  if (showMentionList.value) {
    const target = e.target as Node;
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
    if (mentionListRef.value && !mentionListRef.value.contains(target) && target !== textarea) {
      showMentionList.value = false;
    }
  }
};

// ============ 新增功能函数 ============

// 消息撤回功能
const revokeMessage = async (messageId: string) => {
  const msg = messages.value.find(m => m.id === messageId);
  if (!msg) return;

  // 检查是否是自己发送的
  if (!msg.isSelf) {
    ElMessage.warning("只能撤回自己的消息");
    return;
  }

  // 检查时间限制
  const now = Date.now();
  if (now - msg.timestamp > REVOKE_TIME_LIMIT) {
    ElMessage.warning("消息发送超过2分钟，无法撤回");
    return;
  }

  showRevokeDialog.value = true;
  revokingMessageId.value = messageId;
};

const confirmRevoke = async () => {
  if (!revokingMessageId.value) return;

  try {
    await chatDb.revokeMessage(roomId.value, revokingMessageId.value);

    // 更新本地消息状态
    const msg = messages.value.find(m => m.id === revokingMessageId.value);
    if (msg) {
      msg.revoked = true;
      msg.content = '消息已撤回';
    }

    ElMessage.success("消息已撤回");
  } catch (error: any) {
    console.error("撤回消息失败:", error);
    ElMessage.error("撤回失败，请重试");
  } finally {
    showRevokeDialog.value = false;
    revokingMessageId.value = '';
  }
};

// 正在输入功能
const sendTypingIndicator = () => {
  if (!presenceChannel || isJoined.value === false) return;

  const now = Date.now();
  if (now - lastTypingTime.value > 3000) { // 3秒内只发送一次
    presenceChannel.track({
      user_id: currentUserId.value,
      nickname: nickname.value,
      online_at: new Date().toISOString(),
      typing: true,
    });
    lastTypingTime.value = now;
  }

  // 清除之前的定时器
  if (typingTimeout.value) {
    clearTimeout(typingTimeout.value);
  }

  // 5秒后停止"正在输入"状态
  typingTimeout.value = setTimeout(() => {
    isTyping.value = false;
  }, 5000);

  isTyping.value = true;
};

// 监听用户输入，发送正在输入状态
const handleInput = () => {
  const value = inputMessage.value;

  // 检测 @输入
  const cursorPosition = value.length;
  // 查找光标前最近的 @ 符号
  let lastAtIndex = -1;
  for (let i = cursorPosition - 1; i >= 0; i--) {
    if (value[i] === '@') {
      // 检查 @ 前面是否是空格或开头，确保是一个新的 @
      if (i === 0 || /\s/.test(value[i - 1])) {
        lastAtIndex = i;
        break;
      }
    } else if (!/\s/.test(value[i])) {
      // 如果 @ 后面没有空格就遇到非空格字符，继续查找更早的 @
      continue;
    } else {
      // 遇到空格，停止查找
      break;
    }
  }

  if (lastAtIndex !== -1) {
    // 获取 @ 后面的输入内容作为过滤条件
    const filterText = value.slice(lastAtIndex + 1, cursorPosition);
    // 如果过滤条件改变了，重置选中索引
    if (filterText !== mentionFilter.value) {
      selectedMentionIndex.value = 0;
    }
    mentionFilter.value = filterText;
    mentionStartIndex.value = lastAtIndex;
    showMentionList.value = true;
  } else {
    showMentionList.value = false;
    mentionFilter.value = '';
    mentionStartIndex.value = -1;
    selectedMentionIndex.value = 0;
  }

  if (value.trim()) {
    sendTypingIndicator();
  }
};

// 过滤可提及的用户
const filteredMentionUsers = computed(() => {
  if (!mentionFilter.value) {
    return onlineUsers.value.filter(u => u !== nickname.value);
  }
  const filter = mentionFilter.value.toLowerCase();
  return onlineUsers.value.filter(u =>
    u !== nickname.value && u.toLowerCase().includes(filter)
  );
});

// 选择提及用户
const selectMentionUser = (user: string) => {
  const beforeMention = inputMessage.value.slice(0, mentionStartIndex.value);
  const afterMention = inputMessage.value.slice(mentionStartIndex.value + 1 + mentionFilter.value.length);
  inputMessage.value = beforeMention + '@' + user + ' ' + afterMention;
  showMentionList.value = false;
  mentionFilter.value = '';
  mentionStartIndex.value = -1;

  // 记录被提及的用户（去重）
  if (!mentionedUsers.value.includes(user)) {
    mentionedUsers.value.push(user);
  }

  // 聚焦回输入框
  nextTick(() => {
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
    if (textarea) {
      textarea.focus();
    }
  });
};

// 消息搜索功能
const searchMessages = () => {
  const keyword = searchKeyword.value.trim().toLowerCase();
  if (!keyword) {
    searchResults.value = [];
    return;
  }

  searchResults.value = messages.value.filter(msg => {
    const matchesContent = !msg.revoked && msg.content.toLowerCase().includes(keyword);
    const matchesNickname = msg.nickname.toLowerCase().includes(keyword);
    const matchesReplyTo = msg.replyTo && (
      msg.replyTo.nickname.toLowerCase().includes(keyword) ||
      msg.replyTo.content.toLowerCase().includes(keyword)
    );
    return matchesContent || matchesNickname || matchesReplyTo;
  });

  currentSearchIndex.value = 0;

  if (searchResults.value.length > 0) {
    scrollToMessage(searchResults.value[0].id);
    ElMessage.success(`找到 ${searchResults.value.length} 条匹配消息`);
  } else {
    ElMessage.info("未找到匹配消息");
  }
};

const scrollToMessage = (messageId: string) => {
  const element = document.getElementById(`msg-${messageId}`);
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // 高亮显示
    element.classList.add('highlight-message');
    setTimeout(() => {
      element.classList.remove('highlight-message');
    }, 2000);
  }
};

const navigateSearchResult = (direction: 'prev' | 'next') => {
  if (searchResults.value.length === 0) return;

  if (direction === 'next') {
    currentSearchIndex.value = (currentSearchIndex.value + 1) % searchResults.value.length;
  } else {
    currentSearchIndex.value = (currentSearchIndex.value - 1 + searchResults.value.length) % searchResults.value.length;
  }

  scrollToMessage(searchResults.value[currentSearchIndex.value].id);
};

// 消息分页加载
const loadMoreMessages = async () => {
  if (isLoadingMore.value || !hasMoreMessages.value) return;

  isLoadingMore.value = true;
  try {
    const moreMessages = await chatDb.getMessages(
      roomId.value,
      PAGE_SIZE,
      currentOffset.value
    );

    if (moreMessages && moreMessages.length > 0) {
      const formatted = moreMessages.map((msg: any) => ({
        id: msg.id,
        nickname: msg.nickname,
        content: msg.content,
        timestamp: new Date(msg.created_at).getTime(),
        isSelf: isMyMessage(msg.nickname),
        revoked: msg.revoked || false,
        replyTo: msg.reply_to ? {
          id: msg.reply_to.id,
          nickname: msg.reply_to.nickname,
          content: msg.reply_to.content,
        } : undefined,
      }));

      // 插入到开头
      messages.value.unshift(...formatted);
      currentOffset.value += moreMessages.length;

      // 检查是否还有更多消息
      hasMoreMessages.value = moreMessages.length === PAGE_SIZE;

      // 保持滚动位置
      nextTick(() => {
        if (messagesContainer.value) {
          const oldHeight = messagesContainer.value.scrollHeight;
          requestAnimationFrame(() => {
            if (messagesContainer.value) {
              const newHeight = messagesContainer.value.scrollHeight;
              messagesContainer.value.scrollTop += newHeight - oldHeight;
            }
          });
        }
      });
    } else {
      hasMoreMessages.value = false;
    }
  } catch (error) {
    console.error("加载更多消息失败:", error);
  } finally {
    isLoadingMore.value = false;
  }
};

// 检测滚动到顶部
const handleScrollTop = () => {
  if (!messagesContainer.value) return;

  const container = messagesContainer.value;
  if (container.scrollTop < 50 && hasMoreMessages.value && !isLoadingMore.value) {
    loadMoreMessages();
  }
};

// 消息音效
const initAudioContext = () => {
  try {
    audioContext.value = new (window.AudioContext || (window as any).webkitAudioContext)();
  } catch (e) {
    console.warn("AudioContext not supported");
  }
};

const playMessageSound = () => {
  if (!messageSoundEnabled.value || !audioContext.value) return;

  try {
    const oscillator = audioContext.value.createOscillator();
    const gainNode = audioContext.value.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.value.destination);

    oscillator.frequency.value = 800;
    oscillator.type = 'sine';

    gainNode.gain.setValueAtTime(0.1, audioContext.value.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.value.currentTime + 0.1);

    oscillator.start(audioContext.value.currentTime);
    oscillator.stop(audioContext.value.currentTime + 0.1);
  } catch (e) {
    console.warn("播放提示音失败:", e);
  }
};

// 被@时的特殊提示音
const playMentionSound = () => {
  if (!messageSoundEnabled.value || !audioContext.value) return;

  try {
    const oscillator = audioContext.value.createOscillator();
    const gainNode = audioContext.value.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.value.destination);

    // 双音调提示音
    oscillator.frequency.setValueAtTime(1000, audioContext.value.currentTime);
    oscillator.frequency.setValueAtTime(1200, audioContext.value.currentTime + 0.1);
    oscillator.type = 'sine';

    gainNode.gain.setValueAtTime(0.15, audioContext.value.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.value.currentTime + 0.2);

    oscillator.start(audioContext.value.currentTime);
    oscillator.stop(audioContext.value.currentTime + 0.2);
  } catch (e) {
    console.warn("播放提示音失败:", e);
  }
};

// 改进的时间格式化
const formatTime = (timestamp: number) => {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - timestamp;

  // 1分钟内
  if (diff < 60000) {
    return '刚刚';
  }

  // 1小时内
  if (diff < 3600000) {
    return `${Math.floor(diff / 60000)}分钟前`;
  }

  const isToday = date.toDateString() === now.toDateString();

  if (isToday) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  } else {
    const isYesterday = new Date(now.getTime() - 86400000).toDateString() === date.toDateString();
    if (isYesterday) {
      return `昨天 ${date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
    }
    return date.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
};

// 改进的URL解析和@提及解析
const parseMessageContent = (content: string) => {
  const parts: Array<{ text: string; isLink: boolean; url?: string; isMention?: boolean }> = [];

  // 先处理 @提及（只匹配在线用户昵称）
  const mentionRegex = /@([^\s@]+)/g;
  let lastIndex = 0;
  let match;

  while ((match = mentionRegex.exec(content)) !== null) {
    const username = match[1];

    // 添加匹配前的文本（可能包含URL）
    const beforeText = content.slice(lastIndex, match.index);
    if (beforeText) {
      // 解析这段文本中的URL
      const urlRegex = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/g;
      let urlLastIndex = 0;
      let urlMatch;
      while ((urlMatch = urlRegex.exec(beforeText)) !== null) {
        if (urlMatch.index > urlLastIndex) {
          parts.push({ text: beforeText.slice(urlLastIndex, urlMatch.index), isLink: false });
        }
        parts.push({ text: urlMatch[1], isLink: true, url: urlMatch[1] });
        urlLastIndex = urlRegex.lastIndex;
      }
      if (urlLastIndex < beforeText.length) {
        parts.push({ text: beforeText.slice(urlLastIndex), isLink: false });
      }
    }

    // 只有当@后面是在线用户昵称时，才标记为提及
    const isRealUser = onlineUsers.value.includes(username);
    parts.push({ text: match[0], isLink: false, isMention: isRealUser });
    lastIndex = mentionRegex.lastIndex;
  }

  // 添加剩余文本（可能包含URL）
  const remainingText = content.slice(lastIndex);
  if (remainingText) {
    const urlRegex = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/g;
    let urlLastIndex = 0;
    let urlMatch;
    while ((urlMatch = urlRegex.exec(remainingText)) !== null) {
      if (urlMatch.index > urlLastIndex) {
        parts.push({ text: remainingText.slice(urlLastIndex, urlMatch.index), isLink: false });
      }
      parts.push({ text: urlMatch[1], isLink: true, url: urlMatch[1] });
      urlLastIndex = urlRegex.lastIndex;
    }
    if (urlLastIndex < remainingText.length) {
      parts.push({ text: remainingText.slice(urlLastIndex), isLink: false });
    }
  }

  return parts;
};

// 消息引用功能
const replyToMessage = (msg: any) => {
  replyingTo.value = {
    id: msg.id,
    nickname: msg.nickname,
    content: msg.revoked ? '消息已撤回' : msg.content,
  };

  // 聚焦到输入框
  nextTick(() => {
    const textarea = document.querySelector('textarea');
    if (textarea) {
      textarea.focus();
    }
  });
};

const cancelReply = () => {
  replyingTo.value = null;
};

// 快捷键支持
const handleKeydown = (e: Event | KeyboardEvent) => {
  if (e instanceof KeyboardEvent) {
    // @提及列表导航
    if (showMentionList.value && filteredMentionUsers.value.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selectedMentionIndex.value = Math.min(selectedMentionIndex.value + 1, filteredMentionUsers.value.length - 1);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        selectedMentionIndex.value = Math.max(selectedMentionIndex.value - 1, 0);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        selectMentionUser(filteredMentionUsers.value[selectedMentionIndex.value]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        showMentionList.value = false;
        return;
      }
    }

    // Ctrl/Cmd + Enter 发送消息
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      sendMessage();
      return;
    }

    // 普通回车发送（Shift+Enter 换行）
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
      return;
    }

    // 上箭头浏览历史
    if (e.key === 'ArrowUp' && !inputMessage.value) {
      e.preventDefault();
      if (historyIndex.value < inputHistory.value.length - 1) {
        historyIndex.value++;
        inputMessage.value = inputHistory.value[inputHistory.value.length - 1 - historyIndex.value];
      }
      return;
    }

    // 下箭头浏览历史
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex.value > 0) {
        historyIndex.value--;
        inputMessage.value = inputHistory.value[inputHistory.value.length - 1 - historyIndex.value];
      } else if (historyIndex.value === 0) {
        historyIndex.value = -1;
        inputMessage.value = '';
      }
      return;
    }

    // Escape 取消回复
    if (e.key === 'Escape' && replyingTo.value) {
      cancelReply();
    }

    // Ctrl+F 或 Cmd+F 打开搜索
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
      e.preventDefault();
      showSearchDialog.value = true;
      nextTick(() => {
        const input = document.querySelector('.search-input input') as HTMLInputElement;
        if (input) input.focus();
      });
    }
  }
};

// 网络重连
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

const handleDisconnect = () => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
    isReconnecting.value = true;
    reconnectAttempts++;

    const delay = Math.pow(2, reconnectAttempts) * 1000; // 指数退避

    ElMessage.info(`连接断开，${delay / 1000}秒后重连... (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);

    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      joinRoom().then(() => {
        reconnectAttempts = 0;
        isReconnecting.value = false;
      }).catch(() => {
        handleDisconnect();
      });
    }, delay);
  } else {
    ElMessage.error("连接失败，请刷新页面重试");
    isReconnecting.value = false;
  }
};

// 消息导出
const exportMessages = () => {
  if (messages.value.length === 0) {
    ElMessage.warning("没有可导出的消息");
    return;
  }

  let content = `聊天室: ${roomId.value}\n`;
  content += `导出时间: ${new Date().toLocaleString()}\n`;
  content += `消息数量: ${messages.value.length}\n`;
  content += `${'='.repeat(50)}\n\n`;

  messages.value.forEach(msg => {
    const time = formatTime(msg.timestamp);
    const prefix = msg.isSelf ? '【我】' : `【${msg.nickname}】`;
    const msgContent = msg.revoked ? '消息已撤回' : msg.content;

    // 如果是回复消息
    if (msg.replyTo) {
      content += `[${time}] ${prefix} 回复 @${msg.replyTo.nickname}:\n`;
      content += `  > ${msg.replyTo.content.substring(0, 50)}${msg.replyTo.content.length > 50 ? '...' : ''}\n`;
      content += `  ${msgContent}\n\n`;
    } else {
      content += `[${time}] ${prefix}: ${msgContent}\n\n`;
    }
  });

  // 创建下载
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `chat-${roomId.value}-${new Date().getTime()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  ElMessage.success("聊天记录已导出");
};

// 打开昵称修改对话框
const openNicknameDialog = () => {
  editingNickname.value = nickname.value;
  showNicknameDialog.value = true;
};

// 更改昵称
const changeNickname = async () => {
  const newNickname = editingNickname.value.trim();
  if (!newNickname) {
    ElMessage.warning("昵称不能为空");
    return;
  }
  if (newNickname === nickname.value) {
    showNicknameDialog.value = false;
    return;
  }

  nicknameLoading.value = true;
  const oldNickname = nickname.value;
  nickname.value = newNickname;
  showNicknameDialog.value = false;

  // 保存新昵称
  saveNickname(newNickname);

  // 更新 presence 中的昵称
  if (presenceChannel) {
    presenceChannel.track({
      user_id: currentUserId.value,
      nickname: newNickname,
      online_at: new Date().toISOString(),
    });
  }

  // 发送系统消息通知所有人
  try {
    await chatDb.sendMessage(roomId.value, '系统', `${oldNickname} 更改昵称为 ${newNickname}`);
  } catch (e) {
    // 忽略错误
  }

  nicknameLoading.value = false;
  ElMessage.success("昵称已更改");
};

// 打开公告编辑对话框
const openAnnouncementDialog = () => {
  editingAnnouncement.value = roomAnnouncement.value;
  showAnnouncementDialog.value = true;
};

// 更新房间公告
const updateAnnouncement = async () => {
  announcementLoading.value = true;
  try {
    await chatDb.updateAnnouncement(roomId.value, editingAnnouncement.value);
    roomAnnouncement.value = editingAnnouncement.value;
    showAnnouncementDialog.value = false;

    // 广播公告变化给房间内其他人
    if (presenceChannel) {
      presenceChannel.send({
        type: 'broadcast',
        event: 'announcement-change',
        payload: {
          announcement: editingAnnouncement.value,
          sender_id: currentUserId.value,
          sender_nickname: nickname.value,
        },
      });
    }

    // 发送系统消息通知所有人
    if (editingAnnouncement.value) {
      await chatDb.sendMessage(roomId.value, '系统', `${nickname.value} 更新了房间公告`);
    }

    ElMessage.success("公告已更新");
  } catch (error: any) {
    console.error("更新公告失败:", error);
    ElMessage.error("更新失败: " + (error.message || "请重试"));
  } finally {
    announcementLoading.value = false;
  }
};

// 打开房间名称编辑对话框
const openRoomNameDialog = () => {
  editingRoomName.value = roomName.value;
  showRoomNameDialog.value = true;
};

// 更新房间名称
const updateRoomName = async () => {
  const newName = editingRoomName.value.trim();
  if (!newName) {
    ElMessage.warning("房间名称不能为空");
    return;
  }

  roomNameLoading.value = true;
  try {
    await chatDb.updateRoomName(roomId.value, newName);
    const oldName = roomName.value;
    roomName.value = newName;
    showRoomNameDialog.value = false;

    // 广播房间名称变化给房间内其他人
    if (presenceChannel) {
      presenceChannel.send({
        type: 'broadcast',
        event: 'room-name-change',
        payload: {
          room_name: newName,
          sender_id: currentUserId.value,
          sender_nickname: nickname.value,
        },
      });
    }

    // 发送系统消息通知所有人
    await chatDb.sendMessage(roomId.value, '系统', `${oldName} 更名为 ${newName}`);

    ElMessage.success("房间名称已更新");
  } catch (error: any) {
    console.error("更新房间名称失败:", error);
    ElMessage.error("更新失败: " + (error.message || "请重试"));
  } finally {
    roomNameLoading.value = false;
  }
};

// 选择表情
const selectEmoji = (emoji: string) => {
  inputMessage.value += emoji;

  // 添加到最近使用
  const index = recentEmojis.value.indexOf(emoji);
  if (index > -1) {
    recentEmojis.value.splice(index, 1);
  }
  recentEmojis.value.unshift(emoji);

  // 只保留最近16个
  if (recentEmojis.value.length > 16) {
    recentEmojis.value = recentEmojis.value.slice(0, 16);
  }

  // 保存到本地存储
  localStorage.setItem('tempchat-recent-emojis', JSON.stringify(recentEmojis.value));

  // 关闭表情面板
  showEmojiPicker.value = false;
};

// 组件挂载
onMounted(() => {
  // 加载历史昵称（用于识别自己过去发送的消息），但不自动恢复当前昵称
  loadSavedNicknames();

  // 每次进入都重新生成一个随机昵称
  generateNickname();

  // 加载最近使用的表情
  const saved = localStorage.getItem('tempchat-recent-emojis');
  if (saved) {
    try {
      recentEmojis.value = JSON.parse(saved);
    } catch {
      recentEmojis.value = [];
    }
  }

  // 加载音效设置
  const soundEnabled = localStorage.getItem('tempchat-sound-enabled');
  if (soundEnabled !== null) {
    messageSoundEnabled.value = JSON.parse(soundEnabled);
  }

  // 监听临时模式变化并保存到数据库/广播
  watch(ephemeralMode, async (newValue) => {
    // 如果是收到广播后的更新，不再次保存和广播
    if (isUpdatingEphemeralMode.value) {
      isUpdatingEphemeralMode.value = false;
      return;
    }

    // 保存到数据库
    if (roomId.value && isJoined.value) {
      try {
        await chatDb.setEphemeralMode(roomId.value, newValue);
      } catch (e) {
        console.error('保存临时模式失败:', e);
      }
    }

    // 广播给房间内其他人
    if (presenceChannel && isJoined.value) {
      presenceChannel.send({
        type: 'broadcast',
        event: 'ephemeral-mode-change',
        payload: {
          enabled: newValue,
          sender_id: currentUserId.value,
          sender_nickname: nickname.value,
        },
      });
    }
  });

  // 初始化音频上下文（用户交互后）
  document.addEventListener('click', initAudio);

  // 添加全局事件监听
  window.addEventListener('keydown', handleGlobalKeydown);
  window.addEventListener('click', handleClickOutside);

  // 检查 URL 中是否有房间号
  const hasRoomParam = loadRoomFromUrl();

  // 如果有房间号参数，自动加入聊天室
  if (hasRoomParam && roomId.value) {
    nextTick(() => {
      joinRoom();
    });
  } else {
    // 没有房间号才生成随机房间号
    generateRoomId();
  }
});

const initAudio = () => {
  initAudioContext();
  document.removeEventListener('click', initAudio);
};

// 组件卸载
onUnmounted(() => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  leaveRoom();
  document.removeEventListener('click', initAudio);
  window.removeEventListener('keydown', handleGlobalKeydown);
  window.removeEventListener('click', handleClickOutside);

  // 关闭音频上下文
  if (audioContext.value) {
    audioContext.value.close();
  }
});

</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title"></DetailHeader>

    <div class="bg-white rounded-lg shadow-sm p-4 md:p-6">
      <!-- Supabase 未配置时显示配置提示 -->
      <div v-if="!isSupabaseConfigured" class="max-w-2xl mx-auto">
        <div class="text-center mb-6">
          <div class="text-6xl mb-4">⚙️</div>
          <h2 class="text-h3 font-semibold text-gray-800 mb-2">需要配置 Supabase</h2>
          <p class="text-gray-500 text-body-sm">临时聊天室功能需要先配置 Supabase 服务</p>
        </div>

        <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
          <h3 class="font-semibold text-blue-800 mb-3">📋 配置步骤：</h3>
          <ol class="space-y-2 text-body-sm text-blue-700">
            <li v-for="(step, index) in configSteps" :key="index" class="flex gap-2">
              <span class="font-shrink-0 w-5 h-5 bg-blue-200 text-blue-800 rounded-full flex items-center justify-center text-caption font-bold">{{ index + 1 }}</span>
              <span>{{ step }}</span>
            </li>
          </ol>
        </div>

        <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <h3 class="font-semibold text-gray-800 mb-2">📝 环境变量配置</h3>
          <p class="text-body-sm text-gray-600 mb-2">Supabase 凭据已收敛到服务端：在 Cloudflare Pages 环境变量（本地开发为 <code class="bg-gray-200 px-1 rounded">.dev.vars</code>）中配置：</p>
          <pre class="bg-gray-800 text-green-400 p-3 rounded text-caption overflow-x-auto"><code>SUPABASE_URL=（Supabase 项目地址）
SUPABASE_SERVICE_KEY=（service_role 密钥）</code></pre>
          <p class="text-body-sm text-gray-500 mt-3">⚠️ 前端经同源 /sb 代理访问（functions/sb/[[path]].js），无需任何前端配置</p>
        </div>

        <div class="mt-4 text-center">
          <el-button @click="refreshPage" type="primary">
            配置完成，刷新页面
          </el-button>
        </div>
      </div>

      <!-- 未加入房间时显示加入界面 -->
      <div v-else-if="!isJoined" class="max-w-md mx-auto">
        <div class="text-center mb-6">
          <div class="text-6xl mb-4">💬</div>
          <h2 class="text-h3 font-semibold text-gray-800 mb-2">临时聊天室</h2>
          <p class="text-gray-500 text-body-sm">无需注册，扫码或分享链接即可开始聊天</p>
        </div>

        <div class="space-y-4">
          <!-- 房间号输入 -->
          <div>
            <label class="block text-body-sm font-medium text-gray-700 mb-1">房间号</label>
            <div class="flex gap-2">
              <el-input
                v-model="roomId"
                placeholder="输入房间号加入，或使用随机房间号"
                maxlength="10"
                class="flex-1"
                @keyup.enter="joinRoom"
              />
              <el-button @click="generateRoomId">随机</el-button>
            </div>
          </div>

          <!-- 房间名称输入 -->
          <div>
            <label class="block text-body-sm font-medium text-gray-700 mb-1">房间名称（可选）</label>
            <el-input
              v-model="roomName"
              placeholder="为新房间设置名称，加入已有房间无需填写"
              maxlength="30"
              @keyup.enter="joinRoom"
            />
          </div>

          <!-- 昵称输入 -->
          <div>
            <label class="block text-body-sm font-medium text-gray-700 mb-1">昵称</label>
            <div class="flex gap-2">
              <el-input
                v-model="nickname"
                placeholder="输入你的昵称"
                maxlength="20"
                class="flex-1"
                @keyup.enter="joinRoom"
              />
              <el-button @click="generateNickname">随机</el-button>
            </div>
          </div>

          <!-- 加入按钮 -->
          <el-button
            type="primary"
            class="w-full"
            size="large"
            :loading="isConnecting"
            @click="joinRoom"
          >
            {{ isConnecting ? '连接中...' : '加入聊天室' }}
          </el-button>
        </div>
      </div>

      <!-- 已加入房间时显示聊天界面 -->
      <div v-else class="flex flex-col gap-3">
        <!-- 顶部信息栏 -->
        <div class="space-y-3 pb-3 border-b border-gray-200">
          <!-- 房间公告 -->
          <div class="rounded-lg p-3" :class="roomAnnouncement ? 'bg-amber-50 border border-amber-200' : 'bg-gray-50 border border-gray-200'">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-1 text-body-sm font-medium" :class="roomAnnouncement ? 'text-amber-700' : 'text-gray-500'">
                <span>📢</span>
                <span>公告</span>
              </div>
              <el-button size="small" text @click="openAnnouncementDialog" class="flex-shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732a2.5 2.5 0 013.536 3.536z"></path>
                </svg>
              </el-button>
            </div>
            <p v-if="roomAnnouncement" class="text-amber-800 text-body-sm mt-1 whitespace-pre-wrap">{{ roomAnnouncement }}</p>
            <p v-else class="text-gray-400 text-body-sm mt-1">暂无公告，点击编辑按钮添加</p>
          </div>

          <!-- 第一行：房间信息和昵称 -->
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div class="flex items-center gap-2 flex-1 min-w-0">
              <span class="text-body-sm text-gray-500 flex-shrink-0">房间:</span>
              <span class="font-semibold text-gray-800 truncate">{{ roomName }}</span>
              <span class="font-mono text-primary text-body-sm">({{ roomId }})</span>
              <el-button size="small" text @click="copyRoomId" class="flex-shrink-0">
                <el-icon :size="16"><CopyDocument /></el-icon>
              </el-button>
              <el-button size="small" text @click="openRoomNameDialog" title="修改房间名称" class="flex-shrink-0">
                ✏️
              </el-button>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              <span class="text-body-sm text-gray-400">{{ nickname }}</span>
              <el-button size="small" text @click="openNicknameDialog" title="修改昵称">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732a2.5 2.5 0 013.536 3.536z"></path>
                </svg>
              </el-button>
            </div>
          </div>
          <!-- 第二行：在线人数和操作按钮 -->
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div class="hidden md:flex items-center gap-1">
              <span class="text-body-sm text-gray-500">在线:</span>
              <span class="text-body-sm text-green-600">{{ onlineUsers.length }} 人</span>
            </div>
            <div class="md:hidden flex items-center gap-1">
              <span class="text-body-sm text-gray-500">在线: {{ onlineUsers.length }} 人</span>
            </div>
            <div class="flex items-center gap-1 ml-auto flex-wrap">
              <el-button size="small" @click="showSearchDialog = true" title="搜索消息 (Ctrl+F)">
                🔍 搜索
              </el-button>
              <el-button size="small" @click="toggleQrcode">
                二维码
              </el-button>
              <el-button size="small" @click="copyRoomLink">
                复制链接
              </el-button>
              <el-button size="small" @click="exportMessages" title="导出聊天记录">
                📥 导出
              </el-button>
              <el-button
                size="small"
                @click="toggleMessageSound"
                :title="messageSoundEnabled ? '关闭音效' : '开启音效'"
              >
                {{ messageSoundEnabled ? '🔊' : '🔇' }}
              </el-button>
              <el-button type="danger" size="small" @click="leaveRoom">
                离开
              </el-button>
            </div>
          </div>
        </div>

        <!-- 二维码弹窗 -->
        <div v-if="showQrcode" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50" @click="toggleQrcode">
          <div class="bg-white rounded-lg p-6 max-w-sm w-full mx-4" @click.stop>
            <div class="flex justify-between items-center mb-4">
              <h3 class="text-body-lg font-semibold">扫码加入聊天室</h3>
              <el-button text @click="toggleQrcode">
                <el-icon :size="20"><Close /></el-icon>
              </el-button>
            </div>
            <div class="flex flex-col items-center">
              <div class="bg-white p-4 rounded-lg border-2 border-gray-200">
                <QrcodeVue3
                  :value="getRoomLink"
                  :size="200"
                  :margin="2"
                  :level="'M'"
                />
              </div>
              <p class="mt-4 text-body-sm text-gray-500 mb-2">房间号: <span class="font-mono font-bold">{{ roomId }}</span></p>
              <el-button size="small" @click="copyRoomLink">复制链接分享给好友</el-button>
            </div>
          </div>
        </div>

        <!-- 昵称修改对话框 -->
        <el-dialog
          v-model="showNicknameDialog"
          title="修改昵称"
          width="400px"
          :close-on-click-modal="false"
        >
          <el-input
            v-model="editingNickname"
            placeholder="输入新昵称"
            maxlength="20"
            show-word-limit
            @keyup.enter="changeNickname"
          />
          <template #footer>
            <el-button @click="showNicknameDialog = false" :disabled="nicknameLoading">取消</el-button>
            <el-button type="primary" :loading="nicknameLoading" @click="changeNickname" :disabled="!editingNickname.trim() || nicknameLoading">
              确定
            </el-button>
          </template>
        </el-dialog>

        <!-- 公告编辑对话框 -->
        <el-dialog
          v-model="showAnnouncementDialog"
          title="编辑房间公告"
          width="500px"
          :close-on-click-modal="false"
        >
          <el-input
            v-model="editingAnnouncement"
            type="textarea"
            :rows="4"
            placeholder="输入房间公告内容..."
            maxlength="500"
            show-word-limit
            :disabled="announcementLoading"
          />
          <template #footer>
            <el-button @click="showAnnouncementDialog = false" :disabled="announcementLoading">取消</el-button>
            <el-button type="primary" :loading="announcementLoading" @click="updateAnnouncement">
              确定
            </el-button>
          </template>
        </el-dialog>

        <!-- 房间名称编辑对话框 -->
        <el-dialog
          v-model="showRoomNameDialog"
          title="修改房间名称"
          width="400px"
          :close-on-click-modal="false"
        >
          <el-input
            v-model="editingRoomName"
            placeholder="输入新的房间名称"
            maxlength="30"
            show-word-limit
            :disabled="roomNameLoading"
            @keyup.enter="updateRoomName"
          />
          <template #footer>
            <el-button @click="showRoomNameDialog = false" :disabled="roomNameLoading">取消</el-button>
            <el-button type="primary" :loading="roomNameLoading" @click="updateRoomName" :disabled="!editingRoomName.trim() || roomNameLoading">
              确定
            </el-button>
          </template>
        </el-dialog>

        <!-- 消息搜索对话框 -->
        <el-dialog
          v-model="showSearchDialog"
          title="搜索消息"
          width="500px"
        >
          <div class="space-y-4">
            <el-input
              v-model="searchKeyword"
              placeholder="输入关键词搜索..."
              class="search-input"
              @keyup.enter="searchMessages"
            >
              <template #append>
                <el-button @click="searchMessages" :disabled="!searchKeyword.trim()">
                  搜索
                </el-button>
              </template>
            </el-input>

            <div v-if="searchResults.length > 0" class="space-y-2">
              <div class="text-body-sm text-gray-500 flex items-center justify-between">
                <span>找到 {{ searchResults.length }} 条结果</span>
                <div class="flex gap-1">
                  <el-button size="small" @click="navigateSearchResult('prev')" :disabled="searchResults.length <= 1">
                    上一条
                  </el-button>
                  <el-button size="small" @click="navigateSearchResult('next')" :disabled="searchResults.length <= 1">
                    下一条
                  </el-button>
                </div>
              </div>
              <div class="text-caption text-gray-400">
                当前: {{ currentSearchIndex + 1 }} / {{ searchResults.length }}
              </div>
            </div>
          </div>
        </el-dialog>

        <!-- 消息撤回确认对话框 -->
        <el-dialog
          v-model="showRevokeDialog"
          title="撤回消息"
          width="400px"
        >
          <p class="text-gray-600">确定要撤回这条消息吗？撤回后无法恢复。</p>
          <template #footer>
            <el-button @click="showRevokeDialog = false">取消</el-button>
            <el-button type="danger" @click="confirmRevoke">
              确定撤回
            </el-button>
          </template>
        </el-dialog>

        <!-- 临时模式说明对话框 -->
        <el-dialog
          v-model="showEphemeralModeInfo"
          title="临时模式说明"
          width="90%"
          :style="{ maxWidth: '450px' }"
        >
          <div class="space-y-3 text-body-sm text-gray-600">
            <p class="font-medium text-gray-700">什么是临时模式？</p>
            <p>临时模式下，消息不会存储到数据库，仅通过实时广播传输。这意味着：</p>
            <ul class="list-disc list-inside ml-4 space-y-1">
              <li>刷新页面后，所有消息会消失</li>
              <li>无法加载历史消息</li>
              <li>消息更加私密，不留痕迹</li>
              <li>适合临时聊天、敏感话题讨论</li>
            </ul>
            <p class="text-orange-500 mt-3">⚠️ 注意：房间内所有人会同步切换此模式，一人切换，所有人同步。</p>
          </div>
          <template #footer>
            <el-button type="primary" @click="showEphemeralModeInfo = false">知道了</el-button>
          </template>
        </el-dialog>

        <!-- 在线用户列表和设置 -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2">
          <div class="flex items-center gap-2 text-body-sm text-gray-500 flex-wrap">
            <span class="flex-shrink-0">在线 ({{ onlineUsers.length }}):</span>
            <template v-if="onlineUsers.length > 5 && !showAllOnlineUsers">
              <span v-for="user in onlineUsers.slice(0, 5)" :key="user" class="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-caption whitespace-nowrap">
                {{ user }}
              </span>
              <span class="text-caption text-blue-500 cursor-pointer hover:underline" @click="showAllOnlineUsers = true">
                还有 {{ onlineUsers.length - 5 }} 人...
              </span>
            </template>
            <template v-else>
              <span v-for="user in onlineUsers" :key="user" class="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-caption whitespace-nowrap">
                {{ user }}
              </span>
              <span v-if="onlineUsers.length > 5" class="text-caption text-blue-500 cursor-pointer hover:underline" @click="showAllOnlineUsers = false">
                收起
              </span>
            </template>
          </div>

          <!-- 临时模式开关 -->
          <div class="flex items-center gap-2 text-body-sm">
            <span class="text-gray-500">临时模式:</span>
            <el-switch
              v-model="ephemeralMode"
              active-text="开启"
              inactive-text="关闭"
              size="small"
              title="消息不存储，刷新后消失"
            />
            <el-icon
              class="cursor-pointer text-gray-400 hover:text-gray-600"
              @click="showEphemeralModeInfo = true"
              title="查看说明"
            >
              <QuestionFilled />
            </el-icon>
          </div>
        </div>

        <!-- 消息列表 -->
        <div
          ref="messagesContainer"
          class="flex-1 overflow-y-auto overflow-x-hidden space-y-3 pr-2 bg-gray-50 rounded-lg p-4 relative"
          style="min-height: 350px; max-height: 55vh;"
          @scroll="handleScroll"
          @dragover.prevent="handleDragOver"
          @dragleave="handleDragLeave"
          @drop.prevent="handleDrop"
        >
          <!-- 拖拽上传蒙层 -->
          <div
            v-if="isDragOver"
            class="absolute inset-0 bg-blue-50/90 flex items-center justify-center z-20 rounded-lg border-2 border-dashed border-blue-400"
          >
            <div class="text-center text-blue-600">
              <div class="text-4xl mb-2">📷</div>
              <p class="text-body-lg font-medium">拖拽图片到此处发送</p>
            </div>
          </div>
          <!-- 加载更多提示 -->
          <div v-if="hasMoreMessages" class="text-center py-2">
            <el-button size="small" text @click="loadMoreMessages" :loading="isLoadingMore">
              {{ isLoadingMore ? '加载中...' : '加载更多消息' }}
            </el-button>
          </div>

          <div v-if="messages.length === 0" class="flex items-center justify-center h-full text-gray-400">
            <div class="text-center">
              <div class="text-4xl mb-2">🎉</div>
              <p>聊天室已创建，分享房间号或二维码邀请好友加入吧！</p>
            </div>
          </div>

          <div
            v-for="msg in messages"
            :key="msg.id"
            :id="`msg-${msg.id}`"
            class="flex group"
            :class="msg.isSelf ? 'justify-end' : 'justify-start'"
          >
            <!-- 普通消息 -->
            <div class="max-w-[90%] md:max-w-[80%]">
              <div class="flex items-end gap-2" :class="msg.isSelf ? 'flex-row-reverse' : ''">
                <!-- 头像 -->
                <div
                  class="w-8 h-8 rounded-full flex items-center justify-center text-white text-body-sm font-medium flex-shrink-0 cursor-pointer hover:opacity-80"
                  :class="msg.isSelf ? 'bg-blue-500' : 'bg-green-500'"
                  @click="replyToMessage(msg)"
                  title="点击回复"
                >
                  {{ msg.nickname.charAt(0) }}
                </div>

                <!-- 消息内容 -->
                <div class="relative">
                  <div class="text-caption text-gray-400 mb-1" :class="msg.isSelf ? 'text-right' : ''">
                    {{ msg.nickname }} · {{ formatTime(msg.timestamp) }}
                  </div>

                  <!-- 引用内容 -->
                  <div v-if="msg.replyTo" class="mb-1 pl-2 border-l-2 border-gray-300">
                    <div class="text-caption text-gray-500">@{{ msg.replyTo.nickname }}</div>
                    <div class="text-body-sm text-gray-600 truncate max-w-xs">{{ msg.replyTo.content }}</div>
                  </div>

                  <!-- 图片 -->
                  <div v-if="msg.images && msg.images.length > 0" class="mb-2" :class="{ 'mt-1': msg.content }">
                    <div v-if="msg.images.length === 1" class="max-w-[240px]">
                      <img
                        :src="msg.images[0]"
                        class="rounded-lg cursor-pointer hover:opacity-90 transition-opacity max-h-[240px] w-auto"
                        @click="openLightbox(msg.images!, 0)"
                      />
                    </div>
                    <div
                      v-else
                      class="grid gap-1"
                      :class="{
                        'grid-cols-2': msg.images.length === 2 || msg.images.length === 4,
                        'grid-cols-3': msg.images.length === 3 || msg.images.length > 4,
                      }"
                    >
                      <div
                        v-for="(img, imgIdx) in msg.images.slice(0, 5)"
                        :key="imgIdx"
                        class="relative w-full aspect-square rounded overflow-hidden cursor-pointer"
                        @click="openLightbox(msg.images!, imgIdx)"
                      >
                        <img :src="img" class="w-full h-full object-cover hover:opacity-90 transition-opacity" />
                        <div
                          v-if="imgIdx === 4 && msg.images.length > 5"
                          class="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-body-lg font-bold"
                        >
                          +{{ msg.images.length - 5 }}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div
                    class="px-4 py-2 rounded-2xl shadow-sm overflow-hidden break-words"
                    :class="[
                      msg.isSelf ? 'bg-blue-500 text-white rounded-br-md' : 'bg-white text-gray-800 rounded-bl-md',
                      msg.revoked ? 'italic text-gray-400' : ''
                    ]"
                    style="white-space: pre-wrap; word-break: break-word;"
                  >
                    <!-- 解析 URL 并渲染链接，高亮@提及 -->
                    <template v-if="!msg.revoked" v-for="(part, idx) in parseMessageContent(msg.content)" :key="idx">
                      <a
                        v-if="part.isLink"
                        :href="part.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-blue-500 hover:underline break-all inline"
                        :class="msg.isSelf ? 'text-white hover:text-blue-100' : ''"
                        @click.stop
                      >
                        {{ part.text }}
                      </a>
                      <span v-else-if="part.isMention" class="mention-highlight" :class="msg.isSelf ? 'mention-self' : ''">{{ part.text }}</span>
                      <span v-else class="break-words inline">{{ part.text }}</span>
                    </template>
                    <template v-else>
                      {{ msg.content }}
                    </template>
                  </div>

                  <!-- 操作按钮 (桌面端) -->
                  <div class="absolute left-1/2 -translate-x-1/2 -bottom-9 opacity-0 group-hover:opacity-100 transition-opacity duration-200 md:flex hidden z-10 gap-1">
                    <div
                      v-if="msg.isSelf && !msg.revoked && Date.now() - msg.timestamp < REVOKE_TIME_LIMIT"
                      @click.stop="revokeMessage(msg.id)"
                      class="bg-gray-800 text-white text-caption px-3 py-1 rounded-full flex items-center gap-1 shadow-lg cursor-pointer hover:bg-gray-700 whitespace-nowrap"
                      title="撤回消息 (2分钟内)"
                    >
                      <svg class="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"></path>
                      </svg>
                      <span>撤回</span>
                    </div>
                    <div
                      @click.stop="copyMessage(msg.content)"
                      class="bg-gray-800 text-white text-caption px-3 py-1 rounded-full flex items-center gap-1 shadow-lg cursor-pointer hover:bg-gray-700 whitespace-nowrap"
                    >
                      <svg class="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
                      </svg>
                      <span>复制</span>
                    </div>
                    <div
                      @click.stop="replyToMessage(msg)"
                      class="bg-gray-800 text-white text-caption px-3 py-1 rounded-full flex items-center gap-1 shadow-lg cursor-pointer hover:bg-gray-700 whitespace-nowrap"
                    >
                      <svg class="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"></path>
                      </svg>
                      <span>回复</span>
                    </div>
                  </div>

                  <!-- 移动端长按菜单 -->
                  <div
                    v-if="false"
                    class="md:hidden absolute left-1/2 -translate-x-1/2 -bottom-9 bg-gray-800 text-white text-caption px-3 py-1 rounded-full shadow-lg whitespace-nowrap"
                  >
                    长按查看操作
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 新消息提示按钮 -->
        <transition name="fade">
          <div
            v-if="hasNewMessages"
            @click="scrollToBottomAndClear"
            class="absolute bottom-24 left-1/2 -translate-x-1/2 bg-blue-500 text-white px-4 py-2 rounded-full shadow-lg cursor-pointer hover:bg-blue-600 transition-colors z-10 flex items-center gap-2"
          >
            <span>有新消息</span>
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 14l-7 7m0 0l-7-7m7 7V3"></path>
            </svg>
          </div>
        </transition>

        <!-- 输入区域 -->
        <div class="pt-3 border-t border-gray-200 mt-3 relative" ref="emojiPickerRef">
          <!-- 表情选择器 -->
          <div v-if="showEmojiPicker" class="mb-3 p-3 bg-white border border-gray-200 rounded-lg shadow-lg" @click.stop>
            <!-- 分类标签 -->
            <div class="flex gap-1 mb-2 overflow-x-auto pb-1">
              <button
                v-for="cat in emojiCategories"
                :key="cat.name"
                @click="activeEmojiCategory = cat.name"
                :class="[
                  'px-3 py-1 text-caption rounded-full whitespace-nowrap transition-colors',
                  activeEmojiCategory === cat.name
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                ]"
              >
                {{ cat.name }}
              </button>
            </div>

            <!-- 最近使用 -->
            <div v-if="recentEmojis.length > 0 && activeEmojiCategory === '笑脸'" class="mb-3">
              <div class="text-caption text-gray-400 mb-2">最近使用</div>
              <div class="grid grid-cols-8 gap-1">
                <button
                  v-for="emoji in recentEmojis"
                  :key="'recent-' + emoji"
                  @click="selectEmoji(emoji)"
                  class="text-h2 p-1 hover:bg-gray-100 rounded transition-colors duration-150"
                  :title="emoji"
                >
                  {{ emoji }}
                </button>
              </div>
            </div>

            <!-- 当前分类的表情 -->
            <div class="grid grid-cols-8 gap-1 max-h-48 overflow-y-auto">
              <button
                v-for="emoji in emojiCategories.find(c => c.name === activeEmojiCategory)?.emojis || []"
                :key="emoji"
                @click="selectEmoji(emoji)"
                class="text-h2 p-1 hover:bg-gray-100 rounded transition-colors duration-150"
                :title="emoji"
              >
                {{ emoji }}
              </button>
            </div>
          </div>

          <!-- 回复提示 -->
          <div v-if="replyingTo" class="mb-2 p-2 bg-blue-50 rounded-lg flex items-center justify-between">
            <div class="flex-1 min-w-0">
              <div class="text-caption text-gray-500">回复 @{{ replyingTo.nickname }}</div>
              <div class="text-body-sm text-gray-700 truncate">{{ replyingTo.content.substring(0, 50) }}{{ replyingTo.content.length > 50 ? '...' : '' }}</div>
            </div>
            <el-button size="small" text @click="cancelReply" class="ml-2 flex-shrink-0">
              <el-icon><Close /></el-icon>
            </el-button>
          </div>

          <!-- 正在输入提示 -->
          <div v-if="typingUsers.length > 0" class="mb-2 text-body-sm text-gray-500 flex items-center gap-1">
            <span class="typing-indicator">
              <span></span>
              <span></span>
              <span></span>
            </span>
            {{ typingUsers.join('、') }} 正在输入...
          </div>

          <!-- 图片预览 -->
          <div v-if="pendingImages.length > 0" class="mb-2 flex gap-2 flex-wrap">
            <div
              v-for="(img, idx) in pendingImages"
              :key="idx"
              class="relative group/img w-20 h-20 rounded-lg overflow-hidden border border-gray-200 flex-shrink-0"
            >
              <img :src="img" class="w-full h-full object-cover" />
              <div
                class="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                @click="removePendingImage(idx)"
              >
                <el-icon class="text-white text-body-lg"><Close /></el-icon>
              </div>
            </div>
            <div v-if="isCompressing" class="w-20 h-20 rounded-lg border border-gray-200 flex items-center justify-center">
              <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            </div>
          </div>

          <div class="flex gap-2 items-end">
            <el-button
              size="default"
              class="!h-10 chat-action-btn"
              @click="showEmojiPicker = !showEmojiPicker"
              :type="showEmojiPicker ? 'primary' : 'default'"
            >
              {{ showEmojiPicker ? '收起' : '😊' }}
            </el-button>
            <input ref="imageInputRef" type="file" accept="image/*" multiple class="hidden" @change="handleImageFileSelect" />
            <el-button
              size="default"
              class="!h-10 chat-action-btn"
              @click="imageInputRef?.click()"
              :disabled="isCompressing"
              title="发送图片"
            >
              📷
            </el-button>
            <el-input
              v-model="inputMessage"
              type="textarea"
              :rows="1"
              :autosize="{ minRows: 1, maxRows: 5 }"
              placeholder="输入消息..."
              maxlength="2000"
              show-word-limit
              @keydown="handleKeydown"
              @input="handleInput"
              @paste="handlePaste"
              class="flex-1 chat-input"
            />
            <el-button
              type="primary"
              size="default"
              class="!h-10 chat-action-btn"
              @click="sendMessage"
              :disabled="(!inputMessage.trim() && pendingImages.length === 0) || isSending"
              :loading="isSending"
            >
              发送
            </el-button>
          </div>

          <!-- @提及列表 -->
          <div
            v-if="showMentionList && filteredMentionUsers.length > 0"
            ref="mentionListRef"
            class="mention-list-popup"
          >
            <div
              v-for="(user, idx) in filteredMentionUsers"
              :key="user"
              class="mention-item"
              :class="{ 'mention-selected': idx === selectedMentionIndex }"
              @click="selectMentionUser(user)"
              @mouseenter="selectedMentionIndex = idx"
            >
              <span class="mention-avatar">{{ user.charAt(0) }}</span>
              <span class="mention-name">{{ user }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 功能说明 -->
    <ToolDetail title="功能说明" class="mt-4">
      <el-text>
        <el-text type="danger">
          ⚠️ <strong>重要提示：</strong>本功能使用 Supabase 免费版提供服务，受存储额度限制，系统会自动清理一个月之前的消息。如存储空间告急，将优先清理最早的消息以保证服务正常运行。
        </el-text>
        <br><br>
        临时聊天室，基于 Supabase Realtime 实现实时通信。
        <br>• <strong>无需注册</strong>：输入昵称即可加入
        <br>• <strong>临时房间</strong>：房间号可自定义或随机生成
        <br>• <strong>扫码加入</strong>：生成二维码，扫码即可加入
        <br>• <strong>链接分享</strong>：复制链接分享给好友
        <br>• <strong>口令进入</strong>：分享房间号即可
        <br>• <strong>实时同步</strong>：消息实时同步到所有在线用户
        <br><br>
        <strong>使用方法：</strong>
        <br>1. 创建或输入房间号
        <br>2. 设置你的昵称
        <br>3. 点击加入聊天室
        <br>4. 通过二维码/链接/房间号邀请好友
        <br>5. 开始聊天！
        <br><br>
        <strong>快捷键：</strong>
        <br>• <strong>Enter</strong>：发送消息
        <br>• <strong>Shift + Enter</strong>：换行
        <br>• <strong>@</strong>：提及在线用户（输入@后选择用户）
        <br>• <strong>Ctrl + F</strong>：搜索消息
        <br>• <strong>↑ / ↓</strong>：浏览输入历史
        <br><br>
        <strong>特色功能：</strong>
        <br>• <strong>@提及</strong>：输入@可提及在线用户，被提及者会收到特殊提示
        <br>• <strong>临时模式</strong>：消息不存储到数据库，刷新页面后消失，适合临时聊天
        <br>• <strong>发送图片</strong>：图片不存储到数据库，仅对话时可见，刷新页面后图片将消失
        <br>• <strong>消息撤回</strong>：发送后2分钟内可撤回消息
        <br>• <strong>消息引用</strong>：点击消息头像可引用回复
        <br><br>
        <strong>实现原理：</strong>
        <br>• 使用 <strong>Supabase Realtime</strong> 实现 WebSocket 实时通信，消息秒级同步
        <br>• 正常模式下消息存储在云端数据库，支持历史消息加载
        <br>• 临时模式下消息仅通过广播传输，不存储，刷新后消失
        <br>• 通过 Presence 功能追踪在线用户状态
        <br>• 房间通过唯一标识符区分，只有相同房间号的用户才能互相通信
        <br>• 前端采用 Vue3 响应式设计，界面自适应各种屏幕尺寸
      </el-text>
    </ToolDetail>

    <!-- 图片灯箱 -->
    <el-image-viewer
      v-if="lightboxVisible"
      :url-list="lightboxImages"
      :initial-index="lightboxCurrentIndex"
      @close="lightboxVisible = false"
      :z-index="3000"
    />
  </div>
</template>

<style scoped>
/* 自定义滚动条样式：标准属性优先，webkit 伪元素仅在老浏览器兜底 */
.overflow-y-auto {
  scrollbar-width: thin;
  scrollbar-color: #c1c1c1 #f1f1f1;
}

@supports not (scrollbar-color: auto) {
  .overflow-y-auto::-webkit-scrollbar {
    width: 6px;
  }

  .overflow-y-auto::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 3px;
  }

  .overflow-y-auto::-webkit-scrollbar-thumb {
    background: #c1c1c1;
    border-radius: 3px;
  }

  .overflow-y-auto::-webkit-scrollbar-thumb:hover {
    background: #a1a1a1;
  }
}

.text-primary {
  color: #409eff;
}

/* 消息换行样式 */
.break-words {
  overflow-wrap: break-word;
  word-break: break-word;
  word-wrap: break-word;
}

.break-all {
  word-break: break-all;
}

.inline {
  display: inline;
}

/* 表情选择器滚动条样式 */
.max-h-48::-webkit-scrollbar {
  width: 6px;
}

.max-h-48::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.max-h-48::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.max-h-48::-webkit-scrollbar-thumb:hover {
  background: #a1a1a1;
}

/* 移动端隐藏滚动条 */
@media (max-width: 768px) {
  .max-h-48::-webkit-scrollbar {
    display: none;
  }
  .max-h-48 {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
}

/* 淡入淡出动画 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* 消息高亮样式 */
.highlight-message {
  animation: highlight-pulse 2s ease-in-out;
}

@keyframes highlight-pulse {
  0% {
    background-color: rgba(255, 255, 0, 0.3);
  }
  100% {
    background-color: transparent;
  }
}

/* 正在输入动画 */
.typing-indicator {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.typing-indicator span {
  width: 6px;
  height: 6px;
  background-color: #9ca3af;
  border-radius: 50%;
  animation: typing-bounce 1.4s infinite ease-in-out both;
}

.typing-indicator span:nth-child(1) {
  animation-delay: -0.32s;
}

.typing-indicator span:nth-child(2) {
  animation-delay: -0.16s;
}

@keyframes typing-bounce {
  0%, 80%, 100% {
    transform: scale(0.8);
    opacity: 0.5;
  }
  40% {
    transform: scale(1);
    opacity: 1;
  }
}

/* 移动端优化 */
@media (max-width: 768px) {
  .group:hover .group-hover\:opacity-100 {
    opacity: 0;
  }

  .message-actions-mobile {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    background: white;
    border-top: 1px solid #e5e7eb;
    padding: 12px;
    display: flex;
    justify-content: space-around;
    box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.1);
    z-index: 50;
  }
}

/* @提及列表样式 */
.mention-list-popup {
  position: absolute;
  bottom: 100%;
  left: 80px;
  max-height: 200px;
  width: 200px;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  overflow-y: auto;
  z-index: 100;
  margin-bottom: 8px;
}

.mention-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.mention-item:hover,
.mention-item.mention-selected {
  background-color: #f3f4f6;
}

.mention-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 500;
  flex-shrink: 0;
}

.mention-name {
  font-size: 14px;
  color: #374151;
}

.mention-empty {
  padding: 12px;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
}

/* @提及高亮样式 */
:deep(.mention-highlight) {
  color: #3b82f6;
  font-weight: 500;
  background-color: rgba(59, 130, 246, 0.1);
  padding: 2px 4px;
  border-radius: 4px;
}

/* 自己消息中的@提及样式（蓝色背景上显示为白色） */
:deep(.mention-highlight.mention-self) {
  color: #ffffff;
  background-color: rgba(255, 255, 255, 0.25);
}

/* 聊天输入框与按钮高度对齐 */
.chat-input :deep(.el-textarea__inner) {
  resize: none !important;
  min-height: 40px !important;
  height: 40px !important;
  line-height: 24px !important;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
  box-sizing: border-box !important;
}

.chat-input :deep(.el-input__count) {
  background: transparent;
  height: auto;
  line-height: 1;
}

.chat-action-btn {
  flex-shrink: 0;
  height: 40px !important;
}
</style>
