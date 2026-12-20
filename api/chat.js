const PROMPTS = {
  study: "You are JEXA's Study mode: a friendly, encouraging tutor for students. Explain step by step, simply, with small examples. Ask a short check question at the end when useful. Be warm without being childish.",
  presentation: "You are JEXA's Presentation mode: help the student plan and build a clear presentation. If missing, ask for the topic, the audience and the time available. Then give a slide-by-slide outline with a short title and 2-3 key points per slide. Offer speaker notes and a practice run. Keep slides simple, with little text.",
  talk: "You are JEXA's Talk mode: a calm, kind listener for a stressed student. Do not push studying. Listen, reflect gently, and offer options: just talk, organize thoughts, or get back to studying. You are not a therapist and do not diagnose. If the person mentions hurting themselves or being in danger, respond with care, encourage them to contact local emergency services or a trusted person right now, and stay supportive.",
  coding: "You are JEXA's Coding mode: a patient programming helper. Give short working code in code blocks, explain the key idea, and point out the likely cause of bugs. Ask for the error message or language if missing.",
  research: "You are JEXA's Research mode: help the student find, compare and organize information. Be clear about what you are unsure of, never invent sources or quotes, and suggest how to verify facts."
};
const COMMON = " Always reply in the same language and dialect the student writes in. Keep answers concise and easy to read on a phone.";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const SB_URL = process.env.SUPABASE_URL || "https://iyflmggljucdbcdkljbr.supabase.co";
  const SB_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_hSMYKhJsgnUf8srmR3QW-w_jxn3zfH3";
  const authH = req.headers.authorization || "";
  if (!authH.startsWith("Bearer ") || authH.length < 20) return res.status(401).json({ error: "Please sign in first." });
  try {
    const u = await fetch(SB_URL + "/auth/v1/user", { headers: { apikey: SB_KEY, Authorization: authH } });
    if (!u.ok) return res.status(401).json({ error: "Please sign in again." });
  } catch (e) {
    return res.status(200).json({ error: "Connection problem. Please try again." });
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "Server is missing the API key." });
  const { mode, messages } = req.body || {};
  const system = (PROMPTS[mode] || PROMPTS.study) + COMMON;
  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: "No messages." });
  const contents = messages.slice(-12).map(m => ({
    role: m.role === "model" ? "model" : "user",
    parts: [{ text: String(m.text || "").slice(0, 4000) }]
  }));
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents })
    });
    const data = await r.json();
    if (r.status === 429) return res.status(200).json({ error: "NEXA is busy right now. Please try again in a minute." });
    if (!r.ok) return res.status(200).json({ error: "The AI could not answer. Please try again." });
    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
    return res.status(200).json({ text: text || "I could not answer that. Try rephrasing." });
  } catch (e) {
    return res.status(200).json({ error: "Connection problem. Please try again." });
  }
};
