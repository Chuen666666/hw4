# 作業四｜影像物件標註

在圖片上點選左上角和右下角，輸入物件名稱，即可預覽及下載 VOC XML。按「確認」後會載入下一張待標註圖片。

## 本機執行

1. 建立 `hw4` 資料庫（學校主機使用配發的資料庫），再匯入 `init.sql`。它會建立 `1151538_hw4` 資料表並載入 15 張題目圖片。
2. 在專案目錄執行 `php -S 127.0.0.1:8080`，開啟 <http://127.0.0.1:8080>。PHP 預設連線到本機 MySQL，帳號為 `root`、密碼為空。可用 `HW4_DB_HOST`、`HW4_DB_PORT`、`HW4_DB_NAME`、`HW4_DB_USER`、`HW4_DB_PASSWORD` 調整。

預定網址為 `hw4.chuen666666.com`，使用 Cloudflare Tunnel 指向執行 PHP 的主機。
