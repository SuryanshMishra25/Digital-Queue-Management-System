const crypto = require("node:crypto");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const express = require("express");
const session = require("express-session");

const app = express();
const databasePath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(__dirname, "queue.db");
const database = new DatabaseSync(databasePath);
const categories = {
  general: "G",
  emergency: "E",
  lab: "L",
};

database.exec(`
  CREATE TABLE IF NOT EXISTS tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_number TEXT NOT NULL,
    category TEXT NOT NULL,
    name TEXT,
    mobile TEXT,
    issued_at TEXT NOT NULL,
    served INTEGER DEFAULT 0,
    served_at TEXT,
    counter TEXT,
    day TEXT NOT NULL
  )
`);

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "templates"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(
  session({
    name: "queue.sid",
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 8 * 60 * 60 * 1000,
    },
  })
);
app.use("/static", express.static(path.join(__dirname, "static")));

function todayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isAdmin(req) {
  return req.session.adminLoggedIn === true;
}

function requireAdmin(req, res, next) {
  if (!isAdmin(req)) {
    return res.status(401).json({ success: false, error: "Authentication required" });
  }
  next();
}

function getRequestData(req) {
  return req.body && typeof req.body === "object" && !Array.isArray(req.body)
    ? req.body
    : {};
}

function withImmediateTransaction(operation) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function serveWaitingToken(tokenId, counter, day) {
  const updatedAt = new Date().toISOString();
  const update = database.prepare(
    "UPDATE tokens SET served = 1, served_at = ?, counter = ? WHERE id = ? AND day = ? AND served = 0"
  );
  const result = update.run(updatedAt, counter, tokenId, day);
  if (result.changes === 0) {
    return null;
  }
  return database.prepare("SELECT * FROM tokens WHERE id = ?").get(tokenId);
}

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "templates", "index.html"));
});

app.get("/admin", (req, res) => {
  res.render("admin.ejs", {
    showLogin: !isAdmin(req),
    loginError: null,
  });
});

app.post("/admin", (req, res) => {
  const { username, password } = getRequestData(req);
  const expectedUsername = process.env.ADMIN_USER || "admin";
  const expectedPassword = process.env.ADMIN_PASSWORD || "admin123";

  if (username !== expectedUsername || password !== expectedPassword) {
    return res.status(401).render("admin.ejs", {
      showLogin: true,
      loginError: "Invalid credentials",
    });
  }

  req.session.regenerate((error) => {
    if (error) {
      return res.status(500).send("Unable to start admin session.");
    }
    req.session.adminLoggedIn = true;
    res.redirect("/admin");
  });
});

app.get("/logout", (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }
    res.clearCookie("queue.sid");
    res.redirect("/admin");
  });
});

app.post("/api/generate_token", (req, res) => {
  const data = getRequestData(req);
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const mobile = typeof data.mobile === "string" ? data.mobile.trim() : "";
  const requestedCategory =
    typeof data.category === "string" ? data.category.toLowerCase() : "general";
  const category = Object.hasOwn(categories, requestedCategory)
    ? requestedCategory
    : "general";

  if (name.length > 50 || mobile.length > 30) {
    return res.status(400).json({
      success: false,
      error: "Name must be 50 characters or fewer and mobile must be 30 characters or fewer",
    });
  }

  const day = todayString();
  const issuedAt = new Date().toISOString();
  const token = withImmediateTransaction(() => {
    const previous = database
      .prepare(
        "SELECT MAX(CAST(substr(token_number, 3) AS INTEGER)) AS sequence FROM tokens WHERE day = ? AND category = ?"
      )
      .get(day, category);
    const sequence = (previous.sequence || 0) + 1;
    const token = `${categories[category]}-${String(sequence).padStart(3, "0")}`;

    database
      .prepare(
        "INSERT INTO tokens (token_number, category, name, mobile, issued_at, day) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(token, category, name || null, mobile || null, issuedAt, day);
    return token;
  });
  res.status(201).json({ success: true, token });
});

app.get("/api/tokens", (req, res) => {
  const day = todayString();
  const served = req.query.served;
  if (served !== undefined && served !== "0" && served !== "1") {
    return res.status(400).json({ success: false, error: "served must be 0 or 1" });
  }

  const rows =
    served === undefined
      ? database
          .prepare(
            "SELECT * FROM tokens WHERE day = ? ORDER BY served ASC, issued_at ASC"
          )
          .all(day)
      : database
          .prepare(
            "SELECT * FROM tokens WHERE day = ? AND served = ? ORDER BY issued_at ASC"
          )
          .all(day, Number(served));
  res.json(rows);
});

app.get("/api/stats", (req, res) => {
  const stats = database
    .prepare(
      `SELECT COUNT(*) AS total,
        SUM(CASE WHEN served = 0 THEN 1 ELSE 0 END) AS waiting,
        SUM(CASE WHEN served = 1 THEN 1 ELSE 0 END) AS served
       FROM tokens WHERE day = ?`
    )
    .get(todayString());
  res.json({
    total: stats.total,
    waiting: stats.waiting || 0,
    served: stats.served || 0,
  });
});

app.post("/api/serve_token", requireAdmin, (req, res) => {
  const data = getRequestData(req);
  const tokenId = Number(data.id);
  const counter = typeof data.counter === "string" ? data.counter.trim() : "";
  if (!Number.isSafeInteger(tokenId) || tokenId < 1) {
    return res.status(400).json({ success: false, error: "A valid token id is required" });
  }
  if (counter.length > 50) {
    return res.status(400).json({ success: false, error: "Counter must be 50 characters or fewer" });
  }

  const token = serveWaitingToken(tokenId, counter, todayString());
  if (!token) {
    return res.status(404).json({
      success: false,
      error: "Waiting token not found",
    });
  }
  res.json({ success: true, token });
});

app.post("/api/serve_next", requireAdmin, (req, res) => {
  const data = getRequestData(req);
  const counter = typeof data.counter === "string" ? data.counter.trim() : "";
  if (counter.length > 50) {
    return res.status(400).json({ success: false, error: "Counter must be 50 characters or fewer" });
  }

  const day = todayString();
  const token = withImmediateTransaction(() => {
    const next = database
      .prepare(
        `SELECT id FROM tokens
         WHERE day = ? AND served = 0
         ORDER BY CASE WHEN category = 'emergency' THEN 0
                       WHEN category = 'lab' THEN 1
                       ELSE 2 END,
                  issued_at ASC
         LIMIT 1`
      )
      .get(day);
    return next ? serveWaitingToken(next.id, counter, day) : null;
  });

  if (!token) {
    return res.json({ success: false, error: "No waiting tokens" });
  }
  res.json({ success: true, token });
});

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ success: false, error: "API route not found" });
  }
  res.status(404).send("Page not found");
});

app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) {
    return next(error);
  }
  const status = error.status || 500;
  if (req.path.startsWith("/api/")) {
    return res.status(status).json({
      success: false,
      error: status === 400 ? "Invalid request body" : "Internal server error",
    });
  }
  res.status(status).send("Internal server error");
});

const port = Number(process.env.PORT) || 3000;
if (require.main === module) {
  const server = app.listen(port, () => {
    console.log(`Digital Queue Manager running at http://localhost:${port}`);
  });

  function shutdown() {
    server.close(() => {
      database.close();
      process.exit(0);
    });
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

module.exports = { app, database };
