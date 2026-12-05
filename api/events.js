const crypto = require("node:crypto");
const {
    getEvents,
    saveEvents,
    validateEvent,
    sendError
} = require("../lib/events-store");

module.exports = async function handler(request, response) {
    try {
        if (request.method === "GET") {
            response.status(200).json(await getEvents());
            return;
        }

        if (request.method === "POST") {
            const eventData = validateEvent(request.body);
            const now = new Date().toISOString();
            const event = {
                id: crypto.randomUUID(),
                ...eventData,
                createdAt: now,
                updatedAt: now
            };
            const events = await getEvents();
            events.push(event);
            await saveEvents(events);
            response.status(201).json(event);
            return;
        }

        response.setHeader("Allow", "GET, POST");
        response.status(405).json({ error: "Method not allowed." });
    } catch (error) {
        sendError(response, error);
    }
};
