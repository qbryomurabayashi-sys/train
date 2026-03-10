import express from "express";
import { createServer as createViteServer } from "vite";
import axios from "axios";
import * as msal from "@azure/msal-node";
import { Client } from "@microsoft/microsoft-graph-client";
import "isomorphic-fetch";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// --- 設定情報 ---

// 送信先メールアドレスのリスト (5〜10名)
const RECIPIENTS = [
  "user1@example.com", // ここに実際のメールアドレスを入力
  "user2@example.com",
  "user3@example.com",
  "user4@example.com",
  "user5@example.com",
  "user6@example.com"
];

// 監視対象の路線名リスト
const TARGET_LINES = [
  "京急線",
  "小田急線",
  "相鉄線",
  "東海道線",
  "京浜東北線",
  "東急東横線",
  "ブルーライン"
];

// --- Microsoft Graph API 認証設定 ---
const msalConfig = {
  auth: {
    clientId: process.env.MS_CLIENT_ID || "ここにクライアントIDを入力",
    authority: `https://login.microsoftonline.com/${process.env.MS_TENANT_ID || "ここにテナントIDを入力"}`,
    clientSecret: process.env.MS_CLIENT_SECRET || "ここにクライアントシークレットを入力",
  },
};

const cca = new msal.ConfidentialClientApplication(msalConfig);

async function getGraphClient() {
  const tokenResponse = await cca.acquireTokenByClientCredential({
    scopes: ["https://graph.microsoft.com/.default"],
  });

  if (!tokenResponse) throw new Error("Failed to acquire token");

  return Client.init({
    authProvider: (done) => {
      done(null, tokenResponse.accessToken);
    },
  });
}

// --- 運行情報取得・判定ロジック ---

async function checkTrainStatus() {
  const odptKey = process.env.ODPT_API_KEY || "ここにODPTのAPIキーを入力";
  const url = `https://api.odpt.org/api/v4/odpt:TrainInformation?acl:consumerKey=${odptKey}`;

  try {
    const response = await axios.get(url);
    const data = response.data;

    const alerts: any[] = [];

    for (const info of data) {
      // 路線名の取得 (日本語名)
      const lineName = info["odpt:railwayTitle"]?.ja || info["odpt:railway"];
      
      // 対象路線かチェック
      const isTarget = TARGET_LINES.some(target => lineName.includes(target));
      if (!isTarget) continue;

      // 運行状況の取得
      const status = info["odpt:trainInformationText"]?.ja || "情報なし";
      
      // 「平常」や「通常」以外のキーワードが含まれているか判定
      // ODPTのデータ形式に合わせて調整が必要な場合があります
      const isNormal = status.includes("平常") || status.includes("通常");

      if (!isNormal) {
        alerts.push({
          lineName,
          status,
          updated: info["dc:date"] ? new Date(info["dc:date"]).toLocaleString("ja-JP") : "不明"
        });
      }
    }

    return alerts;
  } catch (error) {
    console.error("ODPT API Error:", error);
    return [];
  }
}

// --- メール送信ロジック ---

async function sendAlertEmail(alert: any) {
  try {
    const client = await getGraphClient();
    const senderEmail = process.env.MS_SENDER_EMAIL || "ここに送信元メールアドレスを入力";

    const mailContent = {
      message: {
        subject: "【運行情報アラート】対象路線で遅延・運転見合わせの報告",
        body: {
          contentType: "Text",
          content: `お疲れ様です。システムによる自動配信です。
現在、以下の路線で運行情報の変更が発表されています。

・発生路線：${alert.lineName}
・現在の状況：${alert.status}
・情報更新時刻：${alert.updated}

出勤および帰宅ルートに該当する方は、最新の運行状況を確認してください。
出退勤や帰宅時間に影響が予想される場合は、速やかに関係各所へご連絡をお願いいたします。`,
        },
        toRecipients: RECIPIENTS.map(email => ({
          emailAddress: { address: email },
        })),
      },
    };

    await client.api(`/users/${senderEmail}/sendMail`).post(mailContent);
    console.log(`Email sent for ${alert.lineName}`);
  } catch (error) {
    console.error("Email Sending Error:", error);
  }
}

// --- API エンドポイント ---

app.get("/api/check", async (req, res) => {
  const alerts = await checkTrainStatus();
  
  if (alerts.length > 0) {
    for (const alert of alerts) {
      await sendAlertEmail(alert);
    }
    res.json({ message: "Alerts found and emails sent", alerts });
  } else {
    res.json({ message: "All target lines are normal", alerts: [] });
  }
});

// --- Vite 統合 (開発環境用) ---

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
