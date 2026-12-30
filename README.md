# 湖畔獵鴨 · Autumn at the Lake

以 ASP.NET Core（.NET 10）作為靜態網站主機、three.js 繪製的 low-poly 射鴨小遊戲。
場景是英格蘭湖區秋日黃昏的湖畔：秋色林帶、乾砌石牆、石屋與教堂、羊群、遠方藍灰色山脊、湖面晨霧與飄落的樹葉。

所有模型、音效皆以程式即時生成，沒有外部美術或音訊檔；不需要 Node/npm。

**▶ 線上試玩：<https://akirajnn.github.io/duckhunt/>**

![英國湖區秋日湖景](docs/screenshots/01-scenery.jpg)

## 截圖

| | |
|---|---|
| ![開始畫面](docs/screenshots/02-title.jpg) 開始畫面 | ![雙管獵槍換彈](docs/screenshots/03-double-barrel-reload.jpg) 雙管獵槍：折槍裝彈 |
| ![左輪手槍換彈](docs/screenshots/04-revolver-reload.jpg) 左輪手槍：推出彈巢 | ![霰彈槍](docs/screenshots/05-shotgun.jpg) 霰彈槍 |
| ![湯普生換彈](docs/screenshots/06-thompson-reload.jpg) 湯普生：抽換彈匣 | ![巴雷特](docs/screenshots/07-barrett.jpg) 巴雷特狙擊槍 |
| ![巴雷特瞄準鏡](docs/screenshots/08-barrett-scope.jpg) 巴雷特 4× 瞄準鏡 | ![苦無](docs/screenshots/09-kunai.jpg) 忍者苦無 |
| ![十字飛鏢](docs/screenshots/10-shuriken-throw.jpg) 十字飛鏢出手 | ![石頭](docs/screenshots/11-stone.jpg) 石頭 |

## 執行

```bash
cd duckhunt
dotnet run
```

開啟 `http://localhost:5190`。

網址參數：

- `?lang=zh`／`?lang=en`：指定介面語言；未指定時依瀏覽器語言自動選擇，非中文或英文則顯示英文
- `?photo`：隱藏介面，只欣賞風景
- `?low`：低畫質（關閉陰影與抗鋸齒，像素比 1），適合較弱的裝置
- `?debug`：在 `window.__game` 暴露遊戲狀態，供自動化測試使用

## 玩法

- 移動滑鼠瞄準，畫面下方的雙手與武器會跟著準星轉向；左鍵射擊／投擲，**右鍵換彈**（或 `R`）
- `1`–`8` 或滑鼠滾輪切換武器（手機可點左下角的武器欄，點彈藥欄換彈）
- 巴雷特：按住 `Shift` 或滑鼠中鍵開 4× 瞄準鏡，子彈從鏡心射出；換彈或切換武器會自動退鏡
  - 開鏡時鎖定滑鼠（游標隱藏、不受螢幕邊緣限制），放開即解除；用 `Shift` 開鏡時，瀏覽器要等第一次點擊才允許鎖定
- 苦無、飛鏢、石頭是真的投擲物，有飛行時間（石頭還有拋物線），要抓提前量

| 武器 | 彈量 | 特色 | 換彈動畫 | 分數倍率 |
|---|---|---|---|---|
| 1 雙管獵槍 | 2 | 命中範圍大 | 折開槍管、退殼、左手塞入兩發 | ×1 |
| 2 左輪手槍 | 6 | 範圍小但精準 | 左手推出彈巢、旋轉裝填、推回 | ×1.5 |
| 3 霰彈槍 | 5 | 命中範圍最大，射擊後左手泵動 | 左手一發一發塞，可隨時開槍中斷 | ×0.8 |
| 4 湯普生衝鋒槍 | 30 | 按住連發、有散佈 | 左手抽出彈匣、換新、拉槍機 | ×0.5 |
| 5 巴雷特狙擊槍 | 10 | 範圍最小，但會貫穿射線上所有鴨子；4× 瞄準鏡 | 左手換彈匣、拉拉柄 | ×1.2 |
| 6 忍者苦無 | 5 | 投擲物，飛得快 | 右手往下拿新的，左手握著備用苦無 | ×2 |
| 7 十字飛鏢 | 8 | 投擲物，旋轉飛行、出手快 | 同上，左手捏著一疊飛鏢 | ×1.8 |
| 8 石頭 | 3 | 投擲物，飛得慢、有拋物線 | 彎腰撿石頭 | ×3 |

- 每回合 10 隻鴨，每波 1–2 隻；逾時沒打下的鴨子會飛走
- 命中數達到門檻（第 1 回合 6 隻，之後逐漸提高）才能進入下一回合
- 連續命中有加分，整回合全中另有獎勵；最高分存在瀏覽器 `localStorage`
- `P`／`Esc` 暫停，`M` 靜音

## 專案結構

- `Program.cs`：靜態檔案伺服（預設首頁、MIME 對應、開發時停用快取）
- `wwwroot/index.html`：畫面、HUD、importmap
- `wwwroot/css/game.css`：介面樣式
- `wwwroot/lib/three/`：three.js r188（MIT）與用到的 addons
- `wwwroot/js/config.js`：色票、鏡頭、鴨子活動範圍、難度曲線
- `wwwroot/js/scene/`：天空、地形與遠山、湖面、樹木、道具、霧與落葉
- `wwwroot/js/game/weapons/`：武器定義與彈藥邏輯（`index.js`）、槍枝模型（`guns.js`）、投擲武器（`throwables.js`）、雙手模型與握持錨點（`hands.js`）
- `wwwroot/js/game/projectiles.js`：投擲物飛行、重力與碰撞
- `wwwroot/js/game/`：鴨子模型與行為、遊戲狀態機、射擊輸入、HUD、音效、粒子特效、最高分儲存

## 下個版本

下個版本預計加入兩人同時遊玩（電腦滑鼠＋手機陀螺儀控制器），規劃見 [ROADMAP.md](ROADMAP.md)。
