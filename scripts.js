let isListView = new URLSearchParams(window.location.search).get("view") === "list";

function initializeCalendar() {
    const calendarDays = document.getElementById("calendar-days");
    const monthLabel = document.getElementById("month");
    if (!calendarDays || !monthLabel) {
        return;
    }

    let calendarEvents = [];
    const today = new Date();
    const displayedMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthFormatter = new Intl.DateTimeFormat("en", {
        month: "long",
        year: "numeric"
    });
    const dateFormatter = new Intl.DateTimeFormat("en", {
        month: "long",
        day: "numeric",
        year: "numeric"
    });

    function renderCalendar() {
        const year = displayedMonth.getFullYear();
        const month = displayedMonth.getMonth();
        const firstWeekday = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const rowCount = Math.ceil((firstWeekday + daysInMonth) / 7);

        monthLabel.textContent = monthFormatter.format(displayedMonth);
        calendarDays.replaceChildren();

        for (let week = 0; week < rowCount; week += 1) {
            const row = document.createElement("tr");

            for (let weekday = 0; weekday < 7; weekday += 1) {
                const day = week * 7 + weekday - firstWeekday + 1;
                const cell = document.createElement("td");

                if (day > 0 && day <= daysInMonth) {
                    const date = new Date(year, month, day);
                    const dateKey = [
                        year,
                        String(month + 1).padStart(2, "0"),
                        String(day).padStart(2, "0")
                    ].join("-");
                    const dayLabel = document.createElement("p");
                    dayLabel.textContent = String(day);
                    cell.appendChild(dayLabel);

                    if (date.toDateString() === today.toDateString()) {
                        cell.classList.add("today");
                        cell.setAttribute("aria-current", "date");
                    }

                    cell.setAttribute("aria-label", dateFormatter.format(date));

                    calendarEvents
                        .filter((event) => event.date === dateKey)
                        .forEach((event) => {
                            const eventElement = document.createElement("div");
                            const editButton = document.createElement("button");
                            eventElement.className = "calendar-event";
                            editButton.className = "calendar-event-edit";
                            editButton.type = "button";
                            editButton.textContent = event.name;
                            editButton.addEventListener("click", () => editLepidEvent(event.id));
                            eventElement.append(editButton, createDeleteButton(event));
                            cell.appendChild(eventElement);
                        });
                }

                row.appendChild(cell);
            }

            calendarDays.appendChild(row);
        }
    }

    document.querySelector(".month-button-left").addEventListener("click", function () {
        displayedMonth.setMonth(displayedMonth.getMonth() - 1);
        renderCalendar();
    });
    document.querySelector(".month-button-right").addEventListener("click", function () {
        displayedMonth.setMonth(displayedMonth.getMonth() + 1);
        renderCalendar();
    });

    renderCalendar();
    return function setCalendarEvents(events) {
        calendarEvents = events;
        renderCalendar();
    };
}

const setCalendarEvents = initializeCalendar();

function switchView() {
    isListView = !isListView;
    renderView();
}

function renderView() {
    const calendarView = document.getElementById("calendar-view");
    const listView = document.getElementById("list-view");
    const monthSelector = document.getElementById("month-selector");
    const viewToggle = document.getElementById("view-toggle");
    const viewIcon = document.getElementById("view-icon");

    if (!calendarView || !listView || !monthSelector || !viewToggle || !viewIcon) {
        return;
    }

    calendarView.classList.toggle("view-hidden", isListView);
    listView.classList.toggle("view-hidden", !isListView);
    monthSelector.classList.toggle("view-hidden", isListView);
    viewIcon.textContent = isListView ? "calendar_today" : "list";
    viewToggle.setAttribute("aria-label", isListView ? "Show calendar view" : "Show list view");
    viewToggle.setAttribute("aria-pressed", String(isListView));
    window.history.replaceState(null, "", isListView ? "?view=list" : window.location.pathname);
}

function initializeView() {
    renderView();
}

initializeView();

function editLepidEvent(eventId) {
    window.location.href = "edit.html?eventId=" + eventId + (isListView ? "&view=list" : "");
}

function createLepidEvent() {
    window.location.href = "create.html" + (isListView ? "?view=list" : "");
}

function closeLepidEvent() {
    window.location.href = "index.html" + (isListView ? "?view=list" : "");
}

async function readApiResponse(response) {
    let result;
    try {
        result = await response.json();
    } catch {
        if (!response.ok) {
            throw new Error(`Request failed (${response.status}).`);
        }
        throw new Error("The server returned an invalid JSON response.");
    }

    if (!response.ok) {
        throw new Error(result.error || `Request failed (${response.status}).`);
    }
    return result;
}

function createDeleteButton(event) {
    const deleteButton = document.createElement("button");
    const icon = document.createElement("span");

    deleteButton.className = "event-delete-button";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Delete ${event.name}`);
    deleteButton.title = `Delete ${event.name}`;
    icon.className = "material-symbols-outlined";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "delete";
    deleteButton.appendChild(icon);
    deleteButton.addEventListener("click", () => deleteLepidEvent(event.id, event.name));
    return deleteButton;
}

async function deleteLepidEvent(eventId, eventName) {
    if (!window.confirm(`Delete "${eventName}"?`)) {
        return;
    }

    try {
        const response = await fetch(`/api/events/${encodeURIComponent(eventId)}`, {
            method: "DELETE"
        });
        await readApiResponse(response);
        initializeEventList();
    } catch (error) {
        window.alert(`Could not delete event: ${error.message}`);
    }
}

function initializeEventList() {
    const listView = document.getElementById("list-view");
    if (!listView) {
        return;
    }

    fetch("/api/events")
        .then(readApiResponse)
        .then((events) => {
            if (!Array.isArray(events)) {
                throw new Error("The events response must be a list.");
            }
            return events;
        })
        .then((events) => {
            if (setCalendarEvents) {
                setCalendarEvents(events);
            }
            listView.replaceChildren();
            if (events.length === 0) {
                const emptyMessage = document.createElement("p");
                emptyMessage.textContent = "No events yet.";
                listView.appendChild(emptyMessage);
                return;
            }

            const dateFormatter = new Intl.DateTimeFormat("en", {
                month: "long",
                day: "numeric",
                year: "numeric"
            });
            const sortedEvents = [...events].sort((first, second) =>
                first.date.localeCompare(second.date)
            );

            sortedEvents.forEach((event) => {
                const eventElement = document.createElement("div");
                const detailsButton = document.createElement("button");
                const name = document.createElement("p");
                const date = document.createElement("p");

                eventElement.className = "list-event";
                detailsButton.className = "list-event-details";
                detailsButton.type = "button";
                detailsButton.addEventListener("click", () => editLepidEvent(event.id));
                name.textContent = event.name;
                date.textContent = dateFormatter.format(new Date(`${event.date}T00:00:00`));
                detailsButton.append(name, date);
                eventElement.append(detailsButton, createDeleteButton(event));
                listView.appendChild(eventElement);
            });
        })
        .catch((error) => {
            window.alert(`Could not load events: ${error.message}`);
        });
}

async function requestEvent(url, method, eventData) {
    const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(eventData)
    });
    return readApiResponse(response);
}

async function submitEventForm(form, url, method) {
    const submitButton = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    const eventData = {
        name: formData.get("event-name"),
        date: formData.get("event-date"),
        time: formData.get("event-time"),
        description: formData.get("event-description")
    };

    submitButton.disabled = true;
    try {
        await requestEvent(url, method, eventData);
        window.location.href = "index.html" + (isListView ? "?view=list" : "");
    } catch (error) {
        window.alert(error.message);
        submitButton.disabled = false;
    }
}

function initializeEventForms() {
    const createForm = document.getElementById("create-form");
    if (createForm) {
        createForm.addEventListener("submit", (event) => {
            event.preventDefault();
            submitEventForm(createForm, "/api/events", "POST");
        });
    }

    const editForm = document.getElementById("edit-form");
    if (!editForm) {
        return;
    }

    const submitButton = editForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    const eventId = new URLSearchParams(window.location.search).get("eventId");
    if (!eventId || eventId === "null") {
        window.alert("No event was selected to edit.");
        return;
    }

    fetch(`/api/events/${encodeURIComponent(eventId)}`)
        .then(readApiResponse)
        .then((event) => {
            document.getElementById("event-name").value = event.name;
            document.getElementById("event-date").value = event.date;
            document.getElementById("event-time").value = event.time || "";
            document.getElementById("event-description").value = event.description || "";
            submitButton.disabled = false;
        })
        .catch((error) => {
            window.alert(error.message);
        });

    editForm.addEventListener("submit", (event) => {
        event.preventDefault();
        submitEventForm(editForm, `/api/events/${encodeURIComponent(eventId)}`, "PUT");
    });
}

initializeEventList();
initializeEventForms();