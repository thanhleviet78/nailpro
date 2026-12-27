
module.exports = async function (req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Chỉ hỗ trợ POST" });
  }

  const key = process.env.FPT_API_KEY;
  const pin = process.env.FPT_TTS_PIN;
  const body = req.body || {};

  if (!key || !pin) {
    return res.status(500).json({
      error: "Thiếu FPT_API_KEY hoặc FPT_TTS_PIN trên Vercel"
    });
  }

  if (String(body.pin || "").trim() !== String(pin).trim()) {
    return res.status(401).json({ error: "Sai mã PIN FPT" });
  }

  const input = String(body.text || "").trim().slice(0, 500);

  if (input.length < 3) {
    return res.status(400).json({ error: "Câu đọc quá ngắn" });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(
      "https://mkp-api.fptcloud.com/v1/audio/speech",
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Authorization": "Bearer " + key,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "FPT.TTS-pro",
          input: input,
          voice: "fci_phuongan",
          response_format: "mp3",
          speed: 0.9
        })
      }
    );

    if (!response.ok) {
      const detail = await response.text();
      return res.status(response.status).json({
        error: "FPT.AI báo lỗi",
        detail: detail.slice(0, 500)
      });
    }

    const audio = Buffer.from(await response.arrayBuffer());

    if (!audio.length) {
      return res.status(502).json({
        error: "FPT trả về âm thanh rỗng"
      });
    }

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).send(audio);

  } catch (error) {
    return res.status(502).json({
      error: error.name === "AbortError"
        ? "FPT phản hồi quá lâu"
        : "Không kết nối được FPT",
      detail: error.message
    });
  } finally {
    clearTimeout(timer);
  }
};
