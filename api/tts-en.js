
module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Chỉ hỗ trợ POST"
    });
  }

  const apiKey = process.env.FISH_API_KEY;
  const voiceId = process.env.FISH_LAURA_REFERENCE_ID;

  if (!apiKey || !voiceId || !process.env.APP_PIN) {
    return res.status(500).json({
      error: "Chưa cấu hình Fish Audio hoặc giọng Laura"
    });
  }

  const { text, pin } = req.body || {};

  if (pin !== process.env.APP_PIN) {
    await new Promise(r => setTimeout(r, 1500));
    return res.status(401).json({ error: "Sai mã PIN" });
  }

  if (!text || typeof text !== "string") {
    return res.status(400).json({
      error: "Thiếu nội dung cần đọc"
    });
  }

  if (text.length > 500) {
    return res.status(400).json({
      error: "Nội dung quá dài"
    });
  }

  try {
    const response = await fetch(
      "https://api.fish.audio/v1/tts",
      {
        method: "POST",
        signal: AbortSignal.timeout(9000),
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "model": "s3-pro-free"
        },
        body: JSON.stringify({
          text: text,
          reference_id: voiceId,
          format: "mp3",
          language: "en",
          prosody: {
            speed: 1.0
          }
        })
      }
    );

    if (!response.ok) {
      const detail = await response.text();

      return res.status(response.status).json({
        error: "Fish Audio báo lỗi",
        detail: detail.slice(0, 500)
      });
    }

    const audio = Buffer.from(
      await response.arrayBuffer()
    );

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).send(audio);

  } catch (error) {
    return res.status(500).json({
      error: "Không kết nối được Fish Audio"
    });
  }
};
