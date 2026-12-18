# 《投票冰的啦》(Vote Brawl) — 開發與驗證日誌 (DEVLOG)

## v1.2.1（2026-12-18）— 造勢場合 HD-2D ＋ 2.5D 舞台畫面升級（方案 A＋B 示範）
- **通用 HD-2D 光影與材質升級**：於 [scene3d.js](js/scene3d.js) 啟用 `ACESFilmicToneMapping`、三點打光（`HemisphereLight`＋主方向光＋背面輪廓光）、依裝置分級陰影（PC 啟用 `PCFSoftShadowMap` 柔和即時陰影，手機維持高幀率並為所有角色、選民與空投加上接地接觸陰影 `contactShadow`）、新增 `InstancedMesh` 單次繪製粒子爆發／飄落系統 (`spawnBurst`) 與鏡頭震動 (`triggerShake`)。
- **立體宣傳戰車重製**：升級雙方誕生點「藍方／紅方戰車」，補齊底盤、保險桿、深色擋風玻璃、頭燈＋光暈、四輪輪胎輪圈、屋頂雙大聲公喇叭與閃爍警示燈。
- **造勢場合（夜市大舞台）2.5D ＋ 3D 全面重製**：
  - 新增 `assets/stages/rally_skyline.webp`（1344×756, ~99 KB）視差遠景天際線與雙層動態揮旗應援觀眾席（隨鏡頭產生視差與狂熱加速跳動）。
  - 主舞台重建為階梯底座、金屬 Truss 桁架與重低音喇叭陣列、4 道半透明掃射舞台光束錐、3 盞夜市點光源、懸垂紅金燈籠與彩燈串，並於中央大螢幕掛載 `assets/stages/rally_stage_art.webp`（1024×576, ~76 KB）。
  - 強化夜市地板濕地反光與 PBR `roughnessMap`、雙側紅白條紋遮雨棚攤車（附動態烤香腸上升煙霧）、多部件台灣紅塑膠椅與人群護欄。

---

## v1.2.0（2026-12-17）— 回歸修正 × P2P 安全強化 × 平衡與細節打磨

### 連線與安全加固
- **同連線再戰與藍紅交換修正**：新增 `netRoom.resetMatchSync()`，開戰與再戰統一透過 `startMatchFromUI()` 廣播並重置雙端 `seq`，線上訪客（red）與房主（blue）正確交換主將外觀與選民陣容。
- **原型安全與深度封包驗證**：於 `js/net.js` 與 `js/game.js` 改用 `hasOwn()` 白名單檢查與標量欄位逐項複製（移除 `Object.assign` 與物件展開）；對 `snap` 封包補齊 `leaders`/`voters`/陣列長度與數值有界驗證；為 `VB1.` 手動連線碼加入 8 碼 FNV-1a 校驗和；對過期版本握手 (`_peerVersionOk`)、無效通道傳送回報與 120 pkt/s 封包限流進行強化。
- **斷線與背景恢復處理**：修正舊連線 `close`/`error` 誤清現役房主狀態（N1）、`peer.on('disconnected')` 不中斷既有直連、加入 4 秒 ICE `disconnected` 寬限期、頁面切回前景呼叫 `notifyForeground()`、連線中斷時雙端同步暫停並重置房號顯示。

### 戰鬥平衡與機制補齊
- **防止滾雪球與逆轉機制**：`dealDamageToVoter` 改由 `opts.fromLeader` 且具 `0.35s` 冷卻授予 `+2` 奧義充能；新增選民歸順後 3 秒 `40%` 減傷保護；落後 `>= 180` 票時主將傷害 `+12%`、感化速率 `+0.25`。
- **裝備被動與失明效果落地**：為『抗議蔬菜』改用專屬 `castBoostTimer`（`+22%` 跑速）並於普攻與路人技觸發；實作『遊行木屐』感化霸體（`convertUninterruptible`）與『蛋洗頭巾』防彈降落傘拋射加乘；落地 `blindTimer` 致盲效果（AI 停止攻擊、玩家普攻 `50%` 揮空、HUD 顯示視野遮罩）；補齊 `tetrapod_wall` 擋敵方選民、`slow_field` 降主將攻速、`will` 頭飾保護最近 3 名選民、凱道宣傳戰車納入附近站立選民（`+0.5`／人）、`dealDamageToLeader` 回傳命中布林並跳過閃避異常狀態。
- **AI 與操作修復**：修正 AI `convertChance` 依目標 `uid` 單次擲骰與感化中鎖定目標、放寬接觸距離至 `0.92x`、依所屬陣營套用選民移速倍率、限制選民技 `1.2s` 共享冷卻並實作阿志哥 `+35%` 狂怒普攻傷害；改用 `hasTouchPulse()` 使觸控技能緩衝受 `150ms` 逾期保護。

### 音效、渲染與 UI 穩健性
- **首次點擊音效與高優先級通道**：`SFX.ensure(true, onReady)` 待 `AudioContext.resume()` 完成後即時補發首響、分離 `hit_crit` 節流標籤並開放 `ult`/`shutter`/`victory`/`defeat` 繞過高優先級節流。
- **繪製與記憶體管理**：修正 `PaperDollRenderer` dirty-check 忽略目標畫布尺寸、補回破圖後備選民/Boss 貼圖、顯示 Boss 護盾光環、`Scene3D` 監聽跨螢幕 DPR 切換並限制地板 `anisotropy`（上限 `8`）；改用 18 節點固定 `danmakuPool` 消除 DOM 重複建立與清除計時；修正縮圖重試競態（N6）、`loadSave` 保留未滿 6 人編隊、`showBootNotice` 重複計時、WebGL `contextlost` 自動暫停與模組載入看門狗 (`__voteBrawlBooted`)；補齊安全區域與頁首按鈕觸控高度、同步道具／裝備說明文案。

---

## v1.1.0（2026-12-17）— 全面穩定性修復 × 連線加固 × 數值與手機體驗升級

### P0 關鍵修復
- **P0-1 Tailwind 樣式重編譯**：以 Tailwind v3.4.17 針對 `index.html` 與 `js/*.js` 重新產出 `css/tailwind.min.css`，補齊全部原本缺漏的 utility class。
- **P0-2 永久挖角歸屬**：新增 `v.recoverTeam`，敵方鐵票被挖角後再被打暈恢復時保留在挖角方，不再免費回原隊。
- **P0-3 Online Guest 控制與結算修復**：將 guest 邏輯移至 `updateMatch` 最前段避免幻影事件、開放 guest 使用 P1 鍵位（`WASD`＋手機觸控）、輸入節流 30Hz，並新增 2 秒 snapshot 逾時結算 watchdog。
- **P0-4 主迴圈持續錯誤防護與 WebGL 保護**：`mainLoop` 改 5 秒節流記錄並可反覆自動暫停恢復；`boot()` 以 `try/catch` 包覆 `Scene3D`，不支援 WebGL 時仍可正常操作總部並顯示提示。
- **P0-5 Enter／Space 防誤觸**：對戰中攔截 `Enter`/`Space`/`Arrow*` 預設行為、阻擋 `e.repeat`，並於按鈕點擊與開戰時自動 `blur()`。
- **P0-6/7/8 連線通道、結構驗證與 6 碼防撞房號**：改採 `{ reliable: true }` 通道；`_handlePacket` 嚴格驗證 `input`/`snap`/`meta` 欄位與序號並共用 `sanitizeProfile()` 白名單；房號升級為 `crypto.getRandomValues` 6 碼（等待 `open` 後才顯示並自動重試碰撞）、單房限連 1 位訪客。

### P1 玩法、平衡與韌性升級
- **P1-1~7**：實作 AI 難度傷害／跑速倍率與單次擲骰；150ms 輸入緩衝＋恢復清鍵＋`vs_2p` 禁用 `KeyM` 靜音衝突；禁止感化己方暈眩選民自補；AI 最近目標鎖定與進度重置；`executeCivilianSkill` 傳入真實主將物件修復位移與選民加速；補齊 `blind_flash`/`dome_protect`/`tetrapod_wall`/隱身避讓/凱道戰車端點突破；保留 1～6 人編隊並限制同角色最多 2 名。
- **P1-8~14**：WebGL `contextlost`/`restored` 監聽與復原；`naturalWidth > 0` 貼圖守衛與失敗重試；`PaperDollRenderer` 外部畫布同步啟用 dirty-check 降為 12fps；`safe-area-inset` 改寫入 `calc()` 定位；PeerJS 雙 CDN 8 秒逾時＋`APP_VERSION` 握手檢查＋精簡 snapshot（序號＋訪客插值）＋2 秒心跳與斷線自動暫停；手動連線碼事前驗證＋`VB1.` 格式＋async 競態防護。
- **P1-15~18**：接線全部 8 項裝備被動（`auraSlow`/`castSpeedBoost`/`convertUninterruptible`/`meleeDmgBonus`/`kbResistSkill`/`atkSpdBonus`/`farDmgBonus`/`critOnStun`）與選民 `hpMult`/`pullMult`/雙冷卻；將計票改為比例制（開局恆為 `600:600`）並調整數值極端值；對齊裝備／選民／道具說明文案；移除空揮大絕充能、實作 3 倍逆轉加權、統一感化距離與不消耗無效投射物。

### P2 效能與音效打磨
- **P2-1~12**：關閉動態貼圖 mipmap、物件池複用投射物、透明物件 `depthWrite: false`、幀率無關平滑攝影機跟隨、`ResizeObserver`＋動態 DPR、`document.fonts.ready` 重繪招牌、Safari 15 `100vh`/`roundRect` 降級、手機技能群組透明空隙點擊穿透、快取 HUD DOM 與 `Vector3`、`SFX` 主控限幅壓縮器＋50ms 節流＋24 音軌上限＋即時靜音與 `localStorage` 記憶。

---

## v1.0.0（2026-12-17）— 初版建置與全系統實裝
- 完成企劃《投票冰的啦》全部 12 位台灣路人、15 套 60 件裝備、4 座 3D 舞台、6 種空投道具、3 位國際隱藏 Boss、選後記者會與免費 P2P 連線初版。
