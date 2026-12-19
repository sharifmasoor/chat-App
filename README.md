# Chat App

An AI chat application built with **Express**, **MongoDB** and the **Vercel AI SDK**, powered by Google Gemini. The chatbot acts as **CodeBuddy**, a friendly coding tutor, remembers the whole conversation, and lets you choose which Gemini model answers.

**Live link:** https://chat-app-group-9-49f4.vercel.app/

## Features

- **System prompt** – the bot has a role (coding tutor) defined with `instructions` in `generateText` (`index.js`).
- **Conversation memory** – previous chats are loaded from MongoDB and sent with the new prompt using `messages`, so the AI remembers earlier questions and answers (the last 20 messages are sent to keep requests small).
- **Model selector** – a dropdown in `views/home.ejs` lets you pick a Gemini model; the selected model generates the response. The server only accepts models from its whitelist, and each reply shows which model produced it.
- Markdown rendering of AI replies (marked + DOMPurify), a loading state on submit, and a friendly error message if the AI request fails.

## Tech Stack

- Node.js + Express 5
- EJS (server-side views)
- MongoDB + Mongoose
- Vercel AI SDK (`ai`) + `@ai-sdk/google` (Gemini)
- Deployed on Vercel

## Environment Variables

Create a `.env` file in the project root with these variable names (never commit real values):

| Name | Purpose |
| --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Google Gemini API key (from https://aistudio.google.com/apikey) |
| `MONGO_URI` | MongoDB connection string (from MongoDB Atlas) |

Example `.env` layout:

```dotenv
GOOGLE_GENERATIVE_AI_API_KEY=
MONGO_URI=
```

## Run Locally

```bash
# 1. install dependencies
npm install

# 2. create a .env file (see "Environment Variables" above) and fill in the values

# 3. start the app (auto-restarts on changes)
npm run dev
```

Open http://localhost:3000

## Project Structure

```
ai-chat-app/
├── index.js          # server: routes, system prompt, memory, model selection
├── views/home.ejs    # chat page with the model dropdown
├── public/           # global.css, markdown.css
├── vercel.json       # Vercel function settings
├── package.json
└── .gitignore        # keeps .env and node_modules out of Git
```

## Deploy

1. Create a new GitHub repository named `chat-app` and push this folder to it:
   ```bash
   git init
   git add .
   git commit -m "feat: chat app with system prompt, memory and model selector"
   git branch -M main
   git remote add origin https://github.com/sharifmasoor/chat-App.git
   git push -u origin main
   ```
2. In Vercel, click **Add New → Project** and import the `chat-app` repository.
3. Add the two environment variables above (Project Settings → Environment Variables).
4. Click **Deploy**, then paste the live URL at the top of this README and into the submission Google Sheet.

> MongoDB Atlas: in **Network Access**, allow `0.0.0.0/0` so Vercel can connect.i did all this...
