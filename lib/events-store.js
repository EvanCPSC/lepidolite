const initialEvents = require("../events.json");

const storageKey = "lepidolite:events";

class ApiError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

async function runRedisCommand(command) {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) {
        throw new ApiError(500, "Event storage is not configured.");
    }

    const response = await fetch(`${url.replace(/\/+$/, "")}/pipeline`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify([command])
    });
    const results = await response.json();
    if (!response.ok || !Array.isArray(results) || !results[0] || results[0].error) {
        throw new Error("The event storage service could not process the request.");
    }
    return results[0].result;
}

async function getEvents() {
    const storedEvents = await runRedisCommand(["GET", storageKey]);
    if (storedEvents === null) {
        await saveEvents(initialEvents);
        return initialEvents;
    }

    const events = JSON.parse(storedEvents);
    if (!Array.isArray(events)) {
        throw new Error("Stored events must be a JSON array.");
    }
    return events;
}

async function saveEvents(events) {
    await runRedisCommand(["SET", storageKey, JSON.stringify(events)]);
}

function validateEvent(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new ApiError(400, "Event data must be a JSON object.");
    }

    const name = typeof input.name === "string" ? input.name.trim() : "";
    const date = typeof input.date === "string" ? input.date : "";
    const time = typeof input.time === "string" ? input.time : "";
    const description = typeof input.description === "string" ? input.description.trim() : "";
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? new Date(`${date}T00:00:00Z`)
        : null;

    if (!name || name.length > 200) {
        throw new ApiError(400, "Event name is required and must be 200 characters or fewer.");
    }
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
        throw new ApiError(400, "A valid event date is required.");
    }
    if (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        throw new ApiError(400, "Event time must use HH:MM format.");
    }
    if (description.length > 2000) {
        throw new ApiError(400, "Event description must be 2000 characters or fewer.");
    }

    return { name, date, time, description };
}

function sendError(response, error) {
    if (error instanceof ApiError) {
        response.status(error.statusCode).json({ error: error.message });
        return;
    }

    console.error(error);
    response.status(500).json({ error: "Could not process the request." });
}

module.exports = { ApiError, getEvents, saveEvents, validateEvent, sendError };
