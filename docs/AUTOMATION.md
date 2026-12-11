# 每日跟進通知自動化

這一階段用 Python 和 GitHub Actions 展示「排程 → CRM 待跟進規則 → 摘要 → Email」的自動化流程。沒有使用 n8n，也不會自動呼叫 OpenAI。

## 目前範圍

- 只讀取 Demo 帳號的待跟進名單，依「明日帶看待確認、新進未聯絡、到期跟進」三類產生一封信。每類最多列出一筆示範客戶與 CRM 連結，其餘只顯示筆數。
- `preview` 只產生摘要統計，不寄信；`send-test` 才寄到專案設定的開發者收件地址。註冊使用者沒有自行設定信箱或訂閱的功能。
- 排程每日台北時間約 09:17 觸發，但 `FOLLOWUP_AUTOMATION_ENABLED` 預設為 `false`，所以展示後不會持續寄信。GitHub Actions 排程可能延遲，不能保證準時送達。
- 寄送成功才寫入 `digest_deliveries`；同一地址同一天再次執行會跳過。SMTP 成功後若資料庫寫入失敗，仍可能重複寄送，這是目前無法完全消除的邊界。

## 設定

在 GitHub 倉庫的 Actions Secrets 設定 `DATABASE_URL`（既有）、`FOLLOWUP_TEST_RECIPIENT`、`GMAIL_SENDER_EMAIL`、`GMAIL_APP_PASSWORD`。Gmail 需開啟兩步驟驗證並產生**應用程式密碼**；不要使用一般登入密碼，也不要把密碼放進程式碼或 workflow 輸入欄。正式寄件使用 `smtp.gmail.com:587` 與 STARTTLS。

本機可於 `backend/.env` 設定相同變數；範例見 [`backend/.env.example`](../backend/.env.example)。新 migration `c2a38dc97ef1` 必須先套用，GitHub Actions 的寄信工作才能寫入防重複紀錄。

## 驗收流程

1. 在 GitHub Actions 手動執行「每日跟進通知自動化」，維持預設 `preview`；確認執行成功，收件匣沒有新信。
2. 確認三個寄件祕密已設定後，手動選 `send-test`，確認指定信箱收到一封摘要。信中只有示範客戶姓名、待辦原因及 CRM 連結，沒有電話或需求原文。
3. 同日再執行一次 `send-test`，應顯示略過，收件匣不增加第二封。
4. 保持 repository variable `FOLLOWUP_AUTOMATION_ENABLED` 未設定或為 `false`；每日排程會略過寄信。僅在明確要示範排程寄送時暫時設為 `true`，驗收後立即關閉。

## 展示範圍

2026-12-11 已完成 `preview`、`send-test` 與開發者收信驗證。此功能只示範自動化流程，不規劃開放註冊使用者寄信或訂閱通知；每日排程維持關閉。
