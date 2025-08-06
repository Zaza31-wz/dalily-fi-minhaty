// index.js
const express = require("express");
const fetch = require("node-fetch");
require("dotenv").config();

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const PAGE_TOKEN = process.env.PAGE_TOKEN;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

// صفحة صحة بسيطة
app.get("/", (req, res) => {
  res.send("✅ بوت دلـيـلـي فـي مـنـحتـي راهو رايح!");
});

// التحقق من webhook (فيسبوك لازم يمر من هنا)
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode && token) {
    if (mode === "subscribe" && token === VERIFY_TOKEN) {
      console.log("WEBHOOK_VERIFIED");
      return res.status(200).send(challenge);
    } else {
      console.warn("Verification failed: token mismatch");
      return res.sendStatus(403);
    }
  }
  return res.sendStatus(400);
});

// استقبال الرسائل من Messenger
app.post("/webhook", async (req, res) => {
  try {
    const body = req.body;
    if (!body.entry) return res.sendStatus(400);

    for (const entry of body.entry) {
      if (!entry.messaging) continue;
      for (const event of entry.messaging) {
        const senderId = event.sender.id;
        if (event.message && event.message.text) {
          const userText = event.message.text;
          console.log("Received from user:", userText);

          // نرسل للنموذج الذكي
          const aiAnswer = await askAI(userText);

          // نرد للمستخدم
          await sendMessage(senderId, aiAnswer);
        }
      }
    }

    res.sendStatus(200);
  } catch (err) {
    console.error("Error handling webhook POST:", err);
    res.sendStatus(500);
  }
});

// دالة تسأل OpenRouter
async function askAI(userMessage) {
  try {
    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "mistral",
        messages: [
          {
            role: "system",
            content:
              "أنت دليل جزائري خبير في منحة البطالة، اسمك 'دلـيـلـي فـي مـنـحتـي'. تجاوب بالدارجة الجزائرية، واضحة، مختصرة، وتعطي خطوات عملية.",
          },
          { role: "user", content: userMessage },
        ],
      }),
    });

    const data = await resp.json();
    if (
      !data.choices ||
      !data.choices[0] ||
      !data.choices[0].message ||
      !data.choices[0].message.content
    ) {
      console.warn("Unexpected AI response:", data);
      return "ما فهمتش مليح، عاود صياغة سؤالك بشوية.";
    }

    return data.choices[0].message.content;
  } catch (e) {
    console.error("askAI error:", e);
    return "كاين مشكل في الذكاء الاصطناعي، حاول بعد شوية.";
  }
}

// دالة ترسل رسالة لمسنجر
async function sendMessage(recipientId, text) {
  try {
    const res = await fetch(
      `https://graph.facebook.com/v15.0/me/messages?access_token=${PAGE_TOKEN}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: { id: recipientId },
          message: { text },
        }),
      }
    );
    const result = await res.json();
    if (result.error) {
      console.error("Facebook send error:", result.error);
    }
  } catch (err) {
    console.error("sendMessage exception:", err);
  }
}

// تشغيل السيرفر
app.listen(PORT, () => {
  console.log(`✅ بوت دلـيـلـي فـي مـنـحتـي شغال على البورت ${PORT}`);
});
