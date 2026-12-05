const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const crypto = require("node:crypto");

const root = __dirname;
const eventsPath = path.join(root, "events.json");
const port = Number(process.env.PORT) || 3000;
const maxRequestSize = 1024 * 1024;
const staticFiles = new Map([
    ["/", ["index.html", "text/html; charset=utf-8"]],
    ["/index.html", ["index.html", "text/html; charset=utf-8"]],
    ["/create.html", ["create.html", "text/html; charset=utf-8"]],
    ["/edit.html", ["edit.html", "text/html; charset=utf-8"]],
    ["/scripts.js", ["scripts.js", "text/javascript; charset=utf-8"]],
    ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
    ["/assets/favicon.png", ["assets/favicon.png", "image/png"]],
    ["/assets/logo.png", ["assets/logo.png", "image/png"]]
]);

class HttpError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

function sendJson(response, statusCode, data) {
    response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify(data));
}

function readEvents() {
    const contents = fs.readFileSync(eventsPath, "utf8").trim();
    if (!contents) {
        return [];
    }

    const events = JSON.parse(contents);
    if (!Array.isArray(events)) {
        throw new Error("events.json must contain a JSON array.");
    }
    return events;
}

function writeEvents(events) {
    fs.writeFileSync(eventsPath, `${JSON.stringify(events, null, 2)}\n`);
}

function readRequestJson(request) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;
        let tooLarge = false;

        request.on("data", (chunk) => {
            size += chunk.length;
            if (size > maxRequestSize) {
                tooLarge = true;
                return;
            }
            chunks.push(chunk);
        });
        request.on("end", () => {
            if (tooLarge) {
                reject(new HttpError(413, "Request body is too large."));
                return;
            }

            try {
                resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
            } catch {
                reject(new HttpError(400, "Request body must be valid JSON."));
            }
        });
        request.on("error", reject);
    });
}

function validateEvent(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new HttpError(400, "Event data must be a JSON object.");
    }

    const name = typeof input.name === "string" ? input.name.trim() : "";
    const date = typeof input.date === "string" ? input.date : "";
    const time = typeof input.time === "string" ? input.time : "";
    const description = typeof input.description === "string" ? input.description.trim() : "";
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? new Date(`${date}T00:00:00Z`)
        : null;

    if (!name || name.length > 200) {
        throw new HttpError(400, "Event name is required and must be 200 characters or fewer.");
    }
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
        throw new HttpError(400, "A valid event date is required.");
    }
    if (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        throw new HttpError(400, "Event time must use HH:MM format.");
    }
    if (description.length > 2000) {
        throw new HttpError(400, "Event description must be 2000 characters or fewer.");
    }

    return { name, date, time, description };
}

function serveStaticFile(request, response, pathname) {
    const file = staticFiles.get(pathname);
    if (!file) {
        sendJson(response, 404, { error: "Not found." });
        return;
    }

    const [relativePath, contentType] = file;
    const contents = fs.readFileSync(path.join(root, relativePath));
    response.writeHead(200, {
        "Content-Type": contentType,
        "Content-Length": contents.length
    });
    response.end(request.method === "HEAD" ? undefined : contents);
}

async function handleApiRequest(request, response, pathname) {
    const eventId = pathname.match(/^\/api\/events\/([^/]+)$/);
    if (pathname === "/api/events" && request.method === "GET") {
        sendJson(response, 200, readEvents());
        return;
    }

    if (pathname === "/api/events" && request.method === "POST") {
        const eventData = validateEvent(await readRequestJson(request));
        const now = new Date().toISOString();
        const event = {
            id: crypto.randomUUID(),
            ...eventData,
            createdAt: now,
            updatedAt: now
        };
        const events = readEvents();
        events.push(event);
        writeEvents(events);
        sendJson(response, 201, event);
        return;
    }

    if (eventId && request.method === "GET") {
        const event = readEvents().find((item) => item.id === eventId[1]);
        if (!event) {
            throw new HttpError(404, "Event not found.");
        }
        sendJson(response, 200, event);
        return;
    }

    if (eventId && request.method === "PUT") {
        const eventData = validateEvent(await readRequestJson(request));
        const events = readEvents();
        const index = events.findIndex((item) => item.id === eventId[1]);
        if (index === -1) {
            throw new HttpError(404, "Event not found.");
        }

        const updatedEvent = {
            ...events[index],
            ...eventData,
            updatedAt: new Date().toISOString()
        };
        events[index] = updatedEvent;
        writeEvents(events);
        sendJson(response, 200, updatedEvent);
        return;
    }

    if (eventId && request.method === "DELETE") {
        const events = readEvents();
        const index = events.findIndex((item) => item.id === eventId[1]);
        if (index === -1) {
            throw new HttpError(404, "Event not found.");
        }

        events.splice(index, 1);
        writeEvents(events);
        sendJson(response, 200, { success: true });
        return;
    }

    sendJson(response, 404, { error: "Not found." });
}

const server = http.createServer(async (request, response) => {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    } catch {
        sendJson(response, 400, { error: "Invalid request URL." });
        return;
    }

    try {
        if (pathname.startsWith("/api/")) {
            await handleApiRequest(request, response, pathname);
        } else if (request.method === "GET" || request.method === "HEAD") {
            serveStaticFile(request, response, pathname);
        } else {
            sendJson(response, 405, { error: "Method not allowed." });
        }
    } catch (error) {
        const statusCode = error instanceof HttpError ? error.statusCode : 500;
        if (statusCode === 500) {
            console.error(error);
        }
        if (!response.headersSent) {
            sendJson(response, statusCode, {
                error: statusCode === 500 ? "Could not process the request." : error.message
            });
        }
    }
});

server.listen(port, "0.0.0.0", () => {
    console.log(`Lepidolite is listening on port ${port}`);
});
