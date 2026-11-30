let isListView = new URLSearchParams(window.location.search).get("view") === "list";

function initializeCalendar() {
    const calendarDays = document.getElementById("calendar-days");
    const monthLabel = document.getElementById("month");
    if (!calendarDays || !monthLabel) {
        return;
    }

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
                    const dayLabel = document.createElement("p");
                    dayLabel.textContent = String(day);
                    cell.appendChild(dayLabel);

                    if (date.toDateString() === today.toDateString()) {
                        cell.classList.add("today");
                        cell.setAttribute("aria-current", "date");
                    }

                    cell.setAttribute("aria-label", dateFormatter.format(date));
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
}

initializeCalendar();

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