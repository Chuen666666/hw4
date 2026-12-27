# 作業四｜影像物件標註

[開啟作業網站](https://hw4.chuen666666.com/)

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

初次載入或確認後，`SELECT` 檔名排序中下一筆待確認圖片。兩次點擊各自 `UPDATE` 該角點，儲存名稱時更新 `name`。取消命名會將右下角清為 `NULL`，重置會清除四個座標與名稱，確認會將 `valid` 設為 `1`。下載會依檔名讀取完整資料並產生 XML。

舊資料庫可在原資料庫執行 [migration-filename-key.sql](migration-filename-key.sql)。它會列出重複檔名，並為尚無等效唯一限制的資料表增加鍵值。已有唯一限制時可直接沿用。若發現重複，先確認各列對應的圖片與標註，再處理衝突。
