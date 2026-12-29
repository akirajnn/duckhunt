# 開發規劃

## v2：兩人同時遊玩

讓兩個人在同一個畫面上一起打獵：P1 用電腦滑鼠，P2 用手機當陀螺儀控制器。

### 為什麼不是兩隻滑鼠

- 瀏覽器會把所有滑鼠合併成同一個游標，Pointer Events 的 `pointerId` 對每隻滑鼠都一樣，網頁分不出是哪一隻在動
- WebHID 封鎖滑鼠、鍵盤這類受保護裝置，也無法直接讀取
- 結論：P1 用電腦滑鼠，P2 用手機當控制器

### 手機控制器

- 電腦畫面顯示房間碼與 QR Code，手機掃碼開啟 `/pad.html`
- 用陀螺儀瞄準：`DeviceOrientationEvent` 取得相對於校正姿勢的 yaw/pitch，換算成準星位置；附「重新置中」按鈕
- 手機畫面按鈕：大的開槍鍵（湯普生可按住連發）、換彈、切換武器、巴雷特開鏡
- Android 開槍時震動回饋（`navigator.vibrate`）
- 每秒約 60 次送出姿勢；斷線時準星淡出並自動重連

### 連線（後端不再只是靜態網站）

- 用 ASP.NET Core 原生 WebSocket（`app.UseWebSockets()`）做房間轉送：遊戲頁是 host、手機是 pad，以房間碼配對，不需額外的 client 函式庫
- `Program.cs` 加上 `/ws` 端點，另寫一個小的房間管理類別（例如 `Rooms.cs`）
- 伺服器改聽區網位址（`0.0.0.0`），讓同一個 Wi-Fi 的手機連得到

### 待決定（開發前先確認）

1. **HTTPS 方式**：手機瀏覽器只在 HTTPS 下提供陀螺儀資料，iPhone 還要使用者按按鈕授權。可選：
   - 區網自簽憑證：手機第一次連線要按「繼續前往」
   - mkcert：手機需安裝並信任根憑證，之後不會跳警告
   - Cloudflare Tunnel：經過外部服務，延遲較高，但不必在同一個網路
2. **玩法**：合作過關＋各自計分／純對戰／純合作
3. **槍枝畫面**：P2 的槍在左下、各自跟著自己的準星／P2 只顯示彩色準星
4. **人數**：2 人（滑鼠＋1 支手機）／最多 4 人

### 程式要改的地方

- `wwwroot/js/game/shooter.js`：抽出「玩家」概念（每人各自的準星位置、arsenal、瞄準鏡狀態），滑鼠與手機各是一種輸入來源
- `wwwroot/js/game/weapons/index.js`：`createArsenal` 支援左右擺放（鏡像位置），多個 arsenal 同時掛在鏡頭上
- `wwwroot/js/game/state.js`：`score`、`combo` 改成每位玩家各一份；`shoot`、`hitDuck`、`miss` 帶玩家參數；命中數依玩法合計或分開
- `wwwroot/js/game/hud.js`、`index.html`、`css/game.css`：P1／P2 分數與彈藥欄、彩色準星、房間碼與 QR Code、結算畫面比分
- `wwwroot/js/main.js`：瞄準鏡縮放只在單人時生效（兩人共用畫面，無法同時縮放）；雙人模式下開鏡改為準星縮小、命中範圍變小
- 新增 `wwwroot/pad.html`、`wwwroot/js/pad/`（手機控制器頁）、`wwwroot/js/game/net.js`（遊戲端 WebSocket）

### 驗證方式

- 電腦開遊戲，手機（同一個 Wi-Fi）掃 QR Code 連入，確認準星隨手機傾斜移動、延遲可接受
- 兩人各自開槍、換彈、切換武器互不干擾，計分與結算正確
- 手機斷線與重連、iPhone 授權流程、Android 震動
- 無頭瀏覽器以模擬的 WebSocket 訊息測試遊戲端邏輯
