import cors from "cors";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "../config/env.js";
import { parseAllowedLogins } from "../mcp/githubAuth.js";
import { createMcpRouter, loopbackApi } from "../mcp/server.js";
import { forwardAsyncErrors } from "./asyncErrors.js";
import { healthHandler } from "./health.js";
import { editionsRouter } from "./routes/editions.js";
import { feedsRouter } from "./routes/feeds.js";
import { financialRouter } from "./routes/financial.js";
import { newsRouter } from "./routes/news.js";
import { pushRouter } from "./routes/push.js";
import { ragRouter } from "./routes/rag.js";
import { sourcesRouter } from "./routes/sources.js";
import { storiesRouter } from "./routes/stories.js";
import { telegramRouter } from "./routes/telegram.js";
import { topicsRouter } from "./routes/topics.js";
import { translateRouter } from "./routes/translate.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(): express.Application {
	const app = express();
	app.use(cors({ origin: "*" }));
	app.use(express.json());

	app.get("/health", healthHandler);
	app.head("/health", healthHandler);

	app.use("/api/news", forwardAsyncErrors(newsRouter));
	app.use("/api/topics", forwardAsyncErrors(topicsRouter));
	app.use("/api/financial", forwardAsyncErrors(financialRouter));
	app.use("/api/rag", forwardAsyncErrors(ragRouter));
	app.use("/api/stories", forwardAsyncErrors(storiesRouter));
	app.use("/api/editions", forwardAsyncErrors(editionsRouter));
	app.use("/api/telegram", forwardAsyncErrors(telegramRouter));
	app.use("/api/sources", forwardAsyncErrors(sourcesRouter));
	app.use("/api/translate", forwardAsyncErrors(translateRouter));
	app.use("/api/push", forwardAsyncErrors(pushRouter));
	// feed.xml, feed.json, digests/*, podcast.xml
	app.use("/api", forwardAsyncErrors(feedsRouter));

	// MCP (somente leitura) para o megabrain, autenticado com GitHub.
	const mcpLogins = parseAllowedLogins(config.mcpAllowedGithubLogins);
	if (mcpLogins.size > 0)
		app.use(
			"/mcp",
			createMcpRouter({
				allowedLogins: mcpLogins,
				api: loopbackApi(config.port),
			}),
		);

	// Serve static files from frontend build (optional — only when built)
	const clientPath = path.join(__dirname, "../../client");
	if (fs.existsSync(clientPath)) {
		app.use(
			express.static(clientPath, {
				setHeaders(res, filePath) {
					// O SW e o manifest precisam revalidar sempre; assets têm hash.
					if (/[\\/](sw\.js|manifest\.webmanifest|index\.html)$/.test(filePath))
						res.setHeader("Cache-Control", "no-cache");
					else if (/[\\/]assets[\\/]/.test(filePath))
						res.setHeader(
							"Cache-Control",
							"public, max-age=31536000, immutable",
						);
				},
			}),
		);
		app.get("/{*splat}", (req, res, next) => {
			if (req.path.startsWith("/api/")) return next();
			res.sendFile(path.join(clientPath, "index.html"));
		});
	}

	app.use(
		(
			err: Error,
			_req: express.Request,
			res: express.Response,
			_next: express.NextFunction,
		) => {
			console.error("[API] Error:", err.message);
			res.status(500).json({ error: "Internal server error" });
		},
	);

	return app;
}
