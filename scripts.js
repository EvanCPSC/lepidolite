let isListView = false;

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

function switchView(isCalendar) {
    if (!isCalendar) {
        window.location.href = "index.html";
    } else {
        window.location.href = "list.html";
    }
    isListView = !isCalendar;
}

function editLepidEvent(eventId) {
    window.location.href = "edit.html?eventId=" + eventId;
}

function createLepidEvent() {
    window.location.href = "create.html";
}

function closeLepidEvent() {
    if (isListView) {
        window.location.href = "list.html";
    } else {
        window.location.href = "index.html";
    }
}