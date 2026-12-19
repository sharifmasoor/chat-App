import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import mongoose from "mongoose";
import { generateText } from "ai";
import { google } from "@ai-sdk/google";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

/* -------------------------------------------------------------------------- */
/*  Feature 1: System prompt                                                  */
/*  Gives the chatbot a role. It is sent with every request via `instructions` */
/* -------------------------------------------------------------------------- */
const SYSTEM_PROMPT = `You are "CodeBuddy", a friendly and patient coding tutor for students learning web development (HTML, CSS, JavaScript, Node.js, Express, MongoDB and Git).

Rules:
- Explain concepts step by step in simple language, as if teaching a beginner.
- Whenever it helps, include a short, correct code example in a fenced code block.
- Keep answers focused and reasonably short; avoid long lectures.
- When a student shares buggy code, point out what is wrong, explain why, then show the fix.
- End longer explanations with one small practice question or next step.
- If a question is not related to programming or studying, politely say you are a coding tutor and steer the conversation back to coding.
- Use the earlier messages in this conversation for context (names, code, topics) so the student never has to repeat themselves.`;

/* -------------------------------------------------------------------------- */
/*  Feature 3: Model selector                                                 */
/*  Only models listed here are accepted from the dropdown (whitelist).       */
/* -------------------------------------------------------------------------- */
const MODELS = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite (fastest)" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (newest)" },
];
const DEFAULT_MODEL = MODELS[0].id;
const isValidModel = (id) => MODELS.some((m) => m.id === id);

/* How many past messages are sent back to the AI (keeps requests small/cheap). */
const HISTORY_LIMIT = 20;

/* ------------------------------- Express setup ---------------------------- */
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));

/* --------------------------------- Database ------------------------------- */
const chatSchema = new mongoose.Schema(
  {
    user_prompt: { type: String, required: true, trim: true },
    ai_response: { type: String, trim: true },
    model: { type: String, trim: true }, // which Gemini model produced the reply
  },
  { timestamps: true }
);

const Chat = mongoose.model("chat", chatSchema);

// Cache the connection so it is reused (important on Vercel serverless).
let dbPromise;
function connectDB() {
  if (!dbPromise) {
    dbPromise = mongoose.connect(process.env.MONGO_URI).catch((err) => {
      dbPromise = null; // allow a retry on the next request
      throw err;
    });
  }
  return dbPromise;
}

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("Database connection error:", err.message);
    res.status(500).send("Could not connect to the database. Check MONGO_URI.");
  }
});

/* --------------------------------- Helpers -------------------------------- */
async function renderHome(res, { error = null, prompt = "", model } = {}) {
  const chats = await Chat.find().sort({ createdAt: 1 }).lean();
  const lastModel = chats.length ? chats[chats.length - 1].model : null;
  const selectedModel = [model, lastModel].find(isValidModel) ?? DEFAULT_MODEL;

  res.render("home", { chats, models: MODELS, selectedModel, error, prompt });
}

/* Feature 2: Conversation memory
   Turn the saved chats into the `messages` format the AI SDK expects:
   [{role:"user"}, {role:"assistant"}, ...] (oldest first, last N only). */
async function buildHistory() {
  const past = await Chat.find({ ai_response: { $nin: [null, ""] } })
    .sort({ createdAt: -1 })
    .limit(HISTORY_LIMIT / 2)
    .lean();

  return past.reverse().flatMap((c) => [
    { role: "user", content: c.user_prompt },
    { role: "assistant", content: c.ai_response },
  ]);
}

/* --------------------------------- Routes --------------------------------- */
app.get("/", async (req, res) => {
  await renderHome(res, { model: req.query.model });
});

app.post("/new", async (req, res) => {
  const prompt = (req.body.prompt ?? "").trim();
  const model = isValidModel(req.body.model) ? req.body.model : DEFAULT_MODEL;

  if (!prompt) return res.redirect(`/?model=${encodeURIComponent(model)}`);

  try {
    const history = await buildHistory();

    const { text } = await generateText({
      model: google(model), // model chosen in the dropdown
      instructions: SYSTEM_PROMPT, // the chatbot's role
      messages: [...history, { role: "user", content: prompt }], // memory + new prompt
      maxRetries: 1, // don't keep retrying a failing model
      abortSignal: AbortSignal.timeout(45_000), // fail fast (Vercel kills at 60s)
    });

    await Chat.create({ user_prompt: prompt, ai_response: text, model });
    res.redirect(`/?model=${encodeURIComponent(model)}`);
  } catch (err) {
    console.error("AI error:", err.message);
    await renderHome(res, {
      error:
        err.name === "TimeoutError" || err.name === "AbortError"
          ? `${model} took too long to answer. Please pick another model and try again.`
          : `Could not get a reply from ${model}. Try again or pick another model.`,
      prompt,
      model,
    });
  }
});

/* ---------------------------------- Start --------------------------------- */
// Vercel runs the exported app as a serverless function; locally we listen.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Server is running at: http://localhost:${PORT}`));
}

export default app;