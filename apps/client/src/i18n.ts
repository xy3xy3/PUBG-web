// Use English UI labels as keys. IDs, key bindings and player names stay untouched.
const chinese:Record<string,string>={
  'Footstep listening test':'楼层听声盲测','Same floor behind wall':'同层隔墙','Floor above':'楼上','Stairway':'楼梯',
  'Listen on headphones. Nine clips from the same training building, with no location hints until you finish.':'建议戴耳机。9 段声音都来自训练场同一栋楼，全部答完才揭晓位置。',
  'Locations identified: {0} / {1}':'辨对位置：{0} / {1}','{0} · You chose {1}':'实际：{0} · 你的选择：{1}',
  'Start a new round':'重新开始','Audio unavailable. Check sound output and try again.':'无法播放。请检查音频输出或音量，再试一次。',
  'Playing footsteps…':'正在播放脚步…','Clip {0} / {1}':'第 {0} / {1} 段','Replay footsteps':'重听脚步','Play footsteps':'播放脚步',
  'Empty reload':'空仓换弹','1 left':'余 1 发换弹',Stow:'收起','Draw 1':'一号位掏出','Draw 2':'二号位掏出','Draw 3':'三号位掏出',
  'Partial reload':'战术换弹','Loading rounds':'逐发装填','Drawing weapon':'掏出',
  deploy:'正在展开',fold:'正在收纳',
  'Unfold bike':'展开自行车','Launch raft':'展开橡皮艇','Pack bike':'收起自行车',
  'Face open water from shore or the surface':'请在岸边或水面朝向开阔深水区',
  'Face clear, level ground':'请面向平坦空地',
  'Stop and empty the bike and make room in your pack':'请先停车、下车并确认背包空间足够',
  'You knocked down':'你击倒了','You eliminated':'你击杀了',
  'No compatible weapon':'当前装备没有可用的配件槽','Already equipped':'已装有相同配件',
  'Not enough pack space':'背包空间不足',
  'Ctrl + drag: choose · Alt + right-click: take half':'Ctrl 拖动选数量 · Alt 右键取回一半',
  Trunk:'后备箱','Store in trunk':'存入后备箱','Trunk full':'后备箱空间不足','Finish current action first':'请先完成当前动作',
  'Drop outside the vehicle':'拖到这里丢至车外',
  'Star charge':'星辉能量','Air supply':'空投限定','Sealed charge':'不可补充',
  'Rift bloom':'裂隙脉冲',Near:'近档',Mid:'中档',Far:'远档',
  'Tire condition':'轮胎耐久',Fuel:'油量','Gas can':'汽油桶',refuel:'加油中',
  'Stop in or beside a vehicle with room for fuel':'请先停车，在车内或车旁为未加满的车加油',
  'Tap forward to paddle':'连点前进助划',Paddle:'划桨',
  Motorcycle:'双座摩托','Rear seat: SMG or pistol':'后座仅限冲锋枪或手枪',
  'Inflatable boat':'橡皮艇','Mountain bike':'山地自行车',
  Jeep:'吉普','Sports coupe':'双人跑车',Sedan:'轿车',Buggy:'蹦蹦',Motorboat:'汽艇','Motor glider':'动力滑翔机',
  Flooded:'进水熄火',Handbrake:'手刹','Toggle engine':'启动／关闭引擎','Engine off':'引擎已关闭','Handbrake on':'手刹已拉起',Braking:'制动中',Accelerating:'加速中',Rolling:'翻滚中',Overturned:'已翻车',
  'Land to exit':'降落后离开',Throttle:'油门','Increase throttle':'增加油门','Decrease throttle':'减少油门',
  Pitch:'俯仰',Bank:'侧倾',Lift:'抬头起飞','Pitch / Bank':'俯仰 / 侧倾',
  'Hold breath':'屏息','Holding breath':'屏息中','Catching breath':'恢复呼吸中','Release to reset':'松开按键重置',
  'Right vehicle':'扶正载具','Recovery blocked':'车内有人或空间不足','Brake':'脚刹',
  'Burst pistol':'连发手枪','Heavy pistol':'重型手枪',
  'Mist projector':'烟雾投射器','Mist capsule':'烟雾胶囊',
  'Repair your helmet':'修复自己的头盔','Repair your vest':'修复自己的防弹衣',
  'Repair ally helmet':'修复队友头盔','Repair ally vest':'修复队友防弹衣','Repair vehicle':'修复车身',
  'Remove tire':'拆下轮胎','Fit spare tire':'安装备胎','Aim button':'瞄准键',
  'Free slot 4 to remove this tire':'先腾空 4 号栏再拆轮胎','Carry a spare tire in slot 4':'请先在 4 号栏携带备胎',
  'Aim at a vehicle, wheel or ally':'对准载具、车轮或队友','Point at a missing or flat tire':'对准缺轮处或损坏的车轮',
  'Repair kit':'维修盒','Spare tire':'备用轮胎',repair:'维修中',Utility:'辅助工具',
  'Frying pan':'平底锅',Crowbar:'撬棍',Pickaxe:'镐子',
  'Vertical grip':'垂直握把','Thumb grip':'拇指握把','Half grip':'半截握把','Tilted grip':'倾斜握把','Light grip':'轻型握把',
  'Cheek pad':'托腮板','Ammo loops':'子弹袋',Choke:'收束器',Duckbill:'鸭嘴枪口','Quickdraw mag':'快速弹匣','Extended quickdraw mag':'快速扩容弹匣',
  Compensator:'补偿器','Muzzle brake':'制退器','Flash hider':'消焰器',
  'Indoor Range':'室内靶场','Choose a distance to enter or clear the board.':'选距离进入靶位或清空记录。',
  'End indoor practice':'结束室内练习','Recent impacts':'最近命中分布',
  '30s challenges':'30 秒挑战','Moving target':'移动靶','Random pop-ups':'随机弹出靶','End challenge':'结束挑战',
  'Return to range with current gear. One trace per shot.':'带当前装备回靶场，每次只计首条轨迹。','Ready in {0}':'准备 · {0}',
  'Local best':'本机最佳','New local best':'刷新本机纪录','First hit':'首次命中',Hits:'次命中',Accuracy:'命中率',
  'Try again':'再来一轮','Challenge ended':'已离开挑战区，挑战结束',
  'Range bench':'训练配装','Apply loadout':'应用配装',None:'无','Vertical kick':'垂直后坐','Horizontal kick':'水平后坐','First kick':'首发后坐',Recovery:'回正速度','ADS speed':'开镜速度',Shake:'镜头抖动',Spread:'散布',
  'Test pattern':'模拟散点','Current setup':'当前配装','Base setup':'裸装','Live group':'实射方向','Target gear':'目标防具','Per pellet':'单颗伤害',Distance:'距离',
  'No optic slot':'不支持瞄具',
  'Scatter summary':'散点统计',Simulation:'游戏模拟',Setup:'配装',First:'首发','First 5':'前 5 发','First 20':'前 20 发',
  'Pin comparison':'固定对比',Unpin:'取消固定',Pinned:'已固定','Clear pins':'清空固定','Copy table':'复制表格','Table copied':'已复制表格',
  'Keep this setup while browsing other models':'切换型号后仍保留当前配装的对比结果',
  'Width × height · plot units (×1000). Five runs pooled. Missing samples: —':'横宽 × 纵高 · 图表单位（原坐标 ×1000）。合并 5 轮各自的前 N 个点，样本不足显示 —。',
  'In-game directions for this model, not hits. {0} samples, all setups.':'局内记录为该型号最近 {0} 个方向点，不区分配装，并非命中位置。',
  'Direction spread is independent of distance.':'图表方向宽高不随距离变化。',
  Model:'型号',Velocity:'初速','Test in range':'进入训练场',Movement:'移动状态','Arena primary':'竞技主武器','No shots':'暂无记录',
  'Preset saved':'配装已保存','Save failed':'保存失败',
  'Set slot 1':'设为 1 号位','Set slot 2':'设为 2 号位','Reset loadout':'恢复初始装备',
  'Increase {0}':'增加{0}','Decrease {0}':'减少{0}','Reduce supplies first':'请先减少药品或投掷物数量',
  'Starting supplies':'开局补给',Medicines:'药品',Remaining:'剩余','{0} each':'每件占 {0}',
  Ammo:'弹药',Throwables:'投掷物',Attachments:'配件','Other items':'其他道具',
  'The pack reserves {0} for automatic supplies. Team, free-for-all and training only.':'已为自动补给预留 {0} 容量。仅适用于团队竞技、个人战和训练场。',
  'Medicine defaults were reduced to fit your saved pack.':'已保留原有配装，并按剩余容量减少默认药品数量。',
  head:'头部',chest:'胸部',abdomen:'腹部',arm:'手臂',leg:'腿部',Helmet:'头盔',Armor:'护甲',Durability:'耐久','Gear level':'装备等级','All classes':'全部类别',
  'Loadout equipped':'配装已应用','Range unavailable':'请结束当前动作后再配装','Shots':'发','Grip comparison':'握把对比','Hip fire':'腰射','Moving':'移动中','Stationary':'静止',
  Language:'语言',Play:'开始游戏',Rooms:'房间',Armory:'装备库',Career:'战绩',Settings:'设置',Close:'关闭',Done:'完成',Save:'保存',Cancel:'取消',Confirm:'确认',
  'Edit callsign':'编辑昵称',Callsign:'昵称',Mute:'静音',Unmute:'取消静音','Season 01':'第 01 赛季','Cold Front':'寒锋',
  'Enter fullscreen':'进入全屏','Exit fullscreen':'退出全屏','Fullscreen unavailable':'当前无法切换全屏',
  'Battle Royale':'生存竞技','Team Deathmatch':'团队竞技','Training Ground':'训练场','Skeld Island':'斯凯尔德岛',Switchyard:'调车场',Breakwater:'防波堤',Foundry:'铸造厂',
  'Free for All':'个人战','10 players':'10 人','Top score':'最高分',
  'Relay City':'中继城','Fen Station':'沼泽车站','Cinder Port':'烬港','Crown Camp':'王冠营地',Slipway:'船台','North Array':'北方阵列',Haven:'避风港','West Yard':'西部货场',Drift:'漂流镇',
  'Twin Stacks':'双烟囱',Gantry:'高架桥',Condensers:'冷凝区','Turbine Hall':'涡轮大厅',Dispatch:'调度室',Depot:'仓库',Range:'靶场',Vaults:'翻越区',Garage:'车库',
  Airstrip:'滑翔跑道',Circuit:'环形赛道',Parkour:'障碍跑酷','Long Range':'远距靶场',Lagoon:'潜水湾','Drop Zone':'降落区',
  'Fast travel':'快速传送','Tap to travel':'点地图传送',Skydive:'跳伞训练',
  'Travel while idle on foot or swimming.':'在地面步行或游泳时，结束其他动作即可传送。',
  'Change arena':'切换地图',Solo:'单排',Duo:'双排',Squad:'四排',Practice:'练习','Local AI':'本地人机','Online + AI':'联网混合',Online:'在线',
  Offline:'离线',
  'Local only':'仅本地','Offline ready':'可离线游玩','Find match':'开始匹配',Deploy:'进入游戏','Match settings':'对局设置','Create room':'创建房间',
  Mode:'模式',Visibility:'可见性',Public:'公开',Private:'私密',Connection:'连接方式','Local match':'本地对局','Online matchmaking':'在线匹配',
  'Team size':'队伍人数',Arena:'地图',Roster:'阵容','Fill with AI':'人机补位','Players only':'仅真人','AI difficulty':'人机难度',Difficulty:'难度',
  Easy:'简单',Normal:'普通',Hard:'困难',easy:'简单',normal:'普通',hard:'困难','Starting loadout':'初始装备','Set TDM loadout':'设为团队竞技初始装备',
  Damage:'伤害',Rate:'射速',Capacity:'容量',Connected:'已连接','Loading terrain':'加载地形',Loading:'加载中',deployed:'人已加入',
  'Match assets unavailable':'无法加载对局资源','Match menu':'对局菜单',Paused:'暂停',Resume:'继续游戏',Scoreboard:'记分板','Leave match':'离开对局','Next loadout selected':'已选择下次重生装备',
  'Room invitation':'房间邀请','Room code or link':'房间码或邀请链接',Join:'加入','Public rooms':'公开房间','Game mode':'游戏模式','All modes':'所有模式',
  'Room roster':'房间阵容','Any roster':'所有阵容','AI fill':'人机补位','AI: {0}':'人机：{0}','Refresh rooms':'刷新房间','Match server unavailable':'对局服务器不可用',
  'No matching rooms':'没有符合条件的房间','No public rooms available':'暂无公开房间','Team selection':'选择队伍','Team {0}, {1} of {2} seats taken':'第 {0} 队，已加入 {1} / {2} 人',
  Reconnecting:'正在重连',Ready:'已准备',Waiting:'未准备',You:'你','Make {0} host':'转让房主给 {0}','Remove {0}':'移除 {0}',
  'Deploying in {0}s':'{0} 秒后开始','Waiting for opponents':'等待对手','{0} / {1} ready':'{0} / {1} 已准备','Match lobby':'对局大厅',Matchmaking:'匹配中',
  'Copy room code':'复制房间码','Copy invite link':'复制邀请链接','Hide room settings':'收起房间设置','Room settings':'房间设置','{0} AI slots':'{0} 个人机席位',
  'Remove {0} from this room?':'确定将 {0} 移出房间吗？','Make {0} the room host?':'确定将房主转让给 {0} 吗？',Leave:'离开','Cancel ready':'取消准备','Ready up':'准备',
  'Invite link copied':'邀请链接已复制','Room code copied':'房间码已复制','Invalid room code':'房间码无效','Connecting to match server':'正在连接对局服务器',
  'Only the custom room host can do that':'只有自定义房间的房主可以操作','Match already started':'对局已开始','Invalid bot settings':'人机设置无效','Invalid room visibility':'房间可见性设置无效',
  'Select another room member':'请选择其他成员','Removed from room by host':'房主已将你移出房间','Member is disconnected':'该成员已断开连接','Team unavailable':'无法加入该队伍',
  'Leave your current room first':'请先退出当前房间','Room not found, full or already in play':'房间不存在、已满或已开局','Invalid game mode or arena':'模式或地图无效','Server full':'服务器已满',
  Controls:'操作',Sensitivity:'灵敏度',Graphics:'画面',Audio:'声音',Action:'操作',Primary:'主按键',Secondary:'备用按键',Behavior:'触发方式',primary:'主按键',secondary:'备用按键',behavior:'触发方式',
  'Key Bindings':'按键绑定',Gameplay:'游戏性','On foot':'步行',Combat:'战斗',Items:'物品',Vehicles:'载具',Interface:'界面',
  'Select frag grenade':'选择破片手雷','Select smoke grenade':'选择烟雾弹','Select flashbang':'选择震爆弹',
  'Select incendiary':'选择燃烧瓶','Select blue-field grenade':'选择蓝圈手雷',
  'Auto-run':'自动奔跑',Kick:'踢腿','Ready melee throw':'准备投掷近战物品','Repair equipment':'使用维修套件',
  'Glider throttle up':'滑翔机增加油门','Glider throttle down':'滑翔机减小油门',
  'Use med kit':'使用医疗箱','Use first aid kit':'使用急救包','Use bandage':'使用绷带',
  'Drink energy drink':'喝能量饮料','Use painkillers':'使用止痛药','Use adrenaline syringe':'使用肾上腺素',
  'Toggle mute':'切换静音','Zoom map in':'放大地图','Zoom map out':'缩小地图','Reset map zoom':'重置地图缩放',
  'Clear map marks':'清除地图标记','Append route modifier':'追加路线组合键',
  'Right-click to pin · {0} + right-click adds a stop':'右键标点 · {0} + 右键添加路径点','Right-click to pin':'右键标点',
  'PUBG tutorial layout':'PUBG 教学键位','Undo preset':'撤销预设','Apply preset':'应用预设','Restore bindings':'恢复键位',
  'Key preset applied':'已应用键位预设','Bindings restored':'已恢复键位','No key backup found':'未找到键位备份',
  'No key changes':'键位没有变化',Unbound:'未绑定',Current:'当前',After:'更改后',
  'Conflicting bindings will be cleared. Applying saves your current bindings and aim input for one undo.':'会清除冲突的绑定。应用前将备份当前键位和瞄准方式，仅保留最近一次备份。',
  'Restore all bindings and aim input from before the last preset. This replaces later key edits.':'恢复上次应用预设前的全部键位和瞄准方式。之后手动调整的键位也会被覆盖。',
  'Find action or key':'搜索操作或按键','No bindings found':'没有匹配的操作','Uses {0}':'沿用「{0}」键',
  'Choose Alt, Shift, Ctrl or Meta':'请选择 Alt、Shift、Ctrl 或 Meta','Choose a keyboard key':'请按键盘上的键',
  'Choose a key or mouse button to hold':'请选择可以按住的按键或鼠标键',
  'Press a key or mouse button':'按下键盘键或鼠标键','Clear binding':'清除绑定',
  'Driver seat':'驾驶座','Front passenger':'副驾驶座','Rear left seat':'后排左座','Rear right seat':'后排右座',
  'Third-person camera':'第三人称镜头','Follow lean':'跟随探身','Right shoulder':'固定右肩','Left shoulder':'固定左肩','Last peek shoulder':'记住最近探身侧','Last aim shoulder':'记住最近肩视侧',
  'Quality preset':'画面预设','Field of view':'视野',Effects:'画面效果',Mouse:'鼠标',Optics:'瞄具',
  'Browser-hosted room':'房主托管房间','Host a WebRTC room':'创建 WebRTC 私房','Connecting to browser host':'正在连接房主','Starting browser host':'正在创建房主私房',
  'Friends only. Trying a direct connection may reveal your IP to the other peer.':'仅好友可加入。尝试直连时，对方可能看到你的 IP 地址。',
  'Private room for up to four people. Direct peers may see each other’s IP addresses. Keep the host tab open.':'私房最多 4 位真人。直连时彼此可能看到 IP 地址。房主请保持网页打开。',
  'The match ends if the host closes the page.':'房主关闭网页后，对局结束。',
  'Invalid peer invite':'WebRTC 邀请码无效','Peer service unavailable':'房间信令服务不可用',
  'Peer room disconnected':'已与 WebRTC 私房断开','Peer room timed out':'连接 WebRTC 私房超时',
  'Invalid peer room response':'私房服务返回了不兼容的数据','Host session ended':'房主已结束对局',
  'Host disconnected':'已与房主断开','Room closed or removed by host':'房间已关闭，或你已被房主移出',
  'Invalid host data':'房主发送了不兼容的数据','Invalid host handshake':'与房主握手失败',
  'Invalid host lobby':'房主的大厅数据无效','Invalid host delta':'房主的对局更新数据无效',

  'WebRTC direct':'WebRTC 直连','Relay':'中继','Server relay':'服务器中继','Direct and relayed peers':'直连与中继并用','Hosting on this browser':'本机正在托管',
  Performance:'性能','Match frame rate limit':'帧率上限','95th-percentile frame time':'慢帧耗时（第 95 百分位）','Lobby GPU':'大厅 GPU','Match GPU':'对局 GPU','Show FPS in matches':'对局中显示帧率 (FPS)',
  'Decorative motion':'装饰动效','Use system setting':'跟随系统','Reduced':'减少动效','Full motion':'完整动效',
  'Dynamic resolution':'动态分辨率','3D buffer':'3D 渲染尺寸',
  'Lowers 3D resolution during sustained frame drops. The resolution slider sets the ceiling.':'持续掉帧时自动降低 3D 分辨率，恢复后逐步调回。分辨率滑块设定上限。',
  'GPU renderer detected':'检测到 GPU 渲染器','Software rendering (CPU)':'软件渲染 (CPU)','GPU use unknown':'无法确认 GPU 加速','WebGL 2 unavailable':'WebGL 2 不可用',
  'Sound effects':'游戏音效',Environment:'环境音',Compass:'罗盘','Elimination feed':'淘汰信息',Minimap:'小地图',
  'Binding moved from {0}':'按键已从以下操作移至当前操作：{0}','Double tap':'双击',hold:'按住',toggle:'切换',tap:'点按','Reset {0}':'重置{0}',
  'Aim input':'瞄准方式',Separate:'独立按键','Tap ADS / Hold shoulder':'点按开镜 / 按住肩射','Tap shoulder / Hold ADS':'点按肩射 / 按住开镜','Auto pickup':'自动拾取',
  'Invert horizontal':'反转水平轴','Invert vertical':'反转垂直轴',low:'低',medium:'中',high:'高',off:'关闭','Shadow quality':'阴影质量','Anti-aliasing':'抗锯齿','Post-processing':'后期处理',
  'Import settings':'导入设置','Export settings':'导出设置','Reset all':'全部重置','Invalid settings file':'设置文件无效',
  '360° mouse calibration':'鼠标 360° 校准',
  'Choose a view. Start, move the mouse sideways the distance you want for one turn, then click to finish. Esc cancels.':'先选要校准的视角。开始后，沿水平方向移动你希望转一圈的距离，再单击结束。按 Esc 取消。',
  'Horizontal input units, not DPI or cm. ADS without focus. General scales all three views.':'按浏览器水平输入量计算，不代表 DPI 或厘米。开镜按未屏息计算。常规灵敏度会影响全部三种视角。',
  '{0} units / turn':'每圈 {0} 单位','Start sweep':'开始测量','Click to finish':'单击结束','ADS zoom':'开镜倍率',
  'Apply calibration':'应用校准','Move in one direction. Click to finish.':'向一侧平移，单击结束。','No changes until you apply.':'确认应用前不会改动设置。',
  'Repeat in one direction.':'请单向平移后重新测量。','Above the limit. Try a longer sweep.':'超出灵敏度上限，请增加平移距离。','Below the limit. Try a shorter sweep.':'低于灵敏度下限，请缩短平移距离。',
  'Applied {0}: {1}':'已应用{0}：{1}','Sweep cancelled.':'已取消测量。','Mouse lock unavailable. Allow pointer lock and try again.':'无法锁定鼠标。请允许浏览器锁定指针后重试。','Waiting for mouse lock…':'正在等待锁定鼠标…',
  General:'常规',Vertical:'垂直','Shoulder':'肩射',ADS:'开镜','FPP field of view':'第一人称视野','TPP field of view':'第三人称视野','Resolution (%)':'分辨率比例 (%)','View distance':'视距','Master volume':'主音量',
  Forward:'前进',Back:'后退',Left:'左移',Right:'右移',Sprint:'冲刺',Walk:'慢走',Jump:'跳跃','Vault / Climb':'翻越 / 攀爬',Crouch:'蹲下',Prone:'趴下',Dive:'下潜','Lean left':'左探身','Lean right':'右探身',
  'Free look':'自由观察',Perspective:'切换视角','Fire / Throw':'开火 / 投掷','Shoulder aim':'肩射','Aim down sights':'开镜',Reload:'换弹','Firing mode':'射击模式','Scope in':'放大','Scope out':'缩小',
  'Primary I':'主武器一','Primary II':'主武器二',Sidearm:'副武器',Melee:'近战',Throwable:'投掷物','Throwable wheel':'投掷物轮盘','Reload / Start timer':'换弹 / 开始计时','Toss style':'投掷方式',Holster:'收起武器',Interact:'互动',
  'Health':'生命值',
  '{0}, expected after use: {1}':'当前 {0}，预计使用后 {1}',
  'Medicine wheel':'药品轮盘','Click to use':'点击使用','Release to use':'松开使用','Cannot use':'暂不可用',
  'Move or scroll':'移动或滚轮','Drag to choose':'滑动选择','Tap to heal · Hold for wheel':'轻点治疗 · 长按打开药品轮盘',
  'Change seat':'切换座位',Heal:'治疗',Boost:'能量补给',Interrupt:'中断',Inventory:'物品栏','Tactical map':'战术地图','Next player':'下一位','Previous player':'上一位','Pause / Settings':'暂停 / 设置',
  'Open cache':'查看战利品箱','Open airdrop':'查看空投箱',Ground:'地面','Fits {0}':'可拿 {0}',
  'Right-click: take · Shift: half · Ctrl: choose':'右键拾取 · Shift 取半 · Ctrl 拆分',
  'Read only':'仅查看',
  'Drop':'丢弃','Split stack':'拆分堆叠',Empty:'空',Nearby:'附近',Airdrop:'空投',Cache:'战利品',Pack:'背包','Pack capacity':'背包容量',Equipped:'已装备',Quantity:'数量',Take:'拾取',
  'Incompatible slot':'无法放入该栏位','Next respawn':'下次重生',take:'拾取',drop:'丢弃',detach:'卸下',use:'使用',optic:'瞄具',tip:'枪口',grip:'握把',stock:'枪托',mag:'弹匣',
  Assault:'突击步枪',SMG:'冲锋枪',DMR:'精确射手步枪',Sniper:'狙击步枪',Shotgun:'霰弹枪',LMG:'轻机枪',Pistol:'手枪',single:'单发',auto:'全自动',burst:'连发',swing:'挥击',
  '5.56 mm':'5.56 毫米','7.62 mm':'7.62 毫米','9 mm':'9 毫米','12 gauge':'12 号霰弹',
  'Frag grenade':'破片手雷','Smoke grenade':'烟雾弹','Stun grenade':'震爆弹','Fire bottle':'燃烧瓶','Zone grenade':'蓝圈手雷','Time left':'剩余时间',Bandage:'绷带','First aid':'急救包','Med kit':'医疗箱',
  'Tactical stock':'战术枪托','Heavy stock':'重型枪托','Hip spread':'腰射散布','Weapon sway':'枪械摇晃',
  'Energy drink':'能量饮料',Painkillers:'止痛药',Adrenaline:'肾上腺素','Red dot':'红点瞄准镜',Holo:'全息瞄准镜',Silencer:'消音器',Stabilizer:'稳定器',Grip:'握把','Extended mag':'扩容弹匣',
  'Enlarge minimap':'放大小地图','Quick mark':'快捷标记',Route:'路线','Clear marks':'清除标记',
  'Enemy spotted':'发现敌人','Map pin':'固定标记',Supplies:'物资',Location:'位置',
  'Tap to place · Pinch to zoom':'轻点标记 · 双指缩放',
  'Right-click to pin · Alt + right-click adds a stop':'右键标点 · Alt + 右键添加路径点',
  'Zoom out':'缩小地图','Zoom in':'放大地图','Reset map':'重置地图','Remove waypoint':'清除标记',Passed:'已飞过','Closest pass':'最近点','Pass in {0}s':'{0} 秒后到达最近点','Exit in {0}s':'{0} 秒后强制跳伞',
  'Zone shrinks in {0}s':'安全区将在 {0} 秒后缩小',
  'Final zone':'最终圈','First zone':'首圈刷新',Shrinking:'缩圈中','Zone waiting':'等待','Blue zone damage':'蓝圈伤害','Phase {0}':'第 {0} 阶段',alive:'存活','Supply drop':'空投补给',Passenger:'乘客',Driver:'驾驶员',Downed:'已倒地',stand:'站立',crouch:'蹲姿',prone:'卧姿',plane:'机舱',fall:'自由落体',chute:'滑翔',air:'腾空',vault:'翻越',swim:'游泳',
  Surface:'水面',Air:'氧气','Low toss':'低抛','High toss':'高抛',Holstered:'已收起',Respawn:'重生','Outside zone':'安全区外',Protected:'保护中',land:'落地',climb:'攀爬',heal:'治疗',boost:'补充能量',throw:'投掷',cook:'准备投掷',revive:'救援',reload:'换弹',switch:'切换装备',
  'Cut chute':'脱离降落伞',
  'Above ground':'离地高度',Altitude:'海拔',Descent:'下降速度','Horizontal speed':'水平速度',
  'Exit vehicle (fall damage)':'下车（会摔伤）',
  'Deploy chute':'开伞','Slow down to exit':'减速后下车','Exit vehicle':'下车','Exit blocked':'出口被挡住','Enter vehicle':'上车','Close door':'关门','Open door':'开门',Resupply:'补给',Revive:'救援',
  Eliminations:'淘汰',Revives:'救援',Deaths:'死亡',Allies:'我方',Final:'最终比分','First to {0}':'先得 {0} 分',Rivals:'敌方',Down:'倒地',Active:'存活',Respawning:'重生中',Out:'已淘汰',teams:'支队伍',Rank:'排名',Team:'队伍',Status:'状态',
  K:'淘汰',D:'死亡',Rev:'救援',DMG:'伤害',Eliminated:'已淘汰',Victory:'胜利',Defeat:'失败',Draw:'平局','Team eliminated':'全队淘汰','Opponent forfeited':'对手弃权','Time expired':'时间结束','Score limit reached':'达到目标分数','Match complete':'比赛结束',
  Spectate:'观战','Play again':'再来一局',Lobby:'返回大厅','Match results':'对局结果',Summary:'概览',Survived:'生存时间',Duration:'时长','Eliminated by':'淘汰者','Watching ally':'正在观战队友',Spectating:'观战中',
  'Being revived by {0}':'{0} 正在救援你','Reviving {0}':'正在救援 {0}',
  Matches:'对局',Victories:'胜场','Recent matches':'近期对局',Map:'地图',Result:'结果',Time:'时间','No completed matches':'暂无对局记录'
}
for(const z of [2,3,4,6,8]){
  chinese[z+'x optic']=z+' 倍镜'
  chinese[z+'x Scope'+(z>4?' ('+z/2+'–'+z+'x)':'')]=z+' 倍镜'+(z>4?'（'+z/2+'–'+z+' 倍）':'')
}
for(const [en,zh] of Object.entries({Helmet:'头盔',Armor:'防弹衣',Pack:'背包'})){
  for(let i=1;i<=3;i++)chinese[en+' Lv.'+i]=i+' 级'+zh
}

export type Language='en'|'zh-CN'
export function preferredLanguage(saved:string|null,browser:string):Language{
  if(saved==='en'||saved==='zh-CN')return saved
  return /^zh(-|$)/i.test(browser)?'zh-CN':'en'
}
export let language:Language='en'
export function setLanguage(value:Language){
  language=value
  if(typeof document!=='undefined'){
    document.documentElement.lang=value
    document.title='Riftfall | '+t('Skeld Island')
    localStorage.setItem('riftfall.language',value)
  }
}

export function t(key:string,...args:(string|number)[]){
  const text=language==='zh-CN'&&Object.hasOwn(chinese,key)?chinese[key]:key
  return args.length?text.replace(/\{(\d+)\}/g,(_,i)=>String(args[+i])):text
}

export function promptLabel(label:string){
  if(label.startsWith('Enter vehicle: ')){
    const suffix=label.indexOf(' (')
    return t('Enter vehicle')+' · '+t(label.slice('Enter vehicle: '.length,suffix))+label.slice(suffix)
  }
  if(label.startsWith('Take ')){
    const [name,group]=label.slice(5).split(' (')
    return t('Take')+' '+t(name)+(group?' ('+group:'')
  }
  if(label.startsWith('Revive '))return t('Revive')+' '+label.slice(7)
  return t(label)
}
