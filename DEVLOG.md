# 《投票冰的啦》(Vote Brawl) — 開發與驗證日誌 (DEVLOG)

## v1.0.0（2026-12-17）— 初版建置與全系統實裝

### 1. 架構設計與素材管線
- **純靜態零建置架構**：沿用 `political-brawl-main` 與 `taipei-brawl-3v3-main` 的離線靜態結構（`index.html` + 離線預編譯 `css/tailwind.min.css` + `css/app.css` + `js/vendor/three.module.min.js` r170 + 原生 ES Modules + `.nojekyll`）。
- **Pillow 自動裁切與防侵權清邊管線（`tools/build_assets.py`）**：
  - 12 位台灣路人精靈表（`assets/civilians/*.webp`，`800×200` 4 格動作）自動偵測並移除下方深色標籤條與灰底。
  - 4 張五官精靈表整併為 4 張透明圖集（`assets/face/{hair,eyes,nose,mouth}.webp`，各 `1280×512`，4 列 × 10 欄共 40 款）。
  - 9 套主題四部位裝備圖集（`assets/equip/themes_atlas.webp`，`512×1152`）：嚴格裁切卡片頂部標題欄下方區域，確保畫面與素材完全不含任何真實人名。
  - 3 位國際隱藏 Boss（`assets/boss/{rocket,tycoon,frost}.webp`，`720×800` 3×4 格）。

### 2. 核心系統模組
- `js/config.js`：120 秒計票規則、4 座 3D 舞台參數、3 階難度與 4 種模式定義。
- `js/civilians.js`：12 位台灣路人屬性星等／雙技能與 3 位國際隱藏 Boss 資料。
- `js/equipment.js`：15 套 × 4 部位共 60 件裝備（6 套一般裝＋9 套主題裝）、套裝共鳴與 Slide 3 全套勝／敗選記者會台詞。
- `js/items.js`：6 種神秘空投補給／逆轉道具（水庫水、萊牛、愛心便當、松鼠啃斷電纜 3 秒黑屏、網軍鍵盤 5 秒藍綠白彈幕、新聞大內宣洗腦）。
- `js/paperDoll.js`：動態紙娃娃合成器（五官＋四部位穿戴＋勝利躍起與敗選 90° 深鞠躬動畫＋髒矩陣快取）。
- `js/scene3d.js`：Three.js r170 3D 台灣地標舞台引擎（立法院議場、投票所操場、夜市造勢場、凱達格蘭大道）、`disposeObject()` 記憶體釋放與 2.5 螢幕寬追蹤攝影機。
- `js/net.js`：PeerJS 延遲載入免費 4 碼房號 P2P 連線，並內建無伺服器手動 WebRTC Offer/Answer 備援。
- `js/sfx.js`：Web Audio API 零外部音檔合成音效庫。
- `js/game.js`：含 `try/catch` 凍結防護之主模擬迴圈、雙軌技能執行、手機虛擬搖桿與左右手對調（`touch-swapped`）、開票結算與選後記者會演出。
