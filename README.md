# 湖畔獵鴨 · Autumn at the Lake

以 ASP.NET Core（.NET 10）作為靜態網站主機、three.js 繪製的 low-poly 射鴨小遊戲。
場景是英格蘭湖區秋日黃昏的湖畔：秋色林帶、乾砌石牆、石屋與教堂、羊群、遠方藍灰色山脊、湖面晨霧與飄落的樹葉。

所有模型、音效皆以程式即時生成，沒有外部美術或音訊檔；不需要 Node/npm。

## 執行

```bash
cd duckhunt
dotnet run
```

開啟 `http://localhost:5190`。

網址參數：

- `?photo`：隱藏介面，只欣賞風景
- `?low`：低畫質（關閉陰影與抗鋸齒，像素比 1），適合較弱的裝置
- `?debug`：在 `window.__game` 暴露遊戲狀態，供自動化測試使用

## 玩法

- 移動滑鼠瞄準、左鍵射擊；手機直接點擊
- 每回合 10 隻鴨，每波 1–2 隻、3 發子彈；逾時或子彈用盡鴨子會飛走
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
- `wwwroot/js/game/`：鴨子模型與行為、遊戲狀態機、射擊輸入、HUD、音效、粒子特效、最高分儲存
