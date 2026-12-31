// Đọc tiếng Việt bằng Gemini TTS, dùng chung GEMINI_API_KEY và APP_PIN
module.exports = async function (req, res) {
  const key = process.env.GEMINI_API_KEY, pin = process.env.APP_PIN, b = req.body || {};
  if (req.method !== 'POST' || !key || !pin) return res.status(500).json({ error: 'Chưa cài đặt' });
  if (b.pin !== pin) { await new Promise(r => setTimeout(r, 1500)); return res.status(401).json({ error: 'Sai mã PIN' }); }
  const text = String(b.text || '').trim().slice(0, 500);
  if (!text) return res.status(400).json({ error: 'Chưa có nội dung' });
  // Ưu tiên giọng FPT (FPT AI Factory, key dạng sk-). Lỗi thì dùng Gemini
  const fptKey = (process.env.FPT_TTS_KEY || process.env.FPT_API_KEY || '').trim();
  if (fptKey) {
    try {
      const f = await fetch('https://mkp-api.fptcloud.com/v1/audio/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + fptKey },
        signal: AbortSignal.timeout(4500),
        body: JSON.stringify({ model: 'FPT.TTS-pro', voice: process.env.FPT_VOICE || 'fci_phuongan', input: text, response_format: 'mp3' })
      });
      if (!f.ok) throw new Error(f.status + ' ' + (await f.text()).slice(0, 200));
      res.setHeader('Content-Type', 'audio/mpeg');
      return res.status(200).send(Buffer.from(await f.arrayBuffer()));
    } catch (e) {
      console.error('FPT:', e.message);
    }
  }
  const model = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts';
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: text,
          speech_metadata: { style: 'Vietnamese with a Southern (Saigon) accent, warm and friendly' } }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { voice: process.env.GEMINI_VOICE || 'Aoede' } }
        }
      })
    });
    const d = await r.json();
    if (!r.ok) throw new Error((d.error && d.error.message) || r.status);
    const audio = d.candidates[0].content.parts[0].inlineData.data; // tệp WAV
    res.setHeader('Content-Type', 'audio/wav');
    return res.status(200).send(Buffer.from(audio, 'base64'));
  } catch (e) {
    console.error('TTS:', e.message); // xem ở Vercel > Logs
    return res.status(502).json({ error: 'Không tạo được giọng đọc' });
  }
};
