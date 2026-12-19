# Vessel

Vessel lets you use a real Chrome browser that runs inside Docker, right from a web page.

You click **Start Browser**, and a fresh browser starts in its own container. You see its screen live, and your clicks, scrolling and typing are sent to it.

## How it works

There are three parts:

| Part | Folder | What it does |
|---|---|---|
| Website | `frontend/` | The page you use, at http://localhost:3002 |
| Server | `backend/` | Starts a container for each user and passes messages back and forth (port 3000) |
| Browser container | `container/` | Runs Chromium and streams its screen |

```
Your browser  <-->  Server (port 3000)  <-->  Docker container with Chromium
```

## What you need

- Docker Desktop, running
- Node.js 18 or newer

## How to run it

**1. Build the browser container** (only needed once, or after changing `container/`):

```bash
cd container
docker build -t browse-container:phase2 .
```

**2. Start the server** (in one terminal):

```bash
cd backend
npm install
node server.js
```

**3. Start the website** (in a second terminal):

```bash
cd frontend
npm install
npm run dev
```

**4. Open http://localhost:3002** and click **Start Browser**. Google opens in a few seconds.

- Type a web address in the top bar and press Enter to go there.
- Click **End Session** when you are done. The container is removed automatically.

## Good to know

- Up to 5 people can use it at the same time. Each one gets their own container.
- If you refresh the page, your session comes back as long as you return within 2 minutes.
- Each container can use up to 512 MB of memory and 1 CPU core. You can change this at the top of `backend/server.js`.
- It is made for your own computer. Don't put it on the internet as it is, because it has no login.

## If something goes wrong

- **"Cannot connect to backend":** the server isn't running. Start it with `node server.js` in `backend/`.
- **The browser stops on its own:** your PC may be low on memory. Close some apps and try again.
- **Old containers are left over:** remove them with:

  ```bash
  docker ps -a --filter ancestor=browse-container:phase2 -q | xargs -r docker rm -f
  ```
