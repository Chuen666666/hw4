# 作業四｜影像物件標註

[開啟作業網站](https://hw4.chuen666666.com/)

這個工具用兩次點擊標註圖片中的一個物件，並輸出 Pascal VOC XML。JavaScript 將畫面上的點擊位置換算成原圖像素座標，PHP 透過 PDO 讀寫 MariaDB 或 MySQL。XML 預覽和下載都由 PHP 根據同一筆標註資料產生。

## 操作方式

1. 點選左上角，再點選右下角。每次點擊都會儲存原圖像素座標，並更新畫面上的標記與 VOC XML。
2. 在彈出的視窗輸入名稱並儲存。取消會清除右下角，保留左上角供重新選取。若在命名前重新整理，會恢復已儲存的框並開啟命名視窗。
3. 標註完整後，可下載 `bird1.xml` 等檔案。按「確認」會換到下一張，同一分頁也可以下載上一張已確認的 XML。按「重置」會清除目前待確認圖片的標註。

## 本機執行

需要 PHP 8.0 以上，並啟用 PDO、`pdo_mysql`、`dom` 和 `mbstring`。資料庫使用 MySQL 8.0 以上或 MariaDB 10.6 以上，資料表採 InnoDB。

1. 建立資料庫並在其中匯入 `init.sql`，建立 `1151538_hw4` 並載入 15 張圖片。可用資料庫管理介面匯入，或透過 MariaDB 命令列執行下列指令。使用 MySQL 時可換成 `mysql`。

   ```sh
   mariadb -u root -p -e 'CREATE DATABASE hw4 CHARACTER SET utf8mb4'
   mariadb -u root -p -D hw4 -e 'SOURCE init.sql'
   ```

2. 本機預設連線到 `127.0.0.1:3306` 的 `hw4`，帳號為 `root`、密碼為空。需要調整時，在啟動 PHP 的終端機設定 `HW4_DB_HOST`、`HW4_DB_PORT`、`HW4_DB_NAME`、`HW4_DB_USER`、`HW4_DB_PASSWORD`。PowerShell 使用 `$env:HW4_DB_USER = '你的帳號'`，Bash 使用 `export HW4_DB_USER='你的帳號'`。Apache 部署可透過站點的 `SetEnv` 設定。[部署細節](AGENTS.md)
3. 在專案目錄執行 `php -S 127.0.0.1:8080`，開啟 <http://127.0.0.1:8080>。

## 資料表與 SQL 操作

| 欄位 | 用途 |
| --- | --- |
| `filename` | 唯一檔名及主鍵 |
| `folder`、`image_data` | VOC 的原始資料夾名稱及 JPEG 二進位資料 |
| `xmin`、`ymin`、`xmax`、`ymax` | 標註框的原圖像素座標 |
| `name`、`valid` | 物件名稱及確認狀態，`valid = 1` 為已確認 |

| 操作 | 資料庫行為 |
| --- | --- |
| 開啟頁面／確認後換圖 | 以 `COALESCE(valid, 0) <> 1` 篩選待確認圖片，再用 `ORDER BY filename LIMIT 1` 取一筆 |
| 點左上角／右下角 | 分別更新 `xmin, ymin` 和 `xmax, ymax` |
| 儲存名稱／取消命名 | 儲存時更新 `name`。取消時將 `xmax, ymax` 設回 `NULL` |
| 重置 | 將當前圖片的四個座標與 `name` 設回 `NULL` |
| 確認 | 檢查名稱和標註框完整後，將 `valid` 設為 `1` |
| 下載 | 依檔名讀取完整標註並序列化為 XML |

舊資料庫可在原資料庫執行 [migration-filename-key.sql](migration-filename-key.sql)。它會列出重複檔名，並為尚無等效唯一限制的資料表增加鍵值。已有唯一限制時可直接沿用。若發現重複，先確認各列對應的圖片與標註，再處理衝突。

## Demo 常見問題

- **為什麼用 `filename` 當主鍵？** 題目提供的 15 張圖片都在同一來源資料夾，檔名各不相同。每張圖片一列，靠檔名就能唯一定位要讀取或更新的標註。若加入其他資料夾的同名圖片，可用 `folder` 和 `filename` 組成複合主鍵，再一起修改 API 的查詢條件。
- **為什麼用 `NULL` 表示還沒點？** `0` 是有效的原圖座標，`NULL` 表示尚未選點。兩個角點和名稱都已儲存時，仍可以重置，按「確認」才會將 `valid` 改成 `1` 並從待確認清單移除。
- **圖片怎麼放進 SQL？** 匯入 `init.sql` 時，`FROM_BASE64()` 將種子資料轉回原始 JPEG 位元組，存進 `MEDIUMBLOB`。瀏覽器再透過 PHP 的圖片 API 取得 JPEG。這樣可用同一份 SQL 匯入圖片和標註欄位，也會增加資料庫和備份的體積。
- **兩個分頁同時操作會怎樣？** 每次寫入都開啟交易，用 `SELECT ... FOR UPDATE` 鎖住該圖片資料列，再比對瀏覽器送來的版本。版本過期時會回傳 HTTP 409 和最新資料，避免覆蓋別人剛存的標註。SQL 的檔名、名稱和座標都使用預備語句綁定參數。
- **怎麼確認資料庫真的有更新？** 在資料庫以目前畫面上的檔名查詢。Demo 時可以各點一次、輸入名稱，再重置或確認，每一步重跑同一條查詢，比對畫面與資料列。

  ```sql
  SELECT filename, xmin, ymin, xmax, ymax, name, valid
  FROM `1151538_hw4`
  WHERE filename = 'bird1.jpg';
  ```
