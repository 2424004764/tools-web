//对外暴露配置路由(常量路由)
export const constantRoute = [
  //首页
  {
    path: '/',
    component: () => import('@/components/Home/Home.vue'),
    name: 'home',
    meta: {
      keywords: '在线工具,开发运维,文本处理,图片处理,数据图表,趣味互动,选择随机,教育学术,内容管理,AI工具,好物网站,收藏夹,稍后读,书签管理,链接收藏,JSON转换,CSV,TSV,随机密码,UUID,时间戳转换,进制转换,单位换算,复利计算器,复利,定投,URL编码,URL参数,正则测试,Markdown,文本对比,文本去重,哈希,HMAC,Base64,Base64编码,Base64解码,文件大小转换,HTTP状态码,JWT解析,Cron生成,HTML实体,二维码生成,二维码识别,图片编辑,图片分割,图片转Base64,Base64转图片,文本转图片,色板,取色器,柱状图,折线图,饼图,散点图,摩斯电码,贪吃蛇,2048,俄罗斯方块,扫雷,打地鼠,数字华容道,数独,IP查询,网站信息,AI起名,AI变量名,文生图,AI翻译,Postman',
      description: '免费开源的一站式中文在线工具箱，内置 200+ 实用工具：覆盖开发运维、JSON/正则/cURL/Nginx、文本与表格转换、PDF 合并拆分水印、图片与条形码、Mermaid 绘图、AI 助手与生活计算，大部分纯前端本地处理不上传。'
    }
  },
  // 用户信息页
  {
    path: '/userinfo',
    component: () => import('@/components/Home/UserInfo.vue'),
    name: 'userinfo',
    meta: {
      title: "用户信息",
      keywords: '用户信息,个人资料,账户详情',
      description: '查看和管理您的用户信息和个人资料',
    }
  },
  //工具
  {
    path: '/timetran',
    component: () => import('@/components/Tools/TimeTran/TimeTran.vue'),
    name: 'timetran',
    meta: {
      title: "时间戳转换",
      keywords: '时间,日期转换时间戳,Unix时间戳',
      description: 'Unix时间戳转换可以把Unix时间转成北京时间。',
    }
  },
  // 产品跳转中间页：更多产品下拉经此出站，白名单校验 + 使用记录 + 延迟跳外链
  {
    path: '/app-jump/:key',
    component: () => import('@/components/AppJump/AppJump.vue'),
    name: 'app-jump',
    meta: {
      title: "正在前往产品",
      keywords: '',
      description: '{SITE}产品矩阵跳转页',
    }
  },
  {
    path: '/md5',
    component: () => import('@/components/Tools/MD5/MD5.vue'),
    name: 'MD5',
    meta: {
      title: "MD5在线加密",
      keywords: 'md5加密，md5在线加密，md5',
      description: '在线md5加密，一键生成md5加密字符串，可生成16位或32位md5加密字符串，md5双重加密',
    }
  },
  {
    path: '/json',
    component: () => import('@/components/Tools/JsonTran/JsonTran.vue'),
    name: 'json',
    meta: {
      title: "JSON 格式化与校验",
      keywords: 'json编辑器，json格式化,json压缩,json转义,json去转义',
      description: '提供实时编辑和预览JSON 数据，语法高亮、校验、格式化、转义，去转义、压缩等功能，可以提高阅读修改的效率和准确性',
    }
  },
  {
    path: '/csv-json',
    component: () => import('@/components/Tools/CsvJson/CsvJson.vue'),
    name: 'csv-json',
    meta: {
      title: 'CSV/TSV ↔ JSON 互转',
      keywords: 'CSV,TSV,JSON,互转,分隔符,列头推断',
      description: 'CSV、TSV 与 JSON 相互转换，支持列头推断与分隔符选择',
    }
  },
  {
    path: '/json-yaml',
    component: () => import('@/components/Tools/JsonYaml/JsonYaml.vue'),
    name: 'json-yaml',
    meta: {
      title: 'JSON/YAML 格式化对比',
      keywords: 'JSON,YAML,格式化,对比,转换',
      description: 'JSON/YAML 格式化对比，支持两种格式的对比和转换',
    }
  },
  {
    path: '/reg',
    component: () => import('@/components/Tools/RegTest/RegTest.vue'),
    name: 'reg',
    meta: {
      title: "正则表达式测试",
      keywords: '正则表达式测试工具,常用正则表达式,在线正则表达式',
      description: '正则表达式测试工具,常用正则表达式,在线正则表达式',
    }
  },
  {
    path: '/reg-viz',
    component: () => import('@/components/Tools/RegViz/RegViz.vue'),
    name: 'reg-viz',
    meta: {
      title: "正则表达式可视化",
      keywords: '正则表达式可视化,正则匹配过程,图形化正则',
      description: '正则表达式可视化工具，图形化展示正则匹配过程，颜色标记匹配结果，逐步播放理解正则',
    }
  },
    {
    path: '/cron',
    component: () => import('@/components/Tools/CronGenerator/CronGenerator.vue'),
    name: 'cron',
    meta: {
      title: "Cron表达式生成器",
      keywords: 'cron表达式,cron表达式生成器,定时任务,在线cron',
      description: '在线Cron表达式生成器，支持秒、分、时、日、月、周、年的配置，提供常用预设模板和实时预览功能',
    }
  },
  {
    path: '/unicode',
    component: () => import('@/components/Tools/Unicode/Unicode.vue'),
    name: 'unicode',
    meta: {
      title: "Unicode转中文",
      keywords: '在线Unicode编码转换，中文转Unicode，Unicode转中文',
      description: '在线Unicode编码转换，中文转Unicode，Unicode转中文，在文本框里输入要转换的内容，然后点击要转换的类型按钮，转换完成后即可看到对应的内容。..',
    }
  },
  {
    path: '/wordcount',
    component: () => import('@/components/Tools/WordCount/WordCount.vue'),
    name: 'wordcount',
    meta: {
      title: "在线字数统计",
      keywords: '在线字数计算器,计算字数,在线字数统计器,字数计数器',
      description: '在线字数计数器,主要是方便计算字数，以控制文字数量的小工具(小说作者、论文、文案文档、文字编辑必备工具)。',
    }
  },
  {
    path: '/ip',
    component: () => import('@/components/Tools/Ip/Ip.vue'),
    name: 'ip',
    meta: {
      title: "IP查询",
      keywords: 'ip,ip查询,ip地址查询,ip138,查ip,我的ip,公网ip,ip归属地查询',
      description: '在线公网 IP 地址查询工具，自动识别当前出口 IP，支持输入任意 IPv4/IPv6 查询国家、省市归属地与运营商信息。',
    }
  },
  {
    path: '/scaletran',
    component: () => import('@/components/Tools/ScaleTran/ScaleTran.vue'),
    name: 'scaletran',
    meta: {
      title: "常用进制转换",
      keywords: '进制转换,进制转换工具,10进制转2进制,2进制转10进制,10进制转62进制,62进制转10进制',
      description: '常用进制转换工具，支持32进制以上进制转换',
    }
  },
  {
    path: '/signimage',
    component: () => import('@/components/Tools/SignImage/SignImage.vue'),
    name: 'signimage',
    meta: {
      title: "在线编辑图片",
      keywords: '在线图片裁剪，图片标注，图片滤镜，图片画笔、图片旋转、图片文字，图片美,图片尺寸调整化',
      description: '在线图片裁剪，图片标注，图片滤镜，图片画笔、图片旋转、图片文字,图片尺寸调整等操作',
    }
  },
  {
    path: '/randompassword',
    component: () => import('@/components/Tools/RandomPassword/RandomPassword.vue'),
    name: 'random_password',
    meta: {
      title: "随机密码生成",
      keywords: '在线生成随机密码，批量生成随机密码，密码生成',
      description: '在线随机密码生成器，支持自定义长度、大小写字母、数字与特殊符号，一键批量生成高强度安全密码，纯前端本地生成不上传。',
    }
  },
  {
    path: '/urlencode',
    component: () => import('@/components/Tools/UrlEncode/UrlEncode.vue'),
    name: 'urlencode',
    meta: {
      title: "URL编码/解码",
      keywords: 'url编码，url解码，url加密，url解密',
      description: '在线url编码，在线url解码工具',
    }
  },
  {
    path: '/charset',
    component: () => import('@/components/Tools/Charset/Charset.vue'),
    name: 'charset',
    meta: {
      title: "字符编码/解码",
      keywords: '字符编码,字符解码,十六进制,十进制,UTF-8,GBK,GB18030,Big5',
      description: '在线字符编码解码，支持 UTF-8、UTF-16、GBK、GB18030、Big5 等字符集，以及十六进制、十进制和自定义分隔符。',
    }
  },
  {
    path: '/ascii',
    component: () => import('@/components/Tools/ASCII/ASCII.vue'),
    name: 'ascii',
    meta: {
      title: "ASCII码表",
      keywords: 'ascii，ascii码表,ascii对照表，ascii控制字符，ascii打印字符，ascii扩展码',
      description: 'ascii全面对照表，包含控制字符，打印字符，扩展码',
    }
  },
  {
    path: '/uuid',
    component: () => import('@/components/Tools/UUID/UUID.vue'),
    name: 'uuid',
    meta: {
      title: "UUID生成器",
      keywords: 'UUID生成器',
      description: 'uuid生成器，批量uuid生成',
    }
  },
  {
    path: '/barrage',
    component: () => import('@/components/Tools/Barrage/Barrage.vue'),
    name: 'barrage',
    meta: {
      title: "手持弹幕",
      keywords: '手持弹幕，弹幕工具',
      description: '手持弹幕是一种新型的互动沟通工具，可以方便地为各种户外活动、演出嘉年华等活动增加趣味性和互动性。手持弹幕具有轻便、易携带、易操作等优点，可以让每个参与者都变成活动的一部分。同时，手持弹幕还可以通过预先编写的文本、表情等形式，表达参与者的情感和想法，实现沟通互动。在社交媒体时代，手持弹幕的使用也带来了更广泛的社交效应，增加了活动的互动性和传播度。无论是举办方还是参与者，手持弹幕都是一个非常有价值的互动工具。',
    }
  },
  {
    path: '/palettes',
    component: () => import('@/components/Tools/Palettes/Palettes.vue'),
    name: 'palettes',
    meta: {
      title: "色板",
      keywords: '色板，颜色板',
      description: '在线复制颜色，好看的颜色组合色板',
    }
  },
  {
    path: '/unit',
    component: () => import('@/components/Tools/Unit/Unit.vue'),
    name: 'unit',
    meta: {
      title: "单位转换",
      keywords: '在线单位换算,长度单位换算,面积单位换算,时间单位换算,重量单位换算,温度单位换算,压力单位换算,热量单位换算,功率单位换算。',
      description: '在线单位换算,长度单位换算,面积单位换算,时间单位换算,重量单位换算,温度单位换算,压力单位换算,热量单位换算,功率单位换算。',
    }
  },
  {
    path: '/arithmetic-practice',
    component: () => import('@/components/Tools/ArithmeticPractice/ArithmeticPractice.vue'),
    name: 'arithmetic-practice',
    meta: {
      title: "小学加减法练习",
      keywords: '加减法练习,小学数学,数学题生成,口算训练,算术练习',
      description: '面向小学生的加减法练习工具，支持加法、减法与加减混合题型，自动生成题目并在线批改答案。',
    }
  },
  {
    path: '/countdown-timer',
    component: () => import('@/components/Tools/CountdownTimer/CountdownTimer.vue'),
    name: 'countdown-timer',
    meta: {
      title: "倒计时计时器",
      keywords: '倒计时,计时器,专注计时,定时提醒,学习计时',
      description: '在线倒计时计时器，支持自定义分钟和秒钟输入，开始、暂停和重置操作，适合学习、办公和运动场景。',
    }
  },
  {
    path: '/pomodoro-timer',
    component: () => import('@/components/Tools/PomodoroTimer/PomodoroTimer.vue'),
    name: 'pomodoro-timer',
    meta: {
      title: "番茄工作法",
      keywords: '番茄工作法,Pomodoro,专注计时,休息周期,工作休息交替',
      description: '在线番茄工作法计时器，支持自定义工作时长、短休息和长休息，自动切换阶段，帮助提升专注效率。',
    }
  },
  {
    path: '/qrcode',
    component: () => import('@/components/Tools/Qrcode/Qrcode.vue'),
    name: 'qrcode',
    meta: {
      title: "二维码生成",
      keywords: '二维码,qrcode,二维码制作,二维码生成,微信二维码',
      description: '在线生成二维码,支持logo二维码,多种样式预设',
    }
  },
  {
    path: '/qrcode-scan',
    component: () => import('@/components/Tools/QrcodeScan/QrcodeScan.vue'),
    name: 'qrcodeScan',
    meta: {
      title: "二维码识别",
      keywords: '二维码识别,二维码扫描,qrcode扫描,二维码读取',
      description: '在线识别二维码,支持摄像头扫描、图片上传、拖拽等多种方式',
    }
  },
  {
    path: '/filesize',
    component: () => import('@/components/Tools/FileSize/FileSize.vue'),
    name: 'fileSize',
    meta: {
      title: "文件大小转换",
      keywords: '文件大小转换,字节转换,KB转换,MB转换,GB转换,TB转换',
      description: '在线文件大小单位转换工具,支持字节、KB、MB、GB、TB等单位互转',
    }
  },
  {
    path: '/decision',
    component: () => import('@/components/Tools/Decision/Decision.vue'),
    name: 'decision',
    meta: {
      title: "帮我决定",
      keywords: '选择困难，难以决定，今天吃什么，现在做什么，自定义选项都给你安排的明明白白',
      description: '选择困难症，自定义选择内容',
    }
  },
  {
    path: '/morse',
    component: () => import('@/components/Tools/Morse/Morse.vue'),
    name: 'morse',
    meta: {
      title: "摩斯电码",
      keywords: 'morse电码,摩斯电码',
      description: '在线摩斯电码（摩尔斯电码）编码与解码工具，支持中英文及数字与点划信号双向实时互转，一键复制结果。',
    }
  },
  {
    path: '/physics',
    component: () => import('@/components/Tools/PhysicsFormula/PhysicsFormula.vue'),
    name: 'physics',
    meta: {
      title: "物理公式查询",
      keywords: '物理公式,公式查询,高中物理,大学物理',
      description: '常用物理公式速查工具，涵盖力学、热学、电学、光学、原子物理等',
    }
  },
  {
    path: '/math',
    component: () => import('@/components/Tools/MathFormula/MathFormula.vue'),
    name: 'math',
    meta: {
      title: "数学公式查询",
      keywords: '数学公式,公式查询,代数,三角函数,几何,微积分,线性代数,概率统计',
      description: '常用数学公式速查工具，涵盖代数、三角函数、几何、微积分、线性代数、概率统计等',
    }
  },
  {
    path: '/random',
    component: () => import('@/components/Tools/Random/Random.vue'),
    name: 'random',
    meta: {
      title: "生成随机数",
      keywords: '随机数生成,随机数',
      description: '可定制范围内进行随机数字，可用于抽奖、点名等用途',
    }
  },
  {
    path: '/numbertochinese',
    component: () => import('@/components/Tools/NumberToChinese/NumberToChinese.vue'),
    name: 'numberToChinese',
    meta: {
      title: "数字转金额大写",
      keywords: '数字转中文,数字转大写,中文转数字,大写转数字,数字中文互转',
      description: '在线数字一键转换成人民币大写，中文大写金额数字应用正楷或行书填写',
    }
  },
  {
    path: '/diff',
    component: () => import('@/components/Tools/Diff/Diff.vue'),
    name: 'diff',
    meta: {
      title: "文本对比",
      keywords: '中文比对,代码比对，代码对比，文本比对，英文比对',
      description: '文本差异比对支持中文、英文、代码比对',
    }
  },
  {
    path: '/stringclean',
    component: () => import('@/components/Tools/StringClean/StringClean.vue'),
    name: 'stringclean',
    meta: {
      title: "字符串去空格",
      keywords: '字符串去空格,删除空格,去除空格,清理空格,空格处理,文本去空格,去除多余空格,去除首尾空格',
      description: '在线字符串去空格工具，支持去除所有空格、去除首尾空格、去除多余空格、去除空行等多种模式，实时预览处理结果，提供详细的字符统计信息',
    }
  },
  {
    path: '/markdown',
    component: () => import('@/components/Tools/Markdown/Markdown.vue'),
    name: 'markdown',
    meta: {
      title: "markdown编辑器",
      keywords: '在线创建或编辑markdown, 实时预览，导出markdown',
      description: '在线 Markdown 编辑器，支持双栏实时预览、代码高亮、表格与数学公式排版，可一键导出 Markdown 文件。',
    }
  },
  {
    path: '/texttoimg',
    component: () => import('@/components/Tools/TextToImg/TextToImg.vue'),
    name: 'textToImg',
    meta: {
      title: "文本转图片",
      keywords: '文本生成图片，文本生成长图，推广长图',
      description: '把文本转换成图片，生成长图，具有超多个性文字排版',
    }
  },
  {
    path: '/line-art',
    component: () => import('@/components/Tools/LineArt/LineArt.vue'),
    name: 'lineArt',
    meta: {
      title: "图片转线稿图",
      keywords: '图片转线稿,照片转线稿图,一键生成线稿,铅笔素描,线描图生成,批量转线稿',
      description: '在线图片转线稿图工具，采用铅笔素描算法一键把照片、插画转为黑白线稿，支持批量上传、拖拽、剪贴板粘贴，可调节线条强度与粗细，纯前端本地处理保护隐私',
    }
  },
  {
    path: '/webinfo',
    component: () => import('@/components/Tools/WebInfo/WebInfo.vue'),
    name: 'webInfo',
    meta: {
      title: "网站favicon获取",
      keywords: '获取网站logo,获取网站icon,获取网站favicon,获取网站标题,获取网站关键词,获取网站描述',
      description: '获取网站logo、icon、favicon、标题、关键词、描述等信息',
    }
  },
  {
    path: '/bar',
    component: () => import('@/components/Tools/Chart/Bar/Bar.vue'),
    name: 'bar',
    meta: {
      title: "柱状图",
      keywords: '柱状图',
      description: '在线制作柱状图，像做表格一样制作可视化图表，支持导出静态或动态图表',
    }
  },
  {
    path: '/line',
    component: () => import('@/components/Tools/Chart/Line/Line.vue'),
    name: 'line',
    meta: {
      title: "折线图",
      keywords: '折线图',
      description: '在线制作折线图，像做表格一样制作可视化图表，支持导出静态或动态图表',
    }
  },
  {
    path: '/pie',
    component: () => import('@/components/Tools/Chart/Pie/Pie.vue'),
    name: 'pie',
    meta: {
      title: "饼图",
      keywords: '饼图',
      description: '在线制作饼图，像做表格一样制作可视化图表，支持导出静态或动态图表',
    }
  },
  {
    path: '/scatter',
    component: () => import('@/components/Tools/Chart/Scatter/Scatter.vue'),
    name: 'scatter',
    meta: {
      title: "散点图",
      keywords: '散点图',
      description: '在线制作散点图，像做表格一样制作可视化图表，支持导出静态或动态图表',
    }
  },
  {
    path: '/coin',
    component: () => import('@/components/Tools/Coin/Coin.vue'),
    name: 'coin',
    meta: {
      title: "抛硬币",
      keywords: '抛硬币,硬币',
      description: '在线抛硬币，选择困难那么交给硬币来帮你选择吧',
    }
  },
  {
    path: '/dice',
    component: () => import('@/components/Tools/Dice/Dice.vue'),
    name: 'dice',
    meta: {
      title: "投骰子",
      keywords: '投骰子,骰子,自定义骰子',
      description: '在线投骰子，可自定义骰子数量，简单好用的骰子工具',
    }
  },
  {
    path: '/textremoveduplicate',
    component: () => import('@/components/Tools/TextRemoveDuplicate/TextRemoveDuplicate.vue'),
    name: 'textRemoveDuplicate',
    meta: {
      title: "文本去重",
      keywords: '文本去重,文本排重，文本去除重复',
      description: '可以删除或去除文本或字符串中的重复行',
    }
  },
  {
    path: '/imgcut',
    component: () => import('@/components/Tools/ImgCut/ImgCut.vue'),
    name: 'imgCut',
    meta: {
      title: "图片切割",
      keywords: '图片分割,图片切割,四宫格,九宫格,十六宫格',
      description: '将图片分割成四宫格、九宫格、十六宫格，支持自定义行与列',
    }
  },
  {
    path: '/img-puzzle',
    component: () => import('@/components/Tools/ImgPuzzle/ImgPuzzle.vue'),
    name: 'img-puzzle',
    meta: {
      title: "图片拼图",
      keywords: '图片拼图,拼图模板,九宫格拼图,长图海报,电影海报,心形拼图,圆形拼图,阶梯拼图',
      description: '在线图片拼图工具，支持宫格、长条、阶梯、电影海报、大图居中、心形/圆形等多种模板，一键合成多图排版',
    }
  },
  {
    path: '/httpstatuscode',
    component: () => import('@/components/Tools/HttpStatusCode/HttpStatusCode.vue'),
    name: 'HttpStatusCode',
    meta: {
      title: "HTTP状态码",
      keywords: 'http状态码',
      description: '所有http状态对应的名称和含义解释',
    }
  },
  {
    path: '/jwt',
    component: () => import('@/components/Tools/JWT/JWT.vue'),
    name: 'jwt',
    meta: {
      title: "JWT解析",
      keywords: 'jwt解析，jwt解码，json web token',
      description: '解析和解码JSON Web Token（jwt）',
    }
  },
  {
    path: '/notes/share/:token',
    component: () => import('@/components/Tools/Notes/NotesShare.vue'),
    name: 'notes-share',
    meta: {
      title: '备忘录分享',
      robots: 'noindex,nofollow,noarchive',
      referrer: 'no-referrer',
    },
  },
  {
    path: '/notes',
    component: () => import('@/components/Tools/Notes/Notes.vue'),
    name: 'notes',
    meta: {
      title: "笔记备忘录",
      keywords: '在线笔记,备忘录,笔记记录,在线记事本',
      description: '在线笔记记录工具，支持创建、编辑、删除笔记，数据安全存储',
    }
  },
  {
    path: '/confession-wall/',
    component: () => import('@/components/Tools/ConfessionWall/ConfessionWall.vue'),
    name: 'ConfessionWall',
    meta: {
      title: '匿名告白墙',
      keywords: '匿名,告白墙,留言墙,树洞,心情,实时互动',
      description: '在线匿名告白墙，无需登录即可发布短消息，对他人的告白点赞或送抱抱，实时飘字互动',
    }
  },
  {
    path: '/htmlentity',
    component: () => import('@/components/Tools/HtmlEntity/HtmlEntity.vue'),
    name: 'HtmlEntity',
    meta: {
      title: "html实体转义",
      keywords: 'html实体转义',
      description: 'html实体转义，实体转义成html',
    }
  },
  {
    path: '/colorpicker',
    component: () => import('@/components/Tools/ColorPicker/ColorPicker.vue'),
    name: 'ColorPicker',
    meta: {
      title: "Color选择器",
      keywords: '颜色选择器,Color选择器',
      description: '颜色选择器、在各种颜色空间如十六进制、rgb、hsl、css等等之间转换颜色',
    }
  },
  {
    path: '/asciiwordpic',
    component: () => import('@/components/Tools/ASCIIWordPic/ASCIIWordPic.vue'),
    name: 'asciiWordPic',
    meta: {
      title: "ASCII字形生成器",
      keywords: 'ASCII画,字形画,字形生成器',
      description: '在线生成字形ASCII画',
    }
  },
  {
    path: '/imagetobase64',
    component: () => import('@/components/Tools/ImageToBase64/ImageToBase64.vue'),
    name: 'imageToBase64',
    meta: {
      title: "图片转Base64",
      keywords: '图片转base64,图片编码,base64转图片,图片解码,base64互转,图片base64转换',
      description: '图片与Base64双向互转工具，支持图片转Base64编码和Base64转图片，支持JPG、PNG、GIF、WebP、SVG等格式，可预览和下载',
    }
  },
  // {
  //   path: '/jsforamt',
  //   component: () => import('@/components/Tools/JSFormat/JSFormat.vue'),
  //   name: 'JSForamt',
  //   meta: {
  //     title: "js代码格式化/压缩",
  //     keywords: 'js代码格式化,js格式化,js压缩,javascript格式化',
  //     description: 'JS格式化/压缩工具,提供在线JS格式化、JS压缩、JS混淆、JS解密',
  //   }
  // },
  // {
  //   path: '/htmlformat',
  //   component: () => import('@/components/Tools/HtmlFormat/HtmlFormat.vue'),
  //   name: 'HtmlFormat',
  //   meta: {
  //     title: "html代码格式化",
  //     keywords: 'html格式化,xml格式化',
  //     description: '提供在线html、xml格式化',
  //   }
  // },
  // {
  //   path: '/cssformat',
  //   component: () => import('@/components/Tools/CssFormat/CssFormat.vue'),
  //   name: 'CssFormat',
  //   meta: {
  //     title: "css代码格式化/压缩",
  //     keywords: 'css格式化,css压缩',
  //     description: '提供在线css格式化,在线css压缩工具',
  //   }
  // },
  {
    path: '/textedit',
    component: () => import('@/components/Tools/TextEdit/TextEdit.vue'),
    name: 'TextEdit',
    meta: {
      title: "在线文本编辑/HTML获取",
      keywords: '文本编辑，富文本预览，在线编辑文本，文本编辑获取html',
      description: '在线富文本编辑, html实时预览，在线编辑文本，文本编辑获取html',
    }
  },
  {
    path: '/word-frequency',
    component: () => import('@/components/Tools/WordFrequency/WordFrequency.vue'),
    name: 'word-frequency',
    meta: {
      title: "词频统计分析",
      keywords: '词频统计,文本分析,词语统计,频率分析,中英文分词',
      description: '在线词频统计分析工具，支持中英文混合分词，自动分析文本中出现最频繁的词语并可视化展示',
    }
  },
  {
    path: '/text-crypto',
    component: () => import('@/components/Tools/TextCrypto/TextCrypto.vue'),
    name: 'text-crypto',
    meta: {
      title: "文本加密/解密",
      keywords: '文本加密,文本解密,AES-GCM,Base64,密码派生',
      description: '在线文本加密解密工具，使用 AES-GCM 和密码派生秘钥进行加密，结果以 Base64 输出，支持相同秘钥解密。',
    }
  },
  {
    path: '/zodiac-fortune',
    component: () => import('@/components/Tools/ZodiacFortune/ZodiacFortune.vue'),
    name: 'zodiac-fortune',
    meta: {
      title: "星座运势查询",
      keywords: '星座运势,今日运势,本周运势,本月运势,十二星座',
      description: '在线星座运势查询工具，根据出生日期自动判断星座，并提供今日、本周和本月的恋爱、事业、财富、健康运势。',
    }
  },
  {
    path: '/bagua-fortune',
    component: () => import('@/components/Tools/FortuneBagua/FortuneBagua.vue'),
    name: 'bagua-fortune',
    meta: {
      title: "命理八卦工具",
      keywords: '命理,八卦,生肖,五行,吉祥色,吉位',
      description: '在线命理八卦工具，根据出生日期生成生肖与八卦卦象，提供五行属性、吉祥颜色与吉位方向建议。',
    }
  },
  {
    path: '/ai-text-to-video',
    component: () => import('@/components/Tools/AiTextToVideo/AiTextToVideo.vue'),
    name: 'AiTextToVideo',
    meta: {
      title: "AI文生视频",
      keywords: 'AI文生视频,文本生成视频,AI视频生成,短视频创作',
      description: '输入主题自动生成视频文案并创作短视频，支持5秒/10秒时长',
    }
  },
  {
    path: '/ai-image-edit',
    component: () => import('@/components/Tools/AiImageEdit/AiImageEdit.vue'),
    name: 'AiImageEdit',
    meta: {
      title: "AI图片编辑",
      keywords: 'AI图片编辑,AI修图,图片处理,AI超分辨率,图生图,AI图片生成,在线修图',
      description: 'AI智能图片编辑工具，支持图片编辑、图片生成和超分辨率，上传图片加文字描述即可一键生成',
    }
  },
  {
    path: '/ai-image-edit/history',
    component: () => import('@/components/Tools/AiImageEdit/GenerationHistoryPage.vue'),
    name: 'AiImageEditHistory',
    meta: {
      title: "我的生成历史",
      keywords: '生成历史,AI图片编辑历史,生成记录',
      description: '查看 AI 图片编辑生成历史记录',
    }
  },
  {
    path: '/ai-media-works/',
    component: () => import('@/components/Tools/AiMediaWorks/AiMediaWorks.vue'),
    name: 'AiMediaWorks',
    meta: {
      title: 'AI 媒体作品',
      keywords: 'AI媒体作品,AI图片,AI视频,AI生成作品,agnes,作品画廊',
      description: '汇集免费 AI 模型（Agnes 等）自动生成的图片与视频，每天定时更新，可按分类与类型筛选浏览。',
    },
  },
  {
    path: '/my-ai-creations/',
    component: () => import('@/components/Tools/MyAiCreations/MyAiCreations.vue'),
    name: 'MyAiCreations',
    meta: {
      title: '我的 AI 创作',
      keywords: '我的AI创作,我的AI图片,私有画廊,我的素材',
      description: '查看当前登录用户在 AI 工具中生成的图片素材，按提示词任务分组展示。',
    },
  },
  {
    path: '/ai-outfit',
    component: () => import('@/components/Tools/AiOutfit/AiOutfit.vue'),
    name: 'AiOutfit',
    meta: {
      title: 'AI 穿搭建议',
      keywords: 'AI穿搭,虚拟试衣,outfit,穿搭建议,搭配,换装,AI试衣,服装替换',
      description: '上传人物照片，可选上传衣物照片，AI 给出穿搭建议：未传衣物时自动设计穿搭，传了衣物时替换为指定衣物。',
    }
  },
  {
    path: '/ai-outfit/history',
    component: () => import('@/components/Tools/AiOutfit/AiOutfitHistoryPage.vue'),
    name: 'AiOutfitHistory',
    meta: {
      title: '我的穿搭生成历史',
      keywords: '穿搭历史,AI穿搭生成历史,AI搭配记录',
      description: '查看 AI 穿搭建议的生成历史记录',
    }
  },
  {
    path: '/flashcards',
    component: () => import('@/components/Tools/Flashcards/Flashcards.vue'),
    name: 'flashcards',
    meta: {
      title: '闪卡复习',
      keywords: '闪卡,间隔重复,SRS,SM-2,记忆,认知,Anki,复习,卡片',
      description: 'Anki 风格间隔重复闪卡复习系统，自录入卡片、按 SM-2 算法调度到期复习，提升长期记忆效率。',
    }
  },
  {
    path: '/flashcards/deck/:id',
    component: () => import('@/components/Tools/Flashcards/DeckDetail.vue'),
    name: 'flashcards-deck',
    meta: {
      title: '卡组详情',
      keywords: '闪卡,卡组,卡片管理,学习统计',
      description: '管理卡组下的闪卡，查看复习统计与最近 30 天活动。',
    }
  },
  {
    path: '/flashcards/deck/:id/study',
    component: () => import('@/components/Tools/Flashcards/Study.vue'),
    name: 'flashcards-study',
    meta: {
      title: '闪卡复习 - 学习模式',
      keywords: '闪卡复习,间隔重复,SRS,记忆训练',
      description: '进入学习模式复习到期卡片，支持空格翻转、1-4 评级快捷键。',
    }
  },
  // 关于
  {
    path: '/about',
    component: () => import('@/components/Home/About.vue'),
    name: 'about',
    meta: {
      title: "关于",
      keywords: '关于一方工具箱,开源在线工具站,Tools-Web,站长信息',
      description: '了解一方工具箱的开源技术栈、200+ 免费在线工具介绍、Bug 反馈入口、友链申请与浏览器本地缓存管理说明。',
    }
  },
  // 隐私政策
  {
    path: '/privacy',
    component: () => import('@/components/Home/Privacy.vue'),
    name: 'privacy',
    meta: {
      title: "隐私政策",
      keywords: '隐私政策,数据收集,数据安全,Google用户数据',
      description: '一方工具箱隐私政策：说明我们收集的信息类别（含 Google 登录数据）、使用目的、第三方共享、保留期限、安全措施、禁止用途，以及您查询更正删除数据的权利。',
    }
  },
  // 服务条款
  {
    path: '/terms',
    component: () => import('@/components/Home/Terms.vue'),
    name: 'terms',
    meta: {
      title: "服务条款",
      keywords: '服务条款,使用规范,免责声明',
      description: '一方工具箱服务条款：账号与安全、使用规范、用户内容归属、AI 功能说明与免责声明。',
    }
  },
  // 登录页面
  {
    path: '/login',
    component: () => import('@/components/Home/Login.vue'),
    name: 'login',
    meta: {
      title: "用户登录",
      keywords: '用户登录,账号登录,工具箱登录',
      description: 'Tools-Web工具箱用户登录页面，登录后享受更多个性化功能',
    }
  },
  // OAuth2 授权确认页（工具站作为授权服务器，子站跳转到此登录/授权）
  {
    path: '/oauth/authorize',
    component: () => import('@/components/OAuth/OAuthAuthorize.vue'),
    name: 'oauthAuthorize',
    meta: {
      title: '应用授权',
      keywords: 'OAuth授权,应用授权,统一登录',
      description: '授权第三方应用访问你的工具箱账号',
    }
  },
  // OAuth2 子站接入文档（公开，供接入开发者在线查阅）
  {
    path: '/oauth/docs',
    component: () => import('@/components/OAuth/OAuthDocs.vue'),
    name: 'oauthDocs',
    meta: {
      title: 'OAuth2 统一登录接入文档',
      keywords: 'OAuth2接入文档,子站统一登录,单点登录对接',
      description: '工具站 OAuth2 授权服务器子站接入指南：授权码模式、令牌刷新、PKCE 与用户资料接口',
    }
  },
  {
    path: '/flip-clock',
    component: () => import('@/components/Tools/FlipClock/FlipClock.vue'),
    name: 'flip-clock',
    meta: {
      title: "翻页时钟",
      keywords: '翻页时钟,flip clock,在线时钟,桌面时钟,翻页动画,时间显示',
      description: '精美翻页时钟，经典机械翻页动画效果，纯CSS实现流畅翻转动画，实时显示时间日期，支持移动端和PC端',
    }
  },
  {
    path: '/led-display/',
    component: () => import('@/components/Tools/LedDisplay/LedDisplay.vue'),
    name: 'ledDisplay',
    meta: {
      title: 'LED 显示屏 - 在线 LED 走马灯文字工具',
      keywords: 'LED显示屏,LED走马灯,滚动文字,在线LED,文字滚动',
      description: '在线 LED 显示屏工具，支持自定义文字内容、颜色、字号、滚动速度、发光效果和点阵背景，一键生成可分享的 LED 走马灯 URL。',
    }
  },
  //其他路由
  {
    path: '/404',
    component: () => import('@/components/404/404.vue'),
    name: '404',
    meta: {
      title: "404"
    }
  },
  // 分类工具列表页（设计稿2：单分类网格视图），标题由 CategoryPage 在挂载后按分类动态覆写
  {
    path: '/cate/:id',
    component: () => import('@/components/Home/CategoryPage.vue'),
    name: 'cate',
    meta: {
      title: '分类工具',
      keywords: '工具分类,在线工具,工具箱',
      description: '按分类浏览在线工具箱中的全部工具',
    }
  },
  {
    path: '/snake',
    component: () => import('@/components/Tools/Snake/Snake.vue'),
    name: 'snake',
    meta: {
      title: "贪吃蛇",
      keywords: '贪吃蛇,小游戏,休闲游戏,键盘游戏',
      description: '经典贪吃蛇游戏，支持键盘控制，挑战你的反应速度',
    }
  },
  {
    path: '/memory',
    component: () => import('@/components/Tools/Memory/Memory.vue'),
    name: 'memory',
    meta: {
      title: "记忆力翻牌",
      keywords: '记忆力游戏,翻牌配对,记忆训练,益智游戏',
      description: '记忆力翻牌配对游戏，考验你的记忆力，找到相同的卡片配对，训练大脑记忆能力',
    }
  },
  {
    path: '/tetris',
    component: () => import('@/components/Tools/Tetris/Tetris.vue'),
    name: 'tetris',
    meta: {
      title: "俄罗斯方块",
      keywords: '俄罗斯方块,益智游戏,空间思维,经典游戏',
      description: '经典俄罗斯方块游戏，考验你的空间思维和反应速度，消除横行获得高分',
    }
  },
  {
    path: '/whackamole',
    component: () => import('@/components/Tools/WhackAMole/WhackAMole.vue'),
    name: 'whackamole',
    meta: {
      title: "打地鼠",
      keywords: '打地鼠,街机游戏,反应速度,手眼协调',
      description: '经典打地鼠游戏，考验你的反应速度和手眼协调能力，30秒倒计时挑战',
    }
  },
  {
    path: '/game2048',
    component: () => import('@/components/Tools/Game2048/Game2048.vue'),
    name: 'game2048',
    meta: {
      title: "2048",
      keywords: '2048,益智游戏,数字逻辑,策略思维',
      description: '经典2048益智游戏，考验你的策略思维和数字逻辑能力，通过合并达到2048',
    }
  },
  {
    path: '/minesweeper',
    component: () => import('@/components/Tools/Minesweeper/Minesweeper.vue'),
    name: 'minesweeper',
    meta: {
      title: "扫雷",
      keywords: '扫雷,逻辑推理,益智游戏,数字推理',
      description: '经典扫雷游戏，考验你的逻辑推理能力，找出所有地雷挑战最快时间',
    }
  },
  {
    path: '/puzzle',
    component: () => import('@/components/Tools/Puzzle/Puzzle.vue'),
    name: 'puzzle',
    meta: {
      title: "数字华容道",
      keywords: '数字华容道,滑块游戏,益智游戏,逻辑游戏',
      description: '经典数字华容道游戏，通过移动数字方块将数字按顺序排列，考验逻辑思维和空间规划能力',
    }
  },
  {
    path: '/sudoku',
    component: () => import('@/components/Tools/Sudoku/Sudoku.vue'),
    name: 'sudoku',
    meta: {
      title: "数独游戏",
      keywords: '数独,数独游戏,在线数独,数独解题',
      description: '经典数独游戏，考验逻辑推理和数字分析能力',
    }
  },
  {
    path: '/ai-gomoku',
    component: () => import('@/components/Tools/AiGomoku/AiGomoku.vue'),
    name: 'ai-gomoku',
    meta: {
      title: "AI五子棋",
      keywords: '五子棋,AI五子棋,在线五子棋,智能五子棋',
      description: '智能五子棋游戏，与AI对战，考验策略思维',
    }
  },
  {
    path: '/tic-tac-toe',
    component: () => import('@/components/Tools/TicTacToe/TicTacToe.vue'),
    name: 'tic-tac-toe',
    meta: {
      title: "井字棋",
      keywords: '井字棋,圈叉棋,AI井字棋,双人井字棋,在线井字棋,三子棋',
      description: '经典井字棋（圈叉棋）游戏，支持人机对战（简单/中等/困难三档AI）与好友双人同屏对战，先连成三子者获胜',
    }
  },
  {
    path: '/gomoku-online',
    component: () => import('@/components/Tools/GomokuOnline/GomokuOnline.vue'),
    name: 'gomoku-online',
    meta: {
      title: "双人对战五子棋",
      keywords: '五子棋,双人对战五子棋,在线五子棋,对战五子棋,联机五子棋',
      description: '在线双人对战五子棋游戏，支持房间匹配、实时对战、悔棋和聊天功能，与好友在线对弈',
    }
  },
  {
    path: '/aihub',
    component: () => import('@/components/Tools/AiHub/AiHub.vue'),
    name: 'aihub',
    meta: {
      title: 'AI工具导航',
      keywords: 'AI工具导航,AI工具集合,AI第三方工具,AI网站',
      description: '精选第三方AI工具分类导航，一键直达常用AI服务与网站',
    }
  },
  {
    path: '/ai-variable-name',
    component: () => import('@/components/Tools/AiVariableName/AiVariableName.vue'),
    name: 'ai-variable-name',
    meta: {
      title: 'AI起变量名',
      keywords: 'AI变量名,AI变量,AI命名,AI起变量名',
      description: '根据描述自动生成符合命名规范的变量名，支持多种命名风格与语言',
    }
  },
  {
    path: '/ai-name',
    component: () => import('@/components/Tools/AiName/AiName.vue'),
    name: 'ai-name',
    meta: {
      title: 'AI起名',
      keywords: 'AI起名,起名字,宝宝起名,中文姓名,取名',
      description: '输入父母姓氏，选择名的长度与性别，生成多个中文姓名，并给出命名理由',
    }
  },
  {
    path: '/postman',
    component: () => import('@/components/Tools/PostmanLite/PostmanLite.vue'),
    name: 'postman',
    meta: {
      title: "在线请求调试",
      keywords: '在线postman, http客户端, 接口调试, 请求构造, 跨域CORS',
      description: '简化版Postman：构造HTTP请求、查看响应，支持JSON、表单、Raw',
    }
  },
  {
    path: '/urlparams',
    component: () => import('@/components/Tools/UrlParams/UrlParams.vue'),
    name: 'urlParams',
    meta: {
      title: 'URL 参数解析/构造',
      keywords: 'URL 参数解析,URL 参数构造,querystring,URL 查询参数',
      description: '一键解析 ?a=1&b=2，支持编辑后重新拼接',
    }
  },
  {
    path: '/naming-case',
    component: () => import('@/components/Tools/NamingCase/NamingCase.vue'),
    name: 'naming-case',
    meta: {
      title: '命名风格转换',
      keywords: 'snake_case,camelCase,PascalCase,kebab-case,命名,风格,转换',
      description: 'snake_case、camelCase、PascalCase、kebab-case 相互转换，支持逐行转换与复制',
    }
  },
  {
    path: '/hash',
    component: () => import('@/components/Tools/Hash/Hash.vue'),
    name: 'hash',
    meta: {
      title: '哈希校验/HMAC',
      keywords: 'SHA1,SHA256,SHA512,HMAC-SHA256,哈希,摘要,校验',
      description: 'SHA-1/256/512、HMAC-SHA256，支持文本与文件摘要计算',
    }
  },
  {
    path: '/cookie',
    component: () => import('@/components/Tools/Cookie/Cookie.vue'),
    name: 'cookie',
    meta: {
      title: 'Cookie解析/构造',
      keywords: 'Cookie解析,Cookie构造,Set-Cookie,请求头Cookie,Domain,Path,Expires,HttpOnly,Secure,SameSite',
      description: 'Cookie字符串解析与构造工具，支持请求头和响应头格式，包含Domain、Path、Expires、HttpOnly、Secure、SameSite等属性编辑',
    }
  },
  {
    path: '/short-link',
    component: () => import('@/components/Tools/ShortLinkGenerator/ShortLinkGenerator.vue'),
    name: 'short-link',
    meta: {
      title: '短链接生成器',
      keywords: '短链接,短网址,URL缩短,链接压缩,自定义短链',
      description: '在线短链接生成工具，将冗长的URL转换为简短链接，支持自定义后缀，方便分享与记忆',
    }
  },
  {
    path: '/letter-writer/',
    component: () => import('@/components/Tools/LetterWriter/LetterWriter.vue'),
    name: 'letterWriter',
    meta: {
      title: '在线写信工具 - 精美信件生成分享',
      keywords: '写信工具,在线写信,信件生成器,电子信件,情书,感谢信,邀请函,信件分享',
      description: '在线写信工具，支持多种精美信纸风格和主题，编写正式商务信、感谢信、道歉信、情书等，生成唯一分享链接，永久保存'
    }
  },
  {
    path: '/letter/:slug',
    component: () => import('@/components/Tools/LetterWriter/LetterView.vue'),
    name: 'letterView',
    meta: {
      title: '查看信件',
      keywords: '在线信件,查看信件',
      description: '查看分享的信件内容'
    }
  },
  {
    path: '/ai-translate',
    component: () => import('@/components/Tools/AiTranslate/AiTranslate.vue'),
    name: 'ai-translate',
    meta: {
      title: 'AI翻译',
      keywords: 'AI翻译,自动检测,多语言翻译,LibreTranslate',
      description: '支持多语言互译，源语言自动检测，免费使用'
    }
  },
  {
    path: '/ai-elementary-essay',
    component: () => import('@/components/Tools/AiElementaryEssay/AiElementaryEssay.vue'),
    name: 'ai-elementary-essay',
    meta: {
      title: 'AI小学作文',
      keywords: 'AI小学作文,作文生成,小学生作文,年级作文,题材作文',
      description: '按年级、体裁和关键词生成贴合小学生水平的作文，支持字数、风格与结构控制'
    }
  },
  {
    path: '/ai-daily-motivation',
    component: () => import('@/components/Tools/AiDailyMotivation/AiDailyMotivation.vue'),
    name: 'ai-daily-motivation',
    meta: {
      title: 'AI每日励志鸡汤文',
      keywords: 'AI鸡汤文,励志鸡汤文,每日鸡汤,正能量,励志语录',
      description: 'AI智能生成每日励志鸡汤文，支持多种风格选择，定时刷新，为你的每一天注入正能量'
    }
  },
  {
    path: '/good-sites',
    component: () => import('@/components/Tools/GoodSites/GoodSites.vue'),
    name: 'good-sites',
    meta: {
      title: '好物网站导航',
      keywords: '好物网站,网站导航,优质网站,实用网站',
      description: '精选优质网站分类导航，一键直达常用服务与网站',
    }
  },
  {
    path: '/ai-chat',
    component: () => import('@/components/Tools/AiChat/AiChat.vue'),
    name: 'ai-chat',
    meta: {
      title: "AI对话",
      keywords: 'AI对话,智能对话,AI助手,聊天机器人,智能问答',
      description: '智能AI对话助手，支持多轮对话，提供专业、准确的回答，帮助你解决各种问题',
    }
  },
  {
    path: '/ai-interview',
    component: () => import('@/components/Tools/AiInterview/AiInterview.vue'),
    name: 'ai-interview',
    meta: {
      title: "AI面试",
      keywords: 'AI面试,模拟面试,面试练习,技术面试,前端面试,后端面试,产品面试,面试助手',
      description: 'AI智能面试助手，模拟真实面试场景，支持前端、后端、产品、数据分析等多种岗位类型，帮助提升面试表现和技能',
    }
  },
  {
    path: '/image-compress',
    component: () => import('@/components/Tools/ImageCompress/ImageCompress.vue'),
    name: 'image-compress',
    meta: {
      title: "图片压缩",
      keywords: '图片压缩,在线压缩,图片优化,压缩图片,减小图片大小',
      description: '在线图片压缩工具，支持JPG、PNG、WebP等格式，可调节压缩质量，有效减小图片文件大小，保持图片质量',
    }
  },
  {
    path: '/radiation-sample',
    component: () => import('@/components/Tools/RadiationSample/RadiationSample.vue'),
    name: 'radiation-sample',
    meta: {
      title: "物品辐射量示例",
      keywords: '辐射量,辐射水平,物品辐射,辐射示例,辐射参考,核辐射',
      description: '展示常见物品的辐射量参考数据，包括食品、日用品、医疗设备等的辐射水平对比',
    }
  },
  {
    path: '/guess-number',
    component: () => import('@/components/Tools/GuessNumber/GuessNumber.vue'),
    name: 'guess-number',
    meta: {
      title: "猜数字游戏",
      keywords: '猜数字,数字游戏,在线游戏,益智游戏',
      description: '经典猜数字游戏，在1-100范围内猜出系统随机数字，考验逻辑推理能力',
    }
  },
  {
    path: '/number-memory',
    component: () => import('@/components/Tools/NumberMemory/NumberMemory.vue'),
    name: 'number-memory',
    meta: {
      title: "数字序号记忆",
      keywords: '记忆游戏,数字记忆,瞬时记忆,记忆力训练,益智游戏',
      description: '测试记忆力的趣味游戏，先显示数字位置，隐藏后按顺序点击，挑战你的瞬时记忆力',
    }
  },
  {
    path: '/math-equation-3d',
    component: () => import('@/components/Tools/MathEquation3D/MathEquation3D.vue'),
    name: 'math-equation-3d',
    meta: {
      title: "3D数学方程式",
      keywords: '3D数学,方程式可视化,三维图形,参数方程,隐式方程,数学建模,3D绘图',
      description: '3D数学方程式可视化工具，支持参数方程、隐式方程、函数图像的三维交互式展示，帮助理解复杂数学概念',
    }
  },
  {
    path: '/algorithm-visualization',
    component: () => import('@/components/Tools/AlgorithmVisualization/AlgorithmVisualization.vue'),
    name: 'algorithm-visualization',
    meta: {
      title: "算法可视化",
      keywords: '算法可视化,排序算法,搜索算法,冒泡排序,快速排序,二分查找,算法演示,数据结构',
      description: '算法可视化工具，支持冒泡排序、快速排序、归并排序、二分查找等算法的动态演示，帮助理解算法原理和执行过程',
    }
  },
  {
    path: '/hundred-billion',
    component: () => import('@/components/Tools/HundredBillion/HundredBillion.vue'),
    name: 'hundredbillion',
    meta: {
      title: "假如你有100亿",
      keywords: '100亿人民币,假如有钱,富翁模拟,购物模拟,趣味互动',
      description: '假如你有100亿人民币的购物模拟器，体验富翁生活，购买房产、汽车、产业等',
    }
  },
  {
    path: '/ai-prompt',
    component: () => import('@/components/Tools/AiPrompt/AiPrompt.vue'),
    name: 'ai-prompt',
    meta: {
      title: 'AI提示词仓库',
      keywords: 'AI提示词,提示词库,prompt,AI指令,创意提示词,编程提示词,写作提示词',
      description: '精选顶级AI提示词库，涵盖写作、编程、创意、分析等多个领域的优质提示词，助力提升AI对话效果'
    }
  },
  {
    path: '/text-to-pdf',
    component: () => import('@/components/Tools/TextToPdf/TextToPdf.vue'),
    name: 'text-to-pdf',
    meta: {
      title: '文本转 PDF',
      keywords: '文本转PDF,文字转PDF,在线生成PDF,中文转PDF',
      description: '在线将文本内容转换为 A4 PDF，支持中文、自动换行、长文分页、指定页码下载与按页拆分多个文件，浏览器本地处理',
    }
  },
  {
    path: '/mortgage',
    component: () => import('@/components/Tools/MortgageCalculator/MortgageCalculator.vue'),
    name: 'mortgage',
    meta: {
      title: '房贷计算器',
      keywords: '房贷计算器,等额本息,等额本金,月供计算,房贷利率,购房贷款计算',
      description: '在线房贷计算器，支持等额本息与等额本金两种方式，实时计算月供、利息总额与逐年还款明细',
    }
  },
  {
    path: '/income-tax',
    component: () => import('@/components/Tools/IncomeTaxCalculator/IncomeTaxCalculator.vue'),
    name: 'income-tax',
    meta: {
      title: '个税计算器',
      keywords: '个税计算器,个人所得税计算,累计预扣,税后工资计算,五险一金,专项附加扣除',
      description: '按累计预扣预缴法计算每月个人所得税与税后到手工资，展示税率跳档、逐月明细与全年汇总',
    }
  },
  {
    path: '/date-calc',
    component: () => import('@/components/Tools/DateCalculator/DateCalculator.vue'),
    name: 'date-calc',
    meta: {
      title: '日期计算器',
      keywords: '日期计算器,日期间隔计算,天数计算,日期推算,工作日计算,日期加减',
      description: '在线日期计算器，计算两个日期相差天数、精确年月天差异，支持日期加减推算与工作日统计',
    }
  },
  {
    path: '/lunar-calendar',
    component: () => import('@/components/Tools/LunarCalendar/LunarCalendar.vue'),
    name: 'lunar-calendar',
    meta: {
      title: '农历/万年历',
      keywords: '农历查询,万年历,公历转农历,农历转公历,黄历,干支,节气,生肖',
      description: '公农历对照万年历，展示干支纪年、生肖与二十四节气，支持农历生日反查公历日期',
    }
  },
  {
    path: '/bmi',
    component: () => import('@/components/Tools/BmiCalculator/BmiCalculator.vue'),
    name: 'bmi',
    meta: {
      title: 'BMI 计算器',
      keywords: 'BMI计算器,体重指数,身高体重标准,健康体重范围,肥胖计算',
      description: '在线 BMI 身体质量指数计算器，按中国成人标准评估体重健康状况并给出健康体重范围',
    }
  },
  {
    path: '/age-calc',
    component: () => import('@/components/Tools/AgeCalculator/AgeCalculator.vue'),
    name: 'age-calc',
    meta: {
      title: '年龄计算器',
      keywords: '年龄计算器,周岁计算,虚岁计算,生肖星座,生日倒计时,已活天数',
      description: '精确计算周岁、虚岁、生肖星座与已活天数，展示下一生日倒计时与人生里程碑日期',
    }
  },
  {
    path: '/gross-margin',
    component: () => import('@/components/Tools/GrossMargin/GrossMargin.vue'),
    name: 'gross-margin',
    meta: {
      title: '毛利率计算器',
      keywords: '毛利率计算器,毛利率,毛利率怎么算,毛利,加价率,定价公式,盈亏平衡,保本点,盈亏平衡营业额',
      description: '在线毛利率计算器，输入成本与售价实时计算毛利率，按目标毛利率反推定价，并根据房租、人工等固定费用计算盈亏平衡营业额',
    }
  },
  {
    path: '/screen-recorder',
    component: () => import('@/components/Tools/ScreenRecorder/ScreenRecorder.vue'),
    name: 'screen-recorder',
    meta: {
      title: '屏幕录制',
      keywords: '屏幕录制,录屏,在线录屏,屏幕录像,录屏工具,视频录制,getDisplayMedia,webm',
      description: '在线屏幕录制工具，浏览器直接录制屏幕、窗口或标签页为视频，支持系统声音与麦克风混音、清晰度帧率设置、暂停续录，纯前端本地处理不上传',
    }
  },
  {
    path: '/audio-clipper',
    component: () => import('@/components/Tools/AudioClipper/AudioClipper.vue'),
    name: 'audio-clipper',
    meta: {
      title: '音频剪辑器',
      keywords: '音频剪辑器,音频裁剪,音频剪辑,mp3剪辑,铃声制作,淡入淡出,音频转换,mp3转换,ogg转换,wav,Web Audio',
      description: '在线音频剪辑工具，Web Audio API 波形可视化裁剪，支持选区播放循环与淡入淡出，导出 MP3 / OGG / WAV，纯前端本地处理不上传',
    }
  },
  {
    path: '/video-to-audio',
    component: () => import('@/components/Tools/VideoToAudio/VideoToAudio.vue'),
    name: 'video-to-audio',
    meta: {
      title: '视频提取音频',
      keywords: '视频提取音频,视频转音频,MP4转MP3,视频转MP3,视频转WAV,提取背景音乐,BGM提取,纯前端',
      description: '在线视频提取音频工具，纯前端本地从 MP4/WebM/MOV 等视频中分离音轨，支持波形预览、片段截取、音量增益与淡入淡出，导出 MP3 / WAV / OGG',
    }
  },
  {
    path: '/video-cropper',
    component: () => import('@/components/Tools/VideoCropper/VideoCropper.vue'),
    name: 'video-cropper',
    meta: {
      title: '在线视频裁剪',
      keywords: '在线视频裁剪,视频剪辑,视频剪切,视频画面裁剪,MP4裁剪,视频去头去尾,纯前端视频裁剪',
      description: '纯前端本地在线视频裁剪工具，支持时间轴片段剪切与画面区域裁剪（自由/16:9/9:16/1:1/4:3/3:4），保留或静音导出，视频不上传服务器',
    }
  },
  {
    path: '/chinese-convert',
    component: () => import('@/components/Tools/ChineseConvert/ChineseConvert.vue'),
    name: 'chinese-convert',
    meta: {
      title: '简繁体转换',
      keywords: '简繁体转换,繁体字转换,简体转繁体,繁体转简体,OpenCC,台湾正体,香港繁体',
      description: '基于 OpenCC 词库的中文简繁体在线转换，支持台湾正体、香港繁体，词汇级精准互转',
    }
  },
  {
    path: '/pinyin',
    component: () => import('@/components/Tools/PinyinConvert/PinyinConvert.vue'),
    name: 'pinyin',
    meta: {
      title: '汉字转拼音',
      keywords: '汉字转拼音,拼音转换,拼音标注,多音字,首字母,声调',
      description: '汉字转拼音在线工具，支持声调符号/数字/无声调与首字母模式，内置多音字智能识别',
    }
  },
  {
    path: '/text-sort',
    component: () => import('@/components/Tools/TextSort/TextSort.vue'),
    name: 'text-sort',
    meta: {
      title: '文本排序',
      keywords: '文本排序,文字排序,拼音排序,数字排序,去重,随机打乱',
      description: '在线文本排序工具，按拼音、数字、长度对行或列表排序，支持去重、倒序与随机打乱',
    }
  },
  {
    path: '/lorem',
    component: () => import('@/components/Tools/LoremGenerator/LoremGenerator.vue'),
    name: 'lorem',
    meta: {
      title: '假文生成器',
      keywords: '假文生成器,占位文本,Lorem Ipsum,中文假文,排版测试',
      description: '在线生成中文假文或 Lorem Ipsum 占位文本，自定义段落与句数，用于原型设计与排版演示',
    }
  },
  {
    path: '/xml-format',
    component: () => import('@/components/Tools/XmlFormat/XmlFormat.vue'),
    name: 'xml-format',
    meta: {
      title: 'XML 格式化',
      keywords: 'XML格式化,XML压缩,XML美化,XML校验,在线XML工具',
      description: 'XML 在线格式化与压缩工具，支持缩进设置，保留注释、CDATA 与 DOCTYPE，带语法错误提示',
    }
  },
  {
    path: '/sql-format',
    component: () => import('@/components/Tools/SqlFormat/SqlFormat.vue'),
    name: 'sql-format',
    meta: {
      title: 'SQL 格式化',
      keywords: 'SQL格式化,SQL美化,SQL压缩,MySQL格式化,SQL在线工具',
      description: 'SQL 在线格式化美化工具，支持 MySQL、PostgreSQL 等 15 种方言，可设置关键字大小写与缩进',
    }
  },
  {
    path: '/css-gradient',
    component: () => import('@/components/Tools/CssGradient/CssGradient.vue'),
    name: 'css-gradient',
    meta: {
      title: 'CSS 渐变生成器',
      keywords: 'CSS渐变,渐变生成器,linear-gradient,radial-gradient,conic-gradient,渐变代码',
      description: 'CSS 渐变在线生成器，可视化调节线性、径向、锥形渐变，多色节点编辑，实时预览并复制代码',
    }
  },
  {
    path: '/favicon-generator',
    component: () => import('@/components/Tools/FaviconGenerator/FaviconGenerator.vue'),
    name: 'favicon-generator',
    meta: {
      title: 'Favicon 生成器',
      keywords: 'favicon生成器,网站图标生成,ico生成,苹果触屏图标,PWA图标',
      description: '上传图片一键生成 16~512px 全尺寸网站图标、苹果触屏图标与多尺寸合一的 favicon.ico',
    }
  },
  {
    path: '/image-exif',
    component: () => import('@/components/Tools/ImageExif/ImageExif.vue'),
    name: 'image-exif',
    meta: {
      title: '图片 EXIF 查看/清除',
      keywords: 'EXIF查看,EXIF清除,去除图片信息,GPS位置删除,照片隐私保护',
      description: '在线查看照片 EXIF 拍摄参数与 GPS 位置信息，一键剥离全部元数据后下载，保护照片隐私',
    }
  },
  {
    path: '/image-palette',
    component: () => import('@/components/Tools/ImagePalette/ImagePalette.vue'),
    name: 'image-palette',
    meta: {
      title: '图片取色板',
      keywords: '图片取色,配色提取,主色调提取,调色板生成,设计配色',
      description: '上传图片自动提取主色调色板，中位切分算法聚类主色，点击色块复制 HEX 值',
    }
  },
  {
    path: '/grid-image-cut',
    component: () => import('@/components/Tools/GridImageCut/GridImageCut.vue'),
    name: 'grid-image-cut',
    meta: {
      title: '九宫格切图',
      keywords: '九宫格切图,朋友圈切图,图片切割,九宫格图片,图片分割',
      description: '在线九宫格切图，把一张图切成 3×3 或 4×4，支持正方形裁剪、间距预览与打包下载',
    }
  },
  {
    path: '/lucky-wheel',
    component: () => import('@/components/Tools/LuckyWheel/LuckyWheel.vue'),
    name: 'lucky-wheel',
    meta: {
      title: '抽奖转盘',
      keywords: '抽奖转盘,幸运大转盘,随机抽奖,年会抽奖,抽奖工具',
      description: '在线抽奖转盘，输入选项生成大转盘，点击旋转随机抽奖，支持结果记录与中奖自动移除',
    }
  },
  {
    path: '/roll-call',
    component: () => import('@/components/Tools/RandomRollCall/RandomRollCall.vue'),
    name: 'roll-call',
    meta: {
      title: '随机点名器',
      keywords: '随机点名器,课堂点名,随机点名,抽奖名单,点名工具',
      description: '在线随机点名器，导入名单滚动点名，支持一次抽多人、不重复抽取与点名记录',
    }
  },
  {
    path: '/pdf-to-image',
    component: () => import('@/components/Tools/PdfToImage/PdfToImage.vue'),
    name: 'pdf-to-image',
    meta: {
      title: "PDF转图片",
      keywords: 'PDF转图片,PDF转PNG,PDF转JPG,在线PDF转换,高清转换',
      description: '在线将PDF文件转换为高清图片，支持多页转换，保持原始清晰度，支持自定义分辨率',
    }
  },
  {
    path: '/pdf-editor',
    component: () => import('@/components/Tools/PdfEditor/PdfEditor.vue'),
    name: 'pdf-editor',
    meta: {
      title: "PDF页眉页脚编辑器",
      keywords: 'PDF编辑,PDF页眉,PDF页脚,在线PDF编辑,页眉页脚添加',
      description: '在线PDF页眉页脚编辑工具，支持自定义页眉页脚文本、字体、字号和对齐方式，可应用到单页或所有页',
    }
  },
  {
    path: '/userinfo/todos',
    component: () => import('@/components/Tools/Todos/Todos.vue'),
    name: 'userinfo-todos',
    meta: {
      title: "待办事项",
      keywords: '待办事项,任务管理,TODO,优先级,截止日期,任务清单',
      description: '在线待办事项管理工具，支持优先级设置、截止日期提醒，高效管理个人任务清单',
    }
  },
  {
    // 积分与存储空间独立页（手机端菜单直跳；桌面端从积分弹窗标题旁的「独立页面」按钮进入）
    path: '/me/credits',
    component: () => import('@/components/User/CreditTransactionsPage.vue'),
    name: 'me-credits',
    meta: {
      title: "积分与存储空间",
      keywords: '积分,存储空间,明细,消耗,流水,获得,退还,上传额度',
      description: '查看账户积分余额、流水明细与存储空间用量，包括消费、获得、退还等记录',
    }
  },
  {
    // 积分充值中心：当前为占位页面，自助充值功能开发中
    path: '/me/recharge',
    component: () => import('@/components/User/RechargePage.vue'),
    name: 'me-recharge',
    meta: {
      title: "积分充值",
      keywords: '积分,充值,兑换码,套餐',
      description: '账户积分充值中心：当前显示余额与兑换码入口，自助充值功能即将上线',
    }
  },
  {
    path: '/mysql-to-go',
    component: () => import('@/components/Tools/MySQLToGo/MySQLToGo.vue'),
    name: 'mysql-to-go',
    meta: {
      title: "MySQL转Go结构体",
      keywords: 'MySQL转Go,DDL转结构体,Go结构体生成,数据库转代码,MySQL代码生成',
      description: '将MySQL数据表字段转换为Go语言结构体，支持字段类型映射、标签生成和命名规范转换',
    }
  },
  {
    path: '/mongo-to-sqlite',
    component: () => import('@/components/Tools/MongoToSqlite/MongoToSqlite.vue'),
    name: 'mongo-to-sqlite',
    meta: {
      title: "MongoDB JSON 转 SQLite SQL",
      keywords: 'MongoDB,SQLite,JSON转SQL,NDJSON,mongoexport,数据库转换,SQL语句生成',
      description: '将MongoDB导出的JSON数据转换为SQLite SQL语句，支持JSON数组和NDJSON格式，自动推断表结构，支持字段选择和嵌套对象展开',
    }
  },
  {
    path: '/base64',
    component: () => import('@/components/Tools/Base64/Base64.vue'),
    name: 'base64',
    meta: {
      title: "Base64编码/解码",
      keywords: 'Base64,Base64编码,Base64解码,文本转Base64,Base64转换,在线Base64',
      description: '在线Base64编码解码工具，支持文本的Base64编码与解码，双向实时转换，支持中文',
    }
  },
  {
    path: '/chmod',
    component: () => import('@/components/Tools/Chmod/Chmod.vue'),
    name: 'chmod',
    meta: {
      title: "Chmod权限计算器",
      keywords: 'chmod,linux权限,文件权限,755,644,权限计算器,八进制权限',
      description: '在线Chmod权限计算器，勾选读/写/执行实时生成八进制与符号表示，支持setuid/setgid/粘滞位与常用权限预设',
    }
  },
  {
    path: '/radix',
    component: () => import('@/components/Tools/Radix/Radix.vue'),
    name: 'radix',
    meta: {
      title: "数字进制转换",
      keywords: '进制转换,二进制,八进制,十进制,十六进制,进制计算器,在线进制转换',
      description: '在线进制转换工具，支持2-36进制互转，实时转换二进制、八进制、十进制、十六进制，支持小数、负数与大数',
    }
  },
  {
    path: '/subnet',
    component: () => import('@/components/Tools/Subnet/Subnet.vue'),
    name: 'subnet',
    meta: {
      title: "子网掩码/IP计算器",
      keywords: '子网掩码计算器,IP计算器,子网划分,CIDR计算,网络地址,广播地址,反掩码,通配符掩码,可用主机数',
      description: '在线子网掩码/IP计算器，输入IP与掩码（支持CIDR或点分掩码），实时计算网络地址、广播地址、可用主机范围、反掩码与二进制掩码，附CIDR对照表',
    }
  },
  {
    path: '/resume',
    component: () => import('@/components/Tools/Resume/Resume.vue'),
    name: 'resume',
    meta: {
      title: "简历管理",
      keywords: '在线简历,简历制作,简历模板,简历管理,个人简历',
      description: '在线简历制作与管理工具，提供多种精美模板，支持个人信息、工作经历、教育背景等全方位简历信息管理',
    }
  },
  {
    path: '/company-compare',
    component: () => import('@/components/Tools/CompanyCompare/CompanyCompare.vue'),
    name: 'company-compare',
    meta: {
      title: "公司对比",
      keywords: '公司对比,工资对比,福利对比,工作时间,双休,公司评估,求职工具,职场对比',
      description: '公司待遇对比工具，支持多维度对比公司薪资、福利、工作时间、加班情况等信息，帮助求职者做出更好的选择',
    }
  },
  {
    path: '/minimum-wage',
    component: () => import('@/components/Tools/MinimumWage/MinimumWage.vue'),
    name: 'minimum-wage',
    meta: {
      title: "最低工资标准查询",
      keywords: '最低工资标准,最低工资查询,工资标准,劳动法,工资保障,各省最低工资',
      description: '全国各省市最低工资标准查询工具，提供最新的月最低工资标准和小时最低工资标准数据，支持按地区搜索',
    }
  },
  {
    path: '/phone-directory',
    component: () => import('@/components/Tools/PhoneDirectory/PhoneDirectory.vue'),
    name: 'phone-directory',
    meta: {
      title: "号码一览",
      keywords: '电话号码查询,公共服务电话,紧急救援电话,政府服务热线,银行客服电话,运营商客服',
      description: '各种国家机构、公共服务、紧急救援等常用电话号码查询服务，支持搜索、复制和直接拨打功能',
    }
  },
  {
    path: '/travel-map/',
    component: () => import('@/components/Tools/TravelMap/TravelMap.vue'),
    name: 'travelMap',
    meta: {
      title: "旅游地图",
      keywords: '旅游地图,路线规划,徒步路线,露营地标注,自驾游地图,天地图,海拔标注,户外地图',
      description: '在线旅游地图规划工具：自由绘制徒步与自驾路线并自动计算里程，标注露营地、商店超市、水源、观景点等点位并记录海拔，支持创建多张地图并分享到地图广场',
    }
  },
  {
    path: '/travel-map/plaza',
    component: () => import('@/components/Tools/TravelMap/TravelMapPlaza.vue'),
    name: 'travelMapPlaza',
    meta: {
      title: "地图广场",
      keywords: '地图广场,旅游路线分享,徒步路线推荐,露营地分享,自驾路线',
      description: '浏览大家公开分享的旅游地图，查看规划好的徒步、自驾路线以及露营地、补给点等实用点位',
    }
  },
  {
    path: '/travel-map/share/:slug',
    component: () => import('@/components/Tools/TravelMap/TravelMapShare.vue'),
    name: 'travelMapShare',
    meta: {
      title: "查看旅游地图",
      keywords: '旅游地图分享,路线分享,露营地,户外路线',
      description: '查看分享的旅游地图，包含规划路线与露营地、商店超市、观景点等标注点位',
    }
  },
  {
    path: '/music-playlist/',
    component: () => import('@/components/Tools/Music/MusicPlaylist.vue'),
    name: 'musicPlaylist',
    meta: {
      title: "音乐播放列表",
      keywords: '音乐,播放列表,歌单,mp3,m4a,wav,音频上传,R2存储,歌曲分享',
      description: '登录后上传 MP3 / M4A / WAV 音频到 Cloudflare R2，可把任意歌曲加入一个或多个歌单；每首歌与每个歌单都有独立的公开分享链接，无需登录即可收听',
    }
  },
  {
    path: '/music-playlist/song/:slug',
    component: () => import('@/components/Tools/Music/MusicPlaylistSongShare.vue'),
    name: 'musicPlaylistSong',
    meta: {
      title: "收听分享的歌曲",
      keywords: '歌曲分享,在线听歌,音频播放,mp3分享,m4a分享',
      description: '通过分享链接在线收听歌曲，无需登录，每次播放都会计入播放次数',
    }
  },
  {
    path: '/music-playlist/playlist/:slug',
    component: () => import('@/components/Tools/Music/MusicPlaylistPlaylistShare.vue'),
    name: 'musicPlaylistPlaylist',
    meta: {
      title: "收听分享的歌单",
      keywords: '歌单分享,在线听歌,音频播放,歌单浏览',
      description: '通过分享链接浏览与播放歌单内全部公开歌曲，无需登录',
    }
  },
  {
    path: '/qa',
    component: () => import('@/components/Tools/QA/QA.vue'),
    name: 'qa',
    meta: {
      title: "QA问答页面制作",
      keywords: 'QA页面,问答页面,页面制作,自定义页面,公开链接',
      description: '创建个性化的QA问答页面，支持自定义头部和尾部内容，可生成公开链接供他人访问',
    }
  },
  {
    path: '/qa-view/:id',
    component: () => import('@/components/Tools/QAView/QAView.vue'),
    name: 'qa-view',
    meta: {
      title: "QA页面查看",
      keywords: 'QA页面查看,问答页面,公开页面',
      description: '查看公开的QA问答页面',
    }
  },
  {
    path: '/skill-poster',
    component: () => import('@/components/Tools/SkillPoster/SkillPoster.vue'),
    name: 'skill-poster',
    meta: {
      title: "闲鱼技能海报生成器",
      keywords: '闲鱼海报,技能海报,海报生成器,闲鱼技能,海报模板,图片生成',
      description: '专为闲鱼技能服务设计的海报生成工具，提供多种精美模板，支持自定义文字内容，一键生成高清海报图片'
    }
  },
  {
    path: '/land-area',
    component: () => import('@/components/Tools/LandArea/LandArea.vue'),
    name: 'land-area',
    meta: {
      title: "土地亩数计算器",
      keywords: '土地面积,亩数计算,亩数换算,面积计算,平方米转亩,公顷换算',
      description: '在线土地亩数计算器，支持输入土地长宽自动计算亩数，同时提供平方米、公顷、平方千米等多种单位换算'
    }
  },
  {
    path: '/backend-docs',
    component: () => import('@/components/Tools/BackendDocs/BackendDocs.vue'),
    name: 'backend-docs',
    meta: {
      title: "后端技能文档",
      keywords: '后端开发,技术文档,MongoDB,Docker,Go,Redis,Nginx,PostgreSQL,数据库教程',
      description: '后端技能文档提供系统化的后端技术学习资料，涵盖MongoDB、Docker、Go、Redis、Nginx、PostgreSQL等主流技术栈，从基础概念到实战应用的完整学习路径'
    }
  },
  {
    path: '/backend-docs/:techId',
    component: () => import('@/components/Tools/BackendDocs/TechDocViewerPage.vue'),
    name: 'backend-docs-detail',
    meta: {
      title: "技术文档详情",
      keywords: '后端技术,技术文档,编程教程',
      description: '详细的后端技术文档，包含技术介绍、核心概念和实战案例'
    }
  },
  {
    path: '/password-manager',
    component: () => import('@/components/Tools/PasswordManager/PasswordManager.vue'),
    name: 'password-manager',
    meta: {
      title: "密码管理器",
      keywords: '密码管理,密码存储,密码本,密码分组,密码备注,在线密码管理器,AES加密',
      description: '安全的在线密码管理器，支持AES加密存储、分组管理、备注功能、密码生成器，保护您的账号安全'
    }
  },
  {
    path: '/temp-chat',
    component: () => import('@/components/Tools/TempChat/TempChat.vue'),
    name: 'temp-chat',
    meta: {
      title: "临时聊天室",
      keywords: '临时聊天室,在线聊天,匿名聊天,P2P聊天,不存数据,阅后即焚',
      description: '在线临时聊天室，无需注册，不存储任何数据，基于P2P技术实现实时通信，关闭页面即消失'
    }
  },
  {
    path: '/wechat-format',
    component: () => import('@/components/Tools/WeChatFormat/WeChatFormat.vue'),
    name: 'wechatFormat',
    meta: {
      title: "公众号排版",
      keywords: '公众号排版,微信排版,文章排版,Markdown转公众号,公众号编辑器,公众号样式',
      description: '专业的公众号排版工具，支持Markdown编辑、多种主题模板、代码高亮、目录生成等功能，一键复制到公众号编辑器'
    }
  },
  {
    path: '/chinese-name',
    component: () => import('@/components/Tools/ChineseName/ChineseName.vue'),
    name: 'chineseName',
    meta: {
      title: "随机中文人名生成",
      keywords: '中文名生成,中文人名,姓名生成,随机姓名,测试数据,小说起名,角色命名,复姓,单姓',
      description: '随机生成中文人名工具，支持单姓和复姓，可按性别筛选，支持自定义名字长度和批量生成，适合测试数据、小说创作、游戏角色命名等场景'
    }
  },
  {
    path: '/video-to-gif',
    component: () => import('@/components/Tools/VideoToGif/VideoToGif.vue'),
    name: 'video-to-gif',
    meta: {
      title: "视频转GIF动图",
      keywords: '视频转GIF,视频转动图,GIF生成器,动图制作,视频截图,GIF制作',
      description: '在线视频转GIF工具，支持选择视频片段、自定义帧率、尺寸和质量，纯前端处理保护隐私，生成后可直接下载'
    }
  },
  {
    path: '/id-photo',
    component: () => import('@/components/Tools/IdPhoto/IdPhoto.vue'),
    name: 'id-photo',
    meta: {
      title: "证件照生成",
      keywords: '证件照,证件照制作,一寸照片,二寸照片,身份证照片,护照照片,证件照裁剪,在线证件照',
      description: '在线证件照生成工具，支持一寸、二寸、护照、身份证等预设尺寸，支持矩形和四边形透视裁剪，可导出JPG和PNG格式，满足各种证件照要求'
    }
  },
  {
    path: '/old-photo-caption/',
    component: () => import('@/components/Tools/OldPhotoCaption/OldPhotoCaption.vue'),
    name: 'oldPhotoCaption',
    meta: {
      title: '老照片加字',
      keywords: '老照片加字,伟人题词,老照片,留影题字,经典老照片,图片加字,题字条带',
      description: '上传图片，在图片上下方添加「2026年春，xx同志在xx地方留影」风格的题字条带，提供经典黑金/红底金字/黄底黑字等多种预设样式，实时预览，一键下载。',
    }
  },
  {
    path: '/img-convert',
    component: () => import('@/components/Tools/ImgConverter/ImgConverter.vue'),
    name: 'img-convert',
    meta: {
      title: "PNG/JPG格式互转",
      keywords: 'PNG转JPG,JPG转PNG,图片格式转换,PNG转换,JPG转换,在线格式转换',
      description: '在线PNG与JPG格式互转工具，支持质量调节，实时预览对比，纯前端Canvas处理保护隐私'
    }
  },
  {
    path: '/img-watermark',
    component: () => import('@/components/Tools/ImgWatermark/ImgWatermark.vue'),
    name: 'img-watermark',
    meta: {
      title: "图片水印",
      keywords: '图片水印,水印添加,文字水印,图片水印,水印工具',
      description: '在线图片水印添加工具，支持文字水印和图片水印，可自定义位置、透明度、缩放等参数，纯前端处理保护隐私'
    }
  },
  {
    path: '/svg-to-image/',
    component: () => import('@/components/Tools/SvgToImage/SvgToImage.vue'),
    name: 'svg-to-image',
    meta: {
      title: "SVG转JPG/PNG",
      keywords: 'SVG转JPG,SVG转PNG,SVG转换,SVG导出图片,SVG转位图,矢量图转换',
      description: '在线SVG转JPG/PNG工具，上传SVG文件或粘贴SVG代码即可转换为高清位图，支持0.5~4倍缩放、自定义宽度、透明背景与质量调节，纯前端处理保护隐私'
    }
  },
  {
    path: '/video-parser',
    component: () => import('@/components/Tools/VideoParser/VideoParser.vue'),
    name: 'video-parser',
    meta: {
      title: "VIP视频解析",
      keywords: '视频解析,VIP视频,在线视频,腾讯视频,爱奇艺,优酷,芒果TV,免费看VIP',
      description: '免费VIP视频解析工具，支持腾讯视频、爱奇艺、优酷、芒果TV等主流视频平台，粘贴链接即可在线观看VIP内容，纯网页解析无需下载'
    }
  },
  {
    path: '/weight-tracker',
    component: () => import('@/components/Tools/WeightTracker/WeightTracker.vue'),
    name: 'weight-tracker',
    meta: {
      title: "体重记录",
      keywords: '体重记录,体重追踪,体重管理,BMI计算,体重曲线,健康记录,家庭成员体重',
      description: '在线体重记录工具，支持家庭成员管理、体重趋势折线图展示、BMI自动计算、数据统计分析，帮助您科学管理健康体重'
    }
  },
  {
    path: '/habit-tracker',
    component: () => import('@/components/Tools/HabitTracker/HabitTracker.vue'),
    name: 'habit-tracker',
    meta: {
      title: "习惯打卡",
      keywords: '习惯打卡,每日打卡,习惯养成,打卡热力图,连续打卡,微习惯,Habit Tracker',
      description: '在线习惯打卡与年度热力图工具，支持连续天数统计、历史补卡、多端云同步以及生成公开分享看板'
    }
  },
  {
    path: '/habit-tracker/share/:code',
    component: () => import('@/components/Tools/HabitTracker/HabitShareView.vue'),
    name: 'habit-tracker-share',
    meta: {
      title: "习惯打卡分享看板",
      keywords: '习惯打卡分享,打卡热力图,习惯记录看板',
      description: '公开分享的习惯打卡年度热力图与连续打卡统计看板'
    }
  },
  {
    path: '/wooden-fish',
    component: () => import('@/components/Tools/WoodenFish/WoodenFish.vue'),
    name: 'wooden-fish',
    meta: {
      title: "电子木鱼",
      keywords: '电子木鱼,赛博木鱼,功德+1,敲木鱼,解压小工具,颂钵音效',
      description: '在线电子木鱼解压工具，Web Audio 实时合成木鱼与颂钵音效，支持自定义飘字、空格敲击、暴击特效与自动挂机'
    }
  },
  {
    path: '/white-noise',
    component: () => import('@/components/Tools/WhiteNoise/WhiteNoise.vue'),
    name: 'white-noise',
    meta: {
      title: "专注白噪音混音台",
      keywords: '白噪音,专注音效,雨声,海浪声,助眠白噪音,环境音混音',
      description: '纯前端 Web Audio 实时合成白噪音混音台，支持雨声、海浪、微风、篝火、冥想等音轨自由混音与定时关闭'
    }
  },
  {
    path: '/falling-sand',
    component: () => import('@/components/Tools/FallingSand/FallingSand.vue'),
    name: 'falling-sand',
    meta: {
      title: "落沙物理沙盒",
      keywords: '落沙游戏,物理沙盒,Falling Sand,元胞自动机,解压小游戏',
      description: '在线 2D 落沙物理沙盒，支持沙子、水流、木头、火焰、酸液、岩石等元素自由绘制与实时物理化学交互'
    }
  },
  {
    path: '/reaction-test',
    component: () => import('@/components/Tools/ReactionTest/ReactionTest.vue'),
    name: 'reaction-test',
    meta: {
      title: "人类极限反应测试",
      keywords: '反应速度测试,CPS手速测试,色觉测试,Human Benchmark,反应力挑战',
      description: '集合视觉反应速度（ms）、5 秒手速 CPS 与色觉敏感度找不同三项经典挑战的在线反应测试工具'
    }
  },
  {
    path: '/fake-screen',
    component: () => import('@/components/Tools/FakeScreen/FakeScreen.vue'),
    name: 'fake-screen',
    meta: {
      title: "屏幕摸鱼伪装器",
      keywords: '假装更新,Windows蓝屏模拟,macOS升级模拟,黑客终端,摸鱼神器',
      description: '一键全屏模拟 Windows 11 系统更新、经典蓝屏、macOS 升级与黑客编译滚屏，按 ESC 或双击随时退出'
    }
  },
  {
    path: '/life-weeks',
    component: () => import('@/components/Tools/LifeWeeks/LifeWeeks.vue'),
    name: 'life-weeks',
    meta: {
      title: "人生格子",
      keywords: '人生格子,Life in Weeks,人生进度条,时间可视化,生命周数',
      description: '输入出生日期，将一生按每周一格可视化呈现，直观展示已度过与剩余周数及人生各阶段分布'
    }
  },
  {
    path: '/ascii-art',
    component: () => import('@/components/Tools/AsciiArt/AsciiArt.vue'),
    name: 'ascii-art',
    meta: {
      title: "图片转 ASCII 字符画",
      keywords: 'ASCII字符画,图片转字符画,像素画生成,字符艺术,在线转换',
      description: '纯前端将图片实时转换为彩色或黑白 ASCII 字符画与像素方块画，支持调节字符宽度、密度与一键复制'
    }
  },
  {
    path: '/bubble-wrap',
    component: () => import('@/components/Tools/BubbleWrap/BubbleWrap.vue'),
    name: 'bubble-wrap',
    meta: {
      title: "无限捏泡泡纸",
      keywords: '捏泡泡纸,电子泡泡纸,Bubble Wrap,解压神器,气泡膜',
      description: '无限解压电子泡泡纸，支持点击与滑动连捏，自带清脆爆破音效、触感震动与整张捏完自动换新膜'
    }
  },
  {
    path: '/fireworks-sim',
    component: () => import('@/components/Tools/FireworksSim/FireworksSim.vue'),
    name: 'fireworks-sim',
    meta: {
      title: "夜空烟花模拟器",
      keywords: '放烟花,烟花模拟器,电子烟花,粒子烟花,Canvas烟花',
      description: '在线夜空粒子烟花模拟器，点击任意位置发射菊花、心形、光环与双层爆裂烟花，支持自动烟花秀模式'
    }
  },
  {
    path: '/game-of-life',
    component: () => import('@/components/Tools/GameOfLife/GameOfLife.vue'),
    name: 'game-of-life',
    meta: {
      title: "康威生命游戏",
      keywords: '康威生命游戏,Game of Life,元胞自动机,滑翔机枪,像素演化',
      description: '在线康威生命游戏元胞自动机沙盒，支持手绘细胞、调节演化速度，内置高斯帕滑翔机枪与脉冲星经典图案'
    }
  },
  {
    path: '/pixel-art',
    component: () => import('@/components/Tools/PixelArt/PixelArt.vue'),
    name: 'pixel-art',
    meta: {
      title: "像素画编辑器",
      keywords: '像素画编辑器,Pixel Art,像素画板,像素头像制作,在线画像素',
      description: '复古像素画在线编辑器，支持 16×16/24×24/32×32 画布、油漆桶填充、左右镜像对称绘制与高清 PNG 导出'
    }
  },
  {
    path: '/height-tracker',
    component: () => import('@/components/Tools/HeightTracker/HeightTracker.vue'),
    name: 'height-tracker',
    meta: {
      title: "身高记录",
      keywords: '身高记录,身高追踪,身高管理,身高曲线,儿童身高,生长曲线,家庭成员身高,身高预测',
      description: '在线身高记录工具，支持家庭成员管理、身高趋势折线图展示、年增长速率分析、目标身高对比、里程碑成就解锁，帮助您科学追踪身高变化'
    }
  },
  {
    path: '/salary-tracker',
    component: () => import('@/components/Tools/SalaryTracker/SalaryTracker.vue'),
    name: 'salary-tracker',
    meta: {
      title: "工资变化记录",
      keywords: '工资记录,薪资追踪,涨薪记录,薪资变化,跳槽薪资,工资曲线,薪资成长,年化增长',
      description: '在线工资变化记录工具，支持生效日期记录、调薪幅度分析、年化增长率计算、薪资成长曲线展示、里程碑成就解锁，帮助您量化每一次职业进阶'
    }
  },
  {
    path: '/fixed-expenses',
    component: () => import('@/components/Tools/FixedExpenses/FixedExpenses.vue'),
    name: 'fixed-expenses',
    meta: {
      title: "每月固定开销",
      keywords: '固定开销,每月开销,订阅管理,扣款日,房租,贷款,保险,预算管理,刚性支出',
      description: '在线每月固定开销记录工具，支持房租/订阅/贷款/保险等周期性开销管理、扣款日提醒、分类汇总、月度与年度开销统计，帮助你清晰掌控每月刚性支出'
    }
  },
  {
    path: '/price-comparison/',
    component: () => import('@/components/Tools/PriceComparison/PriceComparison.vue'),
    name: 'priceComparison',
    meta: {
      title: "物品比价",
      keywords: '物品比价,价格对比,购物比价,淘宝京东拼多多比价,1688,最低价,实付价,运费,优惠,最终价',
      description: '在线物品比价工具，记录同一商品在淘宝、京东、拼多多、1688、官网、线下等不同平台的售价与最终实付价，自动找出最低价、标记最终购买平台与备注，支持统计节省金额、分类汇总与数据导出。'
    }
  },
  {
    path: '/shopping-list/',
    component: () => import('@/components/Tools/ShoppingList/ShoppingList.vue'),
    name: 'shoppingList',
    meta: {
      title: '购物清单',
      keywords: '购物清单,买菜清单,采购清单,已购买,购物记录,预算',
      description: '在线购物清单工具，支持创建多个清单，记录数量、重量、预计与实际花费，随时标记已购买并导出清单。'
    }
  },
  {
    path: '/food-log/',
    component: () => import('@/components/Tools/FoodLog/FoodLog.vue'),
    name: 'foodLog',
    meta: {
      title: "今日吃啥",
      keywords: '今日吃啥,食物记录,饮食记录,卡路里,三餐,早餐,午餐,晚餐,加餐,体重管理',
      description: '在线食物记录工具，按早/中/晚/加餐分组记录今天吃了什么，可选填入估算卡路里，自动统计今日总条数与总卡路里，帮你清晰掌握每日饮食摄入。'
    }
  },
  {
    path: '/calculator',
    component: () => import('@/components/Tools/Calculator/Calculator.vue'),
    name: 'calculator',
    meta: {
      title: "在线计算器",
      keywords: "在线计算器,科学计算器,科学计算,三角函数,对数,阶乘,进制转换,二进制,八进制,十进制,十六进制,DEG,RAD,角度",
      description: "在线计算器：支持科学计算（sin/cos/tan/ln/log/sqrt/n!/^ 幂等）与 2/8/10/16 进制互转，含度/弧度切换、历史记录与记忆功能，纯前端运算保护隐私。",
    }
  },
  {
    path: '/compound-interest/',
    component: () => import('@/components/Tools/CompoundInterest/CompoundInterest.vue'),
    name: 'compoundInterest',
    meta: {
      title: '复利计算器',
      keywords: '复利计算器,复利计算,定投计算器,复利终值,单利对照,72法则,年化利率,本金倒推,投资年限,复利频率',
      description: '在线复利计算器：输入本金、年利率、年限与定投，实时计算复利终值并对照单利；支持倒推本金/年限/利率、年度明细表与增长曲线，纯前端运算保护隐私。',
    }
  },
  {
    path: '/code-image/',
    component: () => import('@/components/Tools/CodeImage/CodeImage.vue'),
    name: 'codeImage',
    meta: {
      title: "高亮代码生成图片",
      keywords: "代码高亮,代码截图,代码转图片,语法高亮,highlight.js,代码分享,代码海报,代码长图,代码图片,代码主题,代码字体,代码png",
      description: "在线代码高亮生成图片工具，支持 JS/TS/Python/Go/Java/Rust/C++ 等 190+ 语言，可选 GitHub/Night/Monokai/Atom One Dark 等 8 套主题，自定义字体、字号、内边距、圆角与水印，纯前端 html2canvas 截图，保护隐私。",
    }
  },
  {
    path: '/doodle-pad/',
    component: () => import('@/components/Tools/DoodlePad/DoodlePad.vue'),
    name: 'doodlePad',
    meta: {
      title: "在线涂鸦画板",
      keywords: "在线涂鸦画板,在线画板,网页画板,无限画布,涂鸦,画图,白板,画笔,橡皮,压感,撤销,重做,下载PNG,透明背景",
      description: "在线无限画布涂鸦画板，支持平移缩放、画笔/橡皮切换、10 种预设颜色+拾色器、可调画笔与橡皮粗细、数位板压感、笔画级撤销/重做、透明背景，按内容自动裁剪导出 PNG 或复制到剪贴板，纯前端实现，鼠标 / 触摸均可，隐私安全。",
    }
  },
  {
    path: '/logic-training',
    component: () => import('@/components/Tools/LogicTraining/LogicTraining.vue'),
    name: 'logic-training',
    meta: {
      title: "逻辑思维训练",
      keywords: '逻辑思维,思维训练,逻辑推理,真话谎话,数学思维,序列推理,智力题,思维游戏',
      description: '逻辑思维训练工具，包含真话谎话题、逻辑推理题、数学思维题、序列推理题等多种题型，支持难度选择和详细解析，锻炼逻辑思维能力和严谨性'
    }
  },
  {
    path: '/mao-quotes',
    component: () => import('@/components/Tools/MaoQuotes/MaoQuotes.vue'),
    name: 'mao-quotes',
    meta: {
      title: "毛选名句卡片",
      keywords: '毛选名句,毛泽东选集,经典语录,励志名言,红色经典,毛主席语录',
      description: '精选《毛泽东选集》经典名句，精致卡片展示，涵盖革命实践、辩证思维、人生哲理，适合日常励志、学习思考与朋友圈分享'
    }
  },
  {
    path: '/bookmarks',
    component: () => import('@/components/Tools/Bookmarks/Bookmarks.vue'),
    name: 'bookmarks',
    meta: {
      title: "收藏夹/稍后读",
      keywords: '收藏夹,稍后读,书签管理,链接收藏,网页收藏,在线书签,标签分类',
      description: '在线收藏夹与稍后读工具，帮助您收藏和管理感兴趣的网页链接，支持标签分类、阅读状态标记和搜索筛选',
    }
  },
  {
    path: '/mock-data',
    component: () => import('@/components/Tools/MockData/MockData.vue'),
    name: 'mock-data',
    meta: {
      title: "Mock 数据生成器",
      keywords: 'Mock数据,假数据生成,测试数据,接口mock,faker,字段定义,Schema,JSON生成',
      description: '在线 Mock 数据生成器：可视化定义字段 Schema，支持 16 种类型（字符串、整数、邮箱、中文姓名、手机号、UUID、地址等），一键生成测试用 JSON 数据；预置用户/文章/商品示例；登录后自动同步配方至云端（Cloudflare D1），多端通用。',
    }
  },
  {
    path: '/season-scenery',
    component: () => import('@/components/Tools/SeasonScenery/SeasonScenery.vue'),
    name: 'season-scenery',
    meta: {
      title: "四季景色",
      keywords: '四季景色,季节变化,景点对比,风景图片,春天,夏天,秋天,冬天',
      description: '展示不同地方一年四季的变化，通过选择季节和地点，欣赏祖国大好河山的美丽景色，支持多个著名景点的四季照片对比',
    }
  },
  {
    path: '/oss-manager/',
    component: () => import('@/components/Tools/AliyunOssManager/AliyunOssManager.vue'),
    name: 'ossManager',
    meta: {
      title: "阿里云 OSS 在线管理器 - STS 临时凭证 + 在线编辑 + HTML 预览",
      keywords: '阿里云OSS,OSS管理,OSS在线编辑,STS临时凭证,AccessKey,RAM角色,Bucket,对象存储,在线编辑器,HTML预览,多Tab编辑器',
      description: '在线管理阿里云 OSS 对象存储，支持多 Bucket 配置、AccessKey AES-GCM 加密存储、阿里云 STS 临时凭证签发、文件浏览/上传/下载/删除、多 Tab 在线编辑器（HTML/Markdown/JSON/CSS/JS 实时预览）。登录后才能保存 AccessKey 等敏感凭证。'
    }
  },
  {
    path: '/life-trajectory/',
    component: () => import('@/components/Tools/LifeTrajectory/LifeTrajectory.vue'),
    name: 'lifeTrajectory',
    meta: {
      title: '人生轨迹 - 轻量私密生活记录工具',
      keywords: '人生轨迹,生活记录,心情记录,日记,随笔,mood,生活轨迹',
      description: '在线人生轨迹记录工具，登录后用一句文字 + 一个 emoji 记录当下的心情与想法，轨迹仅自己可见，按时间倒序展示，数据存储于 Cloudflare D1。'
    }
  },
  {
    path: '/retirement-countdown/',
    component: () => import('@/components/Tools/RetirementCountdown/RetirementCountdown.vue'),
    name: 'retirementCountdown',
    meta: {
      title: '退休倒计时',
      keywords: '退休倒计时,退休年龄,法定退休,延迟退休,社保,工龄',
      description: '在线退休倒计时工具，根据出生年月、性别与目标退休年龄，实时计算距离退休还有多少天、多少小时、多少分钟，自动拆解为剩余年/月/日，并支持本地保存与法定退休年龄提示。'
    }
  },
  {
    path: '/generation-calculator/',
    component: () => import('@/components/Tools/GenerationCalculator/GenerationCalculator.vue'),
    name: 'generationCalculator',
    meta: {
      title: '辈分称谓计算',
      keywords: '辈分计算,亲戚称呼,称谓计算器,家谱树,亲属关系,堂表兄弟,家族辈分,叫法',
      description: '在线辈分称谓计算工具，以「我」为根的交互式家谱树，点击节点长出父母、兄弟姐妹、配偶、子女等分支，自动推导中国式亲戚称谓、辈分高低（长N辈/平辈/晚N辈）、直系/旁系/姻亲及父系母系，并给出对方对我的反向称呼，附辈分速查表。'
    }
  },
  {
    path: '/lights-out/',
    component: () => import('@/components/Tools/LightsOut/LightsOut.vue'),
    name: 'lightsOut',
    meta: {
      title: '点灯小游戏',
      keywords: '点灯游戏,Lights Out,点亮小游戏,灯泡游戏,益智游戏,逻辑推理,关灯游戏',
      description: '经典 Lights Out 点灯小游戏，在 5×5 灯泡棋盘上，点击任意一盏灯会切换自身和上下左右四盏邻居灯的状态，目标是熄灭所有灯泡。支持多种难度、撤销、提示和最佳纪录挑战。'
    }
  },
  {
    path: '/make24/',
    component: () => import('@/components/Tools/Make24/Make24.vue'),
    name: 'make24',
    meta: {
      title: '24 点（算 24）',
      keywords: '24点,算24,24点游戏,24 point,数学游戏,口算,益智游戏,加减乘除,四则运算,算术,儿童数学',
      description: '经典 24 点（算 24）数学游戏：系统随机发 4 张牌，玩家用 +、-、×、÷ 和括号将结果算成 24。提供三档难度、连击记录、参考解法提示与本局历史，规则简单但挑战思维。'
    }
  },
  {
    path: '/image-color-count/',
    component: () => import('@/components/Tools/ImageColorCount/ImageColorCount.vue'),
    name: 'imageColorCount',
    meta: {
      title: '图片颜色数统计',
      keywords: '图片颜色统计,颜色数量,取色器,调色板,图片分析,palette,color count',
      description: '在线统计一张图片中出现了多少种不同的颜色，支持采样步长与颜色量化（每通道 bit），按出现次数展示 Top N 调色板，可导出 JSON / CSV，全部在浏览器本地完成。'
    }
  },
  {
    path: '/world-records/',
    component: () => import('@/components/Tools/WorldRecords/WorldRecords.vue'),
    name: 'worldRecords',
    meta: {
      title: '世界之最 - 自然、地理、科技、文化世界纪录大全',
      keywords: '世界之最,世界纪录,吉尼斯,世界之最大全,地理之最,动物之最,科技之最,文化之最,自然之最',
      description: '在线世界之最大全工具，收录自然地理、国家、建筑、动物、植物、人体、科技、文化八大类的世界纪录数据，每条记录包含具体数值、所在地与背景介绍，支持关键词搜索与分类筛选。'
    }
  },

  // ===== 博客 =====
  {
    path: '/blog',
    component: () => import('@/components/Blog/BlogList.vue'),
    name: 'blog',
    meta: {
      title: '博客',
      keywords: '技术博客,开发技巧,工具教程,效率工具,在线工具博客',
      description: '工具站博客：开发技巧、工具使用教程与效率方法，边学边用，把工具用起来。',
    },
  },
  {
    // 写作/投稿页：前台登录用户投稿，管理员发文；需登录（守卫见 router/index.ts）
    path: '/blog/write',
    component: () => import('@/components/Blog/BlogEditor.vue'),
    name: 'blogWrite',
    meta: {
      title: '写文章',
      keywords: '写文章,投稿,博客创作',
      description: '撰写博客文章：管理员可直接发布，登录用户可投稿。',
    },
  },
  {
    // 动态路由：SEO meta 由 functions/_middleware.js 查库动态改写（见 _middleware.js）
    path: '/blog/:slug',
    component: () => import('@/components/Blog/BlogDetail.vue'),
    name: 'blogDetail',
    meta: {
      title: '博客文章',
      keywords: '技术博客,工具教程,开发技巧',
      description: '博客文章详情',
    },
  },

  // ===== 管理后台 =====
  // 由 AdminLayout 统一承载，自带侧栏与顶栏，绕过默认 App.vue 的 Header/Footer/Left。
  // 鉴权由 router/index.ts 的 beforeEach 守卫与后端 _middleware.js 双重把关。
  {
    path: '/admin',
    component: () => import('@/components/Admin/AdminLayout.vue'),
    name: 'admin',
    redirect: '/admin/dashboard',
    meta: {
      title: '管理后台',
      keywords: '管理后台',
      description: '后台管理：用户、积分、工具开关。',
    },
    children: [
      {
        path: 'dashboard',
        component: () => import('@/components/Admin/AdminDashboard.vue'),
        name: 'adminDashboard',
        meta: {
          title: '仪表盘',
          keywords: '后台仪表盘',
          description: '管理后台总览',
        },
      },
      {
        path: 'users',
        component: () => import('@/components/Admin/AdminUsers.vue'),
        name: 'adminUsers',
        meta: {
          title: '用户管理',
          keywords: '后台用户管理',
          description: '查看、禁用用户，调整积分',
        },
      },
      {
        path: 'storage',
        component: () => import('@/components/Admin/AdminStorage.vue'),
        name: 'adminStorage',
        meta: {
          title: '存储明细',
          keywords: '后台存储明细,存储空间使用',
          description: '按用户查看存储额度、已用与来源拆解，跟踪子站上传结算',
        },
      },
      {
        path: 'credits',
        component: () => import('@/components/Admin/AdminCredits.vue'),
        name: 'adminCredits',
        meta: {
          title: '积分流水',
          keywords: '后台积分流水',
          description: '查看所有积分变动记录',
        },
      },
      {
        path: 'redeem-codes',
        component: () => import('@/components/Admin/AdminRedeemCodes.vue'),
        name: 'adminRedeemCodes',
        meta: {
          title: '兑换码管理',
          keywords: '后台兑换码,积分兑换码,生成兑换码',
          description: '生成积分兑换码批次，查看兑换状态、兑换人与兑换时间',
        },
      },
      {
        path: 'redeem-code-batches',
        component: () => import('@/components/Admin/AdminRedeemCodeBatches.vue'),
        name: 'adminRedeemCodeBatches',
        meta: {
          title: '兑换码批次',
          keywords: '后台兑换码批次,兑换码批次管理',
          description: '按批次管理兑换码：复制全部、编辑备注、查看总量与已兑换',
        },
      },
      {
        path: 'tools',
        component: () => import('@/components/Admin/AdminTools.vue'),
        name: 'adminTools',
        meta: {
          title: '工具开关',
          keywords: '后台工具开关',
          description: '启用/禁用前台工具',
        },
      },
      {
        path: 'tool-usage',
        component: () => import('@/components/Admin/AdminToolUsage.vue'),
        name: 'adminToolUsage',
        meta: {
          title: '工具使用记录',
          keywords: '后台工具使用记录,用户工具行为',
          description: '查看用户工具使用明细、TOP 工具与 TOP 用户',
        },
      },
      {
        path: 'gateway',
        component: () => import('@/components/Admin/AdminAiGateway.vue'),
        name: 'adminAiGateway',
        meta: {
          title: 'AI 网关',
          keywords: '后台AI网关,统一AI接入,多厂商容灾',
          description: '统一 AI 网关：厂商接入、模型注册、调度组容灾链管理与调用调试',
        },
      },
      {
        path: 'generation-records',
        component: () => import('@/components/Admin/AdminGenerationRecords.vue'),
        name: 'adminGenerationRecords',
        meta: {
          title: '请求日志',
          keywords: '后台请求日志',
          description: '查看 AI 工具调用记录，按时间倒序',
        },
      },
      {
        path: 'ai-media-works',
        component: () => import('@/components/Admin/AdminAiMediaWorks.vue'),
        name: 'adminAiMediaWorks',
        meta: {
          title: 'AI 媒体作品',
          keywords: '后台AI媒体作品',
          description: '管理 AI 媒体作品：审核、通过、删除',
        },
      },
      {
        path: 'error-logs',
        component: () => import('@/components/Admin/AdminErrorLogs.vue'),
        name: 'adminErrorLogs',
        meta: {
          title: '错误日志',
          keywords: '后台错误日志',
          description: '查看 /api/* 失败请求，自动捕获 status>=400 的响应',
        },
      },
      {
        path: 'slow-query-logs',
        component: () => import('@/components/Admin/AdminSlowQueryLogs.vue'),
        name: 'adminSlowQueryLogs',
        meta: {
          title: '慢查询日志',
          keywords: '后台慢查询日志,SQL耗时',
          description: '查看超过阈值的 D1 SQL 调用，记录 SQL 文本 / 耗时 / 来源 / 路径',
        },
      },
      {
        path: 'friend-links',
        component: () => import('@/components/Admin/AdminFriendLinks.vue'),
        name: 'adminFriendLinks',
        meta: {
          title: '友链审核',
          keywords: '后台友情链接,友链审核',
          description: '审核用户提交的友情链接，通过后展示在全站页脚',
        },
      },
      {
        path: 'feedback',
        component: () => import('@/components/Admin/AdminFeedback.vue'),
        name: 'adminFeedback',
        meta: {
          title: '意见反馈',
          keywords: '后台意见反馈,用户反馈,需求池',
          description: '查看用户提交的反馈与建议，标记处理状态，形成需求池',
        },
      },
      {
        path: 'comments',
        component: () => import('@/components/Admin/AdminComments.vue'),
        name: 'adminComments',
        meta: {
          title: '评论管理',
          keywords: '后台评论管理,评论审核',
          description: '审核自建评论系统的用户评论，通过后展示在工具页',
        },
      },
      {
        path: 'blog/review',
        component: () => import('@/components/Admin/AdminBlog.vue'),
        name: 'adminBlogReview',
        meta: {
          title: '文章审核',
          keywords: '后台文章审核,博客投稿审核',
          description: '审核用户投稿文章，通过或驳回待审核内容',
        },
      },
      {
        path: 'blog',
        component: () => import('@/components/Admin/AdminBlog.vue'),
        name: 'adminBlog',
        meta: {
          title: '博客管理',
          keywords: '后台博客管理,博客审核,文章审核',
          description: '管理博客文章：发文、审核用户投稿、编辑、删除',
        },
      },
      {
        path: 'blog/write',
        component: () => import('@/components/Blog/BlogEditor.vue'),
        name: 'adminBlogWrite',
        meta: {
          title: '写文章',
          keywords: '后台写文章,发布文章',
          description: '撰写并发布博客文章，支持存草稿',
        },
      },
      {
        path: 'settings',
        component: () => import('@/components/Admin/AdminSettings.vue'),
        name: 'adminSettings',
        meta: {
          title: '站点设置',
          keywords: '后台站点设置,评论系统设置',
          description: '配置站点级开关，如评论系统切换（giscus / 自建评论）',
        },
      },
      {
        path: 'oauth-clients',
        component: () => import('@/components/Admin/AdminOAuth.vue'),
        name: 'adminOAuthClients',
        meta: {
          title: 'OAuth 应用',
          keywords: '后台OAuth应用,子站统一登录,OAuth客户端',
          description: '管理 OAuth2 客户端应用，为子站提供统一登录',
        },
      },
      {
        path: 'db-stats',
        component: () => import('@/components/Admin/AdminDbStats.vue'),
        name: 'adminDbStats',
        meta: {
          title: '数据统计',
          keywords: '后台数据统计,数据表行数',
          description: '查看所有数据表的行数与今日/7天/30天新增趋势',
        },
      },
    ],
  },
  // 新增 8 个实用工具路由
  {
    path: '/pdf-merge-split',
    component: () => import('@/components/Tools/PdfMergeSplit/PdfMergeSplit.vue'),
    name: 'pdf-merge-split',
    meta: {
      title: 'PDF 合并与拆分',
      keywords: 'PDF合并,PDF拆分,PDF重排,PDF旋转,图片转PDF,在线PDF工具',
      description: '在线合并多个 PDF、逐页缩略图预览旋转重排、按页码提取或逐页拆分打包 ZIP、多图合成 PDF，纯浏览器本地处理不上传',
    },
  },
  {
    path: '/table-convert',
    component: () => import('@/components/Tools/TableConvert/TableConvert.vue'),
    name: 'table-convert',
    meta: {
      title: 'Excel/CSV 多格式转换',
      keywords: 'Excel转Markdown,CSV转SQL,Markdown表格生成器,Excel转JSON,表格转换',
      description: '上传 Excel/CSV 或直接粘贴表格数据，一键转换为 Markdown 表格、SQL INSERT、JSON 数组、HTML 表格或标准 CSV',
    },
  },
  {
    path: '/mermaid-editor',
    component: () => import('@/components/Tools/MermaidEditor/MermaidEditor.vue'),
    name: 'mermaid-editor',
    meta: {
      title: 'Mermaid 流程图编辑',
      keywords: 'Mermaid在线编辑,流程图,时序图,ER图,甘特图,思维导图,Mermaid导出PNG',
      description: '在线编写与实时渲染 Mermaid 流程图、时序图、ER 图、甘特图与思维导图，支持多主题切换及高清 PNG/SVG 导出',
    },
  },
  {
    path: '/json-to-types',
    component: () => import('@/components/Tools/JsonToTypes/JsonToTypes.vue'),
    name: 'json-to-types',
    meta: {
      title: 'JSON 转代码类型',
      keywords: 'JSON转TypeScript,JSON转Go结构体,JSON转Java,JSON转Python,Zod Schema生成',
      description: '粘贴 JSON 自动递归推断结构，一键生成 TypeScript Interface/Type、Go Struct、Java Class、Python Dataclass 与 Zod Schema',
    },
  },
  {
    path: '/curl-to-code',
    component: () => import('@/components/Tools/CurlToCode/CurlToCode.vue'),
    name: 'curl-to-code',
    meta: {
      title: 'cURL 转代码',
      keywords: 'cURL转Fetch,cURL转Axios,cURL转Python,cURL转Go,cURL转PHP,Copy as cURL',
      description: '将浏览器 Copy as cURL 或终端 cURL 命令一键转换为 JS Fetch、Axios、Python Requests、Go net/http 与 PHP cURL 代码',
    },
  },
  {
    path: '/svg-optimizer',
    component: () => import('@/components/Tools/SvgOptimizer/SvgOptimizer.vue'),
    name: 'svg-optimizer',
    meta: {
      title: 'SVG 压缩与优化',
      keywords: 'SVG压缩,SVG优化,SVGO,SVG转DataURI,SVG转CSS背景',
      description: '纯前端剔除 SVG 注释、元数据与冗余属性，压缩小数精度，实时对比体积并一键复制 SVG、Data URI 与 CSS 背景代码',
    },
  },
  {
    path: '/timezone-converter',
    component: () => import('@/components/Tools/TimezoneConverter/TimezoneConverter.vue'),
    name: 'timezone-converter',
    meta: {
      title: '世界时区转换器',
      keywords: '世界时钟,时区转换,UTC转北京时间,美西时间,美东时间,夏令时换算',
      description: '全球主要城市实时时钟与滑动时间轴换算，自动处理夏令时（DST），一键复制多时区跨国会议时间对照表',
    },
  },
  {
    path: '/barcode-generator',
    component: () => import('@/components/Tools/BarcodeGenerator/BarcodeGenerator.vue'),
    name: 'barcode-generator',
    meta: {
      title: '条形码生成器',
      keywords: '条形码生成,CODE128,EAN13,UPC,批量条形码,条码下载',
      description: '支持 CODE128、EAN-13、EAN-8、UPC-A、CODE39、ITF-14 条形码在线生成，支持单条导出 PNG/SVG 及批量打包 ZIP 下载',
    },
  },
  // 新增第二批 8 个实用工具路由
  {
    path: '/pdf-watermark',
    component: () => import('@/components/Tools/PdfWatermark/PdfWatermark.vue'),
    name: 'pdf-watermark',
    meta: {
      title: 'PDF 文字水印',
      keywords: 'PDF水印,PDF加水印,PDF中文水印,防盗水印,在线PDF水印',
      description: '为合同、简历、证件扫描件 PDF 批量添加中文/英文斜向防盗文字水印，支持平铺与居中、角度透明度调节，纯本地处理不上传',
    },
  },
  {
    path: '/signature-pad',
    component: () => import('@/components/Tools/SignaturePad/SignaturePad.vue'),
    name: 'signature-pad',
    meta: {
      title: '电子手写签名板',
      keywords: '电子签名,手写签名,透明PNG签名,在线签字板,合同签名',
      description: '支持鼠标与触屏手写签名，自然笔锋平滑算法，一键导出自动裁剪留白的透明背景 PNG 或矢量 SVG',
    },
  },
  {
    path: '/split-bill',
    component: () => import('@/components/Tools/SplitBill/SplitBill.vue'),
    name: 'split-bill',
    meta: {
      title: 'AA 分账结算器',
      keywords: 'AA分账,聚餐分摊,旅游记账,多人分账计算器,最少转账次数',
      description: '多人聚餐、旅游、合租记账分摊，自动按最少转账次数计算最优结算方案，一键复制微信群账单文案',
    },
  },
  {
    path: '/screenshot-mockup',
    component: () => import('@/components/Tools/ScreenshotMockup/ScreenshotMockup.vue'),
    name: 'screenshot-mockup',
    meta: {
      title: '截图套壳美化',
      keywords: '截图美化,套壳工具,macOS边框,产品截图背景,Shots替代',
      description: '上传或粘贴产品截图，一键添加渐变背景、macOS 浅/深色窗口栏、圆角与柔和投影，支持多画布比例导出高清 PNG',
    },
  },
  {
    path: '/css-shadow',
    component: () => import('@/components/Tools/CssShadow/CssShadow.vue'),
    name: 'css-shadow',
    meta: {
      title: 'CSS 阴影与玻璃拟态',
      keywords: 'CSS阴影生成器,box-shadow,玻璃拟态,Glassmorphism,毛玻璃CSS',
      description: '可视化调试 CSS box-shadow 阴影与 Glassmorphism 毛玻璃拟态效果，内置设计预设并一键复制标准 CSS 代码',
    },
  },
  {
    path: '/color-contrast',
    component: () => import('@/components/Tools/ColorContrast/ColorContrast.vue'),
    name: 'color-contrast',
    meta: {
      title: 'WCAG 颜色对比度',
      keywords: '颜色对比度,WCAG检测,无障碍配色,AA标准,AAA标准',
      description: '依据 W3C WCAG 2.1 标准计算前景与背景色对比度比值，实时校验 AA/AAA 无障碍达标状态并预览文字可读性',
    },
  },
  {
    path: '/html-colors',
    component: () => import('@/components/Tools/HtmlColors/HtmlColors.vue'),
    name: 'html-colors',
    meta: {
      title: 'HTML 颜色表',
      keywords: 'HTML颜色,HTML Colors,CSS颜色代码,HEX颜色表,网页配色,Google Sites颜色,RGB颜色',
      description: '收录 W3C 全部 140 种标准 HTML/CSS 命名颜色，支持色系筛选、搜索、自由取色、明暗色阶与一键复制 HEX/RGB/HSL 代码',
    },
  },
  {
    path: '/nginx-generator',
    component: () => import('@/components/Tools/NginxGenerator/NginxGenerator.vue'),
    name: 'nginx-generator',
    meta: {
      title: 'Nginx 配置生成器',
      keywords: 'Nginx配置生成,反向代理配置,HTTPS配置,SPA try_files,nginx.conf',
      description: '可视化生成生产级 Nginx 站点配置，支持反向代理、前端 SPA、HTTPS 跳转、HTTP/2、Gzip、WebSocket 与 CORS 跨域',
    },
  },
  {
    path: '/text-extractor',
    component: () => import('@/components/Tools/TextExtractor/TextExtractor.vue'),
    name: 'text-extractor',
    meta: {
      title: '文本信息批量提取',
      keywords: '批量提取URL,提取邮箱,提取手机号,提取IP,日志提取,正则提取',
      description: '从杂乱日志或长文档中一键批量提取 URL、邮箱、手机号、IPv4、日期、数字或自定义正则内容，支持去重排序与导出',
    },
  },
  // 新增第三批 6 个实用工具路由
  {
    path: '/screen-test',
    component: () => import('@/components/Tools/ScreenTest/ScreenTest.vue'),
    name: 'screen-test',
    meta: {
      title: '屏幕坏点与刷新率检测',
      keywords: '屏幕坏点检测,显示器测试,漏光测试,刷新率检测,Hz测试',
      description: '全屏纯色切换检测显示器坏点、亮点与漏光，提供 256 级灰阶、彩条、网格测试并实时检测屏幕刷新率（Hz）。',
    },
  },
  {
    path: '/keyboard-test',
    component: () => import('@/components/Tools/KeyboardTest/KeyboardTest.vue'),
    name: 'keyboard-test',
    meta: {
      title: '键盘测试与打字测速',
      keywords: '键盘按键测试,全键无冲测试,机械键盘测轴,打字测速,WPM测试',
      description: '可视化键盘逐键触发检测与全键无冲（NKRO）测试，实时显示键码，内置中英文打字速度 WPM 与准确率测试。',
    },
  },
  {
    path: '/video-frame-capture',
    component: () => import('@/components/Tools/VideoFrameCapture/VideoFrameCapture.vue'),
    name: 'video-frame-capture',
    meta: {
      title: '视频帧高清截取',
      keywords: '视频截帧,视频封面提取,MP4截取图片,视频逐帧截图',
      description: '本地视频封面提取工具，支持时间轴与逐帧微调定位，按原画质导出无损 PNG 或高清 JPG 并支持多帧打包 ZIP 下载。',
    },
  },
  {
    path: '/docker-compose-gen',
    component: () => import('@/components/Tools/DockerComposeGen/DockerComposeGen.vue'),
    name: 'docker-compose-gen',
    meta: {
      title: 'Docker Compose 生成器',
      keywords: 'Docker Compose生成,docker-compose.yml,MySQL Docker,Redis Docker,Nginx Docker',
      description: '可视化勾选 Nginx、MySQL、PostgreSQL、Redis、MongoDB 服务并配置端口与密码，一键生成标准 docker-compose.yml。',
    },
  },
  {
    path: '/zero-width-watermark',
    component: () => import('@/components/Tools/ZeroWidthWatermark/ZeroWidthWatermark.vue'),
    name: 'zero-width-watermark',
    meta: {
      title: '零宽字符盲水印',
      keywords: '零宽字符加密,文本盲水印,隐写术,文字防泄密溯源,清除零宽字符',
      description: '利用不可见 Unicode 零宽字符将追踪标识或秘密文本隐写进普通文案中，支持一键解码溯源与清除零宽字符。',
    },
  },
  {
    path: '/jsonpath',
    component: () => import('@/components/Tools/JsonPath/JsonPath.vue'),
    name: 'jsonpath',
    meta: {
      title: 'JSONPath 在线查询',
      keywords: 'JSONPath在线测试,JSON字段提取,JSON查询工具,JSON过滤',
      description: '使用 JSONPath 表达式从复杂嵌套 JSON 中实时提取目标字段，支持通配符、切片、深度递归与条件过滤，支持去重导出。',
    },
  },
  {
    path: '/gjson',
    component: () => import('@/components/Tools/GjsonQuery/GjsonQuery.vue'),
    name: 'gjson',
    meta: {
      title: 'GJSON 在线查询',
      keywords: 'GJSON在线测试,GJSON语法,JSON数组字段提取,JSON按行提取,tidwall gjson',
      description: '使用 GJSON 匹配规则从 JSON 数组中快速提取目标字段，默认一行一个输出，支持条件过滤、管道修饰符、结果去重与一键导出。',
    },
  },
  { path: '/privacy-mask', component: () => import('@/components/Tools/LocalTools/LocalTools.vue'), name: 'privacy-mask', meta: { title: '截图隐私遮挡', keywords: '截图隐私遮挡', description: '框选遮挡截图敏感信息并复制或下载' } },
  { path: '/excel-compare', component: () => import('@/components/Tools/LocalTools/LocalTools.vue'), name: 'excel-compare', meta: { title: 'Excel 两表核对', keywords: 'Excel 两表核对', description: '按匹配列核对两份表格并导出差异' } },
  { path: '/subtitle-timing', component: () => import('@/components/Tools/LocalTools/SubtitleTiming.vue'), name: 'subtitle-timing', meta: { title: '字幕时间轴调整', keywords: '字幕时间轴调整', description: '调整 SRT 和 VTT 字幕时间并导出' } },
  { path: '/batch-rename', component: () => import('@/components/Tools/LocalTools/LocalTools.vue'), name: 'batch-rename', meta: { title: '批量文件重命名', keywords: '批量文件重命名', description: '批量预览文件名并打包下载' } },
  { path: '/json-schema', component: () => import('@/components/Tools/LocalTools/LocalTools.vue'), name: 'json-schema', meta: { title: 'JSON Schema 校验', keywords: 'JSON Schema 校验', description: '使用 JSON Schema 校验数据并定位错误' } },
  { path: '/calendar-ics', component: () => import('@/components/Tools/LocalTools/LocalTools.vue'), name: 'calendar-ics', meta: { title: '日历邀请生成器', keywords: '日历邀请生成器', description: '生成包含时区和活动信息的 ICS 日历邀请' } },
  { path: '/image-ocr', component: () => import('@/components/Tools/LocalTools/LocalTools.vue'), name: 'image-ocr', meta: { title: '图片文字识别 OCR', keywords: '图片文字识别 OCR', description: '在浏览器本地识别图片中的中英文文字' } },
  // 重定向：404 通配必须放在路由数组末尾（虽然 vue-router 4 按特异性评分匹配、
  // 放在中间也能工作，但依赖该实现细节，改写/升级路由时易出隐蔽 404）
  {
    path: '/:pathMatch(.*)*',
    redirect: '/404',
    name: 'Any',
  },
]
