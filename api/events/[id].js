const {
    ApiError,
    getEvents,
    saveEvents,
    validateEvent,
    sendError
} = require("../../lib/events-store");

module.exports = async function handler(request, response) {
    try {
        const eventId = request.query.id;
        if (request.method === "GET") {
            const event = (await getEvents()).find((item) => item.id === eventId);
            if (!event) {
                throw new ApiError(404, "Event not found.");
            }
            response.status(200).json(event);
            return;
        }

        if (request.method === "PUT") {
            const eventData = validateEvent(request.body);
            const events = await getEvents();
            const index = events.findIndex((item) => item.id === eventId);
            if (index === -1) {
                throw new ApiError(404, "Event not found.");
            }

            const updatedEvent = {
                ...events[index],
                ...eventData,
                updatedAt: new Date().toISOString()
            };
            events[index] = updatedEvent;
            await saveEvents(events);
            response.status(200).json(updatedEvent);
            return;
        }

        if (request.method === "DELETE") {
            const events = await getEvents();
            const index = events.findIndex((item) => item.id === eventId);
            if (index === -1) {
                throw new ApiError(404, "Event not found.");
            }

            events.splice(index, 1);
            await saveEvents(events);
            response.status(200).json({ success: true });
            return;
        }

        response.setHeader("Allow", "GET, PUT, DELETE");
        response.status(405).json({ error: "Method not allowed." });
    } catch (error) {
        sendError(response, error);
    }
};
