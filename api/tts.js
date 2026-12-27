// Đọc tiếng Việt giọng nữ miền Nam bằng FPT.AI. Key nằm trên Vercel.
module.exports = async function (req, res) {
  const key = process.env.FPT_API_KEY, pin = process.env.APP_PIN, b = req.body || {};
  if (req.method !== 'POST' || !key || !pin) return res.status(500).json({ error: 'Chưa cài FPT_API_KEY' });
  if (b.pin !== pin) { await new Promise(r => setTimeout(r, 1500)); return res.status(401).json({ error: 'Sai mã PIN' }); }
  const text = String(b.text || '').trim().slice(0, 500);
  if (text.length < 3) return res.status(400).json({ error: 'Câu quá ngắn' });
  const end = Date.now() + 8500;
  try {
    const r = await fetch('https://token-api.fpt.ai/v1/audio/speech', {
      method: 'POST', body: text, signal: AbortSignal.timeout(5000),
      headers: { api_key: key, voice: process.env.FPT_VOICE || 'fci_phuongan' }
    });
    const d = await r.json();
    if (!d.async) throw new Error('FPT từ chối');
    // Tệp âm thanh được tạo sau vài giây, nên hỏi lại cho đến khi có
    while (Date.now() < end) {
      const a = await fetch(d.async, { signal: AbortSignal.timeout(Math.max(500, end - Date.now())) });
      if (a.ok) {
        res.setHeader('Content-Type', 'audio/mpeg');
        return res.status(200).send(Buffer.from(await a.arrayBuffer()));
      }
      await new Promise(r => setTimeout(r, 500));
    }
    throw new Error('Quá lâu');
  } catch (e) {
    return res.status(502).json({ error: 'Không tạo được giọng đọc' });
  }
};
